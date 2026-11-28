import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../server/worker.js';

test('Official domain redirects HTTP and www while preserving the path and query', async () => {
  const env = { SITE_ORIGIN: 'https://duansunsaphiadanang.vn', ASSETS: { fetch: () => new Response('asset') } };
  for (const origin of ['http://duansunsaphiadanang.vn', 'http://www.duansunsaphiadanang.vn', 'https://www.duansunsaphiadanang.vn']) {
    const response = await worker.fetch(new Request(origin + '/bai-viet?utm_source=test'), env, {});
    assert.equal(response.status, 308);
    assert.equal(response.headers.get('location'), env.SITE_ORIGIN + '/bai-viet?utm_source=test');
  }
  const response = await worker.fetch(new Request('https://preview.workers.dev/styles.css'), env, {});
  assert.equal(response.status, 200);
  assert.equal(await response.text(), 'asset');
});
