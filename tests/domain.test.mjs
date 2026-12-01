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

test('Ordinary local entry points route the owner to the official website and CMS',async()=>{
 const env={STUDIO_ORIGIN:'https://duansunsaphiadanang.vn',ASSETS:{fetch:()=>new Response('local asset')}};
 for(const path of ['/','/admin','/admin/','/admin/index.html']){
  const response=await worker.fetch(new Request('http://127.0.0.1:8787'+path),env,{});
  assert.equal(response.status,200);const html=await response.text();assert(html.includes('/admin/official-site.js'));assert(html.includes('https://duansunsaphiadanang.vn'+path));
 }
 const local=await worker.fetch(new Request('http://127.0.0.1:8787/admin/?local=1'),env,{});
 assert.equal(local.status,200);assert.equal(await local.text(),'local asset');
});

test('Old local admin tabs cannot silently publish changes into the test database',async()=>{
 const response=await worker.fetch(new Request('http://127.0.0.1:8787/api/admin/publish',{method:'POST'}),{STUDIO_ORIGIN:'https://duansunsaphiadanang.vn'},{});
 assert.equal(response.status,409);assert((await response.json()).error.includes('duansunsaphiadanang.vn/admin/'));
});
