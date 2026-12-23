// The page writes, a real worker thread sleeps and reads. Small pipe, so that
// wrapping round and splitting long items both happen many times.
import {Worker, isMainThread, workerData, parentPort} from "node:worker_threads";
import {newPipe, Writer, Reader, DATA, OPENED, CLOSED} from "../../docs/python/pipe.js";

if (!isMainThread) {
    const r = new Reader(workerData), got = [];
    let bytes = 0, sum = 0, opened = 0;
    for (;;) {
        const item = r.read(5000);
        if (item === null) { parentPort.postMessage({error: "nothing came"}); break; }
        if (item.kind === OPENED) opened++;
        if (item.kind === DATA) for (const b of item.bytes) { bytes++; sum = (sum * 31 + b) >>> 0; }
        if (item.kind === CLOSED) { parentPort.postMessage({bytes, sum, opened, empty: r.read(20) === null}); break; }
    }
} else {
    const pipe = newPipe(101), w = new Writer(pipe);
    const worker = new Worker(new URL(import.meta.url), {workerData: pipe});
    let bytes = 0, sum = 0;
    for (let i = 0; i < 300; i++) {
        const b = new Uint8Array((i * 37) % 400).map((_, k) => (i * 7 + k * 13) & 255);
        for (const x of b) { bytes++; sum = (sum * 31 + x) >>> 0; }
        w.write(DATA, b);
        if (i % 50 === 0) w.write(OPENED);
    }
    w.write(CLOSED);
    worker.on("message", function (m) {
        const ok = m.bytes === bytes && m.sum === sum && m.opened === 6 && m.empty;
        console.log(ok ? "ok   " + bytes + " bytes arrived in order" : "FAIL " + JSON.stringify(m));
        process.exit(ok ? 0 : 1);
    });
}
