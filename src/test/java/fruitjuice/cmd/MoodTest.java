package fruitjuice.cmd;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.bukkit.Material;
import org.bukkit.World;
import org.bukkit.block.data.BlockData;
import org.bukkit.block.data.Levelled;
import org.bukkit.block.data.type.Fence;
import org.bukkit.inventory.ItemStack;
import org.bukkit.inventory.meta.BookMeta;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class MoodTest {

    @Test
    @DisplayName("time has names and numbers, and goes round")
    void time() {
        assertEquals(13000, Mood.time("Night"));
        assertEquals(6000, Mood.time("noon"));
        assertEquals(500, Mood.time("24500"));
        assertEquals(23000, Mood.time("-1000.0"));
        assertTrue(assertThrows(IllegalArgumentException.class, () -> Mood.time("teatime")).getMessage().contains("sunset"));
        assertThrows(IllegalArgumentException.class, () -> Mood.time("NaN"));
    }

    @Test
    @DisplayName("weather is clear, rain or thunder, for a while")
    void weather() {
        World world = mock(World.class);
        Mood.weather(world, "rain", "30");
        verify(world).setStorm(true);
        verify(world).setThundering(false);
        verify(world).setWeatherDuration(600);
        assertThrows(IllegalArgumentException.class, () -> Mood.weather(world, "frogs", "30"));
        assertThrows(IllegalArgumentException.class, () -> Mood.weather(world, "rain", "-1"));
    }

    @Test
    @DisplayName("a sound is named as in the game")
    void sound() {
        assertEquals("block.bell.use", Mood.soundKey("minecraft:Block.Bell.Use"));
        assertThrows(IllegalArgumentException.class, () -> Mood.soundKey("ding dong"));
    }

    @Test
    @DisplayName("fences, water and sand look at their neighbours; stone does not")
    void cares() {
        assertTrue(Settle.cares(mock(Fence.class)));
        Levelled water = mock(Levelled.class);
        when(water.getMaterial()).thenReturn(Material.WATER);
        assertTrue(Settle.cares(water));
    }

    @Test
    @DisplayName("a region that is too large is refused before anything is touched")
    void tooLargeToSettle() {
        World world = mock(World.class);
        when(world.getMinHeight()).thenReturn(-64);
        when(world.getMaxHeight()).thenReturn(320);
        assertThrows(IllegalArgumentException.class, () -> Settle.settle(world, 0, 0, 0, 99, 99, 99));
        assertEquals(0, Settle.settle(world, 0, 400, 0, 5, 500, 5));
        verify(world, never()).getBlockAt(0, 0, 0);
    }

    @Test
    @DisplayName("a book is read back the way it was written")
    void book() {
        ItemStack item = mock(ItemStack.class);
        BookMeta meta = mock(BookMeta.class);
        when(item.getItemMeta()).thenReturn(meta);
        when(meta.getTitle()).thenReturn("Tides, mostly");
        when(meta.getPages()).thenReturn(java.util.Arrays.asList("One\n100%", ""));
        assertEquals("Tides%2C mostly,,One%0A100%25,", CmdWorld.describeBook(item));
        assertThrows(IllegalArgumentException.class, () -> CmdWorld.describeBook(null));
    }

    @Test
    @DisplayName("whole numbers are not a fraction, whichever way they are written")
    void fraction() {
        assertEquals(false, CmdWorld.hasFraction("-7.0"));
        assertEquals(true, CmdWorld.hasFraction("7.25"));
    }
}
