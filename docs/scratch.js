// FruitJuice: a Scratch 3.0 extension for Minecraft.
//
// Derived from rjm.js, the Scratch extension for Raspberry Jam Mod:
// https://github.com/arpruss/rjmscratch
//
//   MIT License. Copyright (c) 2020 arpruss (Alexander R. Pruss).
//
//   Permission is hereby granted, free of charge, to any person obtaining a
//   copy of this software and associated documentation files (the
//   "Software"), to deal in the Software without restriction, including
//   without limitation the rights to use, copy, modify, merge, publish,
//   distribute, sublicense, and/or sell copies of the Software, and to permit
//   persons to whom the Software is furnished to do so, subject to the
//   following conditions: the above copyright notice and this permission
//   notice shall be included in all copies or substantial portions of the
//   Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.
//
// Ported from Raspberry Jam Mod, a Forge mod, to FruitJuice, a Bukkit plugin,
// with arpruss's help. Modifications copyright (c) the FruitJuice
// contributors, licensed under Apache 2.0 -- see LICENSE and NOTICE.
//
// The class below is still called RJMTurtle, which is as good a record of
// where this came from as any notice.

// WHERE YOUR SERVER LIVES, REMEMBERED
//
// Every example project has a connect block with somebody's address in it, and
// that somebody is whoever wrote the example. Downloading five examples used to
// mean editing five connect blocks -- and it meant publishing a home server's
// address in a public repository, which is nobody's idea of a good time.
//
// So: a connection that works is remembered, and "connect to my Minecraft"
// uses what was remembered. Set it once and every example works.
//
// localStorage rather than a cookie: there is no server here to send a cookie
// to. It is per browser and per site, so what is saved on jdeast.github.io is
// separate from what is saved on localhost:8000 -- worth knowing if you test
// both. It can also be switched off entirely, in a private window or by a
// browser set to block site data, so every read and write is wrapped and a
// refusal just means the default.
const SERVER_KEY = "fruitjuice.server";
const DEFAULT_IP = "localhost";
const DEFAULT_PORT = "14711";

function savedServer() {
    try {
        var raw = window.localStorage.getItem(SERVER_KEY);
        if (!raw) return null;
        var v = JSON.parse(raw);
        if (!v || !v.ip) return null;
        return {ip: String(v.ip), port: String(v.port || DEFAULT_PORT)};
    } catch (e) {
        return null;
    }
}

function rememberServer(ip, port) {
    try {
        window.localStorage.setItem(SERVER_KEY,
            JSON.stringify({ip: String(ip), port: String(port)}));
        return true;
    } catch (e) {
        // Storage refused. Not worth interrupting a lesson over: the address
        // works for this session, it just will not be there tomorrow. Only the
        // block that does nothing else says so.
        return false;
    }
}

class RJMTurtle {
    constructor() {
        this.block = "1";
        this.nib = [[0,0,0]];
        this.pos = [0,0,0];
        this.penDown = true;
        this.matrix = null;
        this.TO_RADIANS = Math.PI / 180;
    }
    
    clone() {
        var t = new RJMTurtle();
        t.block = this.block;
        t.nib = this.nib;
        t.pos = this.pos;
        t.penDown = this.penDown;
        t.matrix = this.matrix;
        return t;
    }
    
    mmMultiply(a,b) {
        var c = [[0,0,0],[0,0,0],[0,0,0]];
        for (var i = 0; i < 3 ; i++) for (var j = 0; j < 3 ; j++)
          c[i][j] = a[i][0]*b[0][j] + a[i][1]*b[1][j] + a[i][2]*b[2][j];
        return c;
    };
    
    mod(n,m) {
        return ((n%m)+m)%m;
    };
    
    cosDegrees(angle) {
        if (this.mod(angle,90) == 0) {
            return [1,0,-1,0][this.mod(angle,360)/90];
        }
        else {
            return Math.cos(angle * this.TO_RADIANS);
        }
    }
    
    sinDegrees(angle) {
        if (this.mod(angle,90) == 0) {
            return [0,1,0,-1][this.mod(angle,360)/90];
        }
        else {
            return Math.sin(angle * this.TO_RADIANS);
        }
    }
    
    yawMatrix(angle) {
        var c = this.cosDegrees(angle);
        var s = this.sinDegrees(angle);
        return [[c, 0, -s],
                [0, 1, 0],
                [s, 0, c]];
    };
    
    rollMatrix(angle) {
        var c = this.cosDegrees(angle);
        var s = this.sinDegrees(angle);
        return [[c, -s, 0],
                [s,  c, 0],
                [0,  0, 1]];
    };
    
    pitchMatrix(angle) {
        var c = this.cosDegrees(angle);
        var s = this.sinDegrees(angle);
        return [[1, 0, 0],
                [0, c, s],
                [0,-s, c]];
    };
}

