// Runs the built site (../dist) the way the desktop app does, with a throwaway data folder.
// Needs `npm run build` at the repo root first.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { keyHeader, pickPort, seedDefaultBackground, startServer } from '../server.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const siteDir = path.resolve(here, '..', '..', 'dist');
const backgroundJpeg = path.resolve(here, '..', 'resources', 'default-background.jpg');
// A folder name with Chinese characters and a space, like many Windows user folders.
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'optionflow 測試-'));
const port = 48620;
after(() => fs.rmSync(dataDir, { recursive: true, force: true }));

/** What a port on this computer says to a caller that is not the app: the HTTP status, or that it hangs up. */
const knock = (to, { path: where = '/', method = 'GET', headers = {}, body } = {}) => new Promise((resolve) => {
  const request = http.request({ host: '127.0.0.1', port: to, path: where, method, headers }, (response) => {
    response.resume().on('end', () => resolve(response.statusCode));
  });
  request.on('error', (error) => resolve(error.code === 'ECONNREFUSED' ? 'nobody there' : 'hangs up'));
  request.end(body);
});

test('the site, its data routes and the bundled background work, and the data survives a restart', async () => {
  let server = await startServer({ siteDir, dataDir, port });
  try {
    assert.match(server.url, /^http:\/\/127\.0\.0\.1:\d+$/);
    const page = await server.fetch('/');
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, /OptionFlow/);
    const policy = page.headers.get('content-security-policy') ?? '';
    const scriptPolicy = policy.split(';').find(part => part.trim().startsWith('script-src ')) ?? '';
    const nonce = scriptPolicy.match(/'nonce-([^']+)'/)?.[1];
    assert.ok(nonce, 'the built Worker sets a document nonce');
    assert.doesNotMatch(scriptPolicy, /unsafe-inline|unsafe-eval/);
    const inline = [...html.matchAll(/<script\b([^>]*)>/gi)]
      .map(match => match[1]).filter(attrs => !/\bsrc=|type="application\//i.test(attrs));
    assert.ok(inline.length >= 2, 'the two initial theme scripts are present');
    for (const attrs of inline) assert.ok(attrs.includes(`nonce="${nonce}"`), 'all inline scripts including streamed data use the page nonce');
    const logo = await server.fetch('/optionflow-logo.png');
    assert.equal(logo.status, 200, 'static files are served');
    await logo.arrayBuffer(); // An answer left half read keeps the server from stopping for up to a minute.

    const { trades } = await (await server.fetch('/api/trades')).json();
    assert.ok(trades.length > 0, 'a new install shows the sample trades');

    assert.equal(await seedDefaultBackground(server, backgroundJpeg), true);
    assert.equal(await seedDefaultBackground(server, backgroundJpeg), false, 'only once');

    const saved = await server.fetch('/api/cash-flows', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date: '2026-10-01', kind: 'deposit', amount: 1000, note: 'test deposit' }),
    });
    assert.ok(saved.ok, `deposit saved (HTTP ${saved.status})`);
  } finally {
    await server.dispose();
  }

  server = await startServer({ siteDir, dataDir, port });
  try {
    const { flows } = await (await server.fetch('/api/cash-flows')).json();
    assert.equal(flows.length, 1, 'the deposit is still there after a restart');
    const background = await (await server.fetch('/api/background')).json();
    assert.equal(background.exists, true);
    const image = await server.fetch(background.imageUrl);
    assert.equal(image.headers.get('content-type'), 'image/jpeg');
    assert.ok(Buffer.from(await image.arrayBuffer()).equals(fs.readFileSync(backgroundJpeg)), 'the picture itself');
  } finally {
    await server.dispose();
  }
});

test('only the app (with its launch key) is answered; other programs and sites are refused', async () => {
  const server = await startServer({ siteDir, dataDir, port });
  try {
    // Another program, browser or user on this computer: no key, nothing at all, not even the page.
    for (const pathname of ['/', '/api/trades', '/api/backup', '/optionflow-logo.png']) {
      assert.equal((await fetch(`${server.url}${pathname}`)).status, 403, pathname);
    }
    assert.equal((await fetch(`${server.url}/api/trades`, { headers: { [keyHeader]: 'guess' } })).status, 403, 'a wrong key');
    // Nor by the ways Miniflare offers a developer: a header that names the worker to ask, and its own addresses.
    const named = { 'MF-Route-Override': 'site' };
    const json = { 'Content-Type': 'application/json' };
    for (const [what, request] of [
      ['reading', { path: '/api/trades', headers: named }],
      ['reading from a web page whose name points at this computer', { path: '/api/trades', headers: { ...named, Host: 'evil.example', 'MF-Original-URL': `${server.url}/api/trades` } }],
      ['writing', { path: '/api/cash-flows', method: 'POST', headers: { ...named, ...json }, body: JSON.stringify({ date: '2026-10-02', kind: 'deposit', amount: 5 }) }],
      ['stored files', { path: '/cdn-cgi/local/r2/public/optionflow-files/x' }],
      ['the explorer', { path: '/cdn-cgi/explorer/api/d1/database' }],
      ['a scheduled run', { path: '/cdn-cgi/handler/scheduled' }],
    ]) assert.equal(await knock(server.port, request), 403, what);
    const { flows } = await (await server.fetch('/api/cash-flows')).json();
    assert.equal(flows.length, 1, 'nothing was written');
    // With the key, the site's own checks still hold: a page that points its name at 127.0.0.1
    // (DNS rebinding) arrives with its own Host, and another site's write is refused.
    assert.equal((await server.fetch('http://evil.example/api/trades')).status, 503);
    const crossSite = await server.fetch('/api/cash-flows', { method: 'POST', headers: { 'Sec-Fetch-Site': 'cross-site', 'Content-Type': 'application/json' }, body: '{}' });
    assert.equal(crossSite.status, 403);
  } finally {
    await server.dispose();
  }
});

