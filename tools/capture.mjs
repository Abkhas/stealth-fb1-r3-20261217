// Headless Chrome capture for the four delivered screenshots. Serves game/ with serve.ts,
// opens each ?shot= view in Chrome via the DevTools protocol, waits for window.__shotReady,
// then saves the canvas as a JPEG capped under the 256 KB dossier limit.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const root = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const outDir = resolve(process.argv[2] || join(root, 'screenshots'));
const only = process.argv[3] ? process.argv[3].split(',') : null;
const HTTP_PORT = 18000 + Math.floor(Math.random() * 900);
const CDP_PORT = 9500 + Math.floor(Math.random() * 400);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const MAX_BYTES = 258000;

const SHOTS = [
  ['cover', '1-cover.jpg'],
  ['recovery', '2-recovery.jpg'],
  ['almanac', '3-almanac.jpg'],
  ['grade', '4-grade.jpg'],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(fn, ms, label) {
  const t0 = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error(`timeout: ${label}`);
    await sleep(120);
  }
}

function connect(wsUrl) {
  return new Promise((resolveConn, reject) => {
    const ws = new WebSocket(wsUrl);
    let id = 0;
    const pending = new Map();
    const listeners = [];
    ws.addEventListener('open', () => {
      resolveConn({
        send(method, params = {}) {
          id += 1;
          const myId = id;
          ws.send(JSON.stringify({ id: myId, method, params }));
          return new Promise((res, rej) => pending.set(myId, { res, rej }));
        },
        on(fn) {
          listeners.push(fn);
        },
        close() {
          ws.close();
        },
      });
    });
    ws.addEventListener('error', (e) => reject(new Error(`ws error ${e.message || ''}`)));
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) p.rej(new Error(`${msg.error.message}`));
        else p.res(msg.result);
      } else if (msg.method) {
        for (const fn of listeners) fn(msg);
      }
    });
  });
}

async function main() {
  mkdirSync(outDir, { recursive: true });
  const profile = join(tmpdir(), `nt-capture-${Date.now()}`);
  const server = spawn(process.execPath, [join(root, 'serve.ts'), '--port', String(HTTP_PORT)], { cwd: root, stdio: 'ignore' });
  const chrome = spawn(
    CHROME,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--no-first-run',
      '--no-default-browser-check',
      '--mute-audio',
      '--force-device-scale-factor=1',
      '--window-size=1024,640',
      `--user-data-dir=${profile}`,
      `--remote-debugging-port=${CDP_PORT}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  try {
    await waitFor(async () => {
      try {
        const r = await fetch(`http://127.0.0.1:${HTTP_PORT}/index.html`);
        const body = await r.text();
        return body.includes('THE NIGHT TRAIN');
      } catch (err) {
        return false;
      }
    }, 10000, 'local server');
    const page = await waitFor(async () => {
      try {
        const r = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
        const list = await r.json();
        return list.find((t) => t.type === 'page');
      } catch (err) {
        return null;
      }
    }, 15000, 'chrome devtools');
    const cdp = await connect(page.webSocketDebuggerUrl);
    const errors = [];
    cdp.on((msg) => {
      if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params.exceptionDetails;
        errors.push(`exception: ${d.text} ${d.exception ? d.exception.description : ''}`);
        console.error('PAGE', errors[errors.length - 1]);
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        errors.push(`console.error: ${msg.params.args.map((a) => a.value || a.description).join(' ')}`);
        console.error('PAGE', errors[errors.length - 1]);
      } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
        errors.push(`log: ${msg.params.entry.text} ${msg.params.entry.url || ''}`);
        console.error('PAGE', errors[errors.length - 1]);
      } else if (msg.method === 'Network.responseReceived' && msg.params.response.status >= 400) {
        console.error('HTTP', msg.params.response.status, msg.params.response.url);
      }
    });
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Network.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 640, deviceScaleFactor: 1, mobile: false });

    for (const [name, file] of SHOTS) {
      if (only && !only.includes(name)) continue;
      errors.length = 0;
      const url = `http://127.0.0.1:${HTTP_PORT}/index.html?shot=${name}`;
      await cdp.send('Page.navigate', { url });
      await waitFor(async () => {
        const r = await cdp.send('Runtime.evaluate', { expression: 'Boolean(window.__shotReady)', returnByValue: true });
        return r.result && r.result.value === true;
      }, 15000, `shot ${name}`);
      if (errors.length) throw new Error(`${name} page errors:\n${errors.join('\n')}`);
      const dims = await cdp.send('Runtime.evaluate', { expression: '(() => { const c = document.getElementById("game"); return c.width + "x" + c.height; })()', returnByValue: true });
      let quality = 0.9;
      let buf = null;
      for (;;) {
        const r = await cdp.send('Runtime.evaluate', {
          expression: `document.getElementById("game").toDataURL("image/jpeg", ${quality})`,
          returnByValue: true,
        });
        const dataUrl = r.result.value;
        buf = Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
        if (buf.length <= MAX_BYTES || quality <= 0.5) break;
        quality -= 0.05;
      }
      const out = join(outDir, file);
      writeFileSync(out, buf);
      console.log(`${file}: ${buf.length} bytes, canvas ${dims.result.value}, quality ${quality.toFixed(2)}`);
    }
    cdp.close();
  } finally {
    chrome.kill();
    server.kill();
    await sleep(400);
    try {
      if (existsSync(profile)) rmSync(profile, { recursive: true, force: true });
    } catch (err) {
      // profile cleanup is best effort
    }
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
