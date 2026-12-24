package fruitjuice;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyByte;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

import java.util.Base64;
import org.bukkit.block.BlockFace;
import org.bukkit.map.MapCanvas;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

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
}
