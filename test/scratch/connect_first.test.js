// A project with no connect block connects by itself, before the first block that
// needs it. Whoever plays in a Bedrock world has nothing else to connect to.
//
// Run with: node test/scratch/connect_first.test.js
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

function make(opcodes, works) {
    const on = {};
    const f = new FruitJuice();
    f.did = [];
    f.problems = [];
    f.blockProblem = function (m) { f.problems.push(m); };
    f.up = false;
    f.isConnected = function () { return f.up; };
    f.connectSaved = function () {
        f.did.push("connect");
        return new Promise(function (yes, no) { setTimeout(function () { f.up = works; works ? yes() : no(new Error("no")); }, 5); });
    };
    f.setBlock = function () { f.did.push("setBlock"); };
    f.moveTurtle = function () { f.did.push("moveTurtle"); };
    const blocks = {};
    opcodes.forEach(function (o, i) { blocks[i] = {opcode: "FruitJuice_" + o}; });
    f.connectFirst({targets: [{blocks: {_blocks: blocks}}], on: function (e, g) { on[e] = g; }});
    f.flag = function () { on.PROJECT_START(); };
    return f;
}

(async function () {
    let f = make(["setBlock"], true);
    await Promise.all([f.setBlock({}), f.moveTurtle({})]);
    await f.setBlock({});
    assert.deepStrictEqual(f.did, ["connect", "setBlock", "moveTurtle", "setBlock"]);
    console.log("ok   once, and before anything is done");

    f = make(["setBlock"], false);
    await f.setBlock({});
    await f.setBlock({});
    assert.deepStrictEqual(f.did, ["connect", "setBlock", "setBlock"]);
    f.flag();
    await f.setBlock({});
    assert.strictEqual(f.did.filter(function (d) { return d === "connect"; }).length, 2);
    console.log("ok   when it cannot, it says so once each time the flag is pressed");

    for (const own of ["connect_p", "connectSaved"]) {
        f = make(["setBlock", own], true);
        f.setBlock({});
        assert.deepStrictEqual(f.did, ["setBlock"]);
    }
    console.log("ok   not when the project does it itself");

    f = make(["setBlock"], true);
    assert.strictEqual(f.makeVector({x: 1, y: 2, z: 3}), "1,2,3");
    assert.deepStrictEqual(f.did, []);
    console.log("ok   not for what needs no Minecraft");
})().catch(function (e) { console.error(e); process.exit(1); });
