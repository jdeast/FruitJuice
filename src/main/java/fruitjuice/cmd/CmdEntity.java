package fruitjuice.cmd;

import fruitjuice.FruitJuicePlugin;
import fruitjuice.RemoteSession;
import org.bukkit.Location;
import org.bukkit.Material;
import org.bukkit.entity.Ageable;
import org.bukkit.entity.Entity;
import org.bukkit.entity.ItemFrame;
import org.bukkit.entity.LivingEntity;
import org.bukkit.entity.Player;
import org.bukkit.entity.Villager;
import org.bukkit.inventory.EntityEquipment;
import org.bukkit.inventory.EquipmentSlot;
import org.bukkit.inventory.ItemStack;
import org.bukkit.util.Vector;

import java.util.Locale;

public class CmdEntity {
	private final String preFix = "entity.";
	private RemoteSession session;
	private FruitJuicePlugin plugin;

	public CmdEntity(RemoteSession session) {
		this.session = session;

		this.plugin = session.plugin;
	}

	public void execute(String command, String[] args) {

		//get entity based on id
		Entity entity = plugin.getEntity(Integer.parseInt(args[0]));

		if (entity == null) {
			// Must return. Falling through here NPEs on entity.getLocation(), the
			// outer handler answers with a second Fail, and the client is then one
			// reply out of step for the rest of the session.
			plugin.getLogger().info("Entity [" + args[0] + "] not found.");
			session.send("Fail,No entity found with ID: " + args[0]);
			return;
		}

		// entity.getTile
		if (command.equals("getTile")) {

			session.send(session.blockLocationToRelative(entity.getLocation()));

			// entity.setTile
		} else if (command.equals("setTile")) {
			String x = args[1], y = args[2], z = args[3];
			Location loc = entity.getLocation();

			entity.teleport(session.parseRelativeBlockLocation(x, y, z, loc.getPitch(), loc.getYaw()));

			// entity.getPos
		} else if (command.equals("getPos")) {

			session.send(session.locationToRelative(entity.getLocation()));

			// entity.setPos
		} else if (command.equals("setPos")) {
			String x = args[1], y = args[2], z = args[3];
			Location loc = entity.getLocation();

			entity.teleport(session.parseRelativeLocation(x, y, z, loc.getPitch(), loc.getYaw()));

			// entity.addForce
		} else if (command.equals("addForce")) {
			double fx = Double.parseDouble(args[1]);
			double fy = Double.parseDouble(args[2]);
			double fz = Double.parseDouble(args[3]);
			entity.setVelocity(entity.getVelocity().add(new Vector(fx, fy, fz)));

			// entity.setDirection
		} else if (command.equals("setDirection")) {
			Double x = Double.parseDouble(args[1]);
			Double y = Double.parseDouble(args[2]);
			Double z = Double.parseDouble(args[3]);
			Location loc = entity.getLocation();

			loc.setDirection(new Vector(x, y, z));
			entity.teleport(loc);

			// entity.getDirection
		} else if (command.equals("getDirection")) {

			session.send(entity.getLocation().getDirection().toString());

			// entity.setRotation
		} else if (command.equals("setRotation")) {
			Float yaw = Float.parseFloat(args[1]);
			Location loc = entity.getLocation();

			loc.setYaw(yaw);
			entity.teleport(loc);

			// entity.getRotation
		} else if (command.equals("getRotation")) {

			// Wrapped to a compass bearing, the same as player.getRotation.
			// A player IS an entity, so entity.getRotation(playerId) and
			// player.getRotation() are two ways of asking one question and
			// have to give one answer. Raw here and wrapped there had them
			// reporting 271.96 and -88.04 for the same player at the same
			// instant -- the same direction, 360 apart, which is the kind of
			// disagreement that gets blamed on the caller's arithmetic.
			session.send(CmdPlayer.normalizeYaw(entity.getLocation().getYaw()));

			// entity.setPitch
		} else if (command.equals("setPitch")) {
			Float pitch = Float.parseFloat(args[1]);
			Location loc = entity.getLocation();

			loc.setPitch(pitch);
			entity.teleport(loc);

			// entity.getPitch
		} else if (command.equals("getPitch")) {
			session.send(entity.getLocation().getPitch());

			// entity.remove
		} else if (command.equals("remove")) {
			// The counterpart to world.spawnEntity, which hands back the id
			// this takes. Without it anything spawned was permanent, so a
			// script that spawned in a loop left the world full of animals and
			// the only way to tidy up was a command block or an op.
			if (entity instanceof Player) {
				// Entity.remove() is documented to do nothing on a player, so
				// without this the command would report success and silently
				// change nothing. Saying so is more use than a quiet no-op,
				// and removing a player is not what anyone means anyway.
				session.send("Fail,Cannot remove a player. Entity " + args[0] +
						" is " + ((Player) entity).getName() + ".");
				return;
			}
			int removedId = entity.getEntityId();
			entity.remove();
			// Answers rather than staying silent like the other setters. The
			// guard at the top of this method already replies when the id is
			// unknown, so a silent success would mean the client could not tell
			// "removed" from "there was nothing there" without the reply
			// counts differing between the two -- which is how a session ends
			// up one reply out of step.
			session.send(removedId);

			// entity.setName
		} else if (command.equals("setName")) {
			notAPlayer(entity);
			String name = args.length > 1 ? CmdWorld.decodeLine(args[1]) : "";
			if (name.length() > 64) throw new IllegalArgumentException("a name is at most 64 characters, got " + name.length());
			entity.setCustomName(name.isEmpty() ? null : name);
			entity.setCustomNameVisible(!name.isEmpty());

			// entity.setStay
		} else if (command.equals("setStay")) {
			// Saved with the world, and not cleared away when nobody is near.
			notAPlayer(entity);
			boolean stay = yes(args, 1);
			if (entity instanceof LivingEntity) ((LivingEntity) entity).setRemoveWhenFarAway(!stay);
			if (stay) entity.setPersistent(true);

			// entity.setStill
		} else if (command.equals("setStill")) {
			notAPlayer(entity);
			alive(entity).setAI(!yes(args, 1));

			// entity.setBaby
		} else if (command.equals("setBaby")) {
			if (!(entity instanceof Ageable)) throw new IllegalArgumentException(entity.getType() + " has no young");
			if (yes(args, 1)) ((Ageable) entity).setBaby();
			else ((Ageable) entity).setAdult();

			// entity.setProfession
		} else if (command.equals("setProfession")) {
			if (!(entity instanceof Villager)) throw new IllegalArgumentException("only a VILLAGER has a profession, not " + entity.getType());
			Villager villager = (Villager) entity;
			int level = args.length > 2 ? Integer.parseInt(args[2].trim()) : 2;
			if (level < 1 || level > 5) throw new IllegalArgumentException("a villager's level is from 1 to 5, not " + args[2]);
			villager.setProfession(Villager.Profession.valueOf(args[1].trim().toUpperCase(Locale.ROOT)));
			// One who has never traded gives the job up when no workplace is near.
			villager.setVillagerLevel(level);
			villager.setVillagerExperience(Math.max(1, villager.getVillagerExperience()));

			// entity.setItem
		} else if (command.equals("setItem")) {
			setItem(entity, args[1], CmdWorld.itemStack(args[2], args.length > 3 ? args[3] : "1"));

			// entity.getListName
		} else if (command.equals("getName")) {
			if (entity instanceof Player) {
				Player p = (Player) entity;
				//sending list name because plugin.getNamedPlayer() uses list name
				session.send(p.getPlayerListName());
			} else {
				session.send(entity.getName());
			}

		} else {
			session.plugin.getLogger().warning(preFix + command + " is not supported.");
			session.send("Fail," + preFix + command + " is not supported.");
		}

	}

