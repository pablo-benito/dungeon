"""Arnés mínimo de pruebas para Cripta de las Sombras.

Sin dependencias de Node: usa Chrome/Chromium headless por el protocolo CDP
(websockets) y un servidor estático de la biblioteca estándar de Python.

Uso típico desde otro script de pruebas:

    from cdp import CDP, start_server, launch_chrome, stop_chrome
    server, port = start_server(ROOT)             # http.server en un puerto libre
    proc, cdp_port, profile = launch_chrome()     # Chrome headless propio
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


# ---------------------------------------------------------------- utilidades

def free_port():
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


def find_chrome():
    """Localiza un navegador basado en Chromium (CHROME=... para forzar uno)."""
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
    raise RuntimeError('No se ha encontrado Chrome/Chromium. Instálalo o define la variable CHROME=/ruta/al/navegador.')


def _http_get(url, timeout=1.0):
    with urllib.request.urlopen(url, timeout=timeout) as r:
        return r.read().decode('utf-8', 'replace')


def _wait_http(url, timeout=20.0, what='servicio'):
    deadline = time.monotonic() + timeout
    last_err = None
    while time.monotonic() < deadline:
        try:
            return _http_get(url)
        except Exception as err:  # todavía arrancando
            last_err = err
            time.sleep(0.12)
    raise RuntimeError(f'No responde {what} en {url}: {last_err}')


# ------------------------------------------------------------------ servidor

class _QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):  # silencia el log de peticiones
        pass


def start_server(root):
    """Sirve `root` por HTTP en 127.0.0.1 y un puerto libre. Devuelve (server, puerto)."""
    handler = functools.partial(_QuietHandler, directory=str(root))
    httpd = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    httpd.daemon_threads = True
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, httpd.server_address[1]


# -------------------------------------------------------------------- Chrome

def launch_chrome(port=None, width=1440, height=900, extra_args=()):
    """Arranca Chrome headless con CDP en `port`. Devuelve (proceso, puerto, perfil)."""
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


# --------------------------------------------------------------- cliente CDP

class CDP:
    """Cliente mínimo del protocolo DevTools para una pestaña."""

    def __init__(self, port=9222, width=1440, height=900, device_scale=1):
        self.port = port
        self.width = width
        self.height = height
        self.device_scale = device_scale
        self.ws = None
        self.id = 0
        self.pending = {}
        self.logs = []
        self.errors = []     # errores reales: console.error, excepciones, Log error
        self.warnings = []   # avisos: console.warn (no hacen fallar la prueba)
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
            pass  # conexión cerrada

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
        """Evalúa una expresión JS en la página y devuelve el valor por valor."""
        r = await self.send('Runtime.evaluate', {'expression': expr, 'returnByValue': True, 'awaitPromise': True})
        if 'exceptionDetails' in r:
            d = r['exceptionDetails']
            raise RuntimeError('Error de JS en la página: ' + str((d.get('exception') or {}).get('description') or d.get('text')))
        return r.get('result', {}).get('value')

    async def wait_for(self, expr, timeout=10.0, interval=0.1, desc=None):
        """Espera a que `expr` sea verdadera en la página y devuelve su valor."""
        deadline = time.monotonic() + timeout
        last = None
        while time.monotonic() < deadline:
            last = await self.eval(expr)
            if last:
                return last
            await asyncio.sleep(interval)
        raise TimeoutError(f'No se cumplió en {timeout}s: {desc or expr} (último valor: {last!r})')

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
        """Devuelve y vacía la lista de errores acumulados."""
        out = list(self.errors)
        self.errors.clear()
        return out

    def take_warnings(self):
        out = list(self.warnings)
        self.warnings.clear()
        return out
