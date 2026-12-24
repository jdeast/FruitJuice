package fruitjuice.cmd;

import org.bukkit.Location;
import org.bukkit.NamespacedKey;
import org.bukkit.Particle;
import org.bukkit.Registry;
import org.bukkit.World;

import java.util.Locale;

/** Time of day, weather, sounds and particles. */
final class Mood {

	private static final int MAX_PARTICLES = 1000;

	private Mood() {
	}

	/** A name for a time of day, or a number of ticks: 0 is morning, 24000 a whole day. */
	static long time(String arg) {
		switch (arg.trim().toLowerCase(Locale.ROOT)) {
			case "sunrise": return 23000;
			case "morning": return 0;
			case "day": return 1000;
			case "noon": return 6000;
			case "sunset": return 12000;
			case "night": return 13000;
			case "midnight": return 18000;
			default:
		}
		try {
			double ticks = Double.parseDouble(arg.trim());
			if (!Double.isNaN(ticks) && !Double.isInfinite(ticks)) return Math.floorMod((long) ticks, 24000L);
		} catch (NumberFormatException e) {
			// answered below
		}
		throw new IllegalArgumentException("time is a number from 0 to 24000 or sunrise, morning, day, noon, sunset, night or midnight, not " + arg);
	}

	static void weather(World world, String kind, String seconds) {
		double s = Double.parseDouble(seconds.trim());
		if (!(s > 0 && s <= 86400)) throw new IllegalArgumentException("weather lasts from 1 to 86400 seconds, not " + seconds);
		int ticks = (int) Math.ceil(s * 20);
		switch (kind.trim().toLowerCase(Locale.ROOT)) {
			case "clear":
				world.setStorm(false);
				world.setThundering(false);
				world.setClearWeatherDuration(ticks);
				return;
			case "rain":
			case "thunder":
				boolean thunder = kind.trim().equalsIgnoreCase("thunder");
				world.setClearWeatherDuration(0);
				world.setStorm(true);
				world.setWeatherDuration(ticks);
				world.setThundering(thunder);
				world.setThunderDuration(ticks);
				return;
			default:
				throw new IllegalArgumentException("weather is clear, rain or thunder, not " + kind);
		}
	}

	/** A sound by the name the game's own /playsound uses, such as block.bell.use. */
	static void sound(Location at, String name, String volume, String pitch) {
		String key = soundKey(name);
		if (!soundExists(key)) throw new IllegalArgumentException("no sound called " + key + "; they look like block.bell.use");
		float v = Float.parseFloat(volume.trim()), p = Float.parseFloat(pitch.trim());
		if (!(v > 0 && v <= 10)) throw new IllegalArgumentException("volume is above 0 and at most 10, not " + volume);
		if (!(p >= .5f && p <= 2)) throw new IllegalArgumentException("pitch is from 0.5 to 2, not " + pitch);
		at.getWorld().playSound(at, key, v, p);
	}

	static String soundKey(String name) {
		String key = name.trim().toLowerCase(Locale.ROOT);
		if (key.startsWith("minecraft:")) key = key.substring(10);
		if (!key.matches("[a-z0-9_.]+")) throw new IllegalArgumentException("no sound called " + name + "; they look like block.bell.use");
		return key;
	}

	/** The API answers a wrong name with silence, so look it up first. */
	private static boolean soundExists(String key) {
		try {
			return Registry.SOUNDS.get(NamespacedKey.minecraft(key)) != null;
		} catch (LinkageError | RuntimeException cannotTell) {
			return true;
		}
	}

	static void particle(Location at, String name, String count, String spread) {
		Particle particle;
		try {
			particle = Particle.valueOf(name.trim().toUpperCase(Locale.ROOT));
		} catch (IllegalArgumentException e) {
			throw new IllegalArgumentException("no particle called " + name + "; try HEART, FLAME, NOTE or CLOUD");
		}
		if (particle.getDataType() != Void.class) {
			throw new IllegalArgumentException(particle + " needs more than a name (a colour or a block), which this cannot give it");
		}
		int n = (int) Double.parseDouble(count.trim());
		if (n < 1 || n > MAX_PARTICLES) throw new IllegalArgumentException("the count is from 1 to " + MAX_PARTICLES + ", not " + count);
		double s = Double.parseDouble(spread.trim());
		if (!(s >= 0 && s <= 32)) throw new IllegalArgumentException("the spread is from 0 to 32 blocks, not " + spread);
		at.getWorld().spawnParticle(particle, at, n, s, s, s, .02);
	}
}
