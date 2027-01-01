import { test } from 'node:test';
import assert from 'node:assert/strict';
import { env } from 'cloudflare:workers';
import { crossSiteWrite } from '@/lib/server/same-origin';
import { dataGate } from '@/lib/server/data-gate';
import { renderWithNonce } from '@/lib/server/page-policy';
import { openAiUsageScope, providerKey, serverKeys } from '@/lib/server/ai-gate';
import { massiveApiKey } from '@/lib/server/dividend-pay-sources';

const site = 'https://tracker.example.workers.dev';
const request = (method, headers = {}, url = `${site}/api/trades/batch`) => new Request(url, { method, headers });
const reset = () => { for (const key of Object.keys(env)) delete env[key]; };

test('reads are never treated as cross-site writes', () => {
  assert.equal(crossSiteWrite(request('GET', { 'Sec-Fetch-Site': 'cross-site' })), null);
  assert.equal(crossSiteWrite(request('HEAD', { Origin: 'https://evil.example' })), null);
});

test('writes from the site itself pass', () => {
  assert.equal(crossSiteWrite(request('POST', { 'Sec-Fetch-Site': 'same-origin', Origin: site })), null);
  assert.equal(crossSiteWrite(request('DELETE', { 'Sec-Fetch-Site': 'same-origin' })), null);
  // Older browsers without Sec-Fetch-Site still send Origin.
  assert.equal(crossSiteWrite(request('PUT', { Origin: site })), null);
  // Not a browser at all (curl, scripts): there is no signed-in session to borrow.
  assert.equal(crossSiteWrite(request('POST')), null);
});

test('writes another site sends are refused', async () => {
  for (const headers of [
    { 'Sec-Fetch-Site': 'cross-site', Origin: 'https://evil.example' },
    // Another worker of the same account is same-site, but not this origin.
    { 'Sec-Fetch-Site': 'same-site', Origin: 'https://other.example.workers.dev' },
    { Origin: 'https://evil.example' },
    { Origin: 'null' },
  ]) {
    const response = crossSiteWrite(request('POST', headers));
    assert.ok(response, JSON.stringify(headers));
    assert.equal(response.status, 403);
    assert.equal((await response.json()).code, 'cross-site');
  }
});

test('the data gate refuses cross-site writes even when data is opened on purpose', async () => {
  reset();
  env.DATA_ACCESS = 'open';
  const response = await dataGate(request('POST', { 'Sec-Fetch-Site': 'cross-site' }));
  assert.equal(response?.status, 403);
  assert.equal(await dataGate(request('POST', { 'Sec-Fetch-Site': 'same-origin' })), null);
});

test('without Access configured the data stays closed except on localhost', async () => {
  reset();
  const remote = await dataGate(request('GET'));
  assert.equal(remote?.status, 503);
  assert.equal((await remote.json()).code, 'access-not-configured');
  assert.equal(await dataGate(request('GET', {}, 'http://localhost:3000/api/trades')), null);
  assert.equal(await dataGate(request('GET', {}, 'http://127.0.0.1:8787/api/trades')), null);
});

test('with Access configured a request without a token is turned away', async () => {
  reset();
  env.ACCESS_TEAM_DOMAIN = 'team.cloudflareaccess.com';
  env.ACCESS_AUD = 'a'.repeat(64);
  const response = await dataGate(request('GET'));
  assert.equal(response?.status, 401);
  assert.equal((await response.json()).code, 'access-required');
  reset();
});

test('the Content-Security-Policy keeps everything on the site except the two font hosts', async () => {
  const { default: config } = await import('../next.config.ts');
  const rules = await config.headers();
  // Both the page itself and every path under it carry the policy.
  assert.deepEqual(rules.map((rule) => rule.source), ['/', '/:path*']);
  for (const rule of rules) {
    const policy = rule.headers.find((header) => header.key === 'Content-Security-Policy').value;
    const directives = Object.fromEntries(policy.split('; ').map((part) => [part.split(' ')[0], part.split(' ').slice(1)]));
    // Nothing may be sent or fetched anywhere but this origin.
    assert.deepEqual(directives['connect-src'], ["'self'"]);
    assert.deepEqual(directives['default-src'], ["'self'"]);
    assert.deepEqual(directives['form-action'], ["'self'"]);
    assert.deepEqual(directives['object-src'], ["'none'"]);
    assert.deepEqual(directives['frame-ancestors'], ["'self'"]);
    assert.ok(!directives['script-src'].includes("'unsafe-eval'"));
    assert.ok(!directives['script-src'].includes("'unsafe-inline'"));
    // The only other hosts in the whole policy are Google's font hosts.
    const hosts = policy.match(/https?:\/\/[^\s;]+/g) ?? [];
    assert.deepEqual(hosts.sort(), ['https://fonts.googleapis.com', 'https://fonts.gstatic.com']);
    assert.ok(!/(^|\s)(\*|https:|http:|ws:|wss:)(\s|;|$)/.test(policy));
  }
});

test('each HTML render gets its own trusted nonce and keeps the rest of the policy', async () => {
  const input = new Request(site, { headers: {
    'X-OptionFlow-Nonce': 'from-client', 'Content-Security-Policy': "script-src 'nonce-from-client'",
  } });
  const { default: config } = await import('../next.config.ts');
  const policy = (await config.headers())[0].headers.find(h => h.key === 'Content-Security-Policy').value;
  const nonces = new Set();
  for (let i = 0; i < 2; i++) {
    const page = await renderWithNonce(input, async req => {
      const nonce = req.headers.get('x-optionflow-nonce');
      assert.match(nonce, /^[A-Za-z0-9+/]{24}$/);
      assert.equal(req.headers.get('Content-Security-Policy'), `script-src 'self' 'nonce-${nonce}'`);
      nonces.add(nonce);
      return new Response(nonce, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': policy, ETag: 'test' } });
    });
    const nonce = await page.text();
    assert.equal(page.headers.get('Content-Security-Policy').split('; ').find(s => s.startsWith('script-src ')), `script-src 'self' 'nonce-${nonce}'`);
    assert.match(page.headers.get('Content-Security-Policy'), /object-src 'none'/);
    assert.equal(page.headers.get('ETag'), null);
    assert.match(page.headers.get('Cache-Control'), /no-store/);
  }
  assert.equal(nonces.size, 2);
  const image = new Response('image', { headers: { 'Content-Type': 'image/svg+xml', 'Content-Security-Policy': 'sandbox' } });
  assert.equal(await renderWithNonce(input, async () => image), image);
});

test('previews do not use paid server keys even after a valid Access sign-in', async t => {
  reset();
  t.after(reset);
  Object.assign(env, { OPTIONFLOW_PREVIEW: '1', OPENAI_API_KEY: 'production', ANTHROPIC_API_KEY: 'production',
    OPENAI_ADMIN_KEY: 'production', MASSIVE_API_KEY: 'production' });
  const gate = { mode: 'access', email: null };
  assert.deepEqual(serverKeys(gate), { openai: false, anthropic: false });
  for (const key of ['openai', 'anthropic']) assert.equal(providerKey(request('GET'), gate, key), null);
  assert.equal(await openAiUsageScope(request('GET'), gate), null);
  assert.equal(massiveApiKey(), '');
  const supplied = 'explicit-preview-key-for-tests';
  assert.equal(providerKey(request('GET', { 'x-openai-key': supplied }), gate, 'openai'), supplied);
  delete env.OPTIONFLOW_PREVIEW;
  assert.equal(providerKey(request('GET'), gate, 'openai'), 'production');
  assert.equal(massiveApiKey(), 'production');
});
