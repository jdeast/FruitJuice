package fruitjuice;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyByte;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.nio.file.Path;
import java.util.Base64;
import java.util.Collections;
import java.util.logging.Logger;
import org.bukkit.Chunk;
import org.bukkit.Location;
import org.bukkit.Material;
import org.bukkit.World;
import org.bukkit.block.Block;
import org.bukkit.block.BlockFace;
import org.bukkit.entity.Entity;
import org.bukkit.entity.EntityType;
import org.bukkit.entity.ItemFrame;
import org.bukkit.inventory.ItemStack;
import org.bukkit.inventory.meta.MapMeta;
import org.bukkit.map.MapCanvas;
import org.bukkit.map.MapView;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class MapPicturesTest {

    private static final int DOTS = 128 * 128;

    @Test
    @DisplayName("every dot becomes a colour, in the order they were sent")
    void dots() {
        byte[] rgb = new byte[DOTS * 3];
        rgb[3] = (byte) 255; // the second dot is red
        byte[] out = MapPictures.colours(Base64.getEncoder().encodeToString(rgb));
        assertEquals(DOTS, out.length);
        assertNotEquals(out[0], out[1]);
        assertEquals(out[0], out[2]);
    }

    @Test
    @DisplayName("a picture of the wrong size says what the right size is")
    void wrongSize() {
        String small = Base64.getEncoder().encodeToString(new byte[12]);
        assertTrue(assertThrows(IllegalArgumentException.class, () -> MapPictures.colours(small)).getMessage().contains("49152"));
        assertThrows(IllegalArgumentException.class, () -> MapPictures.colours("not base64!"));
    }

    @Test
    @DisplayName("it faces one of six ways")
    void facing() {
        assertEquals(BlockFace.SOUTH, MapPictures.facing("south"));
        assertThrows(IllegalArgumentException.class, () -> MapPictures.facing("NORTH_EAST"));
        assertThrows(IllegalArgumentException.class, () -> MapPictures.facing("sideways"));
    }

    @Test
    @DisplayName("it is drawn once, and again after it changes")
    void drawnOnce() {
        MapCanvas canvas = mock(MapCanvas.class);
        MapPictures.Picture picture = new MapPictures.Picture(new byte[DOTS]);
        picture.render(null, canvas, null);
        picture.render(null, canvas, null);
        verify(canvas, times(DOTS)).setPixel(anyInt(), anyInt(), anyByte());
        picture.show(new byte[DOTS]);
        picture.render(null, canvas, null);
        verify(canvas, times(2 * DOTS)).setPixel(anyInt(), anyInt(), anyByte());
    }

    /** A frame showing one of our pictures, and the pictures that know it. */
    private static ItemFrame hung(MapPictures pictures, boolean locked) {
        World world = mock(World.class);
        Block block = mock(Block.class);
        Location loc = new Location(world, 1, 70, 2);
        Chunk chunk = mock(Chunk.class);
        ItemFrame frame = mock(ItemFrame.class);
        MapView view = mock(MapView.class);
        MapMeta meta = mock(MapMeta.class);
        ItemStack item = mock(ItemStack.class);
        when(world.getChunkAt(loc)).thenReturn(chunk);
        when(world.getBlockAt(loc)).thenReturn(block);
        when(chunk.getEntities()).thenReturn(new Entity[] {frame});
        when(frame.getType()).thenReturn(EntityType.ITEM_FRAME);
        when(frame.getLocation()).thenReturn(loc);
        when(frame.getFacing()).thenReturn(BlockFace.SOUTH);
        when(frame.getItem()).thenReturn(item);
        when(item.getType()).thenReturn(Material.FILLED_MAP);
        when(item.getItemMeta()).thenReturn(meta);
        when(meta.getMapView()).thenReturn(view);
        when(view.getId()).thenReturn(7);
        when(view.getRenderers()).thenReturn(Collections.emptyList());
        pictures.draw(view, new byte[DOTS]);
        pictures.hang(loc, BlockFace.SOUTH, new byte[DOTS], locked);
        verify(frame).setFixed(locked);
        when(frame.isFixed()).thenReturn(locked);
        return frame;
    }

    @Test
    @DisplayName("a locked picture stays up, an unlocked one and somebody's own frame do not")
    void locked(@TempDir Path folder) {
        MapPictures pictures = new MapPictures(folder, Logger.getLogger("test"));
        assertTrue(pictures.isLocked(hung(pictures, true)));
        assertFalse(pictures.isLocked(hung(pictures, false)));
        ItemFrame other = mock(ItemFrame.class);
        ItemStack bread = mock(ItemStack.class);
        when(other.isFixed()).thenReturn(true);
        when(other.getItem()).thenReturn(bread);
        when(bread.getType()).thenReturn(Material.BREAD);
        assertFalse(pictures.isLocked(other));
        assertFalse(pictures.isLocked(mock(Entity.class)));
    }
}
