// Removing creatures, which Bedrock and a FruitJuice server do differently.
//
// Run with: node test/scratch/remove.test.js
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

// A session whose questions are answered by `server`.
function session(server) {
    const f = new FruitJuice();
    f.sent = [];
    f.problems = [];
    f.blockProblem = function (m) { f.problems.push(m); };
    f.isConnected = function () { return true; };
    f.socket = {readyState: 1};
    f.attachSocketHandlers(f.socket);
    f.send = function (msg) {
        f.sent.push(msg);
        const answer = msg === "player.getPos()" ? "0.5,70.0,0.5" : server(msg);
        Promise.resolve().then(function () { f.socket.onmessage({data: answer + "\n"}); });
    };
    return f;
}

let made = 100;
function fruitjuice(msg) {
    if (msg.indexOf("world.spawnEntity") === 0) return String(++made);
    if (msg.indexOf("world.getEntities") === 0) return "1,COW,0.5,70.0,3.5|2,COW,19.5,70.0,19.5";
    if (msg === "entity.remove(102)") return "Fail,There is no entity 102";
    if (msg.indexOf("entity.remove") === 0) return msg.slice(14, -1);
    return "Fail," + msg.split("(")[0] + " is not supported.";
}
const removed = function (f) { return f.sent.filter(function (m) { return m.indexOf("entity.remove") === 0; }); };

(async function () {
    let f = session(fruitjuice);
    await f.removeNearby({entity: "92", n: 20});
    assert.ok(f.sent.indexOf("world.getEntities(-20,50,-20,20,90,20,92)") >= 0, String(f.sent));
    assert.deepStrictEqual(removed(f), ["entity.remove(1)"]);      // 2 is in the corner of the box
    await f.spawnEntity({entity: "90", x: 0, y: 70, z: 0});
    await f.spawnEntity({entity: "90", x: 0, y: 70, z: 0});
    await f.removeSpawned();
    await f.removeSpawned();
    assert.deepStrictEqual(removed(f).slice(1), ["entity.remove(101)", "entity.remove(102)"]);
    assert.strictEqual(f.sent.filter(function (m) { return m.indexOf("world.remove") === 0; }).length, 1);
    assert.deepStrictEqual(f.problems, []);
    console.log("ok   a FruitJuice server is asked what is there, and then to remove it");

    await f.spawnEntity({entity: "90", x: 0, y: 70, z: 0});
    f.socket.onclose();
    assert.deepStrictEqual(f.spawned, []);
    console.log("ok   numbers are forgotten when the server goes away");

    f = session(function (msg) { return msg.indexOf("spawn") > 0 ? "-1" : ""; });
    await f.spawnEntity({entity: "90", x: 0, y: 70, z: 0});
    await f.removeNearby({entity: "92", n: 5});
    await f.removeSpawned();
    assert.deepStrictEqual(f.sent.slice(1), ["player.getPos()", "world.removeEntities(0.5,70,0.5,5,92)", "world.removeSpawned()"]);
    assert.deepStrictEqual(f.problems, []);
    console.log("ok   Bedrock is told what to remove");

    f.sent.length = 0;
    await f.putItem({n: 3, item: "golden apple", x: "1", y: "2", z: "3"});
    assert.deepStrictEqual(f.sent, ["world.addContainerItem(1,2,3,GOLDEN_APPLE,3)"]);
    assert.deepStrictEqual(f.problems, []);
    console.log("ok   and what to put in a chest");

    f.sent.length = 0;
    await f.dress({item: "diamond helmet", where: "head", entity: "30"});
    await f.dress({item: "Shield", where: "other hand", entity: "ZOMBIE"});
    await f.dress({item: "air", where: "feet", entity: "Player"});
    assert.deepStrictEqual(f.sent.filter(function (m) { return m !== "player.getPos()"; }),
        ["world.setNearestItem(0.5,70,0.5,50,30,HEAD,DIAMOND_HELMET)", "world.setNearestItem(0.5,70,0.5,50,ZOMBIE,OFF_HAND,SHIELD)"]);
    assert.strictEqual(f.problems.length, 1);
    f = session(function (msg) {
        if (msg.indexOf("world.getEntities") === 0) return msg.indexOf(",54)") > 0 ? "" : "7,ARMOR_STAND,9.5,70.0,0.5|8,ARMOR_STAND,2.5,70.0,0.5";
        return msg.indexOf("entity.") === 0 ? "2.5,70.0,0.5" : fruitjuice(msg);
    });
    await f.dress({item: "iron boots", where: "feet", entity: "30"});
    assert.ok(f.sent.indexOf("entity.setItem(8,FEET,IRON_BOOTS)") > 0, String(f.sent));
    assert.deepStrictEqual(f.problems, []);
    await f.dress({item: "iron boots", where: "feet", entity: "54"});
    assert.ok(/nothing like that/.test(f.problems[0]) && f.problems.length === 1);
    console.log("ok   the nearest one is dressed");

    const places = function () {
        const found = f.sent.map(function (m) { return (m.match(/^(?:world.setNearestItem\(.*,|entity.setItem\(8,)(\w+),\w+\)$/) || [])[1]; });
        f.sent.length = 0;
        return found.filter(Boolean).join(" ");
    };
    const all = "HEAD CHEST LEGS FEET HAND OFF_HAND";
    const usual = {"diamond chestplate": "CHEST", "Turtle Helmet": "HEAD", "carved pumpkin": "HEAD", "elytra": "CHEST",
        "iron leggings": "LEGS", "iron boots": "FEET", "shield": "OFF_HAND", "torch": "HAND", "air": all, "nothing": all};
    f.sent.length = 0;
    for (const server of [false, true]) {
        if (!server) f = session(function () { return ""; });
        else f = session(function (msg) {
            if (msg.indexOf("world.getEntities") === 0) return "8,ARMOR_STAND,2.5,70.0,0.5";
            return msg.indexOf("entity.") === 0 ? "2.5,70.0,0.5" : fruitjuice(msg);
        });
        f.canList = server;
        for (const item in usual) {
            await f.dress({item: item, where: "usual place", entity: "30"});
            assert.strictEqual(places(), usual[item], item);
        }
        assert.deepStrictEqual(f.problems, []);
    }
    f = session(function () { return "Fail,world.setNearestItem: there is no ARMOR_STAND that close"; });
    await f.dress({item: "nothing", where: "usual place", entity: "30"});
    assert.strictEqual(places(), "HEAD");
    assert.strictEqual(f.problems.length, 1);
    console.log("ok   everything has a usual place");

    f = session(function (msg) { return "Fail," + msg.split("(")[0] + " is not supported in Bedrock."; });
    await f.removeSpawned();
    assert.ok(/newer version of the Pyncraft app/.test(f.problems[0]) && f.problems.length === 1);
    console.log("ok   an old app is told to update");

    f = session(fruitjuice);
    await f.removeNearby({entity: "Player", n: 5});
    await f.removeNearby({entity: "92", n: 500});
    assert.strictEqual(f.problems.length, 2);
    assert.deepStrictEqual(f.sent, []);
    console.log("ok   neither players nor half the world can be removed");
})().catch(function (e) { console.error(e); process.exit(1); });
