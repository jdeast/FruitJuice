// No block may do nothing without saying why. Each case here used to.
//
// Run with: node test/scratch/silent.test.js
"use strict";

const fs = require("fs");
const path = require("path");

const SCRATCH_JS = path.join(__dirname, "..", "..", "docs", "scratch.js");
const lines = fs.readFileSync(SCRATCH_JS, "utf8").split("\n")
    .map(function (l) { return l.replace("\r", ""); });
const classStart = lines.findIndex(function (l) { return l.indexOf("class FruitJuice") === 0; });
const classEnd = lines.findIndex(function (l, i) { return l === "}" && i > classStart; });
let alerts = [];
global.window = { alert: function (m) { alerts.push(m); }, TextEncoder: TextEncoder };
console.warn = console.error = function () {};
global.Scratch = {};
eval(lines.slice(0, classEnd + 1).join("\n") + "\nglobalThis.FruitJuice = FruitJuice;");

let failures = 0;
function same(name, got, want) {
    const g = JSON.stringify(got), w = JSON.stringify(want);
    if (g === w) { console.log("  ok   " + name); return; }
    failures++;
    console.log("  FAIL " + name + "\n         got  " + g + "\n         want " + w);
}
// Exactly one message, with this in it.
function told(name, part) {
    if (alerts.length === 1 && alerts[0].indexOf(part) >= 0) { console.log("  ok   " + name); return; }
    failures++;
    console.log("  FAIL " + name + "\n         got  " + JSON.stringify(alerts) + "\n         want one with " + part);
}
const wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms || 5); }); };

function socketFor(f, answer) {
    const socket = {
        readyState: 1,
        close: function () { this.readyState = 3; },
        send: function (bytes) {
            const line = new TextDecoder().decode(bytes).slice(0, -1);
            f.log.push(line);
            const reply = answer(line);
            if (reply !== undefined) setTimeout(function () { socket.onmessage({data: reply + "\n"}); }, 0);
        },
    };
    return socket;
}
function session(answer, runtime) {
    alerts = [];
    const f = new FruitJuice(runtime);
    f.log = [];
    f.socket = socketFor(f, answer || function (line) {
        return /^(player|world)\.get|^events|spawn/.test(line) ? "1.5,64.0,2.5" : undefined;
    });
    f.attachSocketHandlers(f.socket);
    return f;
}
const NOBODY = "Fail,There are no players in the server.";
const at = {x: 1, y: 2, z: 3};

