package fruitjuice.cmd;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import fruitjuice.RemoteSession;
import org.bukkit.Location;
import org.bukkit.Material;
import org.bukkit.World;
import org.bukkit.block.Block;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

/** Reading a region is limited like filling one; both walk it on the main thread. */
class GetBlocksLimitTest {

    private final RemoteSession session = mock(RemoteSession.class);
    private final World world = mock(World.class);

    private String getBlocks(int size) {
        when(session.parseRelativeBlockLocation(any(), any(), any()))
                .thenReturn(new Location(world, 0, 0, 0))
                .thenReturn(new Location(world, size - 1, 0, 0));
        new CmdWorld(session).execute(world, "getBlocks",
                new String[] {"0", "0", "0", String.valueOf(size - 1), "0", "0"});
        ArgumentCaptor<String> sent = ArgumentCaptor.forClass(String.class);
        verify(session).send(sent.capture());     // once: it is a reply
        return sent.getValue();
    }

    @Test
    @DisplayName("a region over the limit is refused before a block is read")
    void tooBigIsRefused() {
        String reply = getBlocks((int) CmdWorld.MAX_FILL_BLOCKS + 1);
        assertTrue(reply.startsWith("Fail,that region is 1000001 blocks"), reply);
        verify(world, never()).getBlockAt(anyInt(), anyInt(), anyInt());
    }

    @Test
    @DisplayName("an ordinary region is still read")
    void ordinaryRegionIsRead() {
        Block stone = mock(Block.class);
        when(stone.getType()).thenReturn(Material.STONE);
        when(world.getBlockAt(anyInt(), anyInt(), anyInt())).thenReturn(stone);
        assertEquals("STONE,STONE,STONE", getBlocks(3));
    }
}
