import {Reader} from "./pipe.js";
import {loadPyodide} from "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.mjs";

const PYNCRAFT = "pyncraft==0.3.3";
let py, reader, run;

function say(type, more) { self.postMessage(Object.assign({type: type}, more)); }

const nap = new Int32Array(new SharedArrayBuffer(4));
const page = {
    read: function (ms) {
        const item = reader.read(ms);
        return item === null ? undefined : py.toPy([item.kind, item.bytes]);
    },
    pause: function (ms) { Atomics.wait(nap, 0, 0, ms); },
    checkStop: function () { py.checkInterrupt(); },
    open: function (host, port) { say("open", {host: host, port: port}); },
    send: function (data) {
        const bytes = data.toJs ? data.toJs() : data;
        if (data.destroy) data.destroy();
        say("send", {bytes: bytes});
    },
    ask: function (prompt) { say("ask", {prompt: prompt}); },
};

async function start(m) {
    reader = new Reader(m.pipe);
    say("status", {text: "Loading Python…"});
    py = await loadPyodide();
    const out = function (err) {
        const dec = new TextDecoder();
        return {write: function (b) { say("print", {text: dec.decode(b, {stream: true}), err: err}); return b.length; }};
    };
    py.setStdout(out(false));
    py.setStderr(out(true));
    say("status", {text: "Loading pyncraft…"});
    await py.loadPackage(["micropip", "numpy"], {messageCallback: function () {}});
    const micropip = py.pyimport("micropip");
    await micropip.install(PYNCRAFT);
    const code = await (await fetch(new URL("./browser.py", import.meta.url))).text();
    py.FS.writeFile("/home/pyodide/fruitjuice_browser.py", code);
    const shim = py.pyimport("fruitjuice_browser");
    shim.install(page);
    py.setInterruptBuffer(m.stop);
    run = shim.run;
    say("ready");
}

self.onmessage = async function (e) {
    const m = e.data;
    try {
        if (m.type === "start") await start(m);
        else if (m.type === "run") {
            let how = "stopped";
            // Stop can land just outside the program, where nothing catches it.
            try { how = run(m.source); } catch (err) { if (!/KeyboardInterrupt/.test(err)) throw err; }
            say("finished", {how: how});
        }
    } catch (err) {
        say("broken", {text: String(err && err.message || err)});
    }
};
