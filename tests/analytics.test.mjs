import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import { analyticsMarkup } from '../server/analytics.js';

test('Analytics is inserted only on the official public origin', () => {
  const env = { SITE_ORIGIN: 'https://example.test', GA4_MEASUREMENT_ID: 'G-TEST123' };
  assert.match(analyticsMarkup(new Request('https://example.test/'), env), /data-measurement-id="G-TEST123"/);
  assert.equal(analyticsMarkup(new Request('https://example.test/'), env, true), '');
  assert.equal(analyticsMarkup(new Request('https://preview.workers.dev/'), env), '');
  assert.equal(analyticsMarkup(new Request('https://example.test/'), { ...env, GA4_MEASUREMENT_ID: '"><script>' }), '');
});

function browser(choice) {
  const handlers = {}, clicks = {}, scripts = [], storage = new Map(choice ? [['saphia-analytics-consent', choice]] : []);
  const accept = { addEventListener: (name, fn) => { clicks.accept = fn; } };
  const banner = { hidden: false, querySelector: () => accept, append: el => { clicks.decline = () => el.click(); } };
  const document = {
    currentScript: { dataset: { measurementId: 'G-TEST123' } }, referrer: 'https://search.example/path?q=private',
    querySelector: () => banner, head: { append: script => scripts.push(script) },
    createElement: () => ({ addEventListener(name, fn) { this.click = fn; } }),
    addEventListener: (name, fn) => { handlers[name] = fn; },
  };
  const window = { addEventListener: (name, fn) => { handlers[name] = fn; } };
  vm.runInNewContext(fs.readFileSync('public/analytics.js', 'utf8'), {
    document, window, URL, location: { origin: 'https://example.test', pathname: '/' },
    localStorage: { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v) },
  });
  return { window, handlers, clicks, scripts };
}

test('No Google requests before consent; a declined choice stays untracked', () => {
  const pending = browser();
  assert.equal(pending.scripts.length, 0);
  pending.clicks.decline();
  pending.handlers['saphia:lead-saved']();
  assert.equal(pending.scripts.length, 0);
  assert.equal(browser('declined').scripts.length, 0);
});

test('Consented tracking records contact methods and saved leads without form values', () => {
  const b = browser(); b.clicks.accept(); b.clicks.accept();
  assert.equal(b.scripts.length, 1);
  b.handlers.click({ target: { closest: () => ({ getAttribute: () => 'tel:+84986026790' }) } });
  b.handlers['saphia:lead-saved']();
  const events = b.window.dataLayer.map(args => Array.from(args));
  const contact = events.find(args => args[1] === 'contact_click');
  assert.equal(contact[2].contact_method, 'phone');
  assert.deepEqual(Object.keys(contact[2]), ['contact_method']);
  const lead = events.find(args => args[1] === 'generate_lead');
  assert.deepEqual(Object.keys(lead[2]), ['form_name']);
  const config = events.find(args => args[0] === 'config')[2];
  assert.equal(config.page_referrer, 'https://search.example');
  assert.equal(config.allow_google_signals, false);
});
