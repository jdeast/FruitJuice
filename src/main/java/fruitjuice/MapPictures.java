package fruitjuice;

import org.bukkit.Bukkit;
import org.bukkit.Location;
import org.bukkit.Material;
import org.bukkit.World;
import org.bukkit.block.BlockFace;
import org.bukkit.entity.Entity;
import org.bukkit.entity.EntityType;
import org.bukkit.entity.ItemFrame;
import org.bukkit.entity.Player;
import org.bukkit.inventory.ItemStack;
import org.bukkit.inventory.meta.MapMeta;
import org.bukkit.map.MapCanvas;
import org.bukkit.map.MapPalette;
import org.bukkit.map.MapRenderer;
import org.bukkit.map.MapView;

import java.awt.Color;
import java.io.IOException;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.logging.Logger;

/**
 * Pictures on maps, hung on walls in item frames.
 *
 * The server saves a map's number but not what a plugin drew on it, so the
 * colours are kept in the plugin's own folder, one small file for each map, and
 * drawn again when the server starts.
 */
public class MapPictures {

	/** A map is this many dots wide and high. */
	public static final int SIZE = 128;
	private static final int DOTS = SIZE * SIZE;

	private final Path folder;
	private final Logger log;
	private final Map<Integer, Picture> pictures = new HashMap<Integer, Picture>();

	public MapPictures(Path folder, Logger log) {
		this.folder = folder;
		this.log = log;
	}

	/** What is on one map. Drawn once, and again only when it has changed. */
	static class Picture extends MapRenderer {
		private byte[] colours;
		private boolean drawn;

		Picture(byte[] colours) {
			super(false); // the same for every player
			this.colours = colours;
		}

		void show(byte[] newColours) {
			colours = newColours;
			drawn = false;
		}

		@Override
		@SuppressWarnings("deprecation")
		public void render(MapView map, MapCanvas canvas, Player player) {
			if (drawn) return;
			for (int i = 0; i < DOTS; i++) canvas.setPixel(i % SIZE, i / SIZE, colours[i]);
			drawn = true;
		}
	}

	/**
	 * Red, green and blue bytes for each dot, row by row from the top left, in
	 * base64, turned into the nearest colours a map can show.
	 */
	@SuppressWarnings("deprecation")
	public static byte[] colours(String base64) {
		byte[] rgb;
		try {
			rgb = Base64.getDecoder().decode(base64.trim());
		} catch (IllegalArgumentException e) {
			throw new IllegalArgumentException("the picture is not valid base64");
		}
		if (rgb.length != DOTS * 3) {
			throw new IllegalArgumentException("a picture is " + SIZE + " by " + SIZE + " dots of 3 bytes, "
					+ DOTS * 3 + " in all, not " + rgb.length);
		}
		byte[] out = new byte[DOTS];
		// Finding the nearest colour looks at the whole palette, and a drawing
		// uses few colours many times over.
		Map<Integer, Byte> known = new HashMap<Integer, Byte>();
		for (int i = 0; i < DOTS; i++) {
			int c = (rgb[3 * i] & 255) << 16 | (rgb[3 * i + 1] & 255) << 8 | rgb[3 * i + 2] & 255;
			Byte dot = known.get(c);
			if (dot == null) {
				dot = MapPalette.matchColor(new Color(c));
				known.put(c, dot);
			}
			out[i] = dot;
		}
		return out;
	}

	/** Which way a picture may face: out from the wall, or up or down. */
	public static BlockFace facing(String name) {
		try {
			BlockFace face = BlockFace.valueOf(name.trim().toUpperCase());
			switch (face) {
				case NORTH: case SOUTH: case EAST: case WEST: case UP: case DOWN: return face;
				default:
			}
		} catch (IllegalArgumentException e) {
			// answered below
		}
		throw new IllegalArgumentException("a picture faces NORTH, SOUTH, EAST, WEST, UP or DOWN, not " + name);
	}