// -------------------------------------------------------------------------
// Block registry
//
// A block's position in this array IS its block number, as used by the numeric
// "put [b] at (x,y,z)" block and by "block id of [name]". Saved projects store
// those numbers, so this list is APPEND-ONLY: never reorder it and never remove
// an entry, or old projects silently start building with different blocks.
//
// On connect we ask the server which materials it actually supports and append
// anything new to the end. Existing numbers never move.
// -------------------------------------------------------------------------
const FRUITJUICE_BLOCKS = [
    "STONE", "GRANITE", "POLISHED_GRANITE", "DIORITE", "POLISHED_DIORITE", "ANDESITE",
    "POLISHED_ANDESITE", "DEEPSLATE", "COBBLED_DEEPSLATE", "POLISHED_DEEPSLATE", "CALCITE", "TUFF",
    "DRIPSTONE_BLOCK", "GRASS_BLOCK", "DIRT", "COARSE_DIRT", "PODZOL", "ROOTED_DIRT",
    "MUD", "CRIMSON_NYLIUM", "WARPED_NYLIUM", "COBBLESTONE", "OAK_PLANKS", "SPRUCE_PLANKS",
    "BIRCH_PLANKS", "JUNGLE_PLANKS", "ACACIA_PLANKS", "DARK_OAK_PLANKS", "MANGROVE_PLANKS", "CRIMSON_PLANKS",
    "WARPED_PLANKS", "OAK_SAPLING", "SPRUCE_SAPLING", "BIRCH_SAPLING", "JUNGLE_SAPLING", "ACACIA_SAPLING",
    "DARK_OAK_SAPLING", "MANGROVE_PROPAGULE", "SAND", "RED_SAND", "GRAVEL", "COAL_ORE",
    "DEEPSLATE_COAL_ORE", "IRON_ORE", "DEEPSLATE_IRON_ORE", "COPPER_ORE", "DEEPSLATE_COPPER_ORE", "GOLD_ORE",
    "DEEPSLATE_GOLD_ORE", "REDSTONE_ORE", "DEEPSLATE_REDSTONE_ORE", "EMERALD_ORE", "DEEPSLATE_EMERALD_ORE", "LAPIS_ORE",
    "DEEPSLATE_LAPIS_ORE", "DIAMOND_ORE", "DEEPSLATE_DIAMOND_ORE", "NETHER_GOLD_ORE", "NETHER_QUARTZ_ORE", "ANCIENT_DEBRIS",
    "COAL_BLOCK", "RAW_IRON_BLOCK", "RAW_COPPER_BLOCK", "RAW_GOLD_BLOCK", "AMETHYST_BLOCK", "IRON_BLOCK",
    "COPPER_BLOCK", "GOLD_BLOCK", "DIAMOND_BLOCK", "NETHERITE_BLOCK", "EXPOSED_COPPER", "WEATHERED_COPPER",
    "OXIDIZED_COPPER", "CUT_COPPER", "EXPOSED_CUT_COPPER", "WEATHERED_CUT_COPPER", "OXIDIZED_CUT_COPPER", "CUT_COPPER_STAIRS",
    "EXPOSED_CUT_COPPER_STAIRS", "WEATHERED_CUT_COPPER_STAIRS", "OXIDIZED_CUT_COPPER_STAIRS", "CUT_COPPER_SLAB", "EXPOSED_CUT_COPPER_SLAB", "WEATHERED_CUT_COPPER_SLAB",
    "OXIDIZED_CUT_COPPER_SLAB", "WAXED_COPPER_BLOCK", "WAXED_EXPOSED_COPPER", "WAXED_WEATHERED_COPPER", "WAXED_OXIDIZED_COPPER", "WAXED_CUT_COPPER",
    "WAXED_EXPOSED_CUT_COPPER", "WAXED_WEATHERED_CUT_COPPER", "WAXED_OXIDIZED_CUT_COPPER", "WAXED_CUT_COPPER_STAIRS", "WAXED_EXPOSED_CUT_COPPER_STAIRS", "WAXED_WEATHERED_CUT_COPPER_STAIRS",
    "WAXED_OXIDIZED_CUT_COPPER_STAIRS", "WAXED_CUT_COPPER_SLAB", "WAXED_EXPOSED_CUT_COPPER_SLAB", "WAXED_WEATHERED_CUT_COPPER_SLAB", "WAXED_OXIDIZED_CUT_COPPER_SLAB", "OAK_LOG",
    "SPRUCE_LOG", "BIRCH_LOG", "JUNGLE_LOG", "ACACIA_LOG", "DARK_OAK_LOG", "MANGROVE_LOG",
    "MANGROVE_ROOTS", "MUDDY_MANGROVE_ROOTS", "CRIMSON_STEM", "WARPED_STEM", "STRIPPED_OAK_LOG", "STRIPPED_SPRUCE_LOG",
    "STRIPPED_BIRCH_LOG", "STRIPPED_JUNGLE_LOG", "STRIPPED_ACACIA_LOG", "STRIPPED_DARK_OAK_LOG", "STRIPPED_MANGROVE_LOG", "STRIPPED_CRIMSON_STEM",
    "STRIPPED_WARPED_STEM", "STRIPPED_OAK_WOOD", "STRIPPED_SPRUCE_WOOD", "STRIPPED_BIRCH_WOOD", "STRIPPED_JUNGLE_WOOD", "STRIPPED_ACACIA_WOOD",
    "STRIPPED_DARK_OAK_WOOD", "STRIPPED_MANGROVE_WOOD", "STRIPPED_CRIMSON_HYPHAE", "STRIPPED_WARPED_HYPHAE", "OAK_WOOD", "SPRUCE_WOOD",
    "BIRCH_WOOD", "JUNGLE_WOOD", "ACACIA_WOOD", "DARK_OAK_WOOD", "MANGROVE_WOOD", "CRIMSON_HYPHAE",
    "WARPED_HYPHAE", "OAK_LEAVES", "SPRUCE_LEAVES", "BIRCH_LEAVES", "JUNGLE_LEAVES", "ACACIA_LEAVES",
    "DARK_OAK_LEAVES", "MANGROVE_LEAVES", "AZALEA_LEAVES", "FLOWERING_AZALEA_LEAVES", "SPONGE", "WET_SPONGE",
    "GLASS", "TINTED_GLASS", "LAPIS_BLOCK", "SANDSTONE", "CHISELED_SANDSTONE", "CUT_SANDSTONE",
    "COBWEB", "GRASS", "FERN", "AZALEA", "FLOWERING_AZALEA", "DEAD_BUSH",
    "SEAGRASS", "SEA_PICKLE", "WHITE_WOOL", "ORANGE_WOOL", "MAGENTA_WOOL", "LIGHT_BLUE_WOOL",
    "YELLOW_WOOL", "LIME_WOOL", "PINK_WOOL", "GRAY_WOOL", "LIGHT_GRAY_WOOL", "CYAN_WOOL",
    "PURPLE_WOOL", "BLUE_WOOL", "BROWN_WOOL", "GREEN_WOOL", "RED_WOOL", "BLACK_WOOL",
    "DANDELION", "POPPY", "BLUE_ORCHID", "ALLIUM", "AZURE_BLUET", "RED_TULIP",
    "ORANGE_TULIP", "WHITE_TULIP", "PINK_TULIP", "OXEYE_DAISY", "CORNFLOWER", "LILY_OF_THE_VALLEY",
    "WITHER_ROSE", "SPORE_BLOSSOM", "BROWN_MUSHROOM", "RED_MUSHROOM", "CRIMSON_FUNGUS", "WARPED_FUNGUS",
    "CRIMSON_ROOTS", "WARPED_ROOTS", "NETHER_SPROUTS", "WEEPING_VINES", "TWISTING_VINES", "SUGAR_CANE",
    "KELP", "MOSS_CARPET", "MOSS_BLOCK", "HANGING_ROOTS", "BIG_DRIPLEAF", "SMALL_DRIPLEAF",
    "BAMBOO", "OAK_SLAB", "SPRUCE_SLAB", "BIRCH_SLAB", "JUNGLE_SLAB", "ACACIA_SLAB",
    "DARK_OAK_SLAB", "MANGROVE_SLAB", "CRIMSON_SLAB", "WARPED_SLAB", "STONE_SLAB", "SMOOTH_STONE_SLAB",
    "SANDSTONE_SLAB", "CUT_SANDSTONE_SLAB", "COBBLESTONE_SLAB", "BRICK_SLAB", "STONE_BRICK_SLAB", "MUD_BRICK_SLAB",
    "NETHER_BRICK_SLAB", "QUARTZ_SLAB", "RED_SANDSTONE_SLAB", "CUT_RED_SANDSTONE_SLAB", "PURPUR_SLAB", "PRISMARINE_SLAB",
    "PRISMARINE_BRICK_SLAB", "DARK_PRISMARINE_SLAB", "SMOOTH_QUARTZ", "SMOOTH_RED_SANDSTONE", "SMOOTH_SANDSTONE", "SMOOTH_STONE",
    "BRICKS", "BOOKSHELF", "MOSSY_COBBLESTONE", "OBSIDIAN", "TORCH", "END_ROD",
    "CHORUS_FLOWER", "PURPUR_BLOCK", "PURPUR_PILLAR", "PURPUR_STAIRS", "CHEST", "CRAFTING_TABLE",
    "FURNACE", "LADDER", "COBBLESTONE_STAIRS", "SNOW", "ICE", "SNOW_BLOCK",
    "CACTUS", "CLAY", "JUKEBOX", "OAK_FENCE", "SPRUCE_FENCE", "BIRCH_FENCE",
    "JUNGLE_FENCE", "ACACIA_FENCE", "DARK_OAK_FENCE", "MANGROVE_FENCE", "CRIMSON_FENCE", "WARPED_FENCE",
    "PUMPKIN", "CARVED_PUMPKIN", "JACK_O_LANTERN", "NETHERRACK", "SOUL_SAND", "SOUL_SOIL",
    "BASALT", "POLISHED_BASALT", "SMOOTH_BASALT", "SOUL_TORCH", "GLOWSTONE", "STONE_BRICKS",
    "MOSSY_STONE_BRICKS", "CRACKED_STONE_BRICKS", "CHISELED_STONE_BRICKS", "PACKED_MUD", "MUD_BRICKS", "DEEPSLATE_BRICKS",
    "CRACKED_DEEPSLATE_BRICKS", "DEEPSLATE_TILES", "CRACKED_DEEPSLATE_TILES", "CHISELED_DEEPSLATE", "BROWN_MUSHROOM_BLOCK", "RED_MUSHROOM_BLOCK",
    "MUSHROOM_STEM", "IRON_BARS", "CHAIN", "GLASS_PANE", "MELON", "VINE",
    "GLOW_LICHEN", "BRICK_STAIRS", "STONE_BRICK_STAIRS", "MUD_BRICK_STAIRS", "MYCELIUM", "LILY_PAD",
    "NETHER_BRICKS", "CRACKED_NETHER_BRICKS", "CHISELED_NETHER_BRICKS", "NETHER_BRICK_FENCE", "NETHER_BRICK_STAIRS", "SCULK",
    "SCULK_VEIN", "SCULK_CATALYST", "SCULK_SHRIEKER", "ENCHANTING_TABLE", "END_STONE", "END_STONE_BRICKS",
    "DRAGON_EGG", "SANDSTONE_STAIRS", "ENDER_CHEST", "EMERALD_BLOCK", "OAK_STAIRS", "SPRUCE_STAIRS",
    "BIRCH_STAIRS", "JUNGLE_STAIRS", "ACACIA_STAIRS", "DARK_OAK_STAIRS", "MANGROVE_STAIRS", "CRIMSON_STAIRS",
    "WARPED_STAIRS", "BEACON", "COBBLESTONE_WALL", "MOSSY_COBBLESTONE_WALL", "BRICK_WALL", "PRISMARINE_WALL",
    "RED_SANDSTONE_WALL", "MOSSY_STONE_BRICK_WALL", "GRANITE_WALL", "STONE_BRICK_WALL", "MUD_BRICK_WALL", "NETHER_BRICK_WALL",
    "ANDESITE_WALL", "RED_NETHER_BRICK_WALL", "SANDSTONE_WALL", "END_STONE_BRICK_WALL", "DIORITE_WALL", "BLACKSTONE_WALL",
    "POLISHED_BLACKSTONE_WALL", "POLISHED_BLACKSTONE_BRICK_WALL", "COBBLED_DEEPSLATE_WALL", "POLISHED_DEEPSLATE_WALL", "DEEPSLATE_BRICK_WALL", "DEEPSLATE_TILE_WALL",
    "ANVIL", "CHIPPED_ANVIL", "DAMAGED_ANVIL", "CHISELED_QUARTZ_BLOCK", "QUARTZ_BLOCK", "QUARTZ_BRICKS",
    "QUARTZ_PILLAR", "QUARTZ_STAIRS", "WHITE_TERRACOTTA", "ORANGE_TERRACOTTA", "MAGENTA_TERRACOTTA", "LIGHT_BLUE_TERRACOTTA",
    "YELLOW_TERRACOTTA", "LIME_TERRACOTTA", "PINK_TERRACOTTA", "GRAY_TERRACOTTA", "LIGHT_GRAY_TERRACOTTA", "CYAN_TERRACOTTA",
    "PURPLE_TERRACOTTA", "BLUE_TERRACOTTA", "BROWN_TERRACOTTA", "GREEN_TERRACOTTA", "RED_TERRACOTTA", "BLACK_TERRACOTTA",
    "HAY_BLOCK", "WHITE_CARPET", "ORANGE_CARPET", "MAGENTA_CARPET", "LIGHT_BLUE_CARPET", "YELLOW_CARPET",
    "LIME_CARPET", "PINK_CARPET", "GRAY_CARPET", "LIGHT_GRAY_CARPET", "CYAN_CARPET", "PURPLE_CARPET",
    "BLUE_CARPET", "BROWN_CARPET", "GREEN_CARPET", "RED_CARPET", "BLACK_CARPET", "TERRACOTTA",
    "PACKED_ICE", "SUNFLOWER", "LILAC", "ROSE_BUSH", "PEONY", "TALL_GRASS",
    "LARGE_FERN", "WHITE_STAINED_GLASS", "ORANGE_STAINED_GLASS", "MAGENTA_STAINED_GLASS", "LIGHT_BLUE_STAINED_GLASS", "YELLOW_STAINED_GLASS",
    "LIME_STAINED_GLASS", "PINK_STAINED_GLASS", "GRAY_STAINED_GLASS", "LIGHT_GRAY_STAINED_GLASS", "CYAN_STAINED_GLASS", "PURPLE_STAINED_GLASS",
    "BLUE_STAINED_GLASS", "BROWN_STAINED_GLASS", "GREEN_STAINED_GLASS", "RED_STAINED_GLASS", "BLACK_STAINED_GLASS", "WHITE_STAINED_GLASS_PANE",
    "ORANGE_STAINED_GLASS_PANE", "MAGENTA_STAINED_GLASS_PANE", "LIGHT_BLUE_STAINED_GLASS_PANE", "YELLOW_STAINED_GLASS_PANE", "LIME_STAINED_GLASS_PANE", "PINK_STAINED_GLASS_PANE",
    "GRAY_STAINED_GLASS_PANE", "LIGHT_GRAY_STAINED_GLASS_PANE", "CYAN_STAINED_GLASS_PANE", "PURPLE_STAINED_GLASS_PANE", "BLUE_STAINED_GLASS_PANE", "BROWN_STAINED_GLASS_PANE",
    "GREEN_STAINED_GLASS_PANE", "RED_STAINED_GLASS_PANE", "BLACK_STAINED_GLASS_PANE", "PRISMARINE", "PRISMARINE_BRICKS", "DARK_PRISMARINE",
    "PRISMARINE_STAIRS", "PRISMARINE_BRICK_STAIRS", "DARK_PRISMARINE_STAIRS", "SEA_LANTERN", "RED_SANDSTONE", "CHISELED_RED_SANDSTONE",
    "CUT_RED_SANDSTONE", "RED_SANDSTONE_STAIRS", "MAGMA_BLOCK", "NETHER_WART_BLOCK", "WARPED_WART_BLOCK", "RED_NETHER_BRICKS",
    "BONE_BLOCK", "SHULKER_BOX", "WHITE_SHULKER_BOX", "ORANGE_SHULKER_BOX", "MAGENTA_SHULKER_BOX", "LIGHT_BLUE_SHULKER_BOX",
    "YELLOW_SHULKER_BOX", "LIME_SHULKER_BOX", "PINK_SHULKER_BOX", "GRAY_SHULKER_BOX", "LIGHT_GRAY_SHULKER_BOX", "CYAN_SHULKER_BOX",
    "PURPLE_SHULKER_BOX", "BLUE_SHULKER_BOX", "BROWN_SHULKER_BOX", "GREEN_SHULKER_BOX", "RED_SHULKER_BOX", "BLACK_SHULKER_BOX",
    "WHITE_GLAZED_TERRACOTTA", "ORANGE_GLAZED_TERRACOTTA", "MAGENTA_GLAZED_TERRACOTTA", "LIGHT_BLUE_GLAZED_TERRACOTTA", "YELLOW_GLAZED_TERRACOTTA", "LIME_GLAZED_TERRACOTTA",
    "PINK_GLAZED_TERRACOTTA", "GRAY_GLAZED_TERRACOTTA", "LIGHT_GRAY_GLAZED_TERRACOTTA", "CYAN_GLAZED_TERRACOTTA", "PURPLE_GLAZED_TERRACOTTA", "BLUE_GLAZED_TERRACOTTA",
    "BROWN_GLAZED_TERRACOTTA", "GREEN_GLAZED_TERRACOTTA", "RED_GLAZED_TERRACOTTA", "BLACK_GLAZED_TERRACOTTA", "WHITE_CONCRETE", "ORANGE_CONCRETE",
    "MAGENTA_CONCRETE", "LIGHT_BLUE_CONCRETE", "YELLOW_CONCRETE", "LIME_CONCRETE", "PINK_CONCRETE", "GRAY_CONCRETE",
    "LIGHT_GRAY_CONCRETE", "CYAN_CONCRETE", "PURPLE_CONCRETE", "BLUE_CONCRETE", "BROWN_CONCRETE", "GREEN_CONCRETE",
    "RED_CONCRETE", "BLACK_CONCRETE", "WHITE_CONCRETE_POWDER", "ORANGE_CONCRETE_POWDER", "MAGENTA_CONCRETE_POWDER", "LIGHT_BLUE_CONCRETE_POWDER",
    "YELLOW_CONCRETE_POWDER", "LIME_CONCRETE_POWDER", "PINK_CONCRETE_POWDER", "GRAY_CONCRETE_POWDER", "LIGHT_GRAY_CONCRETE_POWDER", "CYAN_CONCRETE_POWDER",
    "PURPLE_CONCRETE_POWDER", "BLUE_CONCRETE_POWDER", "BROWN_CONCRETE_POWDER", "GREEN_CONCRETE_POWDER", "RED_CONCRETE_POWDER", "BLACK_CONCRETE_POWDER",
    "TURTLE_EGG", "DEAD_TUBE_CORAL_BLOCK", "DEAD_BRAIN_CORAL_BLOCK", "DEAD_BUBBLE_CORAL_BLOCK", "DEAD_FIRE_CORAL_BLOCK", "DEAD_HORN_CORAL_BLOCK",
    "TUBE_CORAL_BLOCK", "BRAIN_CORAL_BLOCK", "BUBBLE_CORAL_BLOCK", "FIRE_CORAL_BLOCK", "HORN_CORAL_BLOCK", "TUBE_CORAL",
    "BRAIN_CORAL", "BUBBLE_CORAL", "FIRE_CORAL", "HORN_CORAL", "DEAD_BRAIN_CORAL", "DEAD_BUBBLE_CORAL",
    "DEAD_FIRE_CORAL", "DEAD_HORN_CORAL", "DEAD_TUBE_CORAL", "TUBE_CORAL_FAN", "BRAIN_CORAL_FAN", "BUBBLE_CORAL_FAN",
    "FIRE_CORAL_FAN", "HORN_CORAL_FAN", "DEAD_TUBE_CORAL_FAN", "DEAD_BRAIN_CORAL_FAN", "DEAD_BUBBLE_CORAL_FAN", "DEAD_FIRE_CORAL_FAN",
    "DEAD_HORN_CORAL_FAN", "BLUE_ICE", "CONDUIT", "POLISHED_GRANITE_STAIRS", "SMOOTH_RED_SANDSTONE_STAIRS", "MOSSY_STONE_BRICK_STAIRS",
    "POLISHED_DIORITE_STAIRS", "MOSSY_COBBLESTONE_STAIRS", "END_STONE_BRICK_STAIRS", "STONE_STAIRS", "SMOOTH_SANDSTONE_STAIRS", "SMOOTH_QUARTZ_STAIRS",
    "GRANITE_STAIRS", "ANDESITE_STAIRS", "RED_NETHER_BRICK_STAIRS", "POLISHED_ANDESITE_STAIRS", "DIORITE_STAIRS", "COBBLED_DEEPSLATE_STAIRS",
    "POLISHED_DEEPSLATE_STAIRS", "DEEPSLATE_BRICK_STAIRS", "DEEPSLATE_TILE_STAIRS", "POLISHED_GRANITE_SLAB", "SMOOTH_RED_SANDSTONE_SLAB", "MOSSY_STONE_BRICK_SLAB",
    "POLISHED_DIORITE_SLAB", "MOSSY_COBBLESTONE_SLAB", "END_STONE_BRICK_SLAB", "SMOOTH_SANDSTONE_SLAB", "SMOOTH_QUARTZ_SLAB", "GRANITE_SLAB",
    "ANDESITE_SLAB", "RED_NETHER_BRICK_SLAB", "POLISHED_ANDESITE_SLAB", "DIORITE_SLAB", "COBBLED_DEEPSLATE_SLAB", "POLISHED_DEEPSLATE_SLAB",
    "DEEPSLATE_BRICK_SLAB", "DEEPSLATE_TILE_SLAB", "SCAFFOLDING", "REDSTONE", "REDSTONE_TORCH", "REDSTONE_BLOCK",
    "REPEATER", "COMPARATOR", "PISTON", "STICKY_PISTON", "SLIME_BLOCK", "HONEY_BLOCK",
    "OBSERVER", "HOPPER", "DISPENSER", "DROPPER", "LECTERN", "TARGET",
    "LEVER", "LIGHTNING_ROD", "DAYLIGHT_DETECTOR", "SCULK_SENSOR", "TRIPWIRE_HOOK", "TRAPPED_CHEST",
    "TNT", "REDSTONE_LAMP", "NOTE_BLOCK", "STONE_BUTTON", "POLISHED_BLACKSTONE_BUTTON", "OAK_BUTTON",
    "SPRUCE_BUTTON", "BIRCH_BUTTON", "JUNGLE_BUTTON", "ACACIA_BUTTON", "DARK_OAK_BUTTON", "MANGROVE_BUTTON",
    "CRIMSON_BUTTON", "WARPED_BUTTON", "STONE_PRESSURE_PLATE", "POLISHED_BLACKSTONE_PRESSURE_PLATE", "LIGHT_WEIGHTED_PRESSURE_PLATE", "HEAVY_WEIGHTED_PRESSURE_PLATE",
    "OAK_PRESSURE_PLATE", "SPRUCE_PRESSURE_PLATE", "BIRCH_PRESSURE_PLATE", "JUNGLE_PRESSURE_PLATE", "ACACIA_PRESSURE_PLATE", "DARK_OAK_PRESSURE_PLATE",
    "MANGROVE_PRESSURE_PLATE", "CRIMSON_PRESSURE_PLATE", "WARPED_PRESSURE_PLATE", "IRON_DOOR", "OAK_DOOR", "SPRUCE_DOOR",
    "BIRCH_DOOR", "JUNGLE_DOOR", "ACACIA_DOOR", "DARK_OAK_DOOR", "MANGROVE_DOOR", "CRIMSON_DOOR",
    "WARPED_DOOR", "IRON_TRAPDOOR", "OAK_TRAPDOOR", "SPRUCE_TRAPDOOR", "BIRCH_TRAPDOOR", "JUNGLE_TRAPDOOR",
    "ACACIA_TRAPDOOR", "DARK_OAK_TRAPDOOR", "MANGROVE_TRAPDOOR", "CRIMSON_TRAPDOOR", "WARPED_TRAPDOOR", "OAK_FENCE_GATE",
    "SPRUCE_FENCE_GATE", "BIRCH_FENCE_GATE", "JUNGLE_FENCE_GATE", "ACACIA_FENCE_GATE", "DARK_OAK_FENCE_GATE", "MANGROVE_FENCE_GATE",
    "CRIMSON_FENCE_GATE", "WARPED_FENCE_GATE", "POWERED_RAIL", "DETECTOR_RAIL", "RAIL", "ACTIVATOR_RAIL",
    "SADDLE", "MINECART", "CHEST_MINECART", "FURNACE_MINECART", "TNT_MINECART", "HOPPER_MINECART",
    "CARROT_ON_A_STICK", "WARPED_FUNGUS_ON_A_STICK", "ELYTRA", "OAK_BOAT", "OAK_CHEST_BOAT", "SPRUCE_BOAT",
    "SPRUCE_CHEST_BOAT", "BIRCH_BOAT", "BIRCH_CHEST_BOAT", "JUNGLE_BOAT", "JUNGLE_CHEST_BOAT", "ACACIA_BOAT",
    "ACACIA_CHEST_BOAT", "DARK_OAK_BOAT", "DARK_OAK_CHEST_BOAT", "MANGROVE_BOAT", "MANGROVE_CHEST_BOAT", "TURTLE_HELMET",
    "SCUTE", "FLINT_AND_STEEL", "APPLE", "BOW", "ARROW", "COAL",
    "CHARCOAL", "DIAMOND", "EMERALD", "LAPIS_LAZULI", "QUARTZ", "AMETHYST_SHARD",
    "RAW_IRON", "IRON_INGOT", "RAW_COPPER", "COPPER_INGOT", "RAW_GOLD", "GOLD_INGOT",
    "NETHERITE_INGOT", "NETHERITE_SCRAP", "WOODEN_SWORD", "WOODEN_SHOVEL", "WOODEN_PICKAXE", "WOODEN_AXE",
    "WOODEN_HOE", "STONE_SWORD", "STONE_SHOVEL", "STONE_PICKAXE", "STONE_AXE", "STONE_HOE",
    "GOLDEN_SWORD", "GOLDEN_SHOVEL", "GOLDEN_PICKAXE", "GOLDEN_AXE", "GOLDEN_HOE", "IRON_SWORD",
    "IRON_SHOVEL", "IRON_PICKAXE", "IRON_AXE", "IRON_HOE", "DIAMOND_SWORD", "DIAMOND_SHOVEL",
    "DIAMOND_PICKAXE", "DIAMOND_AXE", "DIAMOND_HOE", "NETHERITE_SWORD", "NETHERITE_SHOVEL", "NETHERITE_PICKAXE",
    "NETHERITE_AXE", "NETHERITE_HOE", "STICK", "BOWL", "MUSHROOM_STEW", "STRING",
    "FEATHER", "GUNPOWDER", "WHEAT_SEEDS", "WHEAT", "BREAD", "LEATHER_HELMET",
    "LEATHER_CHESTPLATE", "LEATHER_LEGGINGS", "LEATHER_BOOTS", "CHAINMAIL_HELMET", "CHAINMAIL_CHESTPLATE", "CHAINMAIL_LEGGINGS",
    "CHAINMAIL_BOOTS", "IRON_HELMET", "IRON_CHESTPLATE", "IRON_LEGGINGS", "IRON_BOOTS", "DIAMOND_HELMET",
    "DIAMOND_CHESTPLATE", "DIAMOND_LEGGINGS", "DIAMOND_BOOTS", "GOLDEN_HELMET", "GOLDEN_CHESTPLATE", "GOLDEN_LEGGINGS",
    "GOLDEN_BOOTS", "NETHERITE_HELMET", "NETHERITE_CHESTPLATE", "NETHERITE_LEGGINGS", "NETHERITE_BOOTS", "FLINT",
    "PORKCHOP", "COOKED_PORKCHOP", "PAINTING", "GOLDEN_APPLE", "ENCHANTED_GOLDEN_APPLE", "OAK_SIGN",
    "SPRUCE_SIGN", "BIRCH_SIGN", "JUNGLE_SIGN", "ACACIA_SIGN", "DARK_OAK_SIGN", "MANGROVE_SIGN",
    "CRIMSON_SIGN", "WARPED_SIGN", "BUCKET", "WATER_BUCKET", "LAVA_BUCKET", "POWDER_SNOW_BUCKET",
    "SNOWBALL", "LEATHER", "MILK_BUCKET", "PUFFERFISH_BUCKET", "SALMON_BUCKET", "COD_BUCKET",
    "TROPICAL_FISH_BUCKET", "AXOLOTL_BUCKET", "TADPOLE_BUCKET", "BRICK", "CLAY_BALL", "DRIED_KELP_BLOCK",
    "PAPER", "BOOK", "SLIME_BALL", "EGG", "COMPASS", "RECOVERY_COMPASS",
    "FISHING_ROD", "CLOCK", "SPYGLASS", "GLOWSTONE_DUST", "COD", "SALMON",
    "TROPICAL_FISH", "PUFFERFISH", "COOKED_COD", "COOKED_SALMON", "INK_SAC", "GLOW_INK_SAC",
    "COCOA_BEANS", "WHITE_DYE", "ORANGE_DYE", "MAGENTA_DYE", "LIGHT_BLUE_DYE", "YELLOW_DYE",
    "LIME_DYE", "PINK_DYE", "GRAY_DYE", "LIGHT_GRAY_DYE", "CYAN_DYE", "PURPLE_DYE",
    "BLUE_DYE", "BROWN_DYE", "GREEN_DYE", "RED_DYE", "BLACK_DYE", "BONE_MEAL",
    "BONE", "SUGAR", "CAKE", "WHITE_BED", "ORANGE_BED", "MAGENTA_BED",
    "LIGHT_BLUE_BED", "YELLOW_BED", "LIME_BED", "PINK_BED", "GRAY_BED", "LIGHT_GRAY_BED",
    "CYAN_BED", "PURPLE_BED", "BLUE_BED", "BROWN_BED", "GREEN_BED", "RED_BED",
    "BLACK_BED", "COOKIE", "FILLED_MAP", "SHEARS", "MELON_SLICE", "DRIED_KELP",
    "PUMPKIN_SEEDS", "MELON_SEEDS", "BEEF", "COOKED_BEEF", "CHICKEN", "COOKED_CHICKEN",
    "ROTTEN_FLESH", "ENDER_PEARL", "BLAZE_ROD", "GHAST_TEAR", "GOLD_NUGGET", "NETHER_WART",
    "POTION", "GLASS_BOTTLE", "SPIDER_EYE", "FERMENTED_SPIDER_EYE", "BLAZE_POWDER", "MAGMA_CREAM",
    "BREWING_STAND", "CAULDRON", "ENDER_EYE", "GLISTERING_MELON_SLICE", "EXPERIENCE_BOTTLE", "FIRE_CHARGE",
    "WRITABLE_BOOK", "WRITTEN_BOOK", "ITEM_FRAME", "GLOW_ITEM_FRAME", "FLOWER_POT", "CARROT",
    "POTATO", "BAKED_POTATO", "POISONOUS_POTATO", "MAP", "GOLDEN_CARROT", "SKELETON_SKULL",
    "WITHER_SKELETON_SKULL", "ZOMBIE_HEAD", "CREEPER_HEAD", "DRAGON_HEAD", "NETHER_STAR", "PUMPKIN_PIE",
    "FIREWORK_ROCKET", "FIREWORK_STAR", "ENCHANTED_BOOK", "NETHER_BRICK", "PRISMARINE_SHARD", "PRISMARINE_CRYSTALS",
    "RABBIT", "COOKED_RABBIT", "RABBIT_STEW", "RABBIT_FOOT", "RABBIT_HIDE", "ARMOR_STAND",
    "IRON_HORSE_ARMOR", "GOLDEN_HORSE_ARMOR", "DIAMOND_HORSE_ARMOR", "LEATHER_HORSE_ARMOR", "LEAD", "NAME_TAG",
    "MUTTON", "COOKED_MUTTON", "WHITE_BANNER", "ORANGE_BANNER", "MAGENTA_BANNER", "LIGHT_BLUE_BANNER",
    "YELLOW_BANNER", "LIME_BANNER", "PINK_BANNER", "GRAY_BANNER", "LIGHT_GRAY_BANNER", "CYAN_BANNER",
    "PURPLE_BANNER", "BLUE_BANNER", "BROWN_BANNER", "GREEN_BANNER", "RED_BANNER", "BLACK_BANNER",
    "END_CRYSTAL", "CHORUS_FRUIT", "POPPED_CHORUS_FRUIT", "BEETROOT", "BEETROOT_SEEDS", "BEETROOT_SOUP",
    "DRAGON_BREATH", "SPLASH_POTION", "SPECTRAL_ARROW", "TIPPED_ARROW", "LINGERING_POTION", "SHIELD",
    "TOTEM_OF_UNDYING", "SHULKER_SHELL", "IRON_NUGGET", "MUSIC_DISC_13", "MUSIC_DISC_CAT", "MUSIC_DISC_BLOCKS",
    "MUSIC_DISC_CHIRP", "MUSIC_DISC_FAR", "MUSIC_DISC_MALL", "MUSIC_DISC_MELLOHI", "MUSIC_DISC_STAL", "MUSIC_DISC_STRAD",
    "MUSIC_DISC_WARD", "MUSIC_DISC_11", "MUSIC_DISC_WAIT", "MUSIC_DISC_OTHERSIDE", "MUSIC_DISC_5", "MUSIC_DISC_PIGSTEP",
    "DISC_FRAGMENT_5", "TRIDENT", "PHANTOM_MEMBRANE", "NAUTILUS_SHELL", "HEART_OF_THE_SEA", "CROSSBOW",
    "SUSPICIOUS_STEW", "LOOM", "FLOWER_BANNER_PATTERN", "CREEPER_BANNER_PATTERN", "SKULL_BANNER_PATTERN", "MOJANG_BANNER_PATTERN",
    "GLOBE_BANNER_PATTERN", "PIGLIN_BANNER_PATTERN", "GOAT_HORN", "COMPOSTER", "BARREL", "SMOKER",
    "BLAST_FURNACE", "CARTOGRAPHY_TABLE", "FLETCHING_TABLE", "GRINDSTONE", "SMITHING_TABLE", "STONECUTTER",
    "BELL", "LANTERN", "SOUL_LANTERN", "SWEET_BERRIES", "GLOW_BERRIES", "CAMPFIRE",
    "SOUL_CAMPFIRE", "SHROOMLIGHT", "HONEYCOMB", "BEE_NEST", "BEEHIVE", "HONEY_BOTTLE",
    "HONEYCOMB_BLOCK", "LODESTONE", "CRYING_OBSIDIAN", "BLACKSTONE", "BLACKSTONE_SLAB", "BLACKSTONE_STAIRS",
    "GILDED_BLACKSTONE", "POLISHED_BLACKSTONE", "POLISHED_BLACKSTONE_SLAB", "POLISHED_BLACKSTONE_STAIRS", "CHISELED_POLISHED_BLACKSTONE", "POLISHED_BLACKSTONE_BRICKS",
    "POLISHED_BLACKSTONE_BRICK_SLAB", "POLISHED_BLACKSTONE_BRICK_STAIRS", "CRACKED_POLISHED_BLACKSTONE_BRICKS", "RESPAWN_ANCHOR", "CANDLE", "WHITE_CANDLE",
    "ORANGE_CANDLE", "MAGENTA_CANDLE", "LIGHT_BLUE_CANDLE", "YELLOW_CANDLE", "LIME_CANDLE", "PINK_CANDLE",
    "GRAY_CANDLE", "LIGHT_GRAY_CANDLE", "CYAN_CANDLE", "PURPLE_CANDLE", "BLUE_CANDLE", "BROWN_CANDLE",
    "GREEN_CANDLE", "RED_CANDLE", "BLACK_CANDLE", "SMALL_AMETHYST_BUD", "MEDIUM_AMETHYST_BUD", "LARGE_AMETHYST_BUD",
    "AMETHYST_CLUSTER", "POINTED_DRIPSTONE", "OCHRE_FROGLIGHT", "VERDANT_FROGLIGHT", "PEARLESCENT_FROGLIGHT", "ECHO_SHARD",
    "BEDROCK", "BUDDING_AMETHYST", "PETRIFIED_OAK_SLAB", "CHORUS_PLANT", "SPAWNER", "FARMLAND",
    "INFESTED_STONE", "INFESTED_COBBLESTONE", "INFESTED_STONE_BRICKS", "INFESTED_MOSSY_STONE_BRICKS", "INFESTED_CRACKED_STONE_BRICKS", "INFESTED_CHISELED_STONE_BRICKS",
    "INFESTED_DEEPSLATE", "REINFORCED_DEEPSLATE", "END_PORTAL_FRAME", "COMMAND_BLOCK", "BARRIER", "LIGHT",
    "DIRT_PATH", "REPEATING_COMMAND_BLOCK", "CHAIN_COMMAND_BLOCK", "STRUCTURE_VOID", "STRUCTURE_BLOCK", "JIGSAW",
    "BUNDLE", "ALLAY_SPAWN_EGG", "AXOLOTL_SPAWN_EGG", "BAT_SPAWN_EGG", "BEE_SPAWN_EGG", "BLAZE_SPAWN_EGG",
    "CAT_SPAWN_EGG", "CAVE_SPIDER_SPAWN_EGG", "CHICKEN_SPAWN_EGG", "COD_SPAWN_EGG", "COW_SPAWN_EGG", "CREEPER_SPAWN_EGG",
    "DOLPHIN_SPAWN_EGG", "DONKEY_SPAWN_EGG", "DROWNED_SPAWN_EGG", "ELDER_GUARDIAN_SPAWN_EGG", "ENDERMAN_SPAWN_EGG", "ENDERMITE_SPAWN_EGG",
    "EVOKER_SPAWN_EGG", "FOX_SPAWN_EGG", "FROG_SPAWN_EGG", "GHAST_SPAWN_EGG", "GLOW_SQUID_SPAWN_EGG", "GOAT_SPAWN_EGG",
    "GUARDIAN_SPAWN_EGG", "HOGLIN_SPAWN_EGG", "HORSE_SPAWN_EGG", "HUSK_SPAWN_EGG", "LLAMA_SPAWN_EGG", "MAGMA_CUBE_SPAWN_EGG",
    "MOOSHROOM_SPAWN_EGG", "MULE_SPAWN_EGG", "OCELOT_SPAWN_EGG", "PANDA_SPAWN_EGG", "PARROT_SPAWN_EGG", "PHANTOM_SPAWN_EGG",
    "PIG_SPAWN_EGG", "PIGLIN_SPAWN_EGG", "PIGLIN_BRUTE_SPAWN_EGG", "PILLAGER_SPAWN_EGG", "POLAR_BEAR_SPAWN_EGG", "PUFFERFISH_SPAWN_EGG",
    "RABBIT_SPAWN_EGG", "RAVAGER_SPAWN_EGG", "SALMON_SPAWN_EGG", "SHEEP_SPAWN_EGG", "SHULKER_SPAWN_EGG", "SILVERFISH_SPAWN_EGG",
    "SKELETON_SPAWN_EGG", "SKELETON_HORSE_SPAWN_EGG", "SLIME_SPAWN_EGG", "SPIDER_SPAWN_EGG", "SQUID_SPAWN_EGG", "STRAY_SPAWN_EGG",
    "STRIDER_SPAWN_EGG", "TADPOLE_SPAWN_EGG", "TRADER_LLAMA_SPAWN_EGG", "TROPICAL_FISH_SPAWN_EGG", "TURTLE_SPAWN_EGG", "VEX_SPAWN_EGG",
    "VILLAGER_SPAWN_EGG", "VINDICATOR_SPAWN_EGG", "WANDERING_TRADER_SPAWN_EGG", "WARDEN_SPAWN_EGG", "WITCH_SPAWN_EGG", "WITHER_SKELETON_SPAWN_EGG",
    "WOLF_SPAWN_EGG", "ZOGLIN_SPAWN_EGG", "ZOMBIE_SPAWN_EGG", "ZOMBIE_HORSE_SPAWN_EGG", "ZOMBIE_VILLAGER_SPAWN_EGG", "ZOMBIFIED_PIGLIN_SPAWN_EGG",
    "PLAYER_HEAD", "COMMAND_BLOCK_MINECART", "KNOWLEDGE_BOOK", "DEBUG_STICK", "FROGSPAWN",
];

