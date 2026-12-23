package fruitjuice.cmd;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.bukkit.Chunk;
import org.bukkit.Location;
import org.bukkit.Material;
import org.bukkit.World;
import org.bukkit.block.Block;
import org.bukkit.block.BlockState;
import org.bukkit.block.Sign;
import org.bukkit.block.data.BlockData;
import org.bukkit.entity.Entity;
import org.bukkit.entity.EntityType;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import fruitjuice.FruitJuicePlugin;
import fruitjuice.PinnedChunks;
import fruitjuice.RemoteSession;

/** Reading back what is there: block states, signs, and who is standing about. */
class ReadWorldTest {

    private final World world = mock(World.class);
    private final FruitJuicePlugin plugin = mock(FruitJuicePlugin.class);
    private final PinnedChunks pins = mock(PinnedChunks.class);
    private final RemoteSession session = session();

    private RemoteSession session() {
        RemoteSession s = mock(RemoteSession.class);
        try {
            java.lang.reflect.Field f = RemoteSession.class.getDeclaredField("plugin");
            f.setAccessible(true);
            f.set(s, plugin);
        } catch (ReflectiveOperationException e) {
            throw new AssertionError(e);
        }
        when(plugin.pinnedChunks()).thenReturn(pins);
        when(s.parseRelativeBlockLocation(any(), any(), any())).thenAnswer(i -> new Location(world,
                Integer.parseInt(i.getArgument(0)), Integer.parseInt(i.getArgument(1)), Integer.parseInt(i.getArgument(2))));
        when(s.locationToRelative(any())).thenAnswer(i -> {
            Location l = i.getArgument(0);
            return l.getX() + "," + l.getY() + "," + l.getZ();
        });
        return s;
    }

    private String ask(String command, String... args) {
        new CmdWorld(session).execute(world, command, args);
        ArgumentCaptor<String> sent = ArgumentCaptor.forClass(String.class);
        verify(session, times(1)).send(sent.capture());
        return sent.getValue();
    }

    // ── lines ──────────────────────────────────────────────────────────────

    @Test
    @DisplayName("an encoded comma is a comma, and text nobody encoded is left alone")
    void decodesLines() {
        assertEquals("Hello, world", CmdWorld.decodeLine("Hello%2C world"));
        assertEquals("caf\u00e9", CmdWorld.decodeLine("caf%C3%A9"));
        assertEquals("100% wool", CmdWorld.decodeLine("100% wool"));
        assertEquals("100%", CmdWorld.decodeLine("100%"));
        assertEquals("50%25", CmdWorld.decodeLine("50%2525"));
        assertEquals("%FF", CmdWorld.decodeLine("%FF"));
        assertEquals("$1 \\ a+b", CmdWorld.decodeLine("$1 \\ a+b"));
    }

    @Test
    @DisplayName("what encodeText writes, decodeLine reads")
    void roundTrip() {
        for (String s : new String[] {"", "a, b", "100%", "%2C", "two\nlines", "caf\u00e9 | \"x\""}) {
            String wire = CmdWorld.encodeText(s);
            assertTrue(wire.indexOf(',') < 0 && wire.indexOf('\n') < 0, wire);
            assertEquals(s, CmdWorld.decodeLine(wire));
        }
    }

    // ── signs ──────────────────────────────────────────────────────────────

    @Test
    @DisplayName("a sign answers with its four lines, blank ones included")
    void readsASign() {
        Block block = mock(Block.class);
        Sign sign = mock(Sign.class);
        when(world.getBlockAt(any(Location.class))).thenReturn(block);
        when(block.getState()).thenReturn(sign);
        when(sign.getLines()).thenReturn(new String[] {"", "Sit, please", "100%", ""});
        assertEquals(",Sit%2C please,100%25,", ask("getSign", "1", "2", "3"));
    }

