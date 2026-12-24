// Python's way to Minecraft inside the Android app.
//
// There the page comes from the app itself, which also has the connection to the
// game. The worker asks it for things and waits for the answer, which a worker is
// allowed to do, so none of the shared memory of pipe.js is needed.

const STOPPED = 9;
// One request takes a few milliseconds, and a wall is a thousand setBlocks. So
// what they send is gathered, and goes when it is this old or this much, or as
// soon as Python waits for anything.
const MS = 30, BYTES = 32768;

function call(what, body) {
    const x = new XMLHttpRequest();
    x.open("POST", "/api/" + what, false);
    x.setRequestHeader("X-FruitJuice", "1");
    x.responseType = "arraybuffer";
    x.send(body === undefined ? "" : body);
    if (x.status !== 200) throw new Error("The app did not answer (" + x.status + ").");
    return new Uint8Array(x.response);
}

export function makePage(toPy, say) {
    let stopped = false;
    let gathered = [], size = 0, last = 0;
    const look = function (r) { if (r[0] === STOPPED) stopped = true; return r; };
    const flush = function () {
        last = performance.now();
        if (!size) return;
        const all = new Uint8Array(size);
        let at = 0;
        for (const g of gathered) { all.set(g, at); at += g.length; }
        gathered = [];
        size = 0;
        look(call("send", all));
    };
    return {
        begin: function () { stopped = false; gathered = []; size = 0; call("begin"); },
        flush: flush,
        read: function (ms) {
            // pyncraft looks for complaints before every command. Now and then will do.
            if (ms <= 0 && performance.now() - last < MS) return undefined;
            flush();
            const r = look(call("read?ms=" + Math.round(ms)));
            return r.length === 0 || stopped ? undefined : toPy([r[0], r.subarray(1)]);
        },
        pause: function (ms) { flush(); look(call("pause?ms=" + Math.round(ms))); },
        checkStop: function () { return stopped; },
        open: function (host, port) { call("open?host=" + encodeURIComponent(host)); },
        send: function (data) {
            const bytes = data.toJs ? data.toJs() : data;
            if (data.destroy) data.destroy();
            gathered.push(bytes);
            size += bytes.length;
            if (size > BYTES || performance.now() - last >= MS) flush();
        },
        ask: function (prompt) { say("ask", {prompt: prompt}); },
    };
}