	/**
	 * Hang a picture in the block at loc, or change the one that hangs there.
	 * The same map is used again, so a picture can be changed as often as you
	 * like without the world filling up with maps.
	 *
	 * A locked picture stays up when somebody hits it; see isLocked.
	 */
	public void hang(Location loc, BlockFace face, byte[] colours, boolean locked) {
		World world = loc.getWorld();
		ItemFrame frame = null;
		for (Entity e : world.getChunkAt(loc).getEntities()) {
			if (e.getType() == EntityType.ITEM_FRAME && e.getLocation().getBlock().equals(loc.getBlock())
					&& ((ItemFrame) e).getFacing() == face) {
				frame = (ItemFrame) e;
			}
		}
		if (frame != null) {
			Picture there = pictureIn(frame);
			if (there != null) {
				frame.setFixed(locked);
				there.show(colours);
				save(((MapMeta) frame.getItem().getItemMeta()).getMapView().getId(), colours);
				return;
			}
			if (frame.getItem().getType() != Material.AIR) {
				throw new IllegalArgumentException("something else already hangs there");
			}
		} else {
			if (!loc.getBlock().getRelative(face.getOppositeFace()).getType().isSolid()) {
				throw new IllegalArgumentException("a picture needs a solid block behind it");
			}
			if (loc.getBlock().getType().isSolid()) {
				throw new IllegalArgumentException("there is a block where the picture should hang");
			}
			frame = world.spawn(loc, ItemFrame.class);
			frame.setFacingDirection(face, true);
		}
		MapView view = Bukkit.createMap(world);
		draw(view, colours);
		save(view.getId(), colours);
		ItemStack map = new ItemStack(Material.FILLED_MAP);
		MapMeta meta = (MapMeta) map.getItemMeta();
		meta.setMapView(view);
		map.setItemMeta(meta);
		frame.setItem(map);
		frame.setFixed(locked);
	}

	/**
	 * Whether this is one of our pictures and locked. The lock is the game's own
	 * "fixed" mark on the frame, which is saved with the world. But the game lets
	 * players in creative mode break a fixed frame, and one careless click is
	 * just what this is for, so the plugin turns those hits away as well.
	 */
	public boolean isLocked(Entity entity) {
		return entity instanceof ItemFrame && ((ItemFrame) entity).isFixed() && pictureIn((ItemFrame) entity) != null;
	}

	private Picture pictureIn(ItemFrame frame) {
		if (frame.getItem().getType() != Material.FILLED_MAP) return null;
		MapView view = ((MapMeta) frame.getItem().getItemMeta()).getMapView();
		return view == null ? null : pictures.get(view.getId());
	}

	void draw(MapView view, byte[] colours) {
		for (MapRenderer old : view.getRenderers()) view.removeRenderer(old);
		Picture picture = new Picture(colours);
		view.addRenderer(picture);
		pictures.put(view.getId(), picture);
	}

	private void save(int id, byte[] colours) {
		try {
			Files.createDirectories(folder);
			Files.write(folder.resolve(id + ".map"), colours);
		} catch (IOException e) {
			log.warning("Could not save the picture on map " + id + "; it will be gone after a restart: " + e);
		}
	}

	/** Draw every saved picture again. Called when the plugin starts. */
	@SuppressWarnings("deprecation")
	public void restore() {
		if (!Files.isDirectory(folder)) return;
		int count = 0;
		try (DirectoryStream<Path> files = Files.newDirectoryStream(folder, "*.map")) {
			for (Path file : files) {
				try {
					String name = file.getFileName().toString();
					byte[] colours = Files.readAllBytes(file);
					MapView view = Bukkit.getMap(Integer.parseInt(name.substring(0, name.length() - 4)));
					if (view == null || colours.length != DOTS) {
						log.warning("No map for the saved picture " + name);
						continue;
					}
					draw(view, colours);
					count++;
				} catch (NumberFormatException | IOException e) {
					log.warning("Could not read the saved picture " + file + ": " + e);
				}
			}
		} catch (IOException e) {
			log.warning("Could not read the saved pictures: " + e);
		}
		if (count > 0) log.info("Drew " + count + " pictures again");
	}
}
