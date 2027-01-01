// Utilitas pengujian: klien Chrome DevTools Protocol minimal (tanpa dependensi).
import fs from 'node:fs';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const KEYS = {
  KeyW: ['w', 87], KeyA: ['a', 65], KeyS: ['s', 83], KeyD: ['d', 68],
  KeyE: ['e', 69], KeyB: ['b', 66],
  ArrowUp: ['ArrowUp', 38], ArrowDown: ['ArrowDown', 40], ArrowLeft: ['ArrowLeft', 37], ArrowRight: ['ArrowRight', 39],
  Space: [' ', 32], Enter: ['Enter', 13], Escape: ['Escape', 27], Tab: ['Tab', 9],
  Digit1: ['1', 49], Digit2: ['2', 50], Digit3: ['3', 51], Digit4: ['4', 52], Digit5: ['5', 53], Digit6: ['6', 54]
};

export async function connect(port = 9223) {
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = list.find((t) => t.type === 'page');
  if (!page) throw new Error('Tidak ada target halaman di Chrome');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let seq = 0;
  const pending = new Map();
  const logs = [];
  const errors = [];
  const handlers = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id) {
      const p = pending.get(m.id);
      if (!p) return;
      pending.delete(m.id);
      if (m.error) p.reject(new Error(m.error.message)); else p.resolve(m.result);
      return;
    }
    if (m.method === 'Runtime.consoleAPICalled') {
      logs.push(`[console.${m.params.type}] ` + m.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
    } else if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      errors.push((d.exception && (d.exception.description || d.exception.value)) || d.text);
    } else if (m.method === 'Log.entryAdded') {
      if (m.params.entry.level === 'error') errors.push('[log] ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
    }
    handlers.forEach((h) => h(m));
  };

  const api = {
    logs, errors,
    send(method, params = {}) {
      const id = ++seq;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });
    },
    async init() {
      await api.send('Page.enable');
      await api.send('Runtime.enable');
      await api.send('Log.enable');
      // Matikan cache HTTP agar perubahan file lokal (mis. js/game.js hasil refactor)
      // tidak tertutup versi lama yang tersimpan di cache Chrome selama pengujian.
      await api.send('Network.enable');
      await api.send('Network.setCacheDisabled', { cacheDisabled: true });
    },
    async eval(expression) {
      const r = await api.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) {
        throw new Error('EVAL GAGAL: ' + JSON.stringify(r.exceptionDetails.exception?.description || r.exceptionDetails.text));
      }
      return r.result.value;
    },
    async navigate(url, wait = 900) {
      await api.send('Page.navigate', { url });
      await sleep(wait);
    },
    async setViewport(width, height, mobile = false, dpr = 1) {
      await api.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile });
      await api.send('Emulation.setTouchEmulationEnabled', { enabled: mobile, maxTouchPoints: mobile ? 5 : 1 });
      await sleep(300);
    },
    async mouseDown(x, y) {
      await api.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    },
    async mouseUp(x, y) {
      await api.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    },
    async center(sel) {
      const r = await api.rect(sel);
      return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
    },
    async screenshot(path, clip) {
      const params = { format: 'png', fromSurface: true };
      if (clip) params.clip = { ...clip, scale: clip.scale || 2 };
      const r = await api.send('Page.captureScreenshot', params);
      fs.mkdirSync(path.replace(/[\\/][^\\/]+$/, ''), { recursive: true });
      fs.writeFileSync(path, Buffer.from(r.data, 'base64'));
    },
    async keyEvent(type, code) {
      const [key, vk] = KEYS[code] || [code, 0];
      await api.send('Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    },
    async press(code, hold = 70) {
      await api.keyEvent('keyDown', code);
      await sleep(hold);
      await api.keyEvent('keyUp', code);
      await sleep(60);
    },
    async hold(code, ms) {
      await api.keyEvent('keyDown', code);
      await sleep(ms);
      await api.keyEvent('keyUp', code);
      await sleep(120);
    },
    async tap(x, y) {
      await api.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
      await api.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
      await sleep(80);
    },
    async click(sel) {
      return api.eval(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return 'MISSING'; el.click(); return 'OK'; })()`);
    },
    async waitFor(expr, timeout = 8000, step = 100) {
      const t0 = Date.now();
      while (Date.now() - t0 < timeout) {
        try { if (await api.eval(`!!(${expr})`)) return true; } catch (e) { /* lanjut */ }
        await sleep(step);
      }
      return false;
    },
    async waitHidden(sel, timeout = 8000) {
      return api.waitFor(`document.querySelector(${JSON.stringify(sel)}).classList.contains('hidden')`, timeout);
    },
    async waitShown(sel, timeout = 8000) {
      return api.waitFor(`!document.querySelector(${JSON.stringify(sel)}).classList.contains('hidden')`, timeout);
    },
    async save() {
      const raw = await api.eval(`localStorage.getItem('bintangFajar_save_v1')`);
      return raw ? JSON.parse(raw) : null;
    },
    async setSave(obj) {
      await api.eval(`localStorage.setItem('bintangFajar_save_v1', ${JSON.stringify(JSON.stringify(obj))})`);
    },
    async rect(sel) {
      return api.eval(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; })()`);
    },
    async close() { try { ws.close(); } catch (e) { /* abaikan */ } }
  };
  await api.init();
  return api;
}
