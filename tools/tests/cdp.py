"""Minimal test harness for Crypt of Shadows.

No Node dependencies: it uses headless Chrome/Chromium over the CDP protocol
(websockets) and a static server from the Python standard library.

Typical use from another test script:

    from cdp import CDP, start_server, launch_chrome, stop_chrome
    server, port = start_server(ROOT)             # http.server on a free port
    proc, cdp_port, profile = launch_chrome()     # dedicated headless Chrome
    c = CDP(port=cdp_port)
    await c.connect()
    await c.navigate(f'http://127.0.0.1:{port}/index.html')
    ...
    await c.close(); stop_chrome(proc, profile); server.shutdown()
"""
import asyncio
import base64
import functools
import http.server
import json
import os
import shutil
import socket
import subprocess
import tempfile
import threading
import time
import urllib.request

import websockets


# ---------------------------------------------------------------- helpers

def free_port():
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


def find_chrome():
    """Finds a Chromium-based browser (set CHROME=... to force one)."""
    candidates = []
    env = os.environ.get('CHROME') or os.environ.get('CHROME_BIN')
    if env:
        candidates.append(env)
    candidates += ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome']
    for cand in candidates:
        if os.path.sep in cand:
            if os.access(cand, os.X_OK):
                return cand
            continue
        found = shutil.which(cand)
        if found:
            return found
    raise RuntimeError('Chrome/Chromium was not found. Install it or set CHROME=/path/to/browser.')


def _http_get(url, timeout=1.0):
    with urllib.request.urlopen(url, timeout=timeout) as r:
        return r.read().decode('utf-8', 'replace')


def _wait_http(url, timeout=20.0, what='service'):
    deadline = time.monotonic() + timeout
    last_err = None
    while time.monotonic() < deadline:
        try:
            return _http_get(url)
        except Exception as err:  # still starting up
            last_err = err
            time.sleep(0.12)
    raise RuntimeError(f'{what} is not responding at {url}: {last_err}')


# -------------------------------------------------------------------- server

class _QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):  # silence the request log
        pass


def start_server(root):
    """Serves `root` over HTTP on 127.0.0.1 and a free port. Returns (server, port)."""
    handler = functools.partial(_QuietHandler, directory=str(root))
    httpd = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    httpd.daemon_threads = True
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, httpd.server_address[1]


# -------------------------------------------------------------------- Chrome

def launch_chrome(port=None, width=1440, height=900, extra_args=()):
    """Starts headless Chrome with CDP on `port`. Returns (process, port, profile)."""
    port = port or free_port()
    profile = tempfile.mkdtemp(prefix='cripta-cdp-')
    args = [
        find_chrome(),
        '--headless=new',
        '--no-sandbox',
        '--disable-gpu',
        '--disable-dev-shm-usage',
        f'--remote-debugging-port={port}',
        f'--user-data-dir={profile}',
        f'--window-size={width},{height}',
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-extensions',
        '--disable-background-networking',
        '--disable-component-update',
        '--disable-sync',
        '--mute-audio',
        '--hide-scrollbars',
        *extra_args,
        'about:blank',
    ]
    proc = subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        _wait_http(f'http://127.0.0.1:{port}/json/version', timeout=25, what='Chrome headless')
    except Exception:
        stop_chrome(proc, profile)
        raise
    return proc, port, profile


def stop_chrome(proc, profile=None):
    if proc is not None and proc.poll() is None:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait(timeout=5)
    if profile:
        shutil.rmtree(profile, ignore_errors=True)


# --------------------------------------------------------------- CDP client

