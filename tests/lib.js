// Shared test harness: a tiny static server, a headless browser, a fake MIDI
// output/input, and a check() that records pass/fail. No test framework needed.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.md': 'text/plain', '.json': 'application/json' };

function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p === '/') p = '/index.html';
      const file = path.join(ROOT, p);
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404); res.end(); return;
      }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

async function launch() {
  const executablePath = fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined;
  return chromium.launch(executablePath ? { executablePath } : {});
}

// One context object per test file.
async function makeContext(browser, base, record) {
  const page = await browser.newPage({ viewport: { width: 1300, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(base + '/index.html');
  await page.waitForTimeout(400);
  const t = {
    page, errors,
    sleep: (ms) => page.waitForTimeout(ms),
    eval: (fn, arg) => page.evaluate(fn, arg),
    status: () => page.evaluate(() => document.getElementById('status').textContent),
    check(name, ok, detail) { record(name, !!ok, detail); },
    eq(name, actual, expected) {
      const a = JSON.stringify(actual), e = JSON.stringify(expected);
      record(name, a === e, 'got ' + a + ', wanted ' + e);
    },
    // Capture everything the app sends in window.__sent as {bytes, ts, at}.
    fakeOut: () => page.evaluate(() => {
      window.__sent = [];
      state.output = { send: (bytes, ts) => window.__sent.push({ bytes: Array.from(bytes), ts: ts == null ? null : ts, at: performance.now() }) };
    }),
    sent: () => page.evaluate(() => window.__sent),
    clearSent: () => page.evaluate(() => { window.__sent.length = 0; }),
    // A fake MIDI input port wired through the app's real attach path.
    fakeIn: (id, name) => page.evaluate(([id, name]) => {
      const port = { id, name };
      state.midiAccess = state.midiAccess || {};
      state.midiAccess.inputs = new Map([[id, port]]);
      state.midiAccess.outputs = state.midiAccess.outputs || new Map();
      attachExternalInputListeners();
      window.__in = port;
      renderMidiTab();
    }, [id, name]),
    midiIn: (bytes) => page.evaluate((b) => window.__in.onmidimessage({ data: new Uint8Array(b) }), bytes),
  };
  return t;
}

module.exports = { serve, launch, makeContext };
