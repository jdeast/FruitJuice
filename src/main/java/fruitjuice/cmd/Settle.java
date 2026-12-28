package fruitjuice.cmd;

import org.bukkit.Material;
import org.bukkit.World;
import org.bukkit.block.Block;
import org.bukkit.block.TileState;
import org.bukkit.block.data.BlockData;
import org.bukkit.block.data.Levelled;
import org.bukkit.block.data.Waterlogged;
import org.bukkit.block.data.type.Fence;
import org.bukkit.block.data.type.GlassPane;
import org.bukkit.block.data.type.RedstoneWire;
import org.bukkit.block.data.type.Stairs;
import org.bukkit.block.data.type.Wall;

/**
 * Lets a region settle as if it had been built by hand.
 *
 * setBlock and setBlocks put blocks down without telling the blocks around
 * them. That is fast and does what was asked, but fences do not join, stairs do
 * not turn corners, water stands still and sand hangs in the air. The server
 * API has no way to say "look at your neighbours", but a block that is put down
 * does tell them. So every block beside one that would care is lifted and put
 * straight back.
 */
final class Settle {

	static final int MAX_BLOCKS = 131072;

	private Settle() {
	}

	/** Whether this block looks at its neighbours. */
	static boolean cares(BlockData data) {
		if (data instanceof Fence || data instanceof GlassPane || data instanceof Wall || data instanceof Stairs
				|| data instanceof RedstoneWire) return true;
		if (data instanceof Waterlogged && ((Waterlogged) data).isWaterlogged()) return true;
		Material material = data.getMaterial();
		if (data instanceof Levelled && (material == Material.WATER || material == Material.LAVA)) return true;
		return material.hasGravity();
	}

	/** Returns how many blocks were touched. */
	static int settle(World world, int x1, int y1, int z1, int x2, int y2, int z2) {
		int ax = Math.min(x1, x2), bx = Math.max(x1, x2), az = Math.min(z1, z2), bz = Math.max(z1, z2);
		int ay = Math.max(Math.min(y1, y2), world.getMinHeight()), by = Math.min(Math.max(y1, y2), world.getMaxHeight() - 1);
		if (by < ay) return 0;
		long volume = ((long) bx - ax + 1) * ((long) by - ay + 1) * ((long) bz - az + 1);
		if (volume > MAX_BLOCKS) {
			throw new IllegalArgumentException("that region is " + volume + " blocks; the most is " + MAX_BLOCKS + ". Settle it in parts.");
		}
		// One wider on every side: a fence at the edge joins the wall just outside.
		int w = bx - ax + 3, h = by - ay + 3, d = bz - az + 3;
		boolean[] touch = new boolean[w * h * d];
		for (int x = ax; x <= bx; x++) {
			for (int z = az; z <= bz; z++) {
				for (int y = ay; y <= by; y++) {
					Block block = world.getBlockAt(x, y, z);
					if (block.getType() == Material.AIR || !cares(block.getBlockData())) continue;
					int i = ((x - ax + 1) * h + (y - ay + 1)) * d + (z - az + 1);
					touch[i] = touch[i - 1] = touch[i + 1] = touch[i - d] = touch[i + d] = touch[i - h * d] = touch[i + h * d] = true;
				}
			}
		}
		int count = 0;
		for (int i = 0; i < touch.length; i++) {
			if (!touch[i]) continue;
			int y = ay - 1 + i / d % h;
			if (y < world.getMinHeight() || y >= world.getMaxHeight()) continue;
			Block block = world.getBlockAt(ax - 1 + i / d / h, y, az - 1 + i % d);
			// A chest would lose what is in it, and nothing joins on to one.
			if (block.getType() == Material.AIR || block.getState() instanceof TileState) continue;
			BlockData data = block.getBlockData();
			block.setType(Material.AIR, false);
			block.setBlockData(data, true);
			count++;
		}
		return count;
	}
}