    @Test
    @DisplayName("a block that is not a sign is refused by name")
    void notASign() {
        Block block = mock(Block.class);
        when(world.getBlockAt(any(Location.class))).thenReturn(block);
        when(block.getState()).thenReturn(mock(BlockState.class));
        when(block.getType()).thenReturn(Material.STONE);
        assertTrue(assertThrows(IllegalArgumentException.class, () -> ask("getSign", "1", "2", "3"))
                .getMessage().contains("STONE, not a sign"));
    }

    // ── blocks with their states ───────────────────────────────────────────

    @Test
    @DisplayName("each kind of block once, then which one each block is, y then x then z")
    void readsStates() {
        BlockData air = mock(BlockData.class);
        BlockData stairs = mock(BlockData.class);
        when(air.getAsString()).thenReturn("minecraft:air");
        when(stairs.getAsString()).thenReturn("minecraft:oak_stairs[facing=east,half=top]");
        when(world.getBlockAt(anyInt(), anyInt(), anyInt())).thenAnswer(i -> {
            int x = i.getArgument(0), y = i.getArgument(1), z = i.getArgument(2);
            Block b = mock(Block.class);
            when(b.getBlockData()).thenReturn(x == 1 && y == 0 && z == 1 ? stairs : air);
            return b;
        });
        // Corners given the wrong way round on purpose.
        assertEquals("AIR|OAK_STAIRS[facing=east;half=top]/0,0,0,1,0,0,0,0",
                ask("getBlocksData", "1", "1", "1", "0", "0", "0"));
    }

    @Test
    @DisplayName("a region over the limit is refused before a block is read")
    void tooManyBlocks() {
        assertTrue(ask("getBlocksData", "0", "0", "0", "1000000", "0", "0").startsWith("Fail,that region is 1000001"));
        verify(world, never()).getBlockAt(anyInt(), anyInt(), anyInt());
    }

    // ── entities ───────────────────────────────────────────────────────────

    private Entity entity(int id, EntityType type, double x, double y, double z) {
        Entity e = mock(Entity.class);
        when(e.getEntityId()).thenReturn(id);
        when(e.getType()).thenReturn(type);
        when(e.getLocation()).thenReturn(new Location(world, x, y, z));
        return e;
    }

    private Chunk twoChunks() {
        Chunk full = mock(Chunk.class);
        Chunk empty = mock(Chunk.class);
        Entity[] in = {entity(7, EntityType.PIG, -0.5, 64, 3.5), entity(8, EntityType.COW, -2.5, 64, 3.5),
                entity(9, EntityType.PIG, -0.5, 200, 3.5)};
        when(full.getEntities()).thenReturn(in);
        when(empty.getEntities()).thenReturn(new Entity[0]);
        when(world.getChunkAt(-1, 0)).thenReturn(full);
        when(world.getChunkAt(0, 0)).thenReturn(empty);
        return full;
    }

    @Test
    @DisplayName("everything in the region, and only the chunk with something in it is held")
    void findsEntities() {
        Chunk full = twoChunks();
        assertEquals("7,PIG,-0.5,64.0,3.5|8,COW,-2.5,64.0,3.5", ask("getEntities", "-5", "60", "0", "5", "70", "9"));
        verify(pins, times(1)).pin(any(), any());
        verify(pins).pin(eq(session), eq(full));
    }

    @Test
    @DisplayName("one type only")
    void filtersByType() {
        twoChunks();
        assertEquals("7,PIG,-0.5,64.0,3.5", ask("getEntities", "-5", "60", "0", "5", "70", "9", "pig"));
    }

    @Test
    @DisplayName("nothing there is an empty answer; a bad type or too big a region is refused")
    void entityEdges() {
        twoChunks();
        assertEquals("", ask("getEntities", "0", "60", "0", "5", "70", "9"));
        assertTrue(assertThrows(IllegalArgumentException.class,
                () -> ask("getEntities", "0", "0", "0", "2000", "0", "2000")).getMessage().contains("Search it in parts"));
    }

    @Test
    @DisplayName("an unknown type says so")
    void unknownType() {
        assertEquals("Fail,No entity type called unicorn", ask("getEntities", "0", "0", "0", "1", "1", "1", "unicorn"));
        verify(world, never()).getChunkAt(anyInt(), anyInt());
    }
}