// In-game names, where they differ from title-casing the material name.
const FRUITJUICE_BLOCK_LABELS = {
    "LAPIS_ORE":"Lapis Lazuli Ore", "DEEPSLATE_LAPIS_ORE":"Deepslate Lapis Lazuli Ore",
    "COAL_BLOCK":"Block of Coal", "RAW_IRON_BLOCK":"Block of Raw Iron",
    "RAW_COPPER_BLOCK":"Block of Raw Copper", "RAW_GOLD_BLOCK":"Block of Raw Gold",
    "AMETHYST_BLOCK":"Block of Amethyst", "IRON_BLOCK":"Block of Iron",
    "COPPER_BLOCK":"Block of Copper", "GOLD_BLOCK":"Block of Gold",
    "DIAMOND_BLOCK":"Block of Diamond", "NETHERITE_BLOCK":"Block of Netherite",
    "WAXED_COPPER_BLOCK":"Waxed Block of Copper", "LAPIS_BLOCK":"Block of Lapis Lazuli",
    "LILY_OF_THE_VALLEY":"Lily of the Valley", "SMOOTH_QUARTZ":"Smooth Quartz Block",
    "JACK_O_LANTERN":"Jack o'Lantern", "VINE":"Vines",
    "EMERALD_BLOCK":"Block of Emerald", "QUARTZ_BLOCK":"Block of Quartz",
    "HAY_BLOCK":"Hay Bale", "REDSTONE":"Redstone Dust",
    "REDSTONE_BLOCK":"Block of Redstone", "REPEATER":"Redstone Repeater",
    "COMPARATOR":"Redstone Comparator", "TNT":"TNT",
    "CHEST_MINECART":"Minecart with Chest", "FURNACE_MINECART":"Minecart with Furnace",
    "TNT_MINECART":"Minecart with TNT", "HOPPER_MINECART":"Minecart with Hopper",
    "CARROT_ON_A_STICK":"Carrot on a Stick", "WARPED_FUNGUS_ON_A_STICK":"Warped Fungus on a Stick",
    "OAK_CHEST_BOAT":"Oak Boat with Chest", "SPRUCE_CHEST_BOAT":"Spruce Boat with Chest",
    "BIRCH_CHEST_BOAT":"Birch Boat with Chest", "JUNGLE_CHEST_BOAT":"Jungle Boat with Chest",
    "ACACIA_CHEST_BOAT":"Acacia Boat with Chest", "DARK_OAK_CHEST_BOAT":"Dark Oak Boat with Chest",
    "MANGROVE_CHEST_BOAT":"Mangrove Boat with Chest", "TURTLE_HELMET":"Turtle Shell",
    "FLINT_AND_STEEL":"Flint and Steel", "QUARTZ":"Nether Quartz",
    "LEATHER_HELMET":"Leather Cap", "LEATHER_CHESTPLATE":"Leather Tunic",
    "LEATHER_LEGGINGS":"Leather Pants", "PORKCHOP":"Raw Porkchop",
    "PUFFERFISH_BUCKET":"Bucket of Pufferfish", "SALMON_BUCKET":"Bucket of Salmon",
    "COD_BUCKET":"Bucket of Cod", "TROPICAL_FISH_BUCKET":"Bucket of Tropical Fish",
    "AXOLOTL_BUCKET":"Bucket of Axolotl", "TADPOLE_BUCKET":"Bucket of Tadpole",
    "SLIME_BALL":"Slimeball", "COD":"Raw Cod",
    "SALMON":"Raw Salmon", "FILLED_MAP":"Map",
    "BEEF":"Raw Beef", "COOKED_BEEF":"Steak",
    "CHICKEN":"Raw Chicken", "ENDER_EYE":"Eye of Ender",
    "EXPERIENCE_BOTTLE":"Bottle o' Enchanting", "WRITABLE_BOOK":"Book and Quill",
    "MAP":"Empty Map", "RABBIT":"Raw Rabbit",
    "RABBIT_FOOT":"Rabbit's Foot", "MUTTON":"Raw Mutton",
    "DRAGON_BREATH":"Dragon's Breath", "TOTEM_OF_UNDYING":"Totem of Undying",
    "MUSIC_DISC_13":"Music Disc", "MUSIC_DISC_CAT":"Music Disc",
    "MUSIC_DISC_BLOCKS":"Music Disc", "MUSIC_DISC_CHIRP":"Music Disc",
    "MUSIC_DISC_FAR":"Music Disc", "MUSIC_DISC_MALL":"Music Disc",
    "MUSIC_DISC_MELLOHI":"Music Disc", "MUSIC_DISC_STAL":"Music Disc",
    "MUSIC_DISC_STRAD":"Music Disc", "MUSIC_DISC_WARD":"Music Disc",
    "MUSIC_DISC_11":"Music Disc", "MUSIC_DISC_WAIT":"Music Disc",
    "MUSIC_DISC_OTHERSIDE":"Music Disc", "MUSIC_DISC_5":"Music Disc",
    "MUSIC_DISC_PIGSTEP":"Music Disc", "DISC_FRAGMENT_5":"Disc Fragment",
    "HEART_OF_THE_SEA":"Heart of the Sea", "FLOWER_BANNER_PATTERN":"Banner Pattern",
    "CREEPER_BANNER_PATTERN":"Banner Pattern", "SKULL_BANNER_PATTERN":"Banner Pattern",
    "MOJANG_BANNER_PATTERN":"Banner Pattern", "GLOBE_BANNER_PATTERN":"Banner Pattern",
    "PIGLIN_BANNER_PATTERN":"Banner Pattern", "JIGSAW":"Jigsaw Block",
    "COMMAND_BLOCK_MINECART":"Minecart with Command Block",
};

class FruitJuice {
    constructor(runtime) {
        this.clear();
        if (runtime && typeof runtime.on === "function") this.watchRuns(runtime);
    }

    // A problem is told once for as long as the program runs, and again the next
    // time. It used to be once until the page was reloaded, so whoever pressed
    // the flag again without having fixed it saw nothing happen and no reason.
    watchRuns(runtime) {
        var flag = false;
        // Scratch says a run has started after its first step, so what was told a
        // moment ago belongs to it. Anything older was a late answer to the last.
        runtime.on("PROJECT_RUN_START", () => {
            for (var about of Object.keys(this._warned || {})) {
                if (Date.now() - this._warned[about] > 1000) delete this._warned[about];
            }
        });
        runtime.on("PROJECT_START", () => { this._warned = {}; flag = true; });
        runtime.on("PROJECT_STOP_ALL", () => { flag = false; });
        runtime.on("PROJECT_RUN_STOP", () => {
            this._warned = {};
            if (flag && this.savedBlocks != null && this.savedBlocks.size > 0) {
                this.blockProblem("Drawing is still suspended, so nothing drawn since then has been " +
                    "built (blocks waiting: " + this.savedBlocks.size + "). Use the resume drawing block to build them.",
                    "suspended");
            }
            flag = false;
        });
    }
    
    clear() {
        this.socket = null;
        this.hits = [];
        this.chats = [];
        this.lastChat = null;
        this.chestTurn = Promise.resolve();
        this.turtle = new RJMTurtle();
        this.turtleHistory = [];
        this.savedBlocks = null;
    }
    