test('the second server Miniflare opens in the app hangs up on everyone', async () => {
  // Every server this process opens, whatever it is for.
  const { listen } = net.Server.prototype;
  const opened = [];
  net.Server.prototype.listen = function (...rest) { opened.push(this); return listen.apply(this, rest); };
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'optionflow-planted-'));
  let server;
  try {
    server = await startServer({ siteDir, dataDir, port });
    const ports = opened.filter((one) => one.listening).map((one) => one.address().port);
    assert.ok(ports.length > 0, 'the test sees the server');
    // What any web page can send: a plain form post. It used to write a file of any kind into any folder.
    const where = path.relative(path.join(os.tmpdir(), 'miniflare-x', 'files'), folder);
    const post = { path: `/core/store-temp-file?prefix=${encodeURIComponent(where)}&extension=bat`, method: 'POST', headers: { Origin: 'https://evil.example', 'Content-Type': 'text/plain' }, body: 'planted' };
    for (const one of ports) {
      assert.equal(await knock(one, post), 'hangs up');
      assert.equal(await knock(one, { path: '/core/public-url' }), 'hangs up');
    }
    assert.deepEqual(fs.readdirSync(folder), []);
  } finally {
    net.Server.prototype.listen = listen;
    await server?.dispose();
    fs.rmSync(folder, { recursive: true, force: true });
  }
});

test('a workerd left running by a crashed app is stopped on the next launch, and the port is kept', async () => {
  const crashDir = fs.mkdtempSync(path.join(os.tmpdir(), 'optionflow-crash-'));
  const crashPort = 48660;
  try {
    // An app that starts its server, notes its workerd, then dies without stopping it.
    const script = `
      import { startServer } from ${JSON.stringify(new URL('../server.mjs', import.meta.url).href)};
      import fs from 'node:fs';
      const server = await startServer({ siteDir: ${JSON.stringify(siteDir)}, dataDir: ${JSON.stringify(crashDir)}, port: ${crashPort} });
      const lock = ${JSON.stringify(path.join(crashDir, 'server.json'))};
      for (let i = 0; i < 200; i += 1) { try { if (JSON.parse(fs.readFileSync(lock, 'utf8')).workerdPid) break; } catch {} await new Promise((r) => setTimeout(r, 100)); }
      console.log(JSON.stringify({ port: server.port, lock: JSON.parse(fs.readFileSync(lock, 'utf8')) }));
      process.kill(process.pid, 'SIGKILL');
    `;
    const child = spawn(process.execPath, ['--input-type=module', '-e', script], { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = '';
    child.stdout.on('data', (chunk) => { out += chunk; });
    await new Promise((resolve) => child.on('exit', resolve));
    const crashed = JSON.parse(out.trim().split('\n').pop());
    assert.equal(crashed.port, crashPort);
    assert.ok(crashed.lock.workerdPid, 'the app noted its workerd');
    // On Linux and macOS workerd outlives the app; Windows ends it with the app (libuv's job object).
    const leftover = await new Promise((resolve) => { const socket = net.connect(crashPort, '127.0.0.1', () => { socket.end(); resolve(true); }); socket.on('error', () => resolve(false)); });
    if (process.platform !== 'win32') assert.equal(leftover, true, 'the crashed app left workerd running');

    const server = await startServer({ siteDir, dataDir: crashDir, port: crashPort });
    try {
      assert.equal(server.port, crashPort, 'the next launch gets its own port back');
      // Gone, or (in a container whose init does not reap) a zombie that no longer runs.
      const stillRunning = (() => {
        try { process.kill(crashed.lock.workerdPid, 0); } catch { return false; }
        try { return !/\)\s+Z\s/.test(fs.readFileSync(`/proc/${crashed.lock.workerdPid}/stat`, 'utf8')); } catch { return true; }
      })();
      assert.equal(stillRunning, false, 'the leftover is gone');
    } finally {
      await server.dispose();
    }
  } finally {
    fs.rmSync(crashDir, { recursive: true, force: true });
  }
});

test('a busy port moves the server to the next free one', async () => {
  const blocker = net.createServer();
  await new Promise((resolve) => blocker.listen(port + 5, '127.0.0.1', resolve));
  try {
    assert.equal(await pickPort(port + 5), port + 6);
  } finally {
    await new Promise((resolve) => blocker.close(resolve));
  }
});
