// Hearing chat, filling chests, writing books, launching, reading health.
//
// The server here is a mock that answers the way the plugin does: a question
// gets a line, and a command that changes something says nothing unless it
// failed. That silence is what these blocks have to work around.
//
// Run with: node test/scratch/chat_and_chests.test.js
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
console.warn = function () {};
global.Scratch = {};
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

// answer(command) returns the reply, or undefined to say nothing.
function session(answer) {
    alerts = [];
    const f = new FruitJuice();
    f.log = [];
    const socket = {
        readyState: 1,
        send: function (bytes) {
            const line = new TextDecoder().decode(bytes).trim();
            f.log.push(line);
            const reply = answer(line);
            if (reply !== undefined) setTimeout(function () { socket.onmessage({data: reply + "\n"}); }, 0);
        },
    };
    f.socket = socket;
    f.attachSocketHandlers(socket);
    return f;
}

// What a server says to the question that only Bedrock answers.
const NOT_HERE = "Fail,world.addContainerItem is not supported.";

// A chest with 3 slots, the middle one in use, that knows no STOEN.
function chest(slots) {
    return function (line) {
        const m = /^world\.(\w+)\((.*)\)$/.exec(line);
        if (!m) return line.indexOf("player.getPos") === 0 ? "10.5,64.0,-3.5" : "0";
        const a = m[2].split(",");
        if (m[1] === "addContainerItem") return NOT_HERE;
        if (m[1] === "getContainer") {
            return [slots.length].concat(slots.map(function (s, i) {
                return s ? i + "," + s + ",1" : null;
            }).filter(Boolean)).join("|");
        }
        if (a[4] === "STOEN") return "Fail,world.setContainerItem: No enum constant org.bukkit.Material.STOEN";
        slots[a[3]] = m[1] === "setBook" ? "WRITTEN_BOOK" : a[4];
    };
}

async function main() {
    // ── chat ───────────────────────────────────────────────────────────────
    let queue = ["7,castle|9,a|b, c", "", "Fail,events.chat.posts: no"];
    let f = session(function (l) {
        if (l === "events.chat.posts()") return queue.shift();
        if (l === "entity.getName(7)") return "alex";
        return "Fail,No entity found with ID: 9";
    });
    same("nobody has spoken yet", f.whoSaid(), "");
    same("the oldest message first", await f.nextChat(), "castle");
    same("and who said it", await f.whoSaid(), "alex");
    same("a message may hold a | and a comma", await f.nextChat(), "a|b, c");
    same("somebody who has left", await f.whoSaid(), "somebody");
    same("each message comes out once", await f.nextChat(), "");
    same("a failure is not a message", await f.nextChat(), "");

    // ── chests ─────────────────────────────────────────────────────────────
    let slots = [null, "BREAD", null];
    f = session(chest(slots));
    await Promise.all([
        f.putItem({n: 1, item: "golden apple", x: "1", y: "2", z: "3"}),
        f.putItem({n: 2, item: "Diamond", x: "1", y: "2", z: "3"}),
    ]);
    same("two at once take different slots", slots, ["GOLDEN_APPLE", "BREAD", "DIAMOND"]);
    await f.putItem({n: 1, item: "stick", x: "1", y: "2", z: "3"});
    same("a full chest says so", alerts, ["There is no room left in the chest at 1,2,3."]);

    slots = [null];
    f = session(chest(slots));
    await f.putItem({n: 1, item: "stoen", x: "~1", y: "~", z: "~"});
    same("beside the player", f.log[2], "world.getContainer(11,64,-4)");
    same("a misspelled item is reported", alerts,
         ["Minecraft could not do that. world.setContainerItem: there is nothing called STOEN"]);
    await f.putItem({n: 1, item: "stone", x: "1", y: "2", z: "3"});
    same("and the next one still works", slots, ["STONE"]);

    f = session(function (l) { return l.indexOf("add") > 0 ? NOT_HERE : "Fail,world.getContainer: the block there is AIR, which does not hold items"; });
    await f.putItem({n: 1, item: "stone", x: "1", y: "2", z: "3"});
    same("no chest there: told once, nothing sent", [alerts.length, f.log.length], [1, 2]);

    // ── a failure is not the next answer ───────────────────────────────────
    f = session(function (l) {
        return l.indexOf("world.setBlock(") === 0 ? "Fail,world.setBlock: no block called STOEN" : "12";
    });
    f.send("world.setBlock(0,0,0,STOEN)");
    same("the question after a failed command gets its own answer",
         [await f.getHealth(), await f.getFood(), alerts.length], [12, 12, 1]);

    // ── books ──────────────────────────────────────────────────────────────
    f = session(chest([null]));
    await f.putBook({title: "A, B", author: "me", words: "one (two) 100%", x: "1", y: "2", z: "3"});
    same("text cannot break the command", f.log[1],
         "world.setBook(1,2,3,0,A%2C%20B,me,one%20%28two%29%20100%25)");
    const text = Array(150).fill("word").join(" ");
    const pages = f.bookPages(text);
    same("long text runs over pages, whole words, nothing lost",
         [pages.every(function (p) { return p.length <= 200; }), pages.join(" ") === text, pages.length],
         [true, true, 4]);
    same("a word longer than a page", f.bookPages("x".repeat(450)).map(function (p) { return p.length; }),
         [200, 200, 50]);
    same("an empty book has one empty page", f.bookPages(""), [""]);

    // ── launching ──────────────────────────────────────────────────────────
    f = session(function (l) { return l === "player.getDirection()" ? "0.0,0.5,-1.0" : undefined; });
    await f.launchPlayer({way: "up", power: 1});
    await f.launchPlayer({way: "up", power: 1000});
    await f.launchPlayer({way: "up", power: "lots"});
    await f.launchPlayer({way: "forward", power: 2});
    await f.launchPlayer({way: "back", power: 2});
    same("up, held to 10, forward the way they look, back", f.log.filter(function (l) {
        return l.indexOf("player.addForce") === 0;
    }), ["player.addForce(0,1,0)", "player.addForce(0,10,0)",
         "player.addForce(0,1.3,-2)", "player.addForce(0,-0.7,2)"]);

    f = session(function () { return "Fail,There are no players in the server."; });
    same("health with nobody there", await f.getHealth(), "");

    console.log(failures ? "\n" + failures + " failed" : "\nall passed");
    process.exit(failures ? 1 : 0);
}

main();