    getInfo() {

// jQuery doesn't work?
//	.getJSON("https://lweb.cfa.harvard.edu/~jeastman/block_id.json",function(items){});

// security issues
//	var request = new XMLHttpRequest();
//	request.open("GET","https://lweb.cfa.harvard.edu/~jeastman/block_id.json");
//	request.send(null);
//	items = JSON.parse(request.responseText);

        return {
            "id": "FruitJuice",
            "name": "Minecraft",
            
            "blocks": [
            // MOVING OR HIDING A BLOCK IS SAFE; RENAMING ONE IS NOT.
            //
            // A saved project remembers a block by its opcode and a dropdown by
            // its menu name, never by its place in this list. So an opcode, an
            // argument name or a menu that has ever shipped has to stay, even a
            // menu no block here names any more (circuitMenu).
            // test/scratch/saved_projects.test.js holds the list.
            //
            // Where an opcode appears more than once, Scratch draws every one of
            // them, and every saved copy, in the shape of the LAST. So every one
            // needs the arguments of the last: a "put" without a facing was
            // drawn with one anyway, and a hole where the choice should be.
            // ---- connecting
            {
		    "opcode": "setPlayer",
		    "blockType": "command",
		    "text": "select player [playerName]",
		    "arguments": {
			"playerName": {
			    "type": "string",
			    "defaultValue": "Steve"
			},
		    }
		},
            "---",
            // ---- talking
            {
		    "opcode": "chat",
                    "blockType": "command",
                    "text": "say in chat [msg]",
                    "arguments": {
			"msg": {
                            "type": "string",
                            "defaultValue": "Hello from scratch!"
			},
                    }
		},
            {
                    "opcode": "nextChat",
                    "blockType": "reporter",
                    // Shown on the stage it would be asked all the time, and take
                    // every message before a script could.
                    "disableMonitor": true,
                    "text": "next chat message",
                    "arguments": {}
            },
            {
                    "opcode": "whoSaid",
                    "blockType": "reporter",
                    "disableMonitor": true,
                    "text": "who said it",
                    "arguments": {}
            },
            {
                    "opcode": "showTitle",
                    "blockType": "command",
                    "text": "show title [title] subtitle [sub] for [stay] frames",
                    "arguments": {
                        "title": {"type": "string", "defaultValue": "Hello!"},
                        "sub": {"type": "string", "defaultValue": " "},
                        "stay": {"type": "number", "defaultValue": 60},
                    }
            },
            "---",
            // ---- the player
            {
                    "opcode": "getPlayerX",
                    "blockType": "reporter",
                    "text": "player x [mode] position",
                    "arguments": {
                        "mode": {
                            "type": "number",
                            "defaultValue": 0,
                            "menu": "modeMenu"
                        },
                    }
            },
            {
                    "opcode": "getPlayerY",
                    "blockType": "reporter",
                    "text": "player y [mode] position",
                    "arguments": {
                        "mode": {
                            "type": "number",
                            "defaultValue": 0,
                            "menu": "modeMenu"
                        },
                    }
            },
            {
                    "opcode": "getPlayerZ",
                    "blockType": "reporter",
                    "text": "player z [mode] position",
                    "arguments": {
                        "mode": {
                            "type": "number",
                            "defaultValue": 0,
                            "menu": "modeMenu"
                        },
                    }
            },
            {
                    "opcode": "getPlayerVector",
                    "blockType": "reporter",
                    "text": "player vector [mode] position",
                    "arguments": {
                        "mode": {
                            "type": "number",
                            "defaultValue": 0,
                            "menu": "modeMenu"
                        },
                    }
            },
            {
                    "opcode": "getRotation",
                    "blockType": "reporter",
                    "text": "player facing",
                    "arguments": {
                    }
            },
            {
                    "opcode": "onBlock",
                    "blockType": "Boolean",
                    "text": "player on [b]",
                    "arguments": {
                        "b": {
                            "type": "string",
                            "defaultValue": "Stone (0)",
                            "menu": "blockMenu"
                        },
                    }
            },
            {
                    "opcode": "setPlayerPos",
                    "blockType": "command",
                    "text": "move player to ([x],[y],[z])",
                    "arguments": {
                        "x": {
                            "type": "number",
                            "defaultValue": 0
                        },
                        "y": {
                            "type": "number",
                            "defaultValue": 0
                        },
                        "z": {
                            "type": "number",
                            "defaultValue": 0
                        },
                    }
            },
            {
                    "opcode": "movePlayer",
                    "blockType": "command",
                    "text": "move player by ([dx],[dy],[dz])",
                    "arguments": {
                        "dx": {
                            "type": "number",
                            "defaultValue": 0
                        },
                        "dy": {
                            "type": "number",
                            "defaultValue": 0
                        },
                        "dz": {
                            "type": "number",
                            "defaultValue": 0
                        },
                    }
            },
            {
                    "opcode": "movePlayerTop",
                    "blockType": "command",
                    "text": "move player to top",
                    "arguments": {
                    }
            },
            {
                    "opcode": "pointPlayer",
                    "blockType": "command",
                    "text": "point player towards (x [x] y [y] z [z])",
                    "arguments": {
                        "x": {"type": "string", "defaultValue": "~"},
                        "y": {"type": "string", "defaultValue": "~"},
                        "z": {"type": "string", "defaultValue": "~"},
                    }
            },
            {
                    "opcode": "launchPlayer",
                    "blockType": "command",
                    "text": "launch player [way] with power [power]",
                    "arguments": {
                        "way": {"type": "string", "menu": "launchMenu", "defaultValue": "up"},
                        "power": {"type": "number", "defaultValue": 1},
                    }
            },
            {
                    "opcode": "setHealth",
                    "blockType": "command",
                    "text": "set health to [v]",
                    "arguments": {
                        "v": {"type": "number", "defaultValue": 20},
                    }
            },
            {
                    "opcode": "setFood",
                    "blockType": "command",
                    "text": "set food to [v]",
                    "arguments": {
                        "v": {"type": "number", "defaultValue": 20},
                    }
            },
            "---",
            // ---- building
            {
                    "opcode": "setBlock",
                    "blockType": "command",
                    "text": "put [b] at ([x],[y],[z]) facing [dir]",
                    "arguments": {
                        "x": {
                            "type": "number",
                            "defaultValue": "0"
                        },
                        "y": {
                            "type": "number",
                            "defaultValue": "0"
                        },
                        "z": {
                            "type": "number",
                            "defaultValue": "0"
                        },
                        "b": {
                            "type": "string",
                            "defaultValue": "Stone (0)",
                            "menu": "blockMenu"
                        },
                        "dir": {
                            "type": "string",
                            "defaultValue": "(default)",
                            "menu": "dirMenu"
                        },
                    }
            },
            {
                    "opcode": "setBlock",
                    "blockType": "command",
                    "text": "put [b] at ([x],[y],[z]) facing [dir]",
                    "arguments": {
                        "x": {
                            "type": "number",
                            "defaultValue": "0"
                        },
                        "y": {
                            "type": "number",
                            "defaultValue": "0"
                        },
                        "z": {
                            "type": "number",
                            "defaultValue": "0"
                        },
                        "b": {
                            "type": "string",
                            "defaultValue": "Stone",
                            "menu": "commonMenu"
                        },
                        "dir": {
                            "type": "string",
                            "defaultValue": "(default)",
                            "menu": "dirMenu"
                        },
                    }
            },
            {
                    "opcode": "fillFacing",
                    "blockType": "command",
                    "text": "fill from (x [x1] y [y1] z [z1]) to (x [x2] y [y2] z [z2]) with [b] facing [dir]",
                    "arguments": {
                        "x1": {"type": "string", "defaultValue": "~"},
                        "y1": {"type": "string", "defaultValue": "~"},
                        "z1": {"type": "string", "defaultValue": "~"},
                        "x2": {"type": "string", "defaultValue": "~"},
                        "y2": {"type": "string", "defaultValue": "~"},
                        "z2": {"type": "string", "defaultValue": "~"},
                        "b": {"type": "string", "menu": "blockMenu", "defaultValue": "Stone"},
                        "dir": {"type": "string", "menu": "dirMenu", "defaultValue": "(default)"},
                    }
            },
            // Without a facing, for the projects that have it. One more argument would
            // leave a hole in every saved copy.
            {
                    "opcode": "fill",
                    "blockType": "command",
                    "hideFromPalette": true,
                    "text": "fill from (x [x1] y [y1] z [z1]) to (x [x2] y [y2] z [z2]) with [b]",
                    "arguments": {
                        "x1": {"type": "string", "defaultValue": "~"},
                        "y1": {"type": "string", "defaultValue": "~"},
                        "z1": {"type": "string", "defaultValue": "~"},
                        "x2": {"type": "string", "defaultValue": "~"},
                        "y2": {"type": "string", "defaultValue": "~"},
                        "z2": {"type": "string", "defaultValue": "~"},
                        "b": {"type": "string", "menu": "blockMenu", "defaultValue": "Stone"},
                    }
            },
            {
                    "opcode": "putItem",
                    "blockType": "command",
                    "text": "put [n] [item] in chest at (x [x] y [y] z [z])",
                    "arguments": {
                        "n": {"type": "number", "defaultValue": 1},
                        "item": {"type": "string", "defaultValue": "diamond"},
                        "x": {"type": "string", "defaultValue": "~1"},
                        "y": {"type": "string", "defaultValue": "~"},
                        "z": {"type": "string", "defaultValue": "~"},
                    }
            },
            {
                    "opcode": "blockByName",
                    "blockType": "reporter",
                    "text": "block named [name]",
                    "arguments": {
			// Typed, NOT a dropdown. Every other block argument is a menu,
			// which is friendly until you want the one block the menu does
			// not list, or you want to work the name out while the project
			// runs -- from "ask and wait", or by joining a colour onto
			// "_wool". Those all work anywhere a block is expected, because
			// blockMenu accepts reporters, but a dropdown gives no hint of
			// it. This block is the hint.
			//
			// resolveBlock upper-cases and turns spaces into underscores, so
			// "pink wool" is PINK_WOOL. A number or a menu label such as
			// "Red Concrete (178)" still works too.
			"name": {
                            "type": "string",
                            "defaultValue": "pink wool"
			}
                    }
		},
            {
                    "opcode": "getBlock",
                    "blockType": "reporter",
                    "text": "block id at ([x],[y],[z])",
                    "arguments": {
                        "x": {
                            "type": "number",
                            "defaultValue": "0"
                        },
                        "y": {
                            "type": "number",
                            "defaultValue": "0"
                        },
                        "z": {
                            "type": "number",
                            "defaultValue": "0"
                        },
                    }
            },
            {
                    "opcode": "haveBlock",
                    "blockType": "Boolean",
                    "text": "have [b] at ([x],[y],[z])",
                    "arguments": {
                        "b": {
                            "type": "string",
                            "defaultValue": "Stone (0)",
                            "menu": "blockMenu"
                        },
                        "x": {
                            "type": "number",
                            "defaultValue": "0"
                        },
                        "y": {
                            "type": "number",
                            "defaultValue": "0"
                        },
                        "z": {
                            "type": "number",
                            "defaultValue": "0"
                        },
                    }
            },
            {
                    "opcode": "spawnEntity",
                    "blockType": "command",
                    "text": "spawn [entity] at ([x],[y],[z])",
                    "arguments": {
                        "entity": {
                            "type": "string",
                            "defaultValue": "120", //villager
                            "menu": "entityMenu"
                        },
                        "x": {
                            "type": "number",
                            "defaultValue": "0"
                        },
                        "y": {
                            "type": "number",
                            "defaultValue": "0"
                        },
                        "z": {
                            "type": "number",
                            "defaultValue": "0"
                        },
                    }
            },
            {
                    "opcode": "dress",
                    "blockType": "command",
                    "text": "put [item] on [where] of nearest [entity]",
                    "arguments": {
                        "item": {"type": "string", "defaultValue": "diamond helmet", "menu": "wearMenu"},
                        "where": {"type": "string", "defaultValue": "usual place", "menu": "wornMenu"},
                        "entity": {"type": "string", "defaultValue": "30", "menu": "entityMenu"}, //armor stand
                    }
            },
            {
                    "opcode": "removeNearby",
                    "blockType": "command",
                    "text": "remove [entity] within [n] blocks of me",
                    "arguments": {
                        "entity": {"type": "string", "defaultValue": "92", "menu": "entityMenu"}, //cow
                        "n": {"type": "number", "defaultValue": 20},
                    }
            },
            {
                    "opcode": "removeSpawned",
                    "blockType": "command",
                    "text": "remove everything I spawned",
                    "arguments": {}
            },
            {
                    "opcode": "explode",
                    "blockType": "command",
                    "text": "explosion at (x [x] y [y] z [z]) power [power]",
                    // Not "~": that is the player. A power 3 blast reaches 6
                    // blocks, and this corner is 7 away.
                    "arguments": {
                        "x": {"type": "string", "defaultValue": "~5"},
                        "y": {"type": "string", "defaultValue": "~"},
                        "z": {"type": "string", "defaultValue": "~5"},
                        "power": {"type": "number", "defaultValue": 3},
                    }
            },
            {
                    "opcode": "suspend",
                    "blockType": "command",
                    "text": "suspend drawing",
                    "arguments": {
                    }
            },
            {
                    "opcode": "resume",
                    "blockType": "command",
                    "text": "resume drawing",
                    "arguments": {
                    }
            },
            "---",
            // ---- the turtle
            {
                    "opcode": "moveTurtle",
                    "blockType": "command",
                    "text": "turtle [dir] [n]",
                    "arguments": {
                        "dir": {
                            "type": "number",
                            "menu": "moveMenu",
                            "defaultValue": 1
                        },
                        "n": {
                            "type": "number",
                            "defaultValue": "1"
                        },
                    }
            },
            {
                    "opcode": "leftTurtle",
                    "blockType": "command",
                    "text": "turtle turn left [n] degrees",
                    "arguments": {
                        "n": {
                            "type": "number",
                            "defaultValue": "90"
                        },
                    }
            },
            {
                    "opcode": "rightTurtle",
                    "blockType": "command",
                    "text": "turtle turn right [n] degrees",
                    "arguments": {
                        "n": {
                            "type": "number",
                            "defaultValue": "90"
                        },
                    }
            },
            {
                    "opcode": "turnTurtle",
                    "blockType": "command",
                    "text": "turtle [dir] [n] degrees",
                    "arguments": {
                        "dir": {
                            "type": "string",
                            "menu": "turnMenu",
                            "defaultValue": "pitch"
                        },
                        "n": {
                            "type": "number",
                            "defaultValue": "90"
                        },
                    }
            },
            {
                    "opcode": "pen",
                    "blockType": "command",
                    "text": "turtle pen [state]",
                    "arguments": {
                        "state": {
                            "type": "number",
                            "defaultValue": 1,
                            "menu": "penMenu"
                        }
                    }
            },
            {
                    "opcode": "turtleBlock",
                    "blockType": "command",
                    "text": "turtle pen block [b]",
                    "arguments": {
                        "b": {
                            "type": "string",
                            "defaultValue": "Stone (0)",
                            "menu": "blockMenu"
                        }
                    }
            },
            {
                    "opcode": "turtleBlock",
                    "blockType": "command",
                    "text": "turtle pen block with id [b]",
                    "arguments": {
                        "b": {
                            "type": "string",
                            "defaultValue": "Stone (0)",
                        }
                    }
            },
            {
                    "opcode": "turtleBlock",
                    "blockType": "command",
                    "text": "turtle pen block [b]",
                    "arguments": {
                        "b": {
                            "type": "string",
                            "defaultValue": "Stone",
                            "menu": "commonMenu"
                        },
                    }
            },
            {
                    "opcode": "turtleThickness",
                    "blockType": "command",
                    "text": "turtle pen thickness [n]",
                    "arguments": {
                        "n": {
                            "type": "number",
                            "defaultValue": 1,
                        }
                    }
            },
            {
                    "opcode": "setTurtlePosition",
                    "blockType": "command",
                    "text": "turtle move to ([x],[y],[z])",
                    "arguments": {
                        "x": {
                            "type": "number",
                            "defaultValue": 0
                        },
                        "y": {
                            "type": "number",
                            "defaultValue": 0
                        },
                        "z": {
                            "type": "number",
                            "defaultValue": 0
                        },
                    }
            },
            {
                    "opcode": "resetTurtleAngle",
                    "blockType": "command",
                    "text": "turtle reset to [n] degrees",
                    "arguments": {
                        "n": {
                            "type": "number",
                            "defaultValue": "0"
                        },
                    }
            },
            {
                    "opcode": "getTurtleX",
                    "blockType": "reporter",
                    "text": "Turtle x [mode] position",
                    "arguments": {
                        "mode": {
                            "type": "number",
                            "defaultValue": 0,
                            "menu": "modeMenu"
                        },
                    }
            },
            {
                    "opcode": "getTurtleY",
                    "blockType": "reporter",
                    "text": "Turtle y [mode] position",
                    "arguments": {
                        "mode": {
                            "type": "number",
                            "defaultValue": 0,
                            "menu": "modeMenu"
                        },
                    }
            },
            {
                    "opcode": "getTurtleZ",
                    "blockType": "reporter",
                    "text": "Turtle z [mode] position",
                    "arguments": {
                        "mode": {
                            "type": "number",
                            "defaultValue": 0,
                            "menu": "modeMenu"
                        },
                    }
            },
            {
                    "opcode": "getTurtleVector",
                    "blockType": "reporter",
                    "text": "Turtle vector [mode] position",
                    "arguments": {
                        "mode": {
                            "type": "number",
                            "defaultValue": 0,
                            "menu": "modeMenu"
                        },
                    }
            },
            {
                    "opcode": "saveTurtle",
                    "blockType": "command",
                    "text": "turtle save",
                    "arguments": {
                    }
            },
            {
                    "opcode": "restoreTurtle",
                    "blockType": "command",
                    "text": "turtle restore",
                    "arguments": {
                    }
            },
            "---",
            // ---- positions as one value
            {
                    "opcode": "makeVector",
                    "blockType": "reporter",
                    "text": "vector ([x],[y],[z])",
                    "arguments": {
                        "x": {
                            "type": "number",
                            "defaultValue": 0,
                        },
                        "y": {
                            "type": "number",
                            "defaultValue": 0,
                        },
                        "z": {
                            "type": "number",
                            "defaultValue": 0,
                        },
                    }
            },
            {
                    "opcode": "extractFromVector",
                    "blockType": "reporter",
                    "text": "[coordinate]-coordinate of vector [vector]",
                    "arguments": {
                        "coordinate": {
                            "type": "number",
                            "defaultValue": 0,
                            "menu": "coordinateMenu"
                        },
                        "vector": {
                            "type": "string",
                            "defaultValue": "0,0,0",
                        },
                    }
            },
            "---",
            // ---- only with a FruitJuice server
            //
            // Not in a Bedrock world. serverCategory() below shows these in a category of
            // their own, with a gap where "server" changes.
            {
                    "opcode": "connect_p",
                    "server": "connect",
                    "blockType": "command",
                    "text": "connect to Minecraft on [ip] port [port]",
                    "arguments": {
                        // A freshly dragged block comes filled in with
                        // whatever was last connected to, so even the ordinary
                        // connect block is typed once rather than once a project.
                        "ip": {
                            "type": "string",
                            "defaultValue": (savedServer() || {}).ip || DEFAULT_IP
                        },
			"port":{
                            "type": "string",
                            "defaultValue": (savedServer() || {}).port || DEFAULT_PORT
			},
                    }
		},
            {
                    "opcode": "connectSaved",
                    "server": "connect",
                    "blockType": "command",
                    "text": "connect to my Minecraft",
                    "arguments": {
                    }
		},
            {
                    "opcode": "rememberServer",
                    "server": "connect",
                    "blockType": "command",
                    "text": "remember [ip] port [port] as my Minecraft",
                    "arguments": {
                        "ip": {
                            "type": "string",
                            "defaultValue": "localhost"
                        },
                        "port": {
                            "type": "string",
                            "defaultValue": "14711"
                        },
                    }
		},
            {
                    "opcode": "myServer",
                    "server": "connect",
                    "blockType": "reporter",
                    "text": "my Minecraft address",
                    "arguments": {
                    }
		},
            {
                    "opcode": "getHit",
                    "server": "player",
                    "blockType": "reporter",
                    "text": "sword hit vector position",
                    "arguments": {
                    }
            },
            {
                    "opcode": "getHealth",
                    "server": "player",
                    "blockType": "reporter",
                    "text": "player health",
                    "arguments": {}
            },
            {
                    "opcode": "getFood",
                    "server": "player",
                    "blockType": "reporter",
                    "text": "player food",
                    "arguments": {}
            },
            {
                    "opcode": "sign",
                    "server": "building",
                    "blockType": "command",
                    "text": "sign at (x [x] y [y] z [z]) facing [dir] saying [l1] [l2] [l3] [l4]",
                    "arguments": {
                        "x": {"type": "string", "defaultValue": "~"},
                        "y": {"type": "string", "defaultValue": "~"},
                        "z": {"type": "string", "defaultValue": "~"},
                        "dir": {"type": "string", "menu": "signMenu", "defaultValue": "NORTH"},
                        "l1": {"type": "string", "defaultValue": "made in"},
                        "l2": {"type": "string", "defaultValue": "Scratch"},
                        "l3": {"type": "string", "defaultValue": " "},
                        "l4": {"type": "string", "defaultValue": " "},
                    }
            },
            {
                    "opcode": "removeEntity",
                    "server": "building",
                    "blockType": "command",
                    "text": "remove entity [id]",
                    "arguments": {
                        "id": {"type": "string", "defaultValue": "0"},
                    }
            },
            {
                    "opcode": "putBook",
                    "server": "chests",
                    "blockType": "command",
                    "text": "put book titled [title] by [author] saying [words] in chest at (x [x] y [y] z [z])",
                    "arguments": {
                        "title": {"type": "string", "defaultValue": "My Story"},
                        "author": {"type": "string", "defaultValue": "me"},
                        "words": {"type": "string", "defaultValue": "Once upon a time..."},
                        "x": {"type": "string", "defaultValue": "~1"},
                        "y": {"type": "string", "defaultValue": "~"},
                        "z": {"type": "string", "defaultValue": "~"},
                    }
            },
            {
                    "opcode": "worldList",
                    "server": "worlds",
                    "blockType": "reporter",
                    "text": "list of worlds",
                    "arguments": {}
            },
            {
                    "opcode": "currentWorld",
                    "server": "worlds",
                    "blockType": "reporter",
                    "text": "current world",
                    "arguments": {}
            },
            {
                    "opcode": "switchWorld",
                    "server": "worlds",
                    "blockType": "command",
                    "text": "switch to world [name]",
                    "arguments": {
                        "name": {"type": "string", "defaultValue": "world"},
                    }
            },
            ],
        "menus": {
            moveMenu: [{text:"forward",value:1}, {text:"back",value:-1}],
            penMenu: [{text:"down",value:1}, {text:"up",value:0}],
            coordinateMenu: [{text:"x",value:0}, {text:"y",value:1}, {text:"z",value:2}],
            turnMenu: [ "yaw", "pitch", "roll" ],
            launchMenu: { acceptReporters: true, items: [ "up", "forward", "back" ] },
            wornMenu: { acceptReporters: true, items: [ "usual place", "head", "chest", "legs", "feet", "hand", "other hand" ] },
            wearMenu: { acceptReporters: true, items:
                ["diamond", "netherite", "golden", "iron", "chainmail", "leather"].reduce((all, kind) =>
                    all.concat(["helmet", "chestplate", "leggings", "boots"].map(piece => kind + " " + piece)), []).concat(
                    "turtle helmet", "carved pumpkin", "elytra", "diamond sword", "netherite sword", "golden sword",
                    "iron sword", "diamond axe", "diamond pickaxe", "bow", "crossbow", "trident", "shield", "torch",
                    {text: "nothing", value: "air"}) },
            modeMenu: [{text:"exact",value:1},{text:"block",value:0}],
            // acceptReporters, so the entity can be picked from the list
            // OR worked out -- which is what the second, numeric
            // spawnEntity block used to be for.
            entityMenu: { acceptReporters: true, items:
	    [
                {text:"XPOrb",value:2},
                {text:"ElderGuardian",value:4},
                {text:"WitherSkeleton",value:5},
                {text:"Stray",value:6},
                {text:"Egg",value:7},
                {text:"LeashKnot",value:8},
                {text:"Arrow",value:10},
                {text:"Snowball",value:11},
                {text:"ThrownPotion",value:16},
                {text:"ThrownExpBottle",value:17},
                {text:"PrimedTnt",value:20},
                {text:"FireworksRocketEntity",value:22},
                {text:"Husk",value:23},
                {text:"ZombieVillager",value:27},
                {text:"SkeletonHorse",value:28},
                {text:"ZombieHorse",value:29},
                {text:"ArmorStand",value:30},
                {text:"Donkey",value:31},
                {text:"Mule",value:32},
                {text:"EvocationFangs",value:33},
                {text:"EvocationIllager",value:34},
                {text:"Vex",value:35},
                {text:"VindicationIllager",value:36},
                {text:"MinecartCommandBlock",value:40},
                {text:"Boat",value:41},
                {text:"MinecartRideable",value:42},
                {text:"MinecartChest",value:43},
                {text:"MinecartTNT",value:45},
                {text:"MinecartHopper",value:46},
                {text:"Creeper",value:50},
                {text:"Skeleton",value:51},
                {text:"Spider",value:52},
                {text:"Zombie",value:54},
                {text:"Slime",value:55},
                {text:"Ghast",value:56},
                {text:"PigZombie",value:57},
                {text:"Enderman",value:58},
                {text:"CaveSpider",value:59},
                {text:"Silverfish",value:60},
                {text:"Blaze",value:61},
                {text:"LavaSlime",value:62},
                {text:"EnderDragon",value:63},
                {text:"WitherBoss",value:64},
                {text:"Bat",value:65},
                {text:"Witch",value:66},
                {text:"Endermite",value:67},
                {text:"Guardian",value:68},
                {text:"Shulker",value:69},
                {text:"Pig",value:90},
                {text:"Sheep",value:91},
                {text:"Cow",value:92},
                {text:"Chicken",value:93},
                {text:"Squid",value:94},
                {text:"Wolf",value:95},
                {text:"MushroomCow",value:96},
                {text:"SnowMan",value:97},
                {text:"Ozelot",value:98},
                {text:"Golem",value:99},
                {text:"Horse",value:100},
                {text:"Rabbit",value:101},
                {text:"PolarBear",value:102},
                {text:"Llama",value:103},
                {text:"Parrot",value:105},
                {text:"Villager",value:120},
                {text:"EnderCrystal",value:200},
                // A Bedrock world cannot be told to make these. Saved projects
                // name them by number, so they have to stay in this list.
                {text:"Item (FruitJuice only)",value:1},
                {text:"AreaEffectCloud (FruitJuice only)",value:3},
                {text:"Painting (FruitJuice only)",value:9},
                {text:"Fireball (FruitJuice only)",value:12},
                {text:"SmallFireball (FruitJuice only)",value:13},
                {text:"ThrownEnderpearl (FruitJuice only)",value:14},
                {text:"EyeOfEnderSignal (FruitJuice only)",value:15},
                {text:"ItemFrame (FruitJuice only)",value:18},
                {text:"WitherSkull (FruitJuice only)",value:19},
                {text:"FallingSand (FruitJuice only)",value:21},
                {text:"SpectralArrow (FruitJuice only)",value:24},
                {text:"ShulkerBullet (FruitJuice only)",value:25},
                {text:"DragonFireball (FruitJuice only)",value:26},
                {text:"IllusionIllager (FruitJuice only)",value:37},
                {text:"MinecartFurnace (FruitJuice only)",value:44},
                {text:"MinecartSpawner (FruitJuice only)",value:47},
                {text:"Giant (FruitJuice only)",value:53},
                {text:"LlamaSpit (FruitJuice only)",value:104},
            ] },
	    circuitMenu: { acceptReporters: true,
		items: [
		    {text:"Stone",value:"STONE"},
		    {text:"Redstone Wire",value:"REDSTONE_WIRE"},
		    {text:"Redstone Torch",value:"REDSTONE_TORCH"},
		    {text:"Redstone Repeater",value:"REPEATER"},
		    {text:"Redstone Comparator",value:"COMPARATOR"},
		    {text:"Piston",value:"PISTON"},
		    {text:"Lever",value:"LEVER"},
		    {text:"White Wool",value:"WHITE_WOOL"},
		    {text:"Orange Wool",value:"ORANGE_WOOL"},
		    {text:"Magenta Wool",value:"MAGENTA_WOOL"},
		    {text:"Light Blue Wool",value:"LIGHT_BLUE_WOOL"},
		    {text:"Yellow Wool",value:"YELLOW_WOOL"},
		    {text:"Lime Wool",value:"LIME_WOOL"},
		    {text:"Pink Wool",value:"PINK_WOOL"},
		    {text:"Gray Wool",value:"GRAY_WOOL"},
		    {text:"Light Gray Wool",value:"LIGHT_GRAY_WOOL"},
		    {text:"Cyan Wool",value:"CYAN_WOOL"},
		    {text:"Purple Wool",value:"PURPLE_WOOL"},
		    {text:"Blue Wool",value:"BLUE_WOOL"},
		    {text:"Brown Wool",value:"BROWN_WOOL"},
		    {text:"Green Wool",value:"GREEN_WOOL"},
		    {text:"Red Wool",value:"RED_WOOL"},
		    {text:"Black Wool",value:"BLACK_WOOL"},
		],
			 },
	    commonMenu: { acceptReporters: true,
		items: [
		    {text:"Stone",value:"STONE"},
		    {text:"Air",value:"AIR"},
		    {text:"Water",value:"WATER"},
		    {text:"Sand",value:"SAND"},
		    {text:"Block of Raw Gold",value:"RAW_GOLD_BLOCK"},
		    {text:"Block of Iron",value:"IRON_BLOCK"},
		    {text:"Block of Gold",value:"GOLD_BLOCK"},
		    {text:"Block of Diamond",value:"DIAMOND_BLOCK"},
		    {text:"Block of Netherite",value:"NETHERITE_BLOCK"},
		    {text:"White Wool",value:"WHITE_WOOL"},
		    {text:"Orange Wool",value:"ORANGE_WOOL"},
		    {text:"Magenta Wool",value:"MAGENTA_WOOL"},
		    {text:"Light Blue Wool",value:"LIGHT_BLUE_WOOL"},
		    {text:"Yellow Wool",value:"YELLOW_WOOL"},
		    {text:"Lime Wool",value:"LIME_WOOL"},
		    {text:"Pink Wool",value:"PINK_WOOL"},
		    {text:"Gray Wool",value:"GRAY_WOOL"},
		    {text:"Light Gray Wool",value:"LIGHT_GRAY_WOOL"},
		    {text:"Cyan Wool",value:"CYAN_WOOL"},
		    {text:"Purple Wool",value:"PURPLE_WOOL"},
		    {text:"Blue Wool",value:"BLUE_WOOL"},
		    {text:"Brown Wool",value:"BROWN_WOOL"},
		    {text:"Green Wool",value:"GREEN_WOOL"},
		    {text:"Red Wool",value:"RED_WOOL"},
		    {text:"Black Wool",value:"BLACK_WOOL"},
		],
			},
            dirMenu: { acceptReporters: true,
                items: [{text:"(default)",value:"(default)"},
                        {text:"north",value:"NORTH"},
                        {text:"south",value:"SOUTH"},
                        {text:"east",value:"EAST"},
                        {text:"west",value:"WEST"},
                        {text:"up",value:"UP"},
                        {text:"down",value:"DOWN"}]
            },
            // A sign can only face sideways. dirMenu offers up and down
            // as well, and BlockFace.UP throws when it reaches Bukkit's
            // Rotatable.setRotation, so the sign block gets its own menu
            // with the four compass points and nothing else on it.
            signMenu: [{text:"north",value:"NORTH"},
                       {text:"south",value:"SOUTH"},
                       {text:"east",value:"EAST"},
                       {text:"west",value:"WEST"}],
            blockMenu: { acceptReporters: true, items: "getBlockMenuItems" }
            }
        };
    };
    