async function main() {
    console.log("numbers that are not");
    const wrong = {x: "abc", y: 2, z: 3};
    for (const [name, block] of Object.entries({
        "put": function (f) { return f.setBlock({...wrong, b: "STONE"}); },
        "move player to": function (f) { return f.setPlayerPos(wrong); },
        "move player by": function (f) { return f.movePlayer({dx: "abc", dy: 0, dz: 0}); },
        "spawn": function (f) { return f.spawnEntity({...wrong, entity: "PIG"}); },
        "block id at": function (f) { return f.getBlock(wrong); },
        "have block": function (f) { return f.haveBlock({...wrong, b: "STONE"}); },
        "fill": function (f) { return f.fill({x1: "~abc", y1: 0, z1: 0, x2: 1, y2: 1, z2: 1, b: "STONE"}); },
        "sign": function (f) { return f.sign({...wrong, dir: "NORTH", l1: "", l2: "", l3: "", l4: ""}); },
        "explosion power": function (f) { return f.explode({...at, power: "abc"}); },
        "launch": function (f) { return f.launchPlayer({way: "up", power: "abc"}); },
        "set health": function (f) { return f.setHealth({v: "abc"}); },
        "set food": function (f) { return f.setFood({v: "abc"}); },
        "show title": function (f) { return f.showTitle({title: "a", sub: "", stay: "abc"}); },
        "turtle": function (f) { return f.moveTurtle({dir: 1, n: "abc"}); },
        "turtle thickness": function (f) { return f.turtleThickness({n: "abc"}); },
    })) {
        const f = session();
        await block(f);
        told(name + " says so", "'abc' is not a number");
        same(name + " sends nothing", f.log, []);
        same(name + " leaves the turtle alone", f.turtle.pos.concat(f.turtle.nib.length).some(isNaN), false);
    }
    let f = session();
    f.setBlock({x: "", y: 2, z: "3.7", b: "STONE"});
    same("an empty box is still 0", [f.log, alerts], [["world.setBlock(0,2,3,STONE)"], []]);
    f = session();
    f.setBlock({x: "1,2", y: 5, z: 5, b: "STONE"});
    told("half a position", "is not a position");
    same("builds nothing", f.log, []);

    console.log("nobody in the game");
    f = session(function () { return NOBODY; });
    same("player x is empty, not NaN", await f.getPlayerX({mode: 0}), "");
    same("player vector too", await f.getPlayerVector({mode: 0}), "");
    told("and it is said once", "no players");
    f = session(function (line) { return line.indexOf("get") > 0 ? NOBODY : undefined; });
    await f.movePlayer({dx: 1, dy: 0, dz: 0});
    await f.movePlayerTop();
    same("nobody is moved to NaN", f.log.filter(function (l) { return l.indexOf("set") > 0; }), []);

    console.log("failures that nobody was waiting for");
    f = session(function (line) { return line.indexOf("setBlocks") > 0 ? "Fail,that fill is 8000000 blocks; the most is 1000000." : undefined; });
    f.fill({x1: 0, y1: 0, z1: 0, x2: 200, y2: 200, z2: 200, b: "STONE"});
    await wait();
    told("a fill that is too big", "that fill is 8000000 blocks");
    f = session(function (line) {
        return line.indexOf("setBlocks") > 0 ? "Fail,that fill is 8000000 blocks; the most is 1000000." : "DIRT";
    });
    f.fill({x1: 0, y1: 0, z1: 0, x2: 200, y2: 200, z2: 200, b: "STONE"});
    same("and it is not taken for the next answer", await f.getBlock(at), "DIRT");
    f = session(function (line) { return line.indexOf("setPos") > 0 ? NOBODY : "DIRT"; });
    f.setPlayerPos(at);
    same("nor is a missing player", await f.getBlock(at), "DIRT");

    console.log("blocks and places that are not there");
    f = session();
    f.serverBlocks = ["STONE", "OAK_STAIRS"];
    f.setBlock({...at, b: "STOEN"});
    f.fill({x1: 0, y1: 0, z1: 0, x2: 1, y2: 1, z2: 1, b: "STOEN"});
    told("a misspelled block", "no block called 'STOEN'");
    same("is not sent as well", f.log, []);
    f.setBlock({...at, b: "Oak Stairs[HALF=top]"});
    same("a state keeps its small letters", f.log, ["world.setBlock(1,2,3,OAK_STAIRS[half=top])"]);
    f = session();
    f.serverBlocks = ["STONE"];
    f.setBlock({...at, b: "Dirt (" + f.blockNumber("DIRT") + ")"});
    told("a block from the menu that this server lacks", "no block called 'Dirt");
    f = session();
    f.setBlock({x: 0, y: 400, z: 0, b: "STONE"});
    f.setBlock({x: 0, y: 401, z: 0, b: "STONE"});
    told("above the world", "y = 400");
    f = session();
    f.fill({x1: 0, y1: -70, z1: 0, x2: 1, y2: -60, z2: 1, b: "STONE"});
    same("partly in the world is fine", alerts, []);

    console.log("blocks that quietly had nothing to do");
    f = session();
    await f.pointPlayer({x: "~", y: "~", z: "~"});
    told("pointing at yourself", "already there");
    f = session();
    f.restoreTurtle();
    told("restoring a turtle that was not saved", "no saved turtle");
    f = session();
    f.launchPlayer({way: "up", power: 1000});
    told("launching too hard", "power 10");
    f = session(function () { return "Fail,events.block.hits is not supported in Bedrock."; });
    same("no hits, rather than one at NaN", await f.getHit(), "");
    told("and why", "FruitJuice server");
    f = session();
    same("part of a number", f.extractFromVector({vector: 7, coordinate: 0}), 7);
    f = session();
    f.chat({msg: "one\ntwo"});
    same("a line break does not cut a message", f.log, ["chat.post(one two)"]);

    console.log("the connection");
    f = session(function () { return undefined; });
    const asked = f.getBlock(at).catch(function () { return "gave up"; });
    f.socket.readyState = 3;
    f.socket.onclose();
    same("a waiting block gives up", await asked, "gave up");
    told("and it is said why", "connection to Minecraft was lost");
    f = session();
    f.socket.readyState = 3;
    f.socket.onclose();
    same("nothing is said while nothing runs", alerts, []);
    f.chat({msg: "hi"});
    told("but the next block says it", "connection to Minecraft was lost");
    f = session();
    const old = f.socket;
    f.socket = socketFor(f, function () { return "DIRT"; });
    f.attachSocketHandlers(f.socket);
    old.onclose();
    same("an old connection closing late does not silence the new one", await f.getBlock(at), "DIRT");

    let opened = [];
    global.WebSocket = function (url) {
        opened.push(url);
        const s = socketFor(f, function (line) { return line.indexOf("player.") === 0 ? NOBODY : "Fail,x is not supported."; });
        setTimeout(function () { s.onopen(); }, 0);
        return s;
    };
    f = new FruitJuice(); f.log = []; alerts = [];
    await f.connect_p({ip: " my.server.org ", port: "14711 "});
    same("spaces around an address", opened, ["wss://my.server.org:14711"]);
    told("connecting to an empty game", "nobody is in the game");
    same("the turtle is somewhere", f.turtle.pos.some(isNaN), false);
    for (const [ip, port] of [["", 14711], ["https://my.server.org", 14711], ["my.server.org:14711", 14711], ["my.server.org", "abc"]]) {
        opened = []; alerts = [];
        f = new FruitJuice();
        await f.connect_p({ip: ip, port: port}).catch(function () {});
        told("'" + ip + "' '" + port + "'", "is not a server");
        same("  is not tried", opened, []);
    }

    console.log("once a run, and again in the next");
    const on = {};
    const runtime = {on: function (e, fn) { on[e] = fn; }};
    const step = function () { f.setHealth({v: "abc"}); };
    f = session(null, runtime);
    // As Scratch does it: the run is announced after its first step.
    on.PROJECT_STOP_ALL(); on.PROJECT_START(); step(); on.PROJECT_RUN_START(); step(); step();
    same("once", alerts.length, 1);
    on.PROJECT_RUN_STOP();
    step(); on.PROJECT_RUN_START(); step();
    same("again for the next click", alerts.length, 2);
    on.PROJECT_STOP_ALL(); on.PROJECT_START(); step(); step();
    same("and for the flag, pressed while it runs", alerts.length, 3);
    on.PROJECT_RUN_STOP();
    step();                                     // an answer that came after the run
    f._warned[Object.keys(f._warned)[0]] -= 2000;
    on.PROJECT_RUN_START(); step();
    same("a late answer does not use up the next run's", alerts.length, 5);

    f = session(null, runtime);
    on.PROJECT_START(); f.suspend(); f.setBlock({...at, b: "STONE"}); on.PROJECT_RUN_START(); on.PROJECT_RUN_STOP();
    told("drawing left suspended", "blocks waiting: 1)");
    f = session(null, runtime);
    f.suspend(); f.setBlock({...at, b: "STONE"}); on.PROJECT_RUN_START(); on.PROJECT_RUN_STOP();
    same("not when clicking blocks one by one", alerts, []);

    console.log(failures ? "\n" + failures + " FAILED" : "\nall passed");
    process.exit(failures ? 1 : 0);
}
main().catch(function (e) { console.log("threw: " + (e && e.stack || e)); process.exit(1); });
