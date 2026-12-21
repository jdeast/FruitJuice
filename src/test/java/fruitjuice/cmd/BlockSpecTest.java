package fruitjuice.cmd;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

/** Block names with optional block states, as setBlock and setBlocks take them. */
class BlockSpecTest {

    @Test
    void plainNameHasNoStates() {
        assertArrayEquals(new String[] {"STONE", null}, CmdWorld.splitBlockSpec("stone"));
    }

    @Test
    void oneState() {
        assertArrayEquals(new String[] {"OAK_LEAVES", "[persistent=true]"},
                CmdWorld.splitBlockSpec("OAK_LEAVES[persistent=true]"));
    }

    @Test
    void semicolonsSeparateSeveralStates() {
        // commas would be split apart by the protocol before they got here
        assertArrayEquals(new String[] {"OAK_STAIRS", "[half=top,shape=outer_left]"},
                CmdWorld.splitBlockSpec(" oak_stairs[half=TOP; shape=outer_left] "));
    }

    @Test
    void unclosedBracketIsAnError() {
        assertThrows(IllegalArgumentException.class, () -> CmdWorld.splitBlockSpec("OAK_LEAVES[persistent=true"));
    }
}
