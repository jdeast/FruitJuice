package fruitjuice.cmd;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assumptions.abort;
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
import org.bukkit.block.Barrel;
import org.bukkit.block.Block;
import org.bukkit.block.BlockState;
import org.bukkit.block.Chest;
import org.bukkit.block.Lectern;
import org.bukkit.inventory.Inventory;
import org.bukkit.inventory.ItemStack;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

/** Putting things in chests and words in books. */
class ContainerTest {

    private final RemoteSession session = mock(RemoteSession.class);
    private final World world = mock(World.class);
    private final Block block = mock(Block.class);
    private final Inventory inventory = mock(Inventory.class);

    private void blockIs(Material material, BlockState state, int size) {
        when(session.parseRelativeBlockLocation(any(), any(), any())).thenReturn(new Location(world, 0, 0, 0));
        when(world.getBlockAt(any(Location.class))).thenReturn(block);
        when(block.getType()).thenReturn(material);
        when(block.getState()).thenReturn(state);
        when(inventory.getSize()).thenReturn(size);
    }

    private void barrel() {
        Barrel state = mock(Barrel.class);
        when(state.getInventory()).thenReturn(inventory);
        blockIs(Material.BARREL, state, 27);
    }

    private void run(String command, String... args) {
        new CmdWorld(session).execute(world, command, args);
    }

    /**
     * From API 1.21 on, Material looks items up in the server's registry, and a
     * unit test has no server. The tests that name an item still run against the
     * version the pom pins; against a newer one they are skipped, not failed.
     */
    private static void needsItems() {
        try {
            Material.BREAD.isItem();
        } catch (LinkageError | NullPointerException noServer) {
            abort("this API needs a running server to look up an item");
        }
    }

    private String refusal(String command, String... args) {
        return assertThrows(IllegalArgumentException.class, () -> run(command, args)).getMessage();
    }

    @Test
    @DisplayName("an item goes in the slot asked for, and nothing is sent back")
    void putsAnItem() {
        needsItems();
        barrel();
        run("setContainerItem", "0", "0", "0", "4", "bread", "12");
        ArgumentCaptor<ItemStack> put = ArgumentCaptor.forClass(ItemStack.class);
        verify(inventory).setItem(org.mockito.ArgumentMatchers.eq(4), put.capture());
        assertEquals(Material.BREAD, put.getValue().getType());
        assertEquals(12, put.getValue().getAmount());
        verify(session, never()).send(any(String.class));
    }

    @Test
    @DisplayName("AIR empties a slot")
    void airEmptiesASlot() {
        barrel();
        run("setContainerItem", "0", "0", "0", "4", "AIR");
        verify(inventory).setItem(4, null);
    }

    @Test
    @DisplayName("a bad slot, amount or block is refused in words, and nothing is written")
    void refusals() {
        needsItems();
        barrel();
        assertTrue(refusal("setContainerItem", "0", "0", "0", "27", "BREAD").contains("0 to 26"));
        assertTrue(refusal("setContainerItem", "0", "0", "0", "0", "BREAD", "65").contains("1 to 64"));
        assertTrue(refusal("setContainerItem", "0", "0", "0", "0", "BREAD", "0").contains("1 to 64"));
        assertTrue(refusal("setContainerItem", "0", "0", "0", "0", "WATER").contains("no item form"));
        verify(inventory, never()).setItem(anyInt(), any());

        blockIs(Material.STONE, mock(BlockState.class), 0);
        assertTrue(refusal("setContainerItem", "0", "0", "0", "0", "BREAD").contains("STONE"));
        assertTrue(refusal("getContainer", "0", "0", "0").contains("does not hold items"));
    }

    @Test
    @DisplayName("half of a double chest answers for its own slots")
    void chestUsesItsOwnHalf() {
        needsItems();
        Chest state = mock(Chest.class);
        when(state.getBlockInventory()).thenReturn(inventory);
        blockIs(Material.CHEST, state, 27);
        run("setContainerItem", "0", "0", "0", "0", "BREAD");
        verify(inventory).setItem(anyInt(), any());
        verify(state, never()).getInventory();
    }

    @Test
    @DisplayName("a lectern takes books and nothing else")
    void lecternTakesOnlyBooks() {
        needsItems();
        Lectern state = mock(Lectern.class);
        when(state.getInventory()).thenReturn(inventory);
        blockIs(Material.LECTERN, state, 1);
        assertTrue(refusal("setContainerItem", "0", "0", "0", "0", "BREAD").contains("only books"));
        run("setContainerItem", "0", "0", "0", "0", "WRITABLE_BOOK");
        verify(inventory).setItem(anyInt(), any());
    }

    @Test
    @DisplayName("contents are the size, then the slots in use")
    void readsContents() {
        barrel();
        when(inventory.getItem(0)).thenReturn(new ItemStack(Material.BREAD, 12));
        when(inventory.getItem(26)).thenReturn(new ItemStack(Material.COMPASS));
        run("getContainer", "0", "0", "0");
        verify(session).send("27|0,BREAD,12|26,COMPASS,1");
    }

    @Test
    @DisplayName("book text keeps its commas, line breaks, percent and plus signs")
    void bookTextIsDecoded() {
        assertArrayEquals(new String[] {"Tides, 100%", "Me", "One\nTwo, three", "1+1 é"},
                CmdWorld.bookText(new String[] {"0", "Tides%2C 100%25", "Me", "One%0ATwo%2C three", "1+1 %C3%A9"}, 1));
    }

    @Test
    @DisplayName("a book over the game's limits is refused, not cut short")
    void bookLimits() {
        String longPage = "x".repeat(CmdWorld.MAX_BOOK_PAGE_LENGTH + 1);
        assertTrue(assertThrows(IllegalArgumentException.class,
                () -> CmdWorld.bookText(new String[] {"T", "A", "fine", longPage}, 0)).getMessage().contains("page 2 is 1024"));
        assertThrows(IllegalArgumentException.class, () -> CmdWorld.bookText(new String[] {"x".repeat(33), "A"}, 0));
        assertThrows(IllegalArgumentException.class, () -> CmdWorld.bookText(new String[] {" ", "A"}, 0));
        assertThrows(IllegalArgumentException.class, () -> CmdWorld.bookText(new String[] {"T"}, 0));
    }

    @Test
    @DisplayName("AIR is an empty slot")
    void airIsNull() {
        assertNull(CmdWorld.itemStack("air", "1"));
    }
}
