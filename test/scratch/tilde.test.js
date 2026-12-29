// "~" means where the player is.
//
// It was the default coordinate on fill, sign, explosion and point player while
// nothing implemented it: parseFloat("~") is NaN, the server floored that to 0,
// and a block dragged straight from the palette acted at 0,0,0.
//
// The socket is a mock. This proves which commands are sent, not what a server
// does with them.
//
// Run with: node test/scratch/tilde.test.js
"use strict";

const fs = require("fs");
const path = require("path");

const SCRATCH_JS = path.join(__dirname, "..", "..", "docs", "scratch.js");
const lines = fs.readFileSync(SCRATCH_JS, "utf8").split("\n")
    .map(function (l) { return l.replace("\r", ""); });
const classStart = lines.findIndex(function (l) { return l.indexOf("class FruitJuice") === 0; });
const classEnd = lines.findIndex(function (l, i) { return l === "}" && i > classStart; });
if (classStart < 0 || classEnd < 0) {
    throw new Error("could not find class FruitJuice in " + SCRATCH_JS);
}

global.window = { alert: function () {}, TextEncoder: function () {} };
console.warn = function () {};
global.Scratch = { translate: function (s) { return s; }, ArgumentType: {}, BlockType: {} };
global.WebSocket = function () {};
eval(lines.slice(0, classEnd + 1).join("\n") + "\nglobalThis.FruitJuice = FruitJuice;");

let failures = 0;
function same(name, got, want) {
    const g = JSON.stringify(got), w = JSON.stringify(want);
    if (g === w) {
        console.log("  ok   " + name);
    } else {
        failures++;
        console.log("  FAIL " + name + "\n         got  " + g + "\n         want " + w);
    }
}

// Everything sent, with the player at -10.5, 64, 20.7.
function session(position) {
    const f = new FruitJuice();
    f.log = [];
    f.asked = 0;
    f.isConnected = function () { return true; };
    f.send = function (m) { f.log.push(m); };
    f.sendAndReceive = function () {
        f.asked++;
        return Promise.resolve(position || "-10.5,64.0,20.7");
    };
    return f;
}

const T = "~";

async function main() {
    let f = session();
    await f.fill({x1: T, y1: T, z1: T, x2: "~3", y2: "~-1", z2: T, b: "STONE"});
    same("fill, both corners from one position", [f.log, f.asked],
         [["world.setBlocks(-11,64,20,-8,63,20,STONE)"], 1]);

    f = session();
    f.fill({x1: "1", y1: 2, z1: "3.9", x2: "-4.5", y2: "5", z2: "6", b: "STONE"});
    same("plain coordinates are sent at once, without asking", [f.log, f.asked],
         [["world.setBlocks(1,2,3,-5,5,6,STONE)"], 0]);

    f = session();
    f.serverBlocks = ["OAK_STAIRS", "OAK_LOG", "STONE"];
    f.blockProblem = function (m) { f.log.push("PROBLEM " + m.slice(0, 7)); };
    const box = {x1: 1, y1: 2, z1: 3, x2: 4, y2: 5, z2: 6};
    for (const [b, dir] of [["Oak Stairs", "EAST"], ["OAK_LOG", "WEST"], ["OAK_LOG", "up"], ["OAK_STAIRS[half=top]", "NORTH"],
                            ["STONE", "(default)"], ["STONE", undefined], ["STONE", "left"]]) {
        f.fillFacing(Object.assign({b: b, dir: dir}, box));
    }
    same("a fill can face a way, and logs have an axis", f.log.map(function (m) { return m.replace("world.setBlocks(1,2,3,4,5,6,", ""); }),
         ["OAK_STAIRS[facing=east])", "OAK_LOG[axis=x])", "OAK_LOG[axis=y])", "OAK_STAIRS[half=top;facing=north])",
          "STONE)", "STONE)", "PROBLEM 'left' ", "STONE)"]);

    f = session();
    f.blockProblem = function (m) { f.log.push(m.slice(0, 18)); };
    for (const blocks of [["RED_BED", "STONE"], ["RED_BED", "WHITE_BED"]]) {
        f.serverBlocks = blocks;
        f.resolveBlock("pink bed");
    }
    same("Bedrock has only red beds", f.log, ["In a Bedrock world", "This server has no"]);

    f = session();
    f.fill({x1: "1,2,3", y1: T, z1: T, x2: "4,5,6", y2: T, z2: T, b: "STONE"});
    same("a whole position in the first box wins over the others", [f.log, f.asked],
         [["world.setBlocks(1,2,3,4,5,6,STONE)"], 0]);

    f = session();
    await f.sign({x: T, y: "70", z: "~ 2", dir: "NORTH", l1: "a", l2: "b", l3: "", l4: ""});
    same("sign, mixed", f.log, ["world.setSign(-11,70,22,OAK_SIGN,NORTH,a,b,,)"]);

    f = session();
    await f.sign({x: "1", y: "2", z: "3", dir: "EAST", l1: "Sit, please", l2: "100% wool", l3: "50%25", l4: 7});
    f.showTitle({title: "Hello, world", sub: "", stay: 60});
    same("a comma stays in its line, on signs and titles", f.log,
         ["world.setSign(1,2,3,OAK_SIGN,EAST,Sit%2C please,100% wool,50%2525,7)",
          "player.sendTitle(Hello%2C world,,10,60,10)"]);

    f = session();
    await f.explode({x: T, y: T, z: "~10", power: 3});
    same("explosion", f.log, ["world.createExplosion(-11,64,30,3)"]);

    // Straight from the palette it must not go off on top of the player.
    const args = new FruitJuice().getInfo().blocks
        .find(function (b) { return b.opcode === "explode"; }).arguments;
    f = session("0,64,0");
    await f.explode({x: args.x.defaultValue, y: args.y.defaultValue,
                     z: args.z.defaultValue, power: args.power.defaultValue});
    const at = f.log[0].match(/\((.*)\)/)[1].split(",").map(Number);
    same("the default explosion is out of its own reach of the player",
         Math.hypot(at[0], at[1] - 64, at[2]) > 2 * at[3], true);

    f = session();
    await f.pointPlayer({x: T, y: T, z: "~5"});
    same("point player, asking once", [f.log, f.asked], [["player.setDirection(0,0,5)"], 1]);

    f = session();
    await f.pointPlayer({x: T, y: T, z: T});
    same("pointing at yourself does nothing", f.log, []);

    f = session("0,64,0");
    await f.pointPlayer({x: "10", y: "64", z: "0"});
    same("point player, plain coordinates", f.log, ["player.setDirection(10,0,0)"]);

    f = session("Fail,There are no players in the server.");
    await f.explode({x: T, y: T, z: T, power: 3});
    same("with no player, nothing happens rather than something at 0,0,0", f.log, []);

    // Deferred blocks inside a fill must still be dropped once it runs.
    f = session();
    f.savedBlocks = new Map([["-11,64,20", "DIRT"], ["0,0,0", "DIRT"]]);
    await f.fill({x1: T, y1: T, z1: T, x2: T, y2: T, z2: T, b: "STONE"});
    same("a fill still clears what was deferred inside it",
         Array.from(f.savedBlocks.keys()), ["0,0,0"]);

    console.log(failures ? "\n" + failures + " failed" : "\nall passed");
    process.exit(failures ? 1 : 0);
}

main();
