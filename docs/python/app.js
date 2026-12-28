import {newPipe, Writer, DATA, OPENED, FAILED, CLOSED, INPUT} from "./pipe.js";
import {EXAMPLES} from "./examples.js";
import {APP} from "./config.js";

const $ = function (id) { return document.getElementById(id); };
const SERVER_KEY = "fruitjuice.server";      // shared with the Scratch page
const PROGRAM_KEY = "fruitjuice.python";
const OUTPUT_LIMIT = 200000;

function load(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
function store(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* works, just not remembered */ } }

// ---- output ----

function print(text, kind) {
    const out = $("output");
    const atEnd = out.scrollHeight - out.scrollTop - out.clientHeight < 40;
    const last = out.lastChild;
    if (last && last.className === (kind || "")) last.textContent += text;
    else {
        const span = document.createElement("span");
        span.className = kind || "";
        span.textContent = text;
        out.appendChild(span);
    }
    while (out.textContent.length > OUTPUT_LIMIT)
        if (out.childNodes.length > 1) out.firstChild.remove();
        else out.firstChild.textContent = out.textContent.slice(-OUTPUT_LIMIT / 2);
    if (atEnd) out.scrollTop = out.scrollHeight;
}
function status(text) { $("status").textContent = text; }

// ---- the connection ----

let socket = null, writer = null;

function drop() {
    if (!socket) return;
    socket.onmessage = socket.onclose = socket.onerror = null;
    socket.close();
    socket = null;
}

function openOne(url) {
    return new Promise(function (resolve, reject) {
        let s;
        try { s = new WebSocket(url); } catch (e) { reject(e); return; }
        s.binaryType = "arraybuffer";
        const timer = setTimeout(function () { s.close(); reject(new Error("timed out")); }, 8000);
        s.onopen = function () { clearTimeout(timer); resolve(s); };
        s.onerror = function () { clearTimeout(timer); reject(new Error("refused")); };
    });
}

function near(host) {
    return /^(localhost|\[::1\]|127(\.\d+){3}|10(\.\d+){3}|192\.168(\.\d+){2}|172\.(1[6-9]|2\d|3[01])(\.\d+){2})$|\.local$/i.test(host);
}

async function connect(host, port) {
    // Minecraft.create() with nothing in the brackets asks for localhost:4711,
    // and means the server typed at the top of the page. 4711 is the port for
    // ordinary Python; the one a web page can use is 10000 higher.
    if (host === "localhost" && port === 4711) {
        host = $("host").value.trim() || "localhost";
        port = $("port").value.trim() || "14711";
    } else if (port === 4711) port = 14711;
    drop();
    const mine = writer, asked = runs;
    const over = function () { return mine !== writer || !running || asked !== runs; };
    let s;
    try { s = await openOne("wss://" + host + ":" + port); }
    catch (e) {
        try { s = await openOne("ws://" + host + ":" + port); }
        catch (e2) {
            if (over()) return;
            let msg = "Could not connect to " + host + " on port " + port + ". Check the server " +
                      "name and port at the top of the page, and that the server is running.";
            if (location.protocol === "https:") msg += near(host)
                ? " Your browser may also be blocking it: click the icon at the left of the " +
                  "address bar, open the site settings, and allow the permission about apps on " +
                  "this device or the local network. Then reload the page."
                : " The server also needs a working SSL certificate for that name.";
            mine.write(FAILED, msg);
            return;
        }
    }
    if (over()) { s.close(); return; }     // stopped meanwhile
    socket = s;
    s.onmessage = function (e) {
        mine.write(DATA, typeof e.data === "string" ? e.data : new Uint8Array(e.data));
    };
    s.onclose = function () { socket = null; mine.write(CLOSED); };
    store(SERVER_KEY, JSON.stringify({ip: host, port: String(port)}));
    mine.write(OPENED);
}

// ---- Python ----

let worker = null, stopFlag = null, fromChat = false, lastError = "", running = false, ready = false, killTimer = null, runs = 0;

function buttons() { $("run").disabled = !ready || running; $("stop").disabled = !running; }

function startPython() {
    ready = false;
    buttons();
    let pipe = null;
    if (!APP) {
        pipe = newPipe();
        writer = new Writer(pipe);
        stopFlag = new Uint8Array(new SharedArrayBuffer(1));
    }
    worker = new Worker("worker.js", {type: "module"});
    worker.onmessage = function (e) { received(e.data); };
    worker.onerror = function () { received({type: "broken", text: "The Python worker could not start."}); };
    worker.postMessage({type: "start", pipe: pipe, stop: stopFlag});
}

function finished(how) {
    clearTimeout(killTimer);
    running = false;
    if (APP) {
        tell("end?stopped=" + (how === "stopped"));
        // Whoever started it from the chat may not see this page.
        if (fromChat) tell("say", how === "done" ? "Your program has finished." : how === "stopped" ?
            "Your program was stopped." : "Your program stopped: " + lastError);
        fromChat = false;
    } else drop();
    status(how === "done" ? "Finished" : how === "stopped" ? "Stopped" : "Stopped by an error");
    buttons();
}

