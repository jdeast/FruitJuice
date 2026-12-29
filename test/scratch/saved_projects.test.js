// Projects people have already saved must keep working.
//
// A saved project holds opcodes, argument names, menu names and menu values,
// and nothing else about a block. Lose one and Scratch drops the block, or
// refuses the whole project, with nothing to tell the child why. The examples
// are checked in examples.test.js, but they use half the palette, and the
// projects on people's own computers are not here to be checked.
//
// So this is everything the palette offered in FruitJuice 0.5.7. Add to it when
// a release adds blocks. Do not take anything out to make the test pass.
//
// Run with: node test/scratch/saved_projects.test.js
"use strict";

const fs = require("fs");
const path = require("path");

const BLOCKS = {
    connect_p: "ip port",
    connectSaved: "",
    rememberServer: "ip port",
    myServer: "",
    setPlayer: "playerName",
    chat: "msg",
    blockByName: "name",
    getBlock: "x y z",
    haveBlock: "b x y z",
    onBlock: "b",
    getPlayerX: "mode",
    getPlayerY: "mode",
    getPlayerZ: "mode",
    getRotation: "",
    getPlayerVector: "mode",
    getTurtleX: "mode",
    getTurtleY: "mode",
    getTurtleZ: "mode",
    getTurtleVector: "mode",
    getHit: "",
    extractFromVector: "coordinate vector",
    makeVector: "x y z",
    setBlock: "x y z b dir",
    setPlayerPos: "x y z",
    movePlayer: "dx dy dz",
    movePlayerTop: "",
    spawnEntity: "entity x y z",
    moveTurtle: "dir n",
    leftTurtle: "n",
    rightTurtle: "n",
    turnTurtle: "dir n",
    pen: "state",
    turtleBlock: "b",
    turtleThickness: "n",
    setTurtlePosition: "x y z",
    resetTurtleAngle: "n",
    fill: "x1 y1 z1 x2 y2 z2 b",
    fillFacing: "x1 y1 z1 x2 y2 z2 b dir",
    sign: "x y z dir l1 l2 l3 l4",
    explode: "x y z power",
    removeEntity: "id",
    pointPlayer: "x y z",
    worldList: "",
    currentWorld: "",
    switchWorld: "name",
    setHealth: "v",
    setFood: "v",
    showTitle: "title sub stay",
    saveTurtle: "",
    restoreTurtle: "",
    suspend: "",
    resume: "",
};
const MENUS = {
    moveMenu: "1 -1",
    penMenu: "1 0",
    coordinateMenu: "0 1 2",
    turnMenu: "yaw pitch roll",
    modeMenu: "1 0",
    entityMenu: "1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 40 41 42 43 44 45 46 47 50 51 52 53 54 55 56 57 58 59 60 61 62 63 64 65 66 67 68 69 90 91 92 93 94 95 96 97 98 99 100 101 102 103 104 105 120 200",
    circuitMenu: "STONE REDSTONE_WIRE REDSTONE_TORCH REPEATER COMPARATOR PISTON LEVER WHITE_WOOL ORANGE_WOOL MAGENTA_WOOL LIGHT_BLUE_WOOL YELLOW_WOOL LIME_WOOL PINK_WOOL GRAY_WOOL LIGHT_GRAY_WOOL CYAN_WOOL PURPLE_WOOL BLUE_WOOL BROWN_WOOL GREEN_WOOL RED_WOOL BLACK_WOOL",
    commonMenu: "STONE AIR WATER SAND RAW_GOLD_BLOCK IRON_BLOCK GOLD_BLOCK DIAMOND_BLOCK NETHERITE_BLOCK WHITE_WOOL ORANGE_WOOL MAGENTA_WOOL LIGHT_BLUE_WOOL YELLOW_WOOL LIME_WOOL PINK_WOOL GRAY_WOOL LIGHT_GRAY_WOOL CYAN_WOOL PURPLE_WOOL BLUE_WOOL BROWN_WOOL GREEN_WOOL RED_WOOL BLACK_WOOL",
    dirMenu: "(default) NORTH SOUTH EAST WEST UP DOWN",
    signMenu: "NORTH SOUTH EAST WEST",
    blockMenu: null,
};

const SCRATCH_JS = path.join(__dirname, "..", "..", "docs", "scratch.js");
const lines = fs.readFileSync(SCRATCH_JS, "utf8").split("\n")
    .map(function (l) { return l.replace("\r", ""); });
const classStart = lines.findIndex(function (l) { return l.indexOf("class FruitJuice") === 0; });
const classEnd = lines.findIndex(function (l, i) { return l === "}" && i > classStart; });
global.window = { alert: function () {} };
global.Scratch = {};
eval(lines.slice(0, classEnd + 1).join("\n") + "\nglobalThis.FruitJuice = FruitJuice;");

let failures = 0;
function ok(name, cond, detail) {
    if (cond) {
        console.log("  ok   " + name);
    } else {
        failures++;
        console.log("  FAIL " + name + (detail ? "  -- " + detail : ""));
    }
}

const fj = new FruitJuice();
const info = fj.getInfo();
// The LAST definition of an opcode is the one every copy is drawn from.
const last = {};
info.blocks.forEach(function (b) { if (b !== "---") last[b.opcode] = b; });

Object.keys(BLOCKS).forEach(function (op) {
    const have = last[op] ? Object.keys(last[op].arguments || {}) : [];
    const lost = BLOCKS[op].split(" ").filter(function (a) { return a && have.indexOf(a) < 0; });
    ok(op, last[op] && typeof fj[op] === "function" && lost.length === 0,
       last[op] ? "lost " + lost.join(" ") : "gone from the palette");
});

// Every copy of a repeated block is drawn in the shape of the last, so one with
// fewer arguments shows an empty hole for each that it lacks.
info.blocks.forEach(function (b) {
    if (b === "---" || b === last[b.opcode]) return;
    const args = function (x) { return Object.keys(x.arguments).sort().join(" "); };
    ok("every " + b.opcode + " has the same arguments", args(b) === args(last[b.opcode]));
});

Object.keys(MENUS).forEach(function (name) {
    const menu = info.menus[name];
    const items = menu && (Array.isArray(menu) ? menu : menu.items);
    if (MENUS[name] === null) { ok(name, items !== undefined); return; }
    const have = (items || []).map(function (i) {
        return String(i.value === undefined ? i : i.value);
    });
    const lost = MENUS[name].split(" ").filter(function (v) { return have.indexOf(v) < 0; });
    ok(name, lost.length === 0, "lost " + lost.join(" "));
});

console.log(failures ? "\n" + failures + " failed" : "\nall passed");
process.exit(failures ? 1 : 0);
