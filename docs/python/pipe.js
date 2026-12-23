// Bytes from the page to the Python worker, through memory both can see.
//
// The worker reads by sleeping until something arrives, which is what lets a
// line like  mc.getBlock(...)  simply wait for its answer. The page must never
// sleep, so what does not fit is kept in a queue and moved along later.
//
// Each item is a length, a kind, and that many bytes. An item longer than the
// space available goes across in pieces of the same kind.

const SIGNAL = 0, WROTE = 1, READ = 2, HEADER = 16;

export const DATA = 1, OPENED = 2, FAILED = 3, CLOSED = 4, INPUT = 5;

export function newPipe(size) { return new SharedArrayBuffer(HEADER + (size || 1 << 20)); }

export class Writer {
    constructor(sab) {
        this.head = new Int32Array(sab, 0, 4);
        this.body = new Uint8Array(sab, HEADER);
        this.queue = [];
        this.timer = null;
    }
    write(kind, bytes) {
        if (typeof bytes === "string") bytes = new TextEncoder().encode(bytes);
        this.queue.push({kind: kind, bytes: bytes || new Uint8Array(0)});
        this.pump();
    }
    pump() {
        const size = this.body.length;
        let moved = false;
        while (this.queue.length) {
            const wrote = Atomics.load(this.head, WROTE), read = Atomics.load(this.head, READ);
            // One byte stays empty, so that full and empty look different.
            const space = (read - wrote - 1 + size) % size;
            const item = this.queue[0];
            const n = Math.min(item.bytes.length, space - 5);
            if (n < 0 || (n === 0 && item.bytes.length > 0)) break;
            const frame = new Uint8Array(5 + n);
            new DataView(frame.buffer).setUint32(0, n);
            frame[4] = item.kind;
            frame.set(item.bytes.subarray(0, n), 5);
            const first = Math.min(frame.length, size - wrote);
            this.body.set(frame.subarray(0, first), wrote);
            this.body.set(frame.subarray(first), 0);
            Atomics.store(this.head, WROTE, (wrote + frame.length) % size);
            moved = true;
            if (n === item.bytes.length) this.queue.shift();
            else item.bytes = item.bytes.subarray(n);
        }
        if (moved) this.wake();
        if (this.queue.length && !this.timer)
            this.timer = setTimeout(() => { this.timer = null; this.pump(); }, 5);
    }
    wake() {
        Atomics.add(this.head, SIGNAL, 1);
        Atomics.notify(this.head, SIGNAL);
    }
}

export class Reader {
    constructor(sab) {
        this.head = new Int32Array(sab, 0, 4);
        this.body = new Uint8Array(sab, HEADER);
    }
    // The next item, or null if there is nothing after waiting `ms`.
    read(ms) {
        const signal = Atomics.load(this.head, SIGNAL);
        if (this.empty() && ms > 0) Atomics.wait(this.head, SIGNAL, signal, ms);
        if (this.empty()) return null;
        const top = this.take(5);
        const n = new DataView(top.buffer).getUint32(0);
        return {kind: top[4], bytes: this.take(n)};
    }
    empty() { return Atomics.load(this.head, WROTE) === Atomics.load(this.head, READ); }
    take(n) {
        const size = this.body.length, read = Atomics.load(this.head, READ);
        const out = new Uint8Array(n), first = Math.min(n, size - read);
        out.set(this.body.subarray(read, read + first), 0);
        out.set(this.body.subarray(0, n - first), first);
        Atomics.store(this.head, READ, (read + n) % size);
        return out;
    }
}