    // A number, or null after saying that it is not one. The server reads what is
    // not a number as 0, and builds in the wrong place without a word. Left
    // empty it is 0, as everywhere in Scratch.
    number(v) {
        if (v === true || v === false) return Number(v);
        if (v === null || v === undefined || String(v).trim() === "") return 0;
        var n = parseFloat(v);
        if (!isNaN(n)) return n;
        this.blockProblem("'" + v + "' is not a number, so a block that needs one did nothing.");
        return null;
    }

    // Three numbers, or null after saying what is wrong with them.
    parseXYZ(x,y,z) {
        var parts = [x,y,z];
        if (typeof(x)=="string" && x.indexOf(",") >= 0) {
            parts = x.split(",");
            if (parts.length < 3) {
                this.blockProblem("'" + x + "' is not a position. A position is three numbers, as in 10,64,-5.");
                return null;
            }
            parts = parts.slice(0, 3);
        }
        var at = [];
        for (var i = 0; i < 3; i++) {
            var n = this.number(parts[i]);
            if (n === null) return null;
            at.push(n);
        }
        return at;
    }

    // Work out one or more [x,y,z] and hand them to `action` as numbers.
    //
    // "~" is where the player is and "~3" is three further along, as in
    // Minecraft's own commands. It was the default on fill, sign, explosion and
    // point player long before anything here understood it: it became NaN, the
    // server read that as 0, and a block dragged straight from the palette
    // filled at 0,0,0. A whole "x,y,z" may be given as the first one, as with
    // parseXYZ.
    //
    // Without a "~" the action runs straight away. With one it has to ask where
    // the player is first, so this returns a promise for scratch to wait on, and
    // the action gets that position as a last argument.
    withCoords(triples, action) {
        var parts = triples.map(function(t) {
            var whole = typeof(t[0]) == "string" && t[0].indexOf(",") >= 0;
            return (whole ? t[0].split(",") : t).map(function(v) { return String(v).trim(); });
        });
        var relative = parts.some(function(t) {
            return t.some(function(v) { return v.charAt(0) === "~"; });
        });
        // The numbers are looked at first, so that a wrong one is told before
        // anything is asked.
        var numbers = parts.map(t => t.length < 3 ? this.parseXYZ(t.join(",")) :
            this.parseXYZ(...t.map(function(v) { return v.charAt(0) === "~" ? v.slice(1) : v; })));
        if (numbers.indexOf(null) >= 0) return;
        if (!relative) return action.apply(this, numbers);
        return this.getPosition().then(pos => {
            // No position means no player, which has been reported already.
            if (pos.some(isNaN)) return;
            return action.apply(this, numbers.map(function(t, j) {
                return t.map(function(n, i) { return parts[j][i].charAt(0) === "~" ? pos[i] + n : n; });
            }).concat([pos]));
        });
    }

    // Turn RED_CONCRETE into "Red Concrete (178)".
    blockLabel(name) {
        var base = FRUITJUICE_BLOCK_LABELS[name];
        if (base === undefined) {
            base = name.split("_").map(function(w) {
                return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
            }).join(" ");
        }
        return base + " (" + this.blockNumber(name) + ")";
    };

    blockNumber(name) {
        if (this._blockNumbers === undefined) {
            this._blockNumbers = {};
            for (var i = 0; i < FRUITJUICE_BLOCKS.length; i++) {
                this._blockNumbers[FRUITJUICE_BLOCKS[i]] = i;
            }
        }
        var n = this._blockNumbers[name];
        return n === undefined ? -1 : n;
    };

    // Menu contents. Until a server tells us what it supports we show the whole
    // registry; afterwards we show only what that server can actually place,
    // which drops the items (knowledge book, debug stick, swords) that were
    // always in this list but never placeable.
    getBlockMenuItems() {
        var names = (this.serverBlocks && this.serverBlocks.length)
                  ? this.serverBlocks : FRUITJUICE_BLOCKS;
        var rjm = this;
        return names.map(function(n) {
            return {text: rjm.blockLabel(n), value: n};
        });
    };

    // Ask the server for its material list and fold in anything we do not have.
    // Appending only, so every existing block number keeps its meaning.
    refreshBlockTypes() {
        var rjm = this;
        // quiet: an older server answers this with a Fail and that is fine --
        // the built-in block list is the fallback, and it is not the reader's
        // problem to solve.
        return this.sendAndReceive("world.getBlockTypes()", {quiet: true}).then(function(reply) {
            if (!reply || reply.indexOf("Fail,") === 0) return;   // older server
            var names = reply.split(",").filter(function(n) {
                return n.length > 0 && n === n.toUpperCase() && n.indexOf(" ") < 0;
            });
            if (names.length < 50) return;                        // implausible
            rjm.blockNumber("");                                  // build the index
            names.forEach(function(n) {
                if (rjm._blockNumbers[n] === undefined) {
                    FRUITJUICE_BLOCKS.push(n);
                    rjm._blockNumbers[n] = FRUITJUICE_BLOCKS.length - 1;
                }
            });
            rjm.serverBlocks = names;
        }).catch(function() { /* keep the built-in list */ });
    };

    // Complain once per distinct problem: these run inside loops.
    // `about` is what makes it the same problem as before; the message, unless
    // that has something in it that is different every time.
    blockProblem(msg, about) {
        // How Java says a name was misspelled.
        msg = String(msg).replace(/No enum constant [\w.]+\.(\w+)/, "there is nothing called $1");
        msg = msg.replace(/([\w.]+) is not supported in Bedrock\./,
            "This block needs a FruitJuice server. It does not work in a Bedrock world. ($1)");
        about = about || msg;
        if (this._warned === undefined) this._warned = {};
        console.warn("FruitJuice: " + msg);
        if (!this._warned[about]) {
            this._warned[about] = Date.now();
            window.alert(msg);
            this._warned[about] = Date.now();       // it may have been open a while
        }
    };

    // Accepts a material name, a registry number, or a menu label such as
    // "Red Concrete (178)", and returns the material name.
    resolveBlock(v) {
        if (v === null || v === undefined) return v;
        var s = String(v).trim();
        var name = this.blockCalled(s);
        if (!this.canPlace(name)) {
            this.blockProblem(name === s && /^\d+$/.test(s) ? "There is no block number " + s + "." :
                // Only Bedrock has the one and not the other.
                /^[A-Z_]+_BED$/.test(name) && this.canPlace("RED_BED") && !this.canPlace("WHITE_BED") ?
                "In a Bedrock world a program can only make red beds. Choose RED_BED." :
                "This server has no block called '" + s + "'.");
        }
        return name;
    };

    blockCalled(s) {

        var n = parseInt(s, 10);
        if (!isNaN(n) && String(n) === s) {
            var byNum = FRUITJUICE_BLOCKS[n];
            return byNum === undefined ? s : byNum;
        }

        // a menu label carries its number in trailing parentheses
        var open = s.lastIndexOf("(");
        var close = s.lastIndexOf(")");
        if (open > -1 && close === s.length - 1 && close > open + 1) {
            var inner = s.slice(open + 1, close);
            var idx = parseInt(inner, 10);
            if (String(idx) === inner && FRUITJUICE_BLOCKS[idx] !== undefined) {
                return FRUITJUICE_BLOCKS[idx];
            }
        }

        // OAK_STAIRS[half=top]: only the name is in capitals.
        var states = s.indexOf("[");
        return (states < 0 ? s : s.slice(0, states)).trim().toUpperCase().split(" ").join("_") +
                   (states < 0 ? "" : s.slice(states).toLowerCase());
    };

    // False only when the server's own list says there is no such block.
    canPlace(name) {
        if (/^\d+$/.test(name)) return false;        // a number that is not in the list
        return !(this.serverBlocks && this.serverBlocks.length) ||
            this.serverBlocks.indexOf(String(name).split("[")[0]) >= 0;
    };

    // Nothing is built above or below the world, and the server does not say so.
    checkHeight(low, high) {
        if (high < -64 || low > 319) {
            this.blockProblem("That is outside the world, so nothing may have been built there. " +
                "Most worlds go from y = -64 to y = 319, and this was at y = " + (high < -64 ? high : low) + ".",
                "height");
        }
    };
    blockByName({name}){
	return this.resolveBlock(name);
    }
    
    // Is there a socket, and is it actually open?
    //
    // readyState 1 is OPEN. A socket that is still CONNECTING, or one that has
    // closed, will throw on send().
    isConnected() {
        return this.socket != null && this.socket.readyState === 1;
    };

    send(msg) {
        if (!("TextEncoder" in window)) 
            alert("Sorry, this browser does not support TextEncoder...");

        // Without this, every block that sends -- chat, put block, move player
        // -- threw a TypeError on a null socket if the green flag had not
        // connected yet, or if connecting failed. In scratch that surfaced as
        // the block quietly doing nothing.
        if (!this.isConnected()) {
            this.notConnected();
            return;
        }

        // Anything but these may move the player.
        if (!/^(world\.(get|setBlock)|player\.get|chat\.|events\.)/.test(msg)) {
            this.moves = (this.moves || 0) + 1;
            this.lastPosition = null;
        }

        // A line is a command, so a line break inside one would end it early.
        var enc = new TextEncoder(); // always utf-8
        this.socket.send(enc.encode(String(msg).replace(/[\r\n]+/g, " ")+"\n"));
    };

    notConnected() {
        this.blockProblem(this.lost ?
            "The connection to Minecraft was lost." + (this.inApp() ? " Connect Minecraft again." :
                " Press the flag to connect again, or use the connect block under FruitJuice.") :
            this.inApp() ? "Minecraft is not connected yet." :
            "Not connected to Minecraft. Use the connect block, under FruitJuice, before any other Minecraft block.");
    };

    // The Pyncraft app connects by itself.
    inApp() { return typeof document !== "undefined" && !!document.getElementById("pyncraft"); };

