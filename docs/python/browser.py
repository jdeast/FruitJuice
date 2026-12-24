"""Lets pyncraft, unchanged, reach Minecraft from Python running in a web page.

A page cannot open an ordinary network connection, only a websocket, and only
the page itself can do that. So pyncraft is given stand-ins for the `socket` and
`select` modules that pass everything through the page. `page` is worker.js.
"""
import builtins
import linecache
import sys
import time
import traceback

DATA, OPENED, FAILED, CLOSED, INPUT = 1, 2, 3, 4, 5
TICK = 100      # ms; how often a wait looks to see whether Stop was pressed
PROGRAM = "your program"

_page = None
_connection = None      # the program's latest pyncraft Connection


def check_stop():
    if _page.checkStop():
        raise KeyboardInterrupt


def read(ms):
    """The next thing from the page as (kind, bytes), or None after `ms`."""
    item = _page.read(ms)
    check_stop()
    return None if item is None else (item[0], bytes(item[1]))


class PageSocket:
    current = None

    def __init__(self, *_):
        self._data = bytearray()
        self._closed = False

    def _next(self, ms):
        """Take in the next thing from the page. False if nothing came."""
        item = read(ms)
        if item is None:
            return False
        kind, data = item
        if kind == DATA:
            self._data += data
        elif kind == CLOSED:
            self._closed = True
        elif kind == FAILED:
            raise ConnectionError(data.decode())
        return kind

    def connect(self, where):
        # The page holds one connection at a time.
        if PageSocket.current is not None:
            PageSocket.current._closed = True
        PageSocket.current = self
        host, port = where
        _page.open(str(host), int(port))
        while self._next(TICK) != OPENED:
            pass
        self._data.clear()
        self._closed = False

    def recv(self, n):
        while not self._data and not self._closed:
            self._next(TICK)
        out = bytes(self._data[:n])
        del self._data[:n]
        return out

    def sendall(self, data):
        if self._closed:
            raise ConnectionError("The connection to Minecraft has closed.")
        _page.send(bytes(data))

    def close(self):
        self._closed = True

    def ready(self, seconds):
        end = time.monotonic() + (seconds or 0)
        while not self._data and not self._closed:
            left = (end - time.monotonic()) * 1000
            got = self._next(max(0, min(TICK, left)))
            if not got and left <= 0:
                return False
        return True


class socket:
    AF_INET, SOCK_STREAM = 2, 1
    socket = PageSocket


class select:
    @staticmethod
    def select(reading, writing, _errors, timeout=None):
        return ([s for s in reading if s.ready(timeout)], list(writing), [])


def sleep(seconds):
    if seconds < 0:
        raise ValueError("sleep length must be non-negative")
    end = time.monotonic() + seconds
    while True:
        check_stop()
        left = (end - time.monotonic()) * 1000
        if left <= 0:
            return
        _page.pause(min(TICK, left))


def ask(prompt=""):
    _page.ask(str(prompt))
    held = PageSocket.current or PageSocket()
    while True:
        item = read(TICK)
        if item is None:
            continue
        kind, data = item
        if kind == INPUT:
            print(str(prompt) + data.decode())
            return data.decode()
        if kind == DATA:
            held._data += data
        elif kind == CLOSED:
            held._closed = True


def finish():
    """Wait until Minecraft has seen every command, and report what it refused.

    setBlock says nothing when it works, so pyncraft only notices a refusal at
    the next question. A program that ends with setBlock never asks one.
    """
    global _connection
    c, _connection = _connection, None
    if c is None or c.socket._closed or not c._unconfirmed:
        return
    for line in c._resync():
        c._report(line)


def explain(e):
    """Print an error, showing only the lines that are in their program."""
    tb = traceback.TracebackException.from_exception(e)
    seen = tb
    while seen is not None:
        theirs = [f for f in seen.stack if f.filename == PROGRAM]
        seen.stack = traceback.StackSummary.from_list(theirs)
        seen = seen.__cause__ or seen.__context__
    print("".join(tb.format()), end="", file=sys.stderr)


def run(source):
    how = "done"
    try:
        linecache.cache[PROGRAM] = (len(source), None, source.splitlines(True), PROGRAM)
        try:
            exec(compile(source, PROGRAM, "exec"), {"__name__": "__main__"})
        except SystemExit:
            pass
        except Exception as e:
            how = "failed"
            explain(e)
        finish()
    except KeyboardInterrupt:
        how = "stopped"
    except Exception as e:
        how = "failed"
        explain(e)
    sys.stdout.flush()
    sys.stderr.flush()
    return how


def install(page):
    global _page
    _page = page
    time.sleep = sleep
    builtins.input = ask
    import pyncraft.connection
    pyncraft.connection.socket = socket
    pyncraft.connection.select = select

    class Connection(pyncraft.connection.Connection):
        def __init__(self, *args):
            global _connection
            super().__init__(*args)
            _connection = self

    import pyncraft.minecraft
    pyncraft.minecraft.Connection = Connection
