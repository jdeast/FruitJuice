// A program that follows the player: how often it asks where they are, and that
// it keeps its pace while the page is out of sight.
//
// Run with: node test/scratch/following.test.js
"use strict";

const fs = require("fs");
const path = require("path");
const assert = require("assert");

const src = fs.readFileSync(path.join(__dirname, "..", "..", "docs", "scratch.js"), "utf8");
const lines = src.split("\n").map(function (l) { return l.replace("\r", ""); });
const start = lines.findIndex(function (l) { return l.indexOf("class FruitJuice") === 0; });
const end = lines.findIndex(function (l, i) { return l === "}" && i > start; });
global.window = {TextEncoder: TextEncoder};
global.Scratch = {};
(0, eval)(lines.slice(0, end + 1).join("\n") + "\nglobalThis.FruitJuice = FruitJuice;");

function session() {
    const f = new FruitJuice();
    f.sent = [];
    f.at = [10.5, 64, -3.5];
    f.blockProblem = function (m) { throw new Error(m); };
    f.isConnected = function () { return true; };
    f.socket = {readyState: 1};
    f.attachSocketHandlers(f.socket);
    f.socket.send = function (bytes) {
        const msg = Buffer.from(bytes).toString().trim();
        f.sent.push(msg);
        if (msg !== "player.getPos()") return;
        const answer = f.at.join(",");
        Promise.resolve().then(function () { f.socket.onmessage({data: answer + "\n"}); });
    };
    return f;
}
const asked = function (f) { return f.sent.filter(function (m) { return m === "player.getPos()"; }).length; };

(async function () {
    let f = session();
    assert.deepStrictEqual([await f.getPlayerX({mode: 0}), await f.getPlayerY({mode: 0}), await f.getPlayerZ({mode: 0})], [10, 64, -4]);
    assert.strictEqual(asked(f), 1);
    console.log("ok   x, y and z are one question");

    f.at = [11.5, 64, -3.5];
    assert.strictEqual(await f.getPlayerX({mode: 0}), 11);
    assert.strictEqual(asked(f), 2);
    console.log("ok   asking for x again is a new one");

    f.send("world.setBlock(1,2,3,STONE)");
    assert.strictEqual(await f.getPlayerY({mode: 0}), 64);
    assert.strictEqual(asked(f), 2);
    f.at = [0, 100, 0];
    f.send("player.setPos(0,100,0)");
    assert.strictEqual(await f.getPlayerZ({mode: 0}), 0);
    assert.strictEqual(asked(f), 3);
    console.log("ok   a block does not move the player, and a teleport does");

    f = session();
    const going = f.getPlayerX({mode: 0});
    f.send("player.setPos(0,100,0)");
    await going;
    f.at = [0, 100, 0];
    assert.strictEqual(await f.getPlayerY({mode: 0}), 100);
    console.log("ok   nor is an answer from before the teleport used after it");

    f = session();
    await f.getPlayerX({mode: 0});
    await new Promise(function (r) { setTimeout(r, 150); });
    await f.getPlayerY({mode: 0});
    assert.strictEqual(asked(f), 2);
    console.log("ok   an old answer is not used");

    // Out of sight, a worker keeps the time.
    let change, worker = null, steps = 0;
    global.document = {hidden: false, addEventListener: function (what, does) { change = does; }};
    global.Worker = function () { worker = this; this.terminate = function () { worker = null; }; };
    const runtime = {threads: [{}], _step: function () { steps++; }};
    f.keepSteady(runtime);
    assert.strictEqual(worker, null);
    document.hidden = true; change();
    worker.onmessage(); worker.onmessage();
    assert.strictEqual(steps, 1);              // two at once are one step
    await new Promise(function (r) { setTimeout(r, 30); });
    worker.onmessage();
    assert.strictEqual(steps, 2);
    runtime.threads = [];
    await new Promise(function (r) { setTimeout(r, 30); });
    worker.onmessage();
    assert.strictEqual(steps, 2);              // nothing is running
    document.hidden = false; change();
    assert.strictEqual(worker, null);
    console.log("ok   a program goes on at its pace while the page is hidden, and only then");
})().catch(function (e) { console.error(e); process.exit(1); });