function received(m) {
    if (m.type === "status") status(m.text);
    else if (m.type === "ready") { ready = true; status("Ready"); buttons(); }
    else if (m.type === "print") {
        print(m.text, m.err ? "err" : "");
        if (m.err) lastError = m.text.trim().split("\n").pop() || lastError;
    }
    else if (m.type === "open") connect(m.host, m.port);
    else if (m.type === "send") { if (socket) socket.send(m.bytes); }
    else if (m.type === "ask") {
        const said = window.prompt(m.prompt) || "";
        if (APP) tell("input", said); else writer.write(INPUT, said);
    }
    else if (m.type === "finished") finished(m.how);
    else if (m.type === "broken") {
        running = ready = false;
        buttons();
        status("Python could not start");
        print(m.text + "\nReload the page to try again.\n", "err");
    }
}

function run() {
    if (!ready || running) return;
    running = true;
    runs++;
    buttons();
    $("output").textContent = "";
    status("Running");
    lastError = "";
    if (!APP) stopFlag[0] = 0;
    worker.postMessage({type: "run", source: editor.getValue()});
}

function stop() {
    if (!running) return;
    status("Stopping…");
    if (APP) tell("stop");
    else {
        stopFlag[0] = 2;        // what Pyodide reads as Ctrl-C
        writer.wake();
    }
    // A program can ignore that. Nothing can ignore this.
    clearTimeout(killTimer);
    killTimer = setTimeout(function () {
        worker.terminate();
        finished("stopped");
        startPython();
    }, 3000);
}

// ---- in the Android app ----

function tell(what, body) {
    return fetch("/api/" + what, {method: "POST", headers: {"X-FruitJuice": "1"}, body: body || ""});
}

// Hears from the app when Minecraft comes, goes, or somebody says "run" in its
// chat. It asks and is kept waiting until there is news, because timers nearly
// stop while the page is not on the screen.
async function listen() {
    let seen = 0, connected = null;
    while (true) {
        try {
            const r = await tell("news?after=" + seen);
            if (!r.ok) throw new Error("status " + r.status);
            const news = await r.json();
            seen = news.number;
            // Only when it changes: the reader may have opened or closed it since.
            if (news.connected !== connected) $("join").hidden = connected = news.connected;
            $("link").classList.toggle("on", connected);
            $("encrypted").hidden = !news.encrypted;
            if (news.encrypted) $("join").hidden = false;
            for (const word of news.said) {
                if (word === "stop") stop();
                else if (running) tell("say", "Your program is running already. Say stop to stop it.");
                else if (!ready) tell("say", "Python is still starting. Say run again in a moment.");
                else { run(); fromChat = true; }
            }
        } catch (e) {
            console.error(e);
            await new Promise(function (r) { setTimeout(r, 1000); });
        }
    }
}

// ---- the page ----

const editor = window.CodeMirror($("editor"), {
    value: load(PROGRAM_KEY) || EXAMPLES["Say hello"],
    mode: "python", lineNumbers: true, indentUnit: 4, viewportMargin: 50,
    extraKeys: {
        "Tab": function (cm) { cm.somethingSelected() ? cm.indentSelection("add") : cm.execCommand("insertSoftTab"); },
        "Ctrl-Enter": run, "Cmd-Enter": run,
    },
});
editor.on("change", function () { store(PROGRAM_KEY, editor.getValue()); });

for (const name of Object.keys(EXAMPLES)) $("examples").add(new Option(name, name));
$("examples").onchange = function () {
    const text = EXAMPLES[this.value];
    this.value = "";
    if (!text) return;
    const now = editor.getValue();
    const theirs = now.trim() && !Object.values(EXAMPLES).includes(now);
    if (theirs && !window.confirm("Replace your program with this example? Download yours first if you want to keep it.")) return;
    editor.setValue(text);
};
$("run").onclick = run;
$("stop").onclick = stop;
$("save").onclick = function () {
    if (APP) { tell("save?name=minecraft.py", editor.getValue()); return; }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([editor.getValue()], {type: "text/x-python"}));
    a.download = "minecraft.py";
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
};

let saved = {};
try { saved = JSON.parse(load(SERVER_KEY)) || {}; } catch (e) { /* start fresh */ }
$("host").value = saved.ip || "localhost";
$("port").value = saved.port || "14711";

async function begin() {
    if (APP) {
        // The app opens on whichever page was used last.
        if (load("pyncraft.page") === "scratch") { location.replace("/scratch/?load_plugin=scratch.js"); return; }
        document.body.className = "app";
        $("scratch").onclick = function () { location.href = "/scratch/?load_plugin=scratch.js"; };
        $("link").onclick = function () { $("join").hidden = !$("join").hidden; };
        $("copy").onclick = function () { tell("copy"); this.textContent = "Copied"; };
        startPython();
        listen();
        return;
    }
    if (!window.crossOriginIsolated) {
        // The first visit installs sw.js; the second is served through it.
        const RELOADED = "fruitjuice.python.reloaded";
        let tried = true;
        try { tried = sessionStorage.getItem(RELOADED); sessionStorage.setItem(RELOADED, "1"); } catch (e) { /* give up below */ }
        if ("serviceWorker" in navigator && !tried) {
            try {
                await navigator.serviceWorker.register("sw.js");
                await navigator.serviceWorker.ready;
                location.reload();
                return;
            } catch (e) { console.error(e); }
        }
        status("Python cannot run here");
        print("This browser will not let the page run Python. Private windows and older " +
              "browsers often refuse. Try an ordinary window, or an up-to-date Chrome, " +
              "Edge, Firefox or Safari.\n", "err");
        return;
    }
    try { sessionStorage.removeItem("fruitjuice.python.reloaded"); } catch (e) { /* fine */ }
    startPython();
}
begin();
