import {Reader} from "./pipe.js";
import {APP, PYODIDE, PYNCRAFT} from "./config.js";
import {makePage} from "./inapp.js";

let py, reader, run, page;

function say(type, more) { self.postMessage(Object.assign({type: type}, more)); }

function browserPage() {
    const nap = new Int32Array(new SharedArrayBuffer(4));
    return {
        begin: function () {},
        flush: function () {},
        read: function (ms) {
            const item = reader.read(ms);
            return item === null ? undefined : py.toPy([item.kind, item.bytes]);
        },
        pause: function (ms) { Atomics.wait(nap, 0, 0, ms); },
        checkStop: function () { py.checkInterrupt(); return false; },
        open: function (host, port) { say("open", {host: host, port: port}); },
        send: function (data) {
            const bytes = data.toJs ? data.toJs() : data;
            if (data.destroy) data.destroy();
            say("send", {bytes: bytes});
        },
        ask: function (prompt) { say("ask", {prompt: prompt}); },
    };
}

async function start(m) {
    say("status", {text: "Loading Python…"});
    const {loadPyodide} = await import(PYODIDE + "pyodide.mjs");
    py = await loadPyodide({indexURL: PYODIDE});
    if (!APP) reader = new Reader(m.pipe);
    page = APP ? makePage(function (x) { return py.toPy(x); }, say) : browserPage();
    const out = function (err) {
        const dec = new TextDecoder();
        return {write: function (b) { say("print", {text: dec.decode(b, {stream: true}), err: err}); return b.length; }};
    };
    py.setStdout(out(false));
    py.setStderr(out(true));
    say("status", {text: "Loading pyncraft…"});
    const quietly = {messageCallback: function () {}};
    if (APP) {
        await py.loadPackage("numpy", quietly);
        py.unpackArchive(await (await fetch(PYNCRAFT)).arrayBuffer(), "zip");
    } else {
        await py.loadPackage(["micropip", "numpy"], quietly);
        await py.pyimport("micropip").install(PYNCRAFT);
    }
    const code = await (await fetch(new URL("./browser.py", import.meta.url))).text();
    py.FS.writeFile("/home/pyodide/fruitjuice_browser.py", code);
    const shim = py.pyimport("fruitjuice_browser");
    shim.install(page);
    if (!APP) py.setInterruptBuffer(m.stop);
    run = shim.run;
    say("ready");
}

self.onmessage = async function (e) {
    const m = e.data;
    try {
        if (m.type === "start") await start(m);
        else if (m.type === "run") {
            let how = "stopped";
            page.begin();
            // Stop can land just outside the program, where nothing catches it.
            try { how = run(m.source); } catch (err) { if (!/KeyboardInterrupt/.test(err)) throw err; }
            page.flush();
            say("finished", {how: how});
        }
    } catch (err) {
        say("broken", {text: String(err && err.message || err)});
    }
};
