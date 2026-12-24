package fruitjuice;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.mockStatic;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import org.bukkit.Bukkit;
import org.bukkit.World;
import org.bukkit.plugin.Plugin;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.MockedStatic;

class AwakeChunksTest {

    private final World world = mock(World.class);
    private final Object me = new Object(), you = new Object();
    private MockedStatic<Bukkit> bukkit;
    private Path file;
    private AwakeChunks awake;

    @BeforeEach
    void start(@TempDir Path folder) {
        when(world.getName()).thenReturn("my, world");
        bukkit = mockStatic(Bukkit.class);
        bukkit.when(() -> Bukkit.getWorld("my, world")).thenReturn(world);
        file = folder.resolve("awake.txt");
        awake = new AwakeChunks(mock(Plugin.class), file);
    }

    @AfterEach
    void stop() {
        bukkit.close();
    }

    @Test
    @DisplayName("a place stays awake until the last script that wants it lets go")
    void shared() {
        awake.keep(me, world, 0, 0, 1, 0);
        awake.keep(you, world, 1, 0, 1, 0);
        verify(world).setChunkForceLoaded(0, 0, true);
        awake.release(me);
        verify(world).setChunkForceLoaded(0, 0, false);
        verify(world, never()).setChunkForceLoaded(1, 0, false);
        awake.release(you);
        verify(world).setChunkForceLoaded(1, 0, false);
        assertEquals(0, awake.size());
        assertFalse(Files.exists(file));
    }

    @Test
    @DisplayName("a chunk somebody else had force-loaded is left as it was")
    void notOurs() {
        when(world.isChunkForceLoaded(3, 3)).thenReturn(true);
        awake.keep(me, world, 3, 3, 3, 3);
        awake.release(me);
        verify(world, never()).setChunkForceLoaded(anyInt(), anyInt(), anyBoolean());
    }

    @Test
    @DisplayName("too many at once is refused, and nothing is kept")
    void tooMany() {
        assertTrue(assertThrows(IllegalArgumentException.class, () -> awake.keep(me, world, 0, 0, 8, 7)).getMessage().contains("64"));
        awake.keep(me, world, 0, 0, 7, 7);
        awake.keep(you, world, 7, 7, 0, 0); // the same ones cost nothing more
        assertThrows(IllegalArgumentException.class, () -> awake.keep(you, world, 9, 9, 9, 9));
        verify(world, never()).setChunkForceLoaded(eq(9), eq(9), anyBoolean());
        assertThrows(IllegalArgumentException.class, () -> awake.keep(me, world, Integer.MIN_VALUE, 0, Integer.MAX_VALUE, 0));
    }

    @Test
    @DisplayName("what a killed server left awake is let go at the next start")
    void afterACrash() throws Exception {
        awake.keep(me, world, -2, 5, -2, 5);
        assertEquals(Arrays.asList("-2,5,my, world"), Files.readAllLines(file));
        AwakeChunks next = new AwakeChunks(mock(Plugin.class), file);
        next.cleanUp();
        verify(world).setChunkForceLoaded(-2, 5, false);
        assertFalse(Files.exists(file));
    }
}
