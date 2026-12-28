package fruitjuice;

import org.bukkit.Bukkit;
import org.bukkit.World;
import org.bukkit.plugin.Plugin;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Places a script keeps awake: hoppers, redstone, carts and creatures go on
 * there with no player near.
 *
 * Holding a chunk loaded, as PinnedChunks does, is not enough. When the last
 * player leaves a world the game stops moving entities and machines in it after
 * fifteen seconds, unless the world has force-loaded chunks. So these are
 * force-loaded.
 *
 * The game saves that mark with the world, and a server that is killed would
 * come back with it. So what is held is also written to a file, and let go at
 * the next start. A chunk somebody had force-loaded already is left alone.
 */
public class AwakeChunks {

	/** Across all scripts. Every one of these costs the server time. */
	public static final int MAX_CHUNKS = 64;

	private final Plugin plugin;
	private final Path file;
	private final Map<String, Set<Object>> held = new LinkedHashMap<String, Set<Object>>();

	public AwakeChunks(Plugin plugin, Path file) {
		this.plugin = plugin;
		this.file = file;
	}

	/** Keep every chunk between two chunk corners awake for a session. */
	public synchronized void keep(Object owner, World world, int cx1, int cz1, int cx2, int cz2) {
		int x1 = Math.min(cx1, cx2), x2 = Math.max(cx1, cx2), z1 = Math.min(cz1, cz2), z2 = Math.max(cz1, cz2);
		long asked = ((long) x2 - x1 + 1) * ((long) z2 - z1 + 1);
		long fresh = asked;
		if (asked <= MAX_CHUNKS) {
			for (int x = x1; x <= x2; x++) for (int z = z1; z <= z2; z++) if (held.containsKey(key(world, x, z))) fresh--;
		}
		if (held.size() + fresh > MAX_CHUNKS) {
			throw new IllegalArgumentException("that is " + asked + " chunks, and " + held.size() + " are awake already; the most is "
					+ MAX_CHUNKS + " (128 by 128 blocks)");
		}
		for (int x = x1; x <= x2; x++) {
			for (int z = z1; z <= z2; z++) {
				String key = key(world, x, z);
				Set<Object> owners = held.get(key);
				if (owners == null) {
					if (world.isChunkForceLoaded(x, z)) continue; // somebody else's, and awake anyway
					owners = new HashSet<Object>();
					held.put(key, owners);
				}
				owners.add(owner);
			}
		}
		// Written first: a mark in the file and not in the world does no harm.
		save();
		for (String key : held.keySet()) if (held.get(key).contains(owner)) force(key, true);
	}

	/** Let go of what a session kept awake. */
	public synchronized void release(Object owner) {
		List<String> done = new ArrayList<String>();
		for (Map.Entry<String, Set<Object>> e : held.entrySet()) {
			if (e.getValue().remove(owner) && e.getValue().isEmpty()) done.add(e.getKey());
		}
		letGo(done);
	}

	public synchronized void releaseEverything() {
		letGo(new ArrayList<String>(held.keySet()));
	}

	/** Let go of what was still held when the server last stopped. */
	public synchronized void cleanUp() {
		if (!Files.exists(file)) return;
		try {
			for (String key : Files.readAllLines(file)) if (!key.trim().isEmpty()) force(key.trim(), false);
			Files.delete(file);
		} catch (IOException | RuntimeException e) {
			plugin.getLogger().warning("Could not let go of the chunks in " + file + ": " + e);
		}
	}

	public synchronized int size() {
		return held.size();
	}

	private void letGo(List<String> keys) {
		if (keys.isEmpty()) return;
		for (String key : keys) held.remove(key);
		for (String key : keys) force(key, false);
		save();
	}

	private static String key(World world, int x, int z) {
		return x + "," + z + "," + world.getName();
	}

	private static void force(String key, boolean on) {
		String[] p = key.split(",", 3);
		World world = Bukkit.getWorld(p[2]);
		if (world != null) world.setChunkForceLoaded(Integer.parseInt(p[0]), Integer.parseInt(p[1]), on);
	}

	private void save() {
		try {
			if (held.isEmpty()) {
				Files.deleteIfExists(file);
			} else {
				Files.createDirectories(file.getParent());
				Files.write(file, held.keySet());
			}
		} catch (IOException e) {
			plugin.getLogger().warning("Could not write " + file + ": " + e);
		}
	}
}