	private static boolean yes(String[] args, int i) {
		return args.length <= i || !(args[i].trim().equalsIgnoreCase("false") || args[i].trim().equals("0"));
	}

	private static void notAPlayer(Entity entity) {
		if (entity instanceof Player) throw new IllegalArgumentException("that is a player, " + ((Player) entity).getName());
	}

	private static LivingEntity alive(Entity entity) {
		if (!(entity instanceof LivingEntity)) throw new IllegalArgumentException(entity.getType() + " is not alive");
		return (LivingEntity) entity;
	}

	/** Give a creature or a player something to wear or hold, or put it in an item frame. */
	private static void setItem(Entity entity, String where, ItemStack item) {
		if (entity instanceof ItemFrame) {
			((ItemFrame) entity).setItem(item);
			return;
		}
		EquipmentSlot slot;
		switch (where.trim().toUpperCase(Locale.ROOT)) {
			case "HAND": slot = EquipmentSlot.HAND; break;
			case "OFF_HAND": slot = EquipmentSlot.OFF_HAND; break;
			case "HEAD": slot = EquipmentSlot.HEAD; break;
			case "CHEST": slot = EquipmentSlot.CHEST; break;
			case "LEGS": slot = EquipmentSlot.LEGS; break;
			case "FEET": slot = EquipmentSlot.FEET; break;
			default: throw new IllegalArgumentException("an item goes on HAND, OFF_HAND, HEAD, CHEST, LEGS or FEET, not " + where);
		}
		EntityEquipment equipment = alive(entity).getEquipment();
		if (equipment == null) throw new IllegalArgumentException(entity.getType() + " cannot hold or wear anything");
		ItemStack before = equipment.getItem(slot);
		equipment.setItem(slot, item);
		// Whatever a player had there goes to their pack, or to their feet if it is full.
		if (entity instanceof Player && before != null && before.getType() != Material.AIR) {
			Player player = (Player) entity;
			for (ItemStack left : player.getInventory().addItem(before).values()) {
				player.getWorld().dropItem(player.getLocation(), left);
			}
		}
	}
}
