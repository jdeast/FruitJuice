// "select player" finds the player however the name was typed, and says so when
// there is nobody by that name. The server itself keeps quiet and leaves the
// selection as it was, so the next block used to move the wrong player.
//
// Run with: node test/scratch/select_player.test.js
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
    if (g === w) { console.log("  ok   " + name); return; }
    failures++;
    console.log("  FAIL " + name + "\n         got  " + g + "\n         want " + w);
}

// Selects a player, moves "the player", and returns what was sent that changes something.
async function select(typed, here) {
    alerts = [];
    const f = new FruitJuice(), sent = [];
    const socket = {
        readyState: 1,
        send: function (bytes) {
            const line = new TextDecoder().decode(bytes).trim();
            let reply;
            if (line === "world.getPlayerIds()") {
                reply = here.length ? here.map(function (n, i) { return i + 7; }).join("|") : "Fail,There are no players in the server.";
            } else if (line.indexOf("entity.getName(") === 0) {
                reply = here[parseInt(line.slice(15), 10) - 7] || "Fail,gone";
            } else { sent.push(line); return; }
            setTimeout(function () { socket.onmessage({data: reply + "\n"}); }, 0);
        },
    };
    f.socket = socket;
    f.attachSocketHandlers(socket);
    await f.setPlayer({playerName: typed});
    await f.setPlayerPos({x: 1, y: 2, z: 3});
    await new Promise(function (r) { setTimeout(r, 5); });
    return sent;
}

async function main() {
    const move = "player.setPos(1,2,3)";
    const to = function (n) { return ["player.setPlayer(" + n + ")", move]; };
    same("the exact name", await select("Alex", ["Steve", "Alex"]), to("Alex"));
    same("a space after it", await select("Alex ", ["Steve", "Alex"]), to("Alex"));
    same("other capitals", await select("aLEX", ["Steve", "Alex"]), to("Alex"));
    same("a space inside it", await select("steve the 2nd", ["Alex", "Steve the 2nd"]), to("Steve the 2nd"));
    same("a name that is a number", await select(123, ["Alex", "123"]), to("123"));
    same("without the dot of a Bedrock player", await select("alex", ["Steve", ".Alex"]), to(".Alex"));
    same("the exact name comes first", await select("alex", [".alex", "Alex", "alex"]), to("alex"));
    same("no message when it worked", alerts, []);

    same("nobody by that name selects nobody", await select("Bob", ["Steve", "Alex"]), [move]);
    same("and says who is here", alerts, ["There is no player called 'Bob' here, so nobody new was selected. Players here: Steve, Alex."]);
    same("part of a name is not enough", await select("Al", ["Steve", "Alex"]), [move]);
    same("nobody here at all", await select("Alex", []), [move]);
    same("is said once", alerts.length, 1);

    console.log(failures ? "\n" + failures + " FAILED" : "\nall passed");
    process.exit(failures ? 1 : 0);
}
main();