    // Browsers let the timers of a page that cannot be seen run once a second, and
    // Scratch does one step per tick. So with Minecraft in front of it, a program
    // that follows the player took three seconds over each block. A worker's
    // timers are left alone.
    keepSteady(runtime) {
        if (typeof document === "undefined" || typeof Worker === "undefined") return;
        var ticker = null, last = 0;
        var change = function() {
            if (!document.hidden) {
                if (ticker) ticker.terminate();
                ticker = null;
            } else if (!ticker) {
                try {
                    ticker = new Worker(URL.createObjectURL(new Blob(
                        ["setInterval(function () { postMessage(0); }, 33);"], {type: "text/javascript"})));
                } catch (e) { console.error("FruitJuice: a hidden program will be slow -- " + e); return; }
                ticker.onmessage = function() {
                    // After a hold-up they arrive all at once, and one will do.
                    if (!document.hidden || !runtime.threads.length || Date.now() - last < 16) return;
                    runtime._step();
                    last = Date.now();
                };
            }
        };
        document.addEventListener("visibilitychange", change);
        change();
    };

    // Connects before the first block that needs it, if nothing in the project
    // does: to whatever was connected to last, or this computer. So that whoever
    // plays in a Bedrock world has no use for the blocks about servers.
    connectFirst(runtime) {
        var alone = ["connect_p", "connectSaved", "rememberServer", "myServer", "makeVector", "extractFromVector", "blockByName"];
        var own = b => b.opcode === "FruitJuice_connect_p" || b.opcode === "FruitJuice_connectSaved";
        var hasOwn = () => runtime.targets.some(t => Object.values(t.blocks._blocks).some(own));
        runtime.on("PROJECT_START", () => { this.couldNotJoin = false; });
        this.getInfo().blocks.forEach(b => {
            if (!b.opcode || alone.indexOf(b.opcode) >= 0) return;
            var original = this[b.opcode];
            this[b.opcode] = function(args, util) {
                if (this.isConnected() || this.couldNotJoin || this.inApp() || hasOwn()) return original.call(this, args, util);
                this.joining = this.joining || this.connectSaved().catch(() => { this.couldNotJoin = true; })
                    .then(() => { this.joining = null; });
                return this.joining.then(() => original.call(this, args, util));
            };
        });
    };

    // Is this failure about something sent before the question that is waiting?
    //
    // Most commands that change something answer only when they fail. That
    // failure is not the answer to whatever was asked next: taking it for one
    // hands every later question the reply before its own. Most name their
    // command. These are the ones that do not.
    isStray(line) {
        if (line.indexOf("Fail,") !== 0) return false;
        if (this.pending.length === 0) return true;
        var asked = this.pending[0].sent;
        var named = /^Fail,((?:world|player|entity|chat|events)\.[\w.]+)(?::| is not)/.exec(line);
        if (named) return asked.indexOf(named[1] + "(") !== 0;
        if (/^Fail,(that fill is|No room above|explosion power)/.test(line)) return true;
        if (/^Fail,(There are no players in|\S+ is not on the server)/.test(line))
            return !/^(player\.|world\.getPlayerId)/.test(asked);
        return false;
    };

    // How long to wait for a reply before giving up on it.
    static get REPLY_TIMEOUT_MS() { return 10000; }

