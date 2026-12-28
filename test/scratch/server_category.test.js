// The blocks that need a FruitJuice server have a category of their own, so
// that whoever plays in a Bedrock world can leave it alone.
//
// Run with: node test/scratch/server_category.test.js
"use strict";

const fs = require("fs");
const path = require("path");
const assert = require("assert");

// What pyncraft/bedrock.py has no answer for.
// Nor anything to connect to: the app connects by itself, and so does the page.
const SERVER = ["connect_p", "connectSaved", "rememberServer", "myServer", "getHit", "getHealth", "getFood", "sign", "removeEntity",
    "putBook", "worldList", "currentWorld", "switchWorld"];

// As much of Scratch as registers an extension and asks for the palette.
const runtime = {
    _blockInfo: [{id: "pen", blocks: []}],
    getBlocksXML: function () {
        return this._blockInfo.map(function (c) {
            const shown = c.blocks.filter(function (b) { return !b.info.hideFromPalette; });
            return {id: c.id, xml: "<category>" + shown.map(function (b) { return b.xml; }).join("") + "</category>"};
        });
    }
};
global.window = {
    TextEncoder: TextEncoder,
    vm: {extensionManager: {
        runtime: runtime,
        _loadedExtensions: new Map(),
        _registerInternalExtension: function (extension) {
            const info = extension.getInfo();
            runtime._blockInfo.push({id: info.id, color2: "#111111", color3: "#222222", blocks: info.blocks.map(function (b) {
                return b === "---" ? {info: b, xml: '<sep gap="36"/>'} : {info: Object.assign({}, b), xml: '<block type="' + b.opcode + '"></block>'};
            })});
        }
    }}
};
global.Scratch = {};
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "..", "docs", "scratch.js"), "utf8"));

for (let again = 0; again < 2; again++) {       // Scratch asks many times
    const all = runtime.getBlocksXML();
    assert.deepStrictEqual(all.map(function (c) { return c.id; }), ["pen", "FruitJuice", "FruitJuiceServer"]);
    const types = function (xml) { return Array.from(xml.matchAll(/type="(\w+)"/g), function (m) { return m[1]; }); };
    assert.deepStrictEqual(types(all[2].xml).sort(), SERVER.slice().sort());
    assert.deepStrictEqual(types(all[1].xml).filter(function (t) { return SERVER.indexOf(t) >= 0; }), []);
    assert.ok(types(all[1].xml).indexOf("setBlock") >= 0);
}
assert.ok(/^<category[^>]*><label[^>]*><block type="connect_p">/.test(runtime.getBlocksXML()[2].xml.replace(/"\/>/, '">')), "connecting comes first");
console.log("ok   the server's blocks are in a category of their own, and nowhere else");