class CDP:
    """Minimal DevTools protocol client for a single tab."""

    def __init__(self, port=9222, width=1440, height=900, device_scale=1):
        self.port = port
        self.width = width
        self.height = height
        self.device_scale = device_scale
        self.ws = None
        self.id = 0
        self.pending = {}
        self.logs = []
        self.errors = []     # real errors: console.error, exceptions, Log error
        self.warnings = []   # warnings: console.warn (do not fail the test)
        self._reader = None

    async def connect(self):
        base = f'http://127.0.0.1:{self.port}'
        targets = json.loads(_http_get(base + '/json'))
        page = next((t for t in targets if t.get('type') == 'page' and t.get('webSocketDebuggerUrl')), None)
        if page is None:
            req = urllib.request.Request(base + '/json/new?about:blank', method='PUT')
            with urllib.request.urlopen(req, timeout=5) as r:
                page = json.loads(r.read().decode('utf-8'))
        self.ws = await websockets.connect(page['webSocketDebuggerUrl'], max_size=64 * 1024 * 1024)
        self._reader = asyncio.create_task(self._read_loop())
        await self.send('Runtime.enable')
        await self.send('Page.enable')
        await self.send('Log.enable')
        await self.send('Emulation.setDeviceMetricsOverride', {
            'width': self.width, 'height': self.height,
            'deviceScaleFactor': self.device_scale, 'mobile': False,
        })
        return self

    async def close(self):
        if self.ws is not None:
            await self.ws.close()
        if self._reader is not None:
            self._reader.cancel()
        self.ws = None

    async def _read_loop(self):
        try:
            async for raw in self.ws:
                msg = json.loads(raw)
                if 'id' in msg:
                    fut = self.pending.pop(msg['id'], None)
                    if fut and not fut.done():
                        fut.set_result(msg)
                    continue
                method = msg.get('method')
                params = msg.get('params', {})
                if method == 'Runtime.consoleAPICalled':
                    parts = []
                    for a in params.get('args', []):
                        if a.get('type') == 'string':
                            parts.append(a.get('value'))
                        elif 'description' in a:
                            parts.append(a['description'])
                        else:
                            parts.append(json.dumps(a.get('value', a.get('type'))))
                    text = ' '.join(str(x) for x in parts)
                    kind = params.get('type')
                    self.logs.append((kind, text))
                    if kind == 'error':
                        self.errors.append(('console.error', text))
                    elif kind == 'warning':
                        self.warnings.append(('console.warning', text))
                elif method == 'Runtime.exceptionThrown':
                    d = params.get('exceptionDetails', {})
                    desc = (d.get('exception') or {}).get('description') or d.get('text')
                    self.logs.append(('exception', desc))
                    self.errors.append(('exception', desc))
                elif method == 'Log.entryAdded':
                    e = params.get('entry', {})
                    level, text = e.get('level'), e.get('text')
                    self.logs.append((level, text))
                    if level == 'error':
                        self.errors.append(('log', text))
                    elif level == 'warning':
                        self.warnings.append(('log', text))
        except Exception:
            pass  # connection closed

    async def send(self, method, params=None):
        self.id += 1
        mid = self.id
        fut = asyncio.get_event_loop().create_future()
        self.pending[mid] = fut
        await self.ws.send(json.dumps({'id': mid, 'method': method, 'params': params or {}}))
        res = await asyncio.wait_for(fut, timeout=60)
        if 'error' in res:
            raise RuntimeError(f"CDP {method}: {res['error']}")
        return res.get('result', {})

    async def eval(self, expr):
        """Evaluates a JS expression in the page and returns the value by value."""
        r = await self.send('Runtime.evaluate', {'expression': expr, 'returnByValue': True, 'awaitPromise': True})
        if 'exceptionDetails' in r:
            d = r['exceptionDetails']
            raise RuntimeError('JS error in the page: ' + str((d.get('exception') or {}).get('description') or d.get('text')))
        return r.get('result', {}).get('value')

    async def wait_for(self, expr, timeout=10.0, interval=0.1, desc=None):
        """Waits until `expr` is truthy in the page and returns its value."""
        deadline = time.monotonic() + timeout
        last = None
        while time.monotonic() < deadline:
            last = await self.eval(expr)
            if last:
                return last
            await asyncio.sleep(interval)
        raise TimeoutError(f'Not satisfied within {timeout}s: {desc or expr} (last value: {last!r})')

    async def navigate(self, url, wait=0.3):
        await self.send('Page.navigate', {'url': url})
        await asyncio.sleep(wait)

    async def screenshot(self, path):
        r = await self.send('Page.captureScreenshot', {'format': 'png'})
        with open(path, 'wb') as f:
            f.write(base64.b64decode(r['data']))
        return path

    async def mouse_move(self, x, y):
        await self.send('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': x, 'y': y, 'button': 'none'})

    async def mouse_down(self, x, y, button='left', click_count=1):
        await self.send('Input.dispatchMouseEvent', {
            'type': 'mousePressed', 'x': x, 'y': y, 'button': button,
            'buttons': 1 if button == 'left' else 2, 'clickCount': click_count,
        })

    async def mouse_up(self, x, y, button='left', click_count=1):
        await self.send('Input.dispatchMouseEvent', {
            'type': 'mouseReleased', 'x': x, 'y': y, 'button': button,
            'buttons': 0, 'clickCount': click_count,
        })

    async def click(self, x, y):
        await self.mouse_move(x, y)
        await self.mouse_down(x, y)
        await self.mouse_up(x, y)

    async def set_mobile(self, width, height, device_scale=2, landscape=None):
        """Emulates a touch phone viewport and enables touch events."""
        if landscape is None:
            landscape = width >= height
        await self.send('Emulation.setDeviceMetricsOverride', {
            'width': width, 'height': height, 'deviceScaleFactor': device_scale, 'mobile': True,
            'screenOrientation': {'type': 'landscapePrimary' if landscape else 'portraitPrimary', 'angle': 0 if landscape else 90},
        })
        await self.send('Emulation.setTouchEmulationEnabled', {'enabled': True, 'maxTouchPoints': 5})
        self.width, self.height = width, height

    async def touch(self, typ, points=()):
        """Dispatches a touch event; each point is (x, y[, id])."""
        pts = []
        for i, p in enumerate(points):
            pts.append({'x': p[0], 'y': p[1], 'id': p[2] if len(p) > 2 else i + 1,
                        'radiusX': 6, 'radiusY': 6, 'force': 1})
        await self.send('Input.dispatchTouchEvent', {'type': typ, 'touchPoints': pts})

    async def touch_start(self, *points):
        await self.touch('touchStart', points)

    async def touch_move(self, *points):
        await self.touch('touchMove', points)

    async def touch_end(self):
        await self.touch('touchEnd', [])

    async def tap(self, x, y, hold=0.05):
        await self.touch_start((x, y))
        await asyncio.sleep(hold)
        await self.touch_end()

    async def key_down(self, code, key=None):
        await self.send('Input.dispatchKeyEvent', {'type': 'keyDown', 'code': code, 'key': key or code})

    async def key_up(self, code, key=None):
        await self.send('Input.dispatchKeyEvent', {'type': 'keyUp', 'code': code, 'key': key or code})

    async def key(self, code, key=None, hold=0.0):
        await self.key_down(code, key)
        if hold:
            await asyncio.sleep(hold)
        await self.key_up(code, key)

    def take_errors(self):
        """Returns and clears the list of accumulated errors."""
        out = list(self.errors)
        self.errors.clear()
        return out

    def take_warnings(self):
        out = list(self.warnings)
        self.warnings.clear()
        return out