    // Install one message handler for the socket, and start an empty queue of
    // requests waiting for an answer.
    //
    // sendAndReceive used to reassign socket.onmessage on every call, with
    // nothing tying a reply to the request that caused it. Two overlapping
    // requests -- trivially easy in scratch with parallel scripts or a forever
    // loop -- clobbered each other: the first promise never settled, and the
    // second could be handed the first's answer. The server replies in the
    // order it was asked, so shifting one waiter per message pairs them up.
    attachSocketHandlers(socket) {
        var rjm = this;
        this.pending = [];
        this.canList = false;       // until it turns out to be FruitJuice
        // What has arrived but is not yet a whole line.
        this.rxBuffer = "";
        // Frames are read in the order they arrived; see below.
        this.rxTail = Promise.resolve();
        // Which socket the buffer belongs to. Reading a frame is asynchronous,
        // so a frame handed over just before a disconnect can finish being read
        // just after it -- and appending that to a buffer the disconnect had
        // emptied puts half a dead reply in front of the next live one.
        this.rxEpoch = (this.rxEpoch || 0) + 1;
        var epoch = this.rxEpoch;

        // A REPLY IS A LINE, NOT A FRAME.
        //
        // The server writes every answer followed by '\n'. What arrives here
        // is not those answers: websockify relays a TCP stream, and a websocket
        // frame carries whatever happened to land in one segment. So one reply
        // can arrive in eight frames, and two short replies can share one.
        //
        // Treating a frame as a reply truncates long ones silently, which is
        // the worst way to be wrong. world.getBlockTypes() is 20KB of material
        // names; the first frame held 95 of 1196, ending mid-list at
        // BLACK_STAINED_GLASS_PANE. That still looked like a plausible block
        // list -- uppercase, no spaces, well over the length check -- so it was
        // accepted whole, and every material after B was then reported as one
        // this server does not have.
        var deliver = function(text) {
            if (rjm.rxEpoch !== epoch) return;    // arrived on a socket since dropped
            rjm.rxBuffer += text;
            var nl;
            while ((nl = rjm.rxBuffer.indexOf("\n")) >= 0) {
                var line = rjm.rxBuffer.slice(0, nl);
                rjm.rxBuffer = rjm.rxBuffer.slice(nl + 1);
                if (rjm.isStray(line)) {
                    // A wall that fails says so for every block of it, each
                    // with its own coordinates. That is one problem.
                    var turned = /Could not parse data: minecraft:(\w+)\[.*(?:facing|axis)=/.exec(line);
                    rjm.blockProblem("Minecraft could not do that. " + (turned ? turned[1].split("_").join(" ") +
                        " cannot face that way. Choose (default)." : line.slice(5)),
                        line.replace(/-?\d+(\.\d+)?/g, "#"));
                    continue;
                }
                var waiter = rjm.pending.shift();
                if (waiter === undefined) continue;  // nothing asked for this
                clearTimeout(waiter.timer);
                // A waiter that already timed out still owns this reply, so it
                // is consumed and dropped rather than handed to the next one
                // in the queue -- otherwise one slow answer shifts every later
                // reply onto the wrong request.
                if (!waiter.timedOut) waiter.resolve(line);
            }
        };

        socket.onmessage = function(event) {
            // Blob.text() is async, and two frames read concurrently may
            // resolve out of order. That used to misdeliver a single reply;
            // now that frames are appended to a shared buffer it would corrupt
            // every reply after it, so the reads are chained, not raced.
            // Whatever happens, the tail must settle FULFILLED. A rejected
            // promise here is permanent: every later .then() on it is skipped,
            // so one bad frame would silence the socket for good.
            var dropped = function(e) {
                console.error("FruitJuice: dropped a frame -- " + e);
            };
            if (event.data && typeof event.data.text === "function") {
                rjm.rxTail = rjm.rxTail
                    .then(function() { return event.data.text(); })
                    .then(deliver)                   // a Blob, as browsers send
                    .catch(dropped);
            } else {
                var text = String(event.data);       // already a string
                rjm.rxTail = rjm.rxTail
                    .then(function() { deliver(text); })
                    .catch(dropped);
            }
        };

        // Closing takes a while, so an old socket may finish only after a new one
        // has taken its place. What it says then is not about the new one.
        socket.onerror = function(err) { if (rjm.socket === socket) rjm.failPending(err); };
        socket.onclose = function() {
            if (rjm.socket !== socket) return;
            rjm.lost = true;
            // The server may have restarted, and then the numbers start over: they
            // could be somebody's pets by now.
            rjm.spawned = [];
            // A program is waiting. With none, the next block to run will say it.
            if (rjm.pending && rjm.pending.some(function(w) { return !w.timedOut; })) rjm.notConnected();
            // The buffer and the epoch are retired HERE and not in
            // failPending, which onerror also calls. An error can be reported
            // on a socket that stays open and keeps working; retiring the
            // epoch then would make deliver() return early for the rest of its
            // life, so the connection would open, report success, and answer
            // nothing ever again. Only a close means the socket is really gone.
            rjm.rxBuffer = "";
            rjm.rxEpoch = (rjm.rxEpoch || 0) + 1;
            rjm.failPending(new Error("the connection to minecraft closed"));
        };
    };

    // Reject everything still waiting. Called when the socket errors or closes,
    // so blocks fail promptly instead of hanging until their timeout.
    failPending(err) {
        var waiting = this.pending || [];
        this.pending = [];
        for (var i = 0; i < waiting.length; i++) {
            clearTimeout(waiting[i].timer);
            if (!waiting[i].timedOut) waiting[i].reject(err);
        }
    };

    sendAndReceive(msg, options) {
        var rjm = this;
        // quiet: the caller handles a Fail itself and does not want it shown.
        var quiet = !!(options && options.quiet);
        return new Promise(function(resolve, reject) {
            if (!rjm.isConnected()) {
                rjm.notConnected();
                reject(new Error("not connected"));
                return;
            }
            if (rjm.pending === undefined) rjm.pending = [];

            var waiter = {resolve: resolve, reject: reject, timer: null,
                          timedOut: false, sent: msg};
            waiter.timer = setTimeout(function() {
                // Left in the queue on purpose; see the note in the handler.
                waiter.timedOut = true;
                rjm.blockProblem("Minecraft did not answer " + msg + " within " +
                                 (FruitJuice.REPLY_TIMEOUT_MS / 1000) + "s. The " +
                                 "server may be busy, or the connection may have " +
                                 "been lost.", "timeout " + msg.split("(")[0]);
                reject(new Error("timed out waiting for " + msg));
            }, FruitJuice.REPLY_TIMEOUT_MS);

            rjm.pending.push(waiter);
            rjm.send(msg);
        }).then(function (reply) {
            // A SERVER ERROR IS NOT AN ANSWER.
            //
            // The server reports every failure as a line beginning "Fail,".
            // This checked for that in exactly one place -- refreshBlockTypes
            // -- so everywhere else the error became the block's VALUE. A
            // misspelled block name made a reporter block display
            // "Fail,world.setBlock: no block called STOEN" as its answer, and
            // a command block simply did nothing. Nothing threw, nothing was
            // logged in the browser, and the only real explanation was in a
            // server console a child has no way to see.
            //
            // The reply is still returned rather than rejected: existing
            // scripts carry on exactly as they did, they just stop failing
            // silently. blockProblem shows each distinct problem once, which
            // matters because these run inside forever loops.
            if (!quiet && typeof reply === "string" && reply.indexOf("Fail,") === 0) {
                rjm.blockProblem("Minecraft could not do that. " + reply.slice(5));
            }
            return reply;
        });
    };
    
    resume() {
        if (this.savedBlocks != null) {
            for (var [key, value] of this.savedBlocks)
                this.send("world.setBlock("+key+","+value+")");
            this.savedBlocks = null;
        }
    };
    
    suspend() {
        if (this.savedBlocks == null) {
            this.savedBlocks = new Map();
        }
    }
    
    // b0 can either be in integer that is an index to the block menu
    // or a string that specifies the block ID
    // the block ID of the index may change as new blocks are added
    drawBlock(x,y,z,b0,dir) {

	var b = this.resolveBlock(b0);
	if (!this.canPlace(b)) return;              // said already
	this.checkHeight(y, y);

	// The wire format takes an optional facing after the block name, and the
	// batched path below rebuilds the very same call, so appending it here
	// covers both. Omitting it lets minecraft pick its own default.
	var value = (dir && dir !== "(default)") ? b + "," + dir : b;

        if (this.savedBlocks != null) {
            this.savedBlocks.set(""+x+","+y+","+z, value);
        }
        else {
            this.send("world.setBlock("+x+","+y+","+z+","+value+")");
        }
    };

    drawLine(x1,y1,z1,x2,y2,z2) {
        var l = this.getLine(x1,y1,z1,x2,y2,z2);
        
        for (var i=0; i<l.length ; i++) {
            this.drawBlock(l[i][0],l[i][1],l[i][2],this.turtle.block);
        }
    };
    
    turnTurtle({dir,n}) {
        n = this.number(n);
        if (n === null) return;
        if (dir=="right" || dir=="yaw") {
            this.turtle.matrix = this.turtle.mmMultiply(this.turtle.matrix, this.turtle.yawMatrix(n));    
        }
        else if (dir=="pitch") {
            this.turtle.matrix = this.turtle.mmMultiply(this.turtle.matrix, this.turtle.pitchMatrix(n));    
        }
        else { // if (dir=="roll") {
            this.turtle.matrix = this.turtle.mmMultiply(this.turtle.matrix, this.turtle.rollMatrix(n));    
        }
    };
    
    leftTurtle({n}) {
        n = this.number(n);
        if (n === null) return;
        this.turtle.matrix = this.turtle.mmMultiply(this.turtle.matrix, this.turtle.yawMatrix(-n));    
    }
    
    rightTurtle({n}) {
        n = this.number(n);
        if (n === null) return;
        this.turtle.matrix = this.turtle.mmMultiply(this.turtle.matrix, this.turtle.yawMatrix(n));
    }
    
    resetTurtleAngle({n}) {
        n = this.number(n);
        if (n === null) return;
        this.turtle.matrix = this.turtle.yawMatrix(n);
    };
    
    pen({state}) {
        this.turtle.penDown = state;
    }
    
    turtleBlock({b}) {
        this.turtle.block = b;
    }
    
    turtleBlockEasy({b}) {
        this.turtle.block = b;
    }
    
    setTurtlePosition({x,y,z}) {
        this.turtle.pos = this.parseXYZ(x,y,z) || this.turtle.pos;
    }
    
    turtleThickness({n}) {
        n = this.number(n);
        if (n === null) return;
        if (n==0) {
            this.turtle.nib = [];
        }
        else if (n==1) {
            this.turtle.nib = [[0,0,0]];
        }
        else if (n==2) {
            this.turtle.nib = [];
            for (var x=0; x<=1; x++) 
                for (var y=0; y<=1; y++) 
                    for (var z=0; z<=1; z++) 
                        this.turtle.nib.push([x,y,z]);
        }
        else {
            var r2 = n*n/4;
            var d = Math.ceil(n/2);
            this.turtle.nib = [];
            for (var x=-d; x<=d; x++) 
                for (var y=-d; y<=d; y++) 
                    for (var z=-d; z<=d; z++) 
                        if (x*x+y*y+z*z <= r2)
                            this.turtle.nib.push([x,y,z]);
        }
    }
    
    saveTurtle() {
        var t = this.turtle.clone();
        this.turtleHistory.push(t);
    }
    
    restoreTurtle() {
        if (this.turtleHistory.length > 0) {
            this.turtle = this.turtleHistory.pop();
        }
        else {
            this.blockProblem("There is no saved turtle to go back to. Use the turtle save block first, once for each turtle restore.");
        }
    }

    drawPoint(x0,y0,z0) {
        var l = this.turtle.nib.length;
        if (l == 0) {
            return;
        }
        else if (l == 1) {
            this.drawBlock(x0,y0,z0,this.turtle.block)
            return;
        }

        for (var i = 0 ; i < l ; i++) {
            var p = this.turtle.nib[i];
            var x = p[0] + x0;
            var y = p[1] + y0;
            var z = p[2] + z0;
            this.drawBlock(x,y,z,this.turtle.block)
        }
    };

    moveTurtle({dir,n}) {
        n = this.number(n);
        if (n === null) return;
        n *= dir;
        var newX = this.turtle.pos[0] + this.turtle.matrix[0][2] * n;
        var newY = this.turtle.pos[1] + this.turtle.matrix[1][2] * n;
        var newZ = this.turtle.pos[2] + this.turtle.matrix[2][2] * n;
        if (this.turtle.penDown != 0)
            this.drawLine(Math.round(this.turtle.pos[0]),Math.round(this.turtle.pos[1]),Math.round(this.turtle.pos[2]),Math.round(newX),Math.round(newY),Math.round(newZ));
        this.turtle.pos = [newX,newY,newZ];
    }; 
    
    getPosition() {
        var moves = this.moves;
        return this.sendAndReceive("player.getPos()")
            .then(pos => {
                var p = pos.split(",").map(parseFloat).slice(0, 3);
                if (moves === this.moves && !p.some(isNaN)) this.lastPosition = {pos: p, at: Date.now(), told: {}};
                return p;
            });
    };

    // For the blocks that say where the player is. A program asks for x, y and z
    // one after the other, and each was a question of its own, so the three were
    // from different moments and took three times as long. So one answer does for
    // all of them, but only once for each: asking for x again means where the
    // player is by now. Answered without a promise, Scratch goes straight on.
    whereabouts(what, answer) {
        var last = this.lastPosition;
        if (last && Date.now() - last.at < 100 && !last.told[what]) {
            last.told[what] = true;
            return answer(last.pos);
        }
        return this.positionOf(pos => {
            if (this.lastPosition) this.lastPosition.told[what] = true;
            return answer(pos);
        });
    };

    // The same for a reporter: "" when there is no player to ask about.
    positionOf(answer) {
        return this.getPosition().then(pos => pos.some(isNaN) ? "" : answer(pos));
    };

    // And for a question: "" when the answer was a failure, which has been shown.
    ask(msg) {
        return this.sendAndReceive(msg).then(reply => reply.indexOf("Fail,") === 0 ? "" : reply);
    };

    getPlayerIds() {
	return this.sendAndReceive("world.getPlayerIds()")
	    .then(players => {
		return players.split("|");
            });
    };

    spawnEntity({entity,x,y,z}) {
        var at = this.parseXYZ(x,y,z);
        if (at === null) return "";
        return this.ask("world.spawnEntity("+at+","+entity+")").then(id => {
            // Bedrock gives no number, and says -1.
            if (Number(id) > 0) this.spawned = (this.spawned || []).concat(id);
            return id;
        });
    };

    // Bedrock removes by description, and has no way to list what is there.
    // FruitJuice lists, and removes by number. => null when it is FruitJuice,
    // and false when it failed, which has been shown
    askBedrock(command) {
        if (this.canList) return Promise.resolve(null);
        return this.sendAndReceive(command, {quiet: true}).then(reply => {
            if (reply.indexOf("Fail,") !== 0) return reply;
            if (!/ is not supported/.test(reply)) {
                this.blockProblem("Minecraft could not do that. " + reply.slice(5));
                return false;
            }
            if (/in Bedrock/.test(reply)) {
                this.blockProblem("This block needs a newer version of the Pyncraft app. " +
                    "Get it at jdeast.github.io/pyncraft");
                return false;
            }
            this.canList = true;
            return null;
        });
    };

    // A hundred at a time, so that none waits too long for its answer. What is
    // gone already is a failure, and not one to mention.
    removeIds(ids) {
        if (ids.length === 0) return Promise.resolve();
        return Promise.all(ids.slice(0, 100).map(id =>
            this.sendAndReceive("entity.remove("+id+")", {quiet: true}))).then(() => this.removeIds(ids.slice(100)));
    };

    removeNearby({entity,n}) {
        var far = this.number(n);
        if (far === null) return;
        if (far < 0 || far > 50) {
            this.blockProblem("Things can be removed from 0 to 50 blocks away, and this was " + far + ".");
            return;
        }
        entity = String(entity).trim();
        if (entity === "" || /^(minecraft:)?player$/i.test(entity)) {
            this.blockProblem("Choose what to remove. It cannot be players.");
            return;
        }
        return this.positionOf(pos =>
            this.askBedrock("world.removeEntities("+pos+","+far+","+entity+")").then(done => {
                if (done !== null) return;
                var low = pos.map(v => Math.floor(v-far)), high = pos.map(v => Math.floor(v+far));
                return this.ask("world.getEntities("+low+","+high+","+entity+")").then(found =>
                    this.removeIds(found.split("|").map(e => e.split(",")).filter(e => e.length === 5 &&
                        Math.hypot(e[2]-pos[0], e[3]-pos[1], e[4]-pos[2]) <= far).map(e => e[0])));
            })).then(() => {});
    };

    dress({item,where,entity}) {
        var name = String(item).trim().toUpperCase().split(" ").join("_");
        if (name === "NOTHING") name = "AIR";
        where = String(where).trim().toUpperCase().split(" ").join("_");
        if (where === "OTHER_HAND") where = "OFF_HAND";
        var places = [where];
        if (where === "USUAL_PLACE" || where === "") {
            places = name === "AIR" ? ["HEAD", "CHEST", "LEGS", "FEET", "HAND", "OFF_HAND"] :
                /HELMET$|^CARVED_PUMPKIN$|_HEAD$|_SKULL$/.test(name) ? ["HEAD"] :
                /CHESTPLATE$|^ELYTRA$/.test(name) ? ["CHEST"] :
                /LEGGINGS$/.test(name) ? ["LEGS"] :
                /BOOTS$/.test(name) ? ["FEET"] :
                name === "SHIELD" ? ["OFF_HAND"] : ["HAND"];
        }
        entity = String(entity).trim();
        if (entity === "" || /^(minecraft:)?player$/i.test(entity)) {
            this.blockProblem("Choose what to put it on. It cannot be players.");
            return;
        }
        var far = 50;
        return this.positionOf(pos =>
            // One place after another, until one fails: the rest would as well.
            places.reduce((before, place) => before.then(done => done === null || done === false ? done :
                this.askBedrock("world.setNearestItem("+pos+","+far+","+entity+","+place+","+name+")")),
                Promise.resolve("")).then(done => {
                if (done !== null) return;
                var low = pos.map(v => Math.floor(v-far)), high = pos.map(v => Math.floor(v+far));
                return this.ask("world.getEntities("+low+","+high+","+entity+")").then(found => {
                    var away = e => Math.hypot(e[2]-pos[0], e[3]-pos[1], e[4]-pos[2]);
                    var near = found.split("|").map(e => e.split(",")).filter(e => e.length === 5 && away(e) <= far)
                        .sort((a, b) => away(a) - away(b))[0];
                    if (near === undefined) {
                        // An empty answer may be a failure, which has been shown.
                        this.blockProblem("There is nothing like that within " + far + " blocks to put it on.");
                        return;
                    }
                    places.forEach(place => this.send("entity.setItem("+near[0]+","+place+","+name+")"));
                    // Answers only if it failed, so ask something that always
                    // answers: a failure is then read, and shown, before it.
                    return this.sendAndReceive("entity.getPos("+near[0]+")", {quiet: true});
                });
            })).then(() => {});
    };

    removeSpawned() {
        return this.askBedrock("world.removeSpawned()").then(done => {
            if (done !== null) return;
            var ids = this.spawned || [];
            this.spawned = [];
            return this.removeIds(ids);
        });
    };

    movePlayer({dx,dy,dz}) {
        var by = this.parseXYZ(dx,dy,dz);
        if (by === null) return;
        return this.positionOf(pos => this.setPlayerPos({x:pos[0]+by[0],y:pos[1]+by[1],z:pos[2]+by[2]})).then(() => {});
    };

    movePlayerTop() {
        return this.positionOf(pos =>
            this.ask("world.getHeight("+Math.floor(pos[0])+","+Math.floor(pos[2])+")").then(height => {
                if (height === "" || isNaN(height)) return;
                // +1: getHeight is getHighestBlockYAt, the y of the highest
                // block that is not air. Standing at that y is standing IN
                // it. On top of it is one higher.
                this.setPlayerPos({x:pos[0], y:Number(height)+1, z:pos[2]});
            })).then(() => {});
    };

    getRotation() {
        return this.getNumber("player.getRotation()");
    };
    
    getBlock({x,y,z}) {
        var at = this.parseXYZ(x,y,z);
        if (at === null) return "";
        var pos = ""+at.map(Math.floor);
        if (this.savedBlocks != null) {
            if (this.savedBlocks.has(pos)) {
                var b = this.savedBlocks.get(pos);
                if (b.indexOf(",")<0)
                    return ""+b+",0";
                else
                    return b;
            }
        }
//        return this.sendAndReceive("world.getBlockWithData("+pos+")")
        return this.ask("world.getBlock("+pos+")")
            .then(b => {
                return b.trim();
            });
    };

    onBlock({b}) {
//        return this.getPosition().then( pos => this.sendAndReceive("world.getBlockWithData("+Math.floor(pos[0])+","+Math.floor(pos[1]-1)+","+Math.floor(pos[2])+")")
        return this.positionOf( pos => this.sendAndReceive("world.getBlock("+Math.floor(pos[0])+","+Math.floor(pos[1]-1)+","+Math.floor(pos[2])+")")
                    .then( block => block == this.resolveBlock(b) ) ).then(Boolean);
    }

    haveBlock({b,x,y,z}) {
        var at = this.parseXYZ(x,y,z);
        if (at === null) return false;
        var [x,y,z] = at.map(Math.floor);
//        return this.sendAndReceive("world.getBlockWithData("+x+","+y+","+z+")")
        return this.sendAndReceive("world.getBlock("+x+","+y+","+z+")")
            .then(block => {
                // resolveBlock, so a block number or a menu label like
                // "Red Wool (178)" compares correctly. Comparing the raw
                // argument only ever matched a bare material name, which
                // silently defeated the numeric API these blocks exist for.
                return block == this.resolveBlock(b);
            });
    };
    
    getPlayerVector({mode}) {
        return this.whereabouts("all", pos => mode != 0 ? ""+pos[0]+","+pos[1]+","+pos[2] : ""+Math.floor(pos[0])+","+Math.floor(pos[1])+","+Math.floor(pos[2]));
    };
    
    makeVector({x,y,z}) {
        return ""+x+","+y+","+z
    }
    
    getHit() {
        if (this.hits.length>0) 
            return ""+this.hits.shift().slice(0,3);
        var rjm = this;
        return this.sendAndReceive("events.block.hits()")
            .then(result => {
                // The failure has a comma in it, and used to come out as a hit
                // at NaN,NaN.
                if (result.indexOf("Fail,") === 0 || result.indexOf(",") < 0) 
                    return "";
                
                else {
                    var hits = result.split("|");
                    for(var i=0;i<hits.length;i++)
                        rjm.hits.push(hits[i].split(",").map(parseFloat));
                }
                // `this.shift` was never a thing -- the array is `hits`,
                // and reading a property off a function then calling .pop()
                // on undefined threw every time a hit arrived. Which is,
                // almost certainly, why the block above spent years commented
                // out: it did not work, so it was hidden rather than fixed.
                //
                // shift() and not pop(), to match the branch at the top: hits
                // come back oldest first and should be handed out in that
                // order, or a flurry of them plays backwards.
                return rjm.hits.length > 0 ? ""+rjm.hits.shift().slice(0,3) : "";
            });
    };

    // Each message is handed out once, oldest first, and "" means nobody has
    // said anything new. So in a forever loop, "if next chat message = castle"
    // builds one castle, not a castle every time round.
    nextChat() {
        if (this.chats.length > 0) return this.takeChat();
        return this.sendAndReceive("events.chat.posts()").then(reply => {
            if (!reply || reply.indexOf("Fail,") === 0) return "";
            // id,message|id,message -- and a message can contain a | itself,
            // so only a | with an id after it starts another.
            reply.split(/\|(?=-?\d+,)/).forEach(post => {
                var comma = post.indexOf(",");
                if (comma < 0) return;
                this.chats.push({id: post.slice(0, comma), msg: post.slice(comma + 1).trim()});
            });
            return this.chats.length > 0 ? this.takeChat() : "";
        });
    };

    takeChat() {
        this.lastChat = this.chats.shift();
        return this.lastChat.msg;
    };

    // Whoever said the message "next chat message" gave out last. The name is
    // the one "select player" takes.
    whoSaid() {
        var post = this.lastChat;
        if (post === null) return "";
        if (post.name !== undefined) return post.name;
        return this.sendAndReceive("entity.getName("+post.id+")", {quiet: true}).then(name => {
            // They may have logged off since.
            if (name.indexOf("Fail,") === 0) return "somebody";
            post.name = name;
            return name;
        });
    };

    extractFromVector({vector,coordinate}) {
        var v = String(vector).split(",");
        if (v.length <= coordinate) {
            return 0.;
        }
        else {
            return parseFloat(v[coordinate]);
        }
    };

    getPlayerX({mode}) {
        return this.whereabouts("x", pos => mode != 0 ? pos[0] : Math.floor(pos[0]));
    };

    getPlayerY({mode}) {
        return this.whereabouts("y", pos => mode != 0 ? pos[1] : Math.floor(pos[1]));
    };

    getPlayerZ({mode}) {
        return this.whereabouts("z", pos => mode != 0 ? pos[2] : Math.floor(pos[2]));
    };

    getTurtleX({mode}) {
        return mode != 0 ? this.turtle.pos[0] : Math.floor(this.turtle.pos[0]);
    };

    getTurtleY({mode}) {
        return mode != 0 ? this.turtle.pos[1] : Math.floor(this.turtle.pos[1]);
    };

    getTurtleZ({mode}) {
        return mode != 0 ? this.turtle.pos[2] : Math.floor(this.turtle.pos[2]);
    };

    getTurtleVector({mode}) {
	var pos = this.turtle.pos;
        return mode != 0 ? ""+pos[0]+","+pos[1]+","+pos[2] : ""+Math.floor(pos[0])+","+Math.floor(pos[1])+","+Math.floor(pos[2]);
    };

    // Opens a websocket, retrying a few times before giving up.
    //
    // A browser WebSocket has no connect timeout of its own. If DNS is slow to
    // answer or the SYN is dropped, onerror never fires, so the green flag just
    // spins forever with nothing in the console. The timeout below turns that
    // silent hang into a retry, and then into a message the user can act on.
    //
    // Note we always connect by name, never by a resolved address: the server's
    // certificate lists its hostname, so connecting to a raw IP fails hostname
    // verification even when the address is correct.
    // Try a single URL once.
    // Would the browser veto a ws:// connection from this page?
    //
    // scratch.js is served over https from github.io, which makes the page a
    // secure context, and the mixed content rules forbid a secure context from
    // opening a plaintext ws:// socket. The browser refuses it before a packet
    // is sent, unless the reader has explicitly allowed insecure content for
    // the site. So the plaintext fallback is not a silent downgrade -- the
    // browser is the gate, and it is shut by default.
    insecureIsBlocked() {
        return typeof window !== "undefined" &&
               window.location != null &&
               window.location.protocol === "https:";
    };

    isThisComputer(host) {
        host = String(host).trim().toLowerCase();
        return host === "localhost" || host === "[::1]" || /^127(\.\d+){3}$/.test(host);
    };

    // A server on the reader's own network, going by the address typed. Chrome
    // goes by the address it finds, so a name that leads to a private address
    // is blocked too, but a page cannot look that up.
    isOnThisNetwork(host) {
        host = String(host).trim().toLowerCase();
        return /^(10(\.\d+){3}|192\.168(\.\d+){2}|172\.(1[6-9]|2\d|3[01])(\.\d+){2}|169\.254(\.\d+){2})$/.test(host) ||
               /^\[f[cd][0-9a-f]{2}:/.test(host) || /^\[fe[89ab][0-9a-f]:/.test(host) ||
               /\.local$/.test(host);
    };

    openOneSocket_p(url, timeoutMs) {
        var rjm = this;
        return new Promise(function(resolve, reject) {
            if (rjm.socket != null)
                rjm.socket.close();
            rjm.failPending(new Error("connecting again"));

            rjm.clear();

            var startedAt = Date.now();

            // The WebSocket API deliberately gives scripts no reason for a
            // failure -- onerror carries an opaque Event, so a refused
            // connection, a bad certificate and a policy block all look
            // identical. How long it took is the one clue we get, since a
            // browser veto needs no network round trip.
            var describe = function (cause) {
                var e = new Error("could not open " + url);
                e.url = url;
                e.elapsedMs = Date.now() - startedAt;
                e.likelyBlockedByBrowser = url.indexOf("ws://") === 0 &&
                                           rjm.insecureIsBlocked() &&
                                           (e.elapsedMs < 250 ||
                                            (cause && cause.name === "SecurityError"));
                e.cause = cause;
                return e;
            };

            var socket;
            try {
                // Browsers disagree about how they refuse a blocked ws:// URL:
                // some fire onerror, some throw SecurityError from the
                // constructor. Catching here covers the second shape, which
                // otherwise skipped the labelling below and got the failure
                // blamed on the server certificate.
                socket = new WebSocket(url);
            } catch (constructorRefused) {
                reject(describe(constructorRefused));
                return;
            }
            rjm.socket = socket;

            var settled = false;
            var timer = setTimeout(function() {
                if (settled) return;
                settled = true;
                socket.onopen = null;
                socket.onerror = null;
                socket.close();
                reject(new Error("timed out after " + (timeoutMs / 1000) + "s"));
            }, timeoutMs);

            socket.onopen = function() {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                rjm.secure = url.indexOf("wss://") === 0;
                if (!rjm.secure) {
                    // Reached only when the reader has turned mixed content
                    // blocking off, or is running the page over plain http.
                    // Either way everything they build travels in the clear, so
                    // say so rather than letting it pass unremarked.
                    console.warn("FruitJuice: connected to " + url + " WITHOUT " +
                                 "encryption. Anyone on the network can read and " +
                                 "change what this page sends to minecraft.");
                }
                rjm.lost = false;
                rjm.attachSocketHandlers(socket);
                resolve();
            };
            socket.onerror = function(err) {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                reject(describe(err));
            };
        });
    };

    // Try each URL in turn, then wait and go round again.
    //
    // There used to be a second copy of this whole file, scratch_insecure.js,
    // whose only difference was ws:// in place of wss://. One line of behaviour
    // does not justify 80KB of duplicate that has to be kept in step by hand,
    // and it made the setup guide hand out two different links.
    //
    // Secure is tried first, so a properly set up server is never downgraded.
    // The insecure attempt costs almost nothing when it is not wanted: from an
    // https page the browser refuses ws:// as mixed content without waiting out
    // a timeout, and insecureIsBlocked lets us tell that apart from a genuine
    // network failure when reporting what went wrong.
    openSocket_p(urls, attempt) {
        var rjm = this;
        var ATTEMPTS = 3;
        var TIMEOUT_MS = 8000;
        attempt = attempt || 1;
        if (typeof urls === "string") urls = [urls];

        var tryFrom = function(i, lastErr) {
            if (i >= urls.length) return Promise.reject(lastErr);
            return rjm.openOneSocket_p(urls[i], TIMEOUT_MS).catch(function(err) {
                console.warn("FruitJuice: " + urls[i] + " did not connect", err);
                return tryFrom(i + 1, err);
            });
        };

        return tryFrom(0, null).catch(function(err) {
            if (attempt < ATTEMPTS) {
                var delay = 1000 * attempt;
                console.warn("FruitJuice: attempt " + attempt + " failed; retrying in " +
                             (delay / 1000) + "s");
                return new Promise(function(again) { setTimeout(again, delay); })
                    .then(function() { return rjm.openSocket_p(urls, attempt + 1); });
            }

            var msg = "Could not connect to " + rjm.ip + " on port " + rjm.port +
                      " after " + ATTEMPTS + " tries.\n\n" +
                      "Check that the server name and port are spelled correctly and " +
                      "that the server is running.";

            // Two very different problems used to share one message. Telling
            // somebody whose certificate has expired to "allow insecure
            // content" sends them to fix the wrong thing, and talking about
            // certificates to somebody whose browser blocked the attempt before
            // it left the machine is just as unhelpful.
            if (rjm.insecureIsBlocked() && rjm.isThisComputer(rjm.ip)) {
                // Neither hint below is true of localhost. A browser does allow
                // plain ws:// there, but Chrome now asks first, and somebody who
                // closed that question once is not asked again. It looks exactly
                // like a server that is not running.
                msg += "\n\nYour browser may also be blocking it. It has to allow " +
                       "this page to reach programs on your computer. Click the icon " +
                       "at the left of the address bar, open the site settings, and " +
                       "allow the permission about apps on this device (it may say " +
                       "local network). Save your project, reload the page, and try " +
                       "again.";
            } else if (rjm.insecureIsBlocked() && rjm.isOnThisNetwork(rjm.ip)) {
                // Chrome asks the same question about the reader's own network,
                // and once it is allowed, plain ws:// works there too. Other
                // browsers still want insecure content allowed. A server out on
                // the internet is never behind this permission.
                msg += "\n\nYour browser may also be blocking it. It has to allow " +
                       "this page to reach devices on your network. Click the icon " +
                       "at the left of the address bar, open the site settings, and " +
                       "allow the permission about the local network. If there is " +
                       "no such permission, allow insecure content instead. Save " +
                       "your project, reload the page, and try again.";
            } else if (err && err.likelyBlockedByBrowser) {
                msg += "\n\nThis server has no SSL certificate, and your browser " +
                       "blocked the unencrypted connection. To allow it, click the " +
                       "icon at the left of the address bar, allow insecure content " +
                       "for this page, and try again.\n\n" +
                       "Only do that for a server you trust. The connection will not " +
                       "be encrypted, so others could read or change what is sent. " +
                       "The better fix is a certificate on the server.";
            } else if (rjm.insecureIsBlocked()) {
                msg += "\n\nThe secure connection failed, which usually means the " +
                       "server's certificate is missing, expired, or was issued for " +
                       "a different name than the one typed above. Ask whoever runs " +
                       "the server to check it.";
            }

            console.error("FruitJuice: " + msg, err);
            window.alert(msg);
            throw err;
        });
    };
    connect_p({ip,port}){
        // Tablet keyboards put a space after a word, and it does not show.
        ip = String(ip).trim();
        port = String(port).trim();
        if (ip === "" || /[\s\/]|^[^\[]*:/.test(ip) || !/^\d+$/.test(port)) {
            this.blockProblem("'" + ip + "' port '" + port + "' is not a server. The first is only its name, " +
                "as in my.server.org, and the port is a number, which is usually " + DEFAULT_PORT + ".");
            return Promise.reject(new Error("not an address"));
        }
        if (this.ip !== ip || this.port !== port) this.spawned = [];   // numbers from another server
        this.ip = ip;
        this.port = port;

        var rjm = this;
        // Remembered only once it has actually worked, so a typo is not saved
        // and handed back tomorrow.
        var remember = function (result) {
            rememberServer(ip, port);
            return result;
        };
        // Secure first, then insecure. This replaces having two builds of the
        // extension and two URLs in the setup guide.
        return this.openSocket_p(["wss://"+ip+":"+port, "ws://"+ip+":"+port])
            .then(() => rjm.sendAndReceive("player.getPos()", {quiet: true})).then(reply => {
                var pos = reply.split(",").map(parseFloat);
                if (pos.length !== 3 || pos.some(isNaN)) {
                    // Building does not need a player, so this is still connected.
                    rjm.blockProblem("Connected, but nobody is in the game yet. The turtle starts where the " +
                        "player is, so join the game and then connect again.");
                    return;
                }
                rjm.turtle.pos = pos;
                return rjm.getRotation().then(turned => {
                    rjm.playerRot = turned;
                    rjm.turtle.matrix = rjm.turtle.yawMatrix(Math.floor(0.5+turned/90)*90);
                });
            }).then(result => rjm.refreshBlockTypes()).then(remember);
    };
    
    // Connect to whatever was remembered, or to localhost if nothing has
    // been. This is what the example projects use, so that an example
    // works without anybody editing somebody else's address out of it.
    connectSaved() {
        var server = savedServer() || {ip: DEFAULT_IP, port: DEFAULT_PORT};
        return this.connect_p({ip: server.ip, port: server.port});
    };
    
    rememberServer({ip,port}) {
        if (!rememberServer(String(ip).trim(), String(port).trim())) {
            this.blockProblem("This browser would not remember the address. It may be a private window.");
        }
    };
    
    myServer() {
        var server = savedServer();
        return server ? server.ip + ":" + server.port
                      : DEFAULT_IP + ":" + DEFAULT_PORT + " (nothing saved yet)";
    };
    
    chat({msg}){
        this.send("chat.post("+msg+")");
    };
    
    getLine(x1,y1,z1,x2,y2,z2) {
        var line = [];
        x1 = Math.floor(x1);
        y1 = Math.floor(y1);
        z1 = Math.floor(z1);
        x2 = Math.floor(x2);
        y2 = Math.floor(y2);
        z2 = Math.floor(z2);
        var point = [x1,y1,z1];
        var dx = x2 - x1;
        var dy = y2 - y1;
        var dz = z2 - z1;
        var x_inc = dx < 0 ? -1 : 1;
        var l = Math.abs(dx);
        var y_inc = dy < 0 ? -1 : 1;
        var m = Math.abs(dy);
        var z_inc = dz < 0 ? -1 : 1;
        var n = Math.abs(dz);
        var dx2 = l * 2;
        var dy2 = m * 2;
        var dz2 = n * 2;
        
        var nib = this.turtle.nib;
        
        var draw = function(x,y,z) {
            for (var i=0; i<nib.length; i++) {
                var nx = x + nib[i][0];
                var ny = y + nib[i][1];
                var nz = z + nib[i][2];
                var j;
                for (j=0; j<line.length; j++) {
                    if (line[j][0] == nx && line[j][1] == ny && line[j][2] == nz)
                        break;
                }
                if (j<line.length)
                    continue;
                line.push([nx,ny,nz]);
            }
        };

        if (l >= m && l >= n) {
            var err_1 = dy2 - l;
            var err_2 = dz2 - l;
            for (var i=0; i<l; i++) {
                draw(point[0],point[1],point[2]);
                if (err_1 > 0) {
                    point[1] += y_inc;
                    err_1 -= dx2;
                }
                if (err_2 > 0) {
                    point[2] += z_inc;
                    err_2 -= dx2;
                }
                err_1 += dy2;
                err_2 += dz2;
                point[0] += x_inc;
            }
        }
        else if (m >= l && m >= n) {
            err_1 = dx2 - m;
            err_2 = dz2 - m;
            for (var i=0; i<m; i++) {
                draw(point[0],point[1],point[2]);
                if (err_1 > 0) {
                    point[0] += x_inc;
                    err_1 -= dy2;
                }
                if (err_2 > 0) {
                    point[2] += z_inc;
                    err_2 -= dy2;
                }
                err_1 += dx2;
                err_2 += dz2;
                point[1] += y_inc;
            }
        }
        else {
            err_1 = dy2 - n;
            err_2 = dx2 - n;
            for (var i=0; i < n; i++) {
                draw(point[0],point[1],point[2]);
                if (err_1 > 0) {
                    point[1] += y_inc;
                    err_1 -= dz2;
                }
                if (err_2 > 0) {
                    point[0] += x_inc;
                    err_2 -= dz2;
                }
                err_1 += dy2;
                err_2 += dx2;
                point[2] += z_inc;
            }
        }
        draw(point[0],point[1],point[2]);
        if (point[0] != x2 || point[1] != y2 || point[2] != z2) {
            draw(x2,y2,z2);
        }
        return line;
    };
    
    setBlock({x,y,z,b,dir}) {
      var at = this.parseXYZ(x,y,z);
      if (at === null) return;
      this.drawBlock(...at.map(Math.floor),b,dir);
    };

    setPlayerPos({x,y,z}) {
      var at = this.parseXYZ(x,y,z);
      if (at !== null) this.send("player.setPos("+at+")");
    };

    // ---- things the server has always understood and the extension did not --

    // A cuboid in one command instead of one command per block.
    //
    // Every block placed from Scratch used to be its own round trip, including
    // the deferred path: `suspend` collects them in a Map and `resume` sends
    // the lot, but still as one world.setBlock each. A wall 20 by 10 is 200
    // messages and, on a school connection, a visible wait. world.setBlocks
    // fills the whole box server-side, and the server has done so since long
    // before this extension existed.
    fill({x1,y1,z1,x2,y2,z2,b}) {
        return this.withCoords([[x1,y1,z1],[x2,y2,z2]], (from, to) =>
            this.fillBox(from.map(Math.floor), to.map(Math.floor), b));
    };

    fillFacing({x1,y1,z1,x2,y2,z2,b,dir}) {
        return this.fill({x1,y1,z1,x2,y2,z2, b: this.facing(this.resolveBlock(b), dir)});
    };

    // A fill has no place for a facing, but the name of a block can carry one.
    // Logs and pillars have an axis instead.
    facing(block, dir) {
        dir = String(dir === undefined ? "" : dir).trim().toLowerCase();
        if (dir === "" || dir === "(default)") return block;
        var axis = {east: "x", west: "x", up: "y", down: "y", north: "z", south: "z"}[dir];
        if (!axis) {
            this.blockProblem("'" + dir + "' is not a direction. There are north, south, east, west, up and down.");
            return block;
        }
        var name = block.split("[")[0], states = block.slice(name.length + 1, -1);
        var turn = /(_LOG|_WOOD|_STEM|_HYPHAE|_PILLAR|_FROGLIGHT|BAMBOO_BLOCK|BASALT|DEEPSLATE|HAY_BLOCK|BONE_BLOCK|CHAIN)$/.test(name) &&
            !/^MUSHROOM_STEM$/.test(name) ? "axis=" + axis : "facing=" + dir;
        return name + "[" + (states ? states + ";" : "") + turn + "]";
    };

    fillBox([ax,ay,az], [bx,by,bz], b) {
        var block = this.resolveBlock(b);
        if (!this.canPlace(block)) return;          // said already
        this.checkHeight(Math.min(ay,by), Math.max(ay,by));

        // Anything deferred inside the box would be written afterwards and
        // would punch holes in the fill, so those are dropped: the fill is
        // what the user asked for last.
        if (this.savedBlocks != null) {
            var lox = Math.min(ax,bx), hix = Math.max(ax,bx);
            var loy = Math.min(ay,by), hiy = Math.max(ay,by);
            var loz = Math.min(az,bz), hiz = Math.max(az,bz);
            for (var key of Array.from(this.savedBlocks.keys())) {
                var p = key.split(",").map(Number);
                if (p[0] >= lox && p[0] <= hix && p[1] >= loy && p[1] <= hiy &&
                    p[2] >= loz && p[2] <= hiz) {
                    this.savedBlocks.delete(key);
                }
            }
        }
        this.send("world.setBlocks("+ax+","+ay+","+az+","+bx+","+by+","+bz+","+block+")");
    };

    sign({x,y,z,dir,l1,l2,l3,l4}) {
        // A standing sign needs a solid block under it or it drops off, which
        // is a confusing thing to debug from Scratch, so say so rather than
        // fixing it silently -- putting a post there would be building
        // something the user did not ask for.
        return this.withCoords([[x,y,z]], at =>
            this.send("world.setSign("+at.map(Math.floor)+",OAK_SIGN,"+dir+","+
                      [l1,l2,l3,l4].map(this.encodeLine).join(",")+")"));
    };

    // A comma would end the line and start another, so it goes as %2C. A percent
    // sign only needs hiding where it would be read as one of those.
    encodeLine(text) {
        return String(text).replace(/%(?=[0-9A-Fa-f]{2})/g, "%25").replace(/,/g, "%2C");
    };

    explode({x,y,z,power}) {
        power = this.number(power);
        if (power === null) return;
        return this.withCoords([[x,y,z]], at =>
            this.send("world.createExplosion("+at.map(Math.floor)+","+power+")"));
    };

    removeEntity({id}) {
        // Answers, unlike most setters, so it is sent as a request: without
        // reading the reply the connection ends up one message out of step.
        return this.sendAndReceive("entity.remove("+id+")");
    };

    pointPlayer({x,y,z}) {
        // A direction, not a place: the server wants the vector to look along,
        // so this is the difference from where the player is standing.
        return this.withCoords([[x,y,z]], (to, known) =>
            // Not asked for twice: a player on the move would be somewhere else.
            Promise.resolve(known || this.getPosition()).then(pos => {
                var along = [to[0]-pos[0], to[1]-pos[1], to[2]-pos[2]];
                // Towards where they already are is no direction at all, and the
                // server turns it into staring at the ground.
                if (along.every(function(d) { return d === 0; })) {
                    this.blockProblem("The player is already there, so there is no direction to point. " +
                        "Point towards another place. ~5 is five blocks from the player.");
                    return;
                }
                this.send("player.setDirection("+along+")");
            }));
    };

    worldList() {
        return this.ask("world.getWorlds()")
            .then(names => names.split("|").join(", "));
    };

    currentWorld() {
        return this.ask("world.getCurrentWorld()");
    };

    switchWorld({name}) {
        return this.sendAndReceive("world.setWorld("+name+")");
    };

    // Power 1 is about 20 blocks a second. Held to 10, because a mistyped 1000
    // would send the player past the edge of the loaded world.
    launchPlayer({way,power}) {
        power = this.number(power);
        if (power === null) return;
        var p = Math.max(-10, Math.min(10, power));
        if (p !== power) this.blockProblem("Launching goes up to power 10, so " + power + " was too much and " + p + " was used.", "launch");
        way = String(way).trim().toLowerCase();
        if (way !== "forward" && way !== "back") {
            this.send("player.addForce(0,"+p+",0)");
            return;
        }
        if (way === "back") p = -p;
        return this.sendAndReceive("player.getDirection()").then(reply => {
            var look = reply.split(",").map(parseFloat);
            if (look.length !== 3 || look.some(isNaN)) return;
            // The way they are looking, so looking up is a cannon. Plus a small
            // hop, or somebody standing on the ground just scrapes along it.
            this.send("player.addForce("+look[0]*p+","+(look[1]*p+0.3)+","+look[2]*p+")");
        });
    };

    // A number, or "" when there is no player to ask about.
    getNumber(command) {
        return this.sendAndReceive(command).then(reply => {
            var n = parseFloat(reply);
            return isNaN(n) ? "" : n;
        });
    };

    getHealth() {
        return this.getNumber("player.getHealth()");
    };

    getFood() {
        return this.getNumber("player.getFoodLevel()");
    };

    // Do something with the first empty slot of whatever holds items there.
    //
    // One at a time: finding the slot and filling it are two messages, and two
    // scripts doing it at once would both find the same slot.
    withFreeSlot(coords, action) {
        return this.withCoords([coords], at => {
            var pos = at.map(Math.floor).join(",");
            var turn = this.chestTurn.then(() => this.sendAndReceive("world.getContainer("+pos+")"))
                .then(reply => {
                    if (reply.indexOf("Fail,") === 0) return;    // already reported
                    // 27|0,BREAD,12|4,COMPASS,1
                    var parts = reply.split("|");
                    var taken = parts.slice(1).map(function(p) { return parseInt(p, 10); });
                    var slot = 0;
                    while (taken.indexOf(slot) >= 0) slot++;
                    if (slot >= parseInt(parts[0], 10)) {
                        this.blockProblem("There is no room left in the chest at " + pos + ".");
                        return;
                    }
                    this.send(action(pos + "," + slot));
                    // Answers only if it failed, so ask something that always
                    // answers: a failure is then read, and shown, before it.
                    return this.sendAndReceive("world.getContainer("+pos+")");
                });
            // The next one waits for this one, and is not stopped if it fails.
            this.chestTurn = turn.catch(function() {});
            return turn.then(function() {});
        });
    };

    putItem({n,item,x,y,z}) {
        // Not resolveBlock: that complains about anything that is not a block,
        // and most of what goes in a chest is not. The server says if there is
        // no such thing.
        var name = String(item).trim().toUpperCase().split(" ").join("_");
        return this.withCoords([[x,y,z]], at =>
            this.askBedrock("world.addContainerItem("+at.map(Math.floor)+","+name+","+n+")").then(done => {
                if (done !== null) return;
                return this.withFreeSlot(at, where => "world.setContainerItem("+where+","+name+","+n+")");
            }));
    };

    putBook({title,author,words,x,y,z}) {
        // Commas split a command and brackets end one, so the text travels
        // percent-encoded.
        var enc = function(t) {
            return encodeURIComponent(String(t)).replace(/[()]/g, function(c) {
                return c === "(" ? "%28" : "%29";
            });
        };
        var pages = this.bookPages(String(words));
        if (pages.length > 100) {
            this.blockProblem("A book holds 100 pages, so the end of '" + title + "' was left out.");
            pages = pages.slice(0, 100);
        }
        var text = [title, author].concat(pages).map(enc).join(",");
        return this.withFreeSlot([x,y,z], where => "world.setBook("+where+","+text+")");
    };

    // Cut at spaces into pages of up to 200 letters, which is about 12 lines. A
    // page may hold more than it can show, and the rest is lost off the bottom.
    bookPages(text) {
        var pages = [], page = "";
        text.trim().split(/\s+/).forEach(function(word) {
            var letters = Array.from(word);         // so an emoji is never halved
            while (letters.length > 200) {
                if (page) { pages.push(page); page = ""; }
                pages.push(letters.splice(0, 200).join(""));
            }
            word = letters.join("");
            if (page && page.length + 1 + word.length > 200) { pages.push(page); page = word; }
            else page = page ? page + " " + word : word;
        });
        pages.push(page);
        return pages;
    };

    setHealth({v}) {
        v = this.number(v);
        if (v !== null) this.send("player.setHealth("+v+")");
    };

    setFood({v}) {
        v = this.number(v);
        if (v !== null) this.send("player.setFoodLevel("+Math.round(v)+")");
    };

    showTitle({title,sub,stay}) {
        stay = this.number(stay);
        if (stay === null) return;
        this.send("player.sendTitle("+this.encodeLine(title)+","+this.encodeLine(sub)+",10,"+Math.round(stay)+",10)");
    };

    setPlayer({playerName}) {
        // The server wants the name exactly, and says nothing useful when it is
        // not: whoever was selected stays selected, so the next block moves the
        // wrong player. Tablet keyboards add spaces and capitals. So look at who
        // is here, and send the name as the server spells it.
        var plain = n => String(n).trim().toLowerCase();
        var wanted = plain(playerName);
        return this.sendAndReceive("world.getPlayerIds()").then(ids => {
            if (!ids || ids.indexOf("Fail,") === 0) return;     // already reported
            return Promise.all(ids.split("|").map(id =>
                this.sendAndReceive("entity.getName("+id+")", {quiet: true}))).then(names => {
                // They may have logged off since.
                names = names.filter(n => n && n.indexOf("Fail,") !== 0);
                var found = names.find(n => n === String(playerName)) ||
                    names.find(n => plain(n) === wanted) ||
                    // Servers put a dot before the names of Bedrock players.
                    names.find(n => plain(n) === "." + wanted);
                if (found === undefined) {
                    this.blockProblem("There is no player called '" + String(playerName).trim() +
                        "' here, so nobody new was selected. Players here: " + names.join(", ") + ".");
                    return;
                }
                this.send("player.setPlayer("+found+")");
            });
        });
    };

}

(function() {
    // Gives the blocks marked "server" a category of their own, so that whoever
    // plays in a Bedrock world can leave it alone. Scratch allows an extension
    // one category. A second extension would need opcodes of its own, and lose
    // these blocks from every saved project; so only the palette is changed.
    function serverCategory(runtime) {
        var original = runtime.getBlocksXML;
        if (!original) return;
        runtime.getBlocksXML = function() {
            var mine = (this._blockInfo || []).filter(function(c) { return c.id === "FruitJuice"; })[0];
            if (!mine) return original.apply(this, arguments);
            var blocks = mine.blocks.filter(function(b) { return b.info && b.info.server; });
            blocks.forEach(function(b) { b.info.hideFromPalette = true; });
            var all = original.apply(this, arguments).slice();
            var xml = blocks.map(function(b, i) {
                var gap = i > 0 && b.info.server !== blocks[i - 1].info.server;
                return (gap ? '<sep gap="36"/>' : "") + b.xml;
            }).join("");
            var at = all.map(function(c) { return c.id; }).indexOf("FruitJuice");
            all.splice(at + 1, 0, {
                id: "FruitJuiceServer",
                xml: '<category name="FruitJuice" id="FruitJuiceServer" colour="' + mine.color2 +
                    '" secondaryColour="' + mine.color3 + '"><label text="Only with a FruitJuice server"/>' + xml + "</category>"
            });
            return all;
        };
    }

    var extensionClass = FruitJuice
    if (typeof window === "undefined" || !window.vm) {
        Scratch.extensions.register(new extensionClass())
    }
    else {
        var extensionInstance = new extensionClass(window.vm.extensionManager.runtime)
        serverCategory(window.vm.extensionManager.runtime)
        extensionInstance.keepSteady(window.vm.extensionManager.runtime)
        if (window.vm.extensionManager.runtime.on) extensionInstance.connectFirst(window.vm.extensionManager.runtime)
        var serviceName = window.vm.extensionManager._registerInternalExtension(extensionInstance)
        window.vm.extensionManager._loadedExtensions.set(extensionInstance.getInfo().id, serviceName)
    }
})()
