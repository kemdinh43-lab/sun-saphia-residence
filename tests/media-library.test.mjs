import test from 'node:test';
import assert from 'node:assert/strict';
import {mediaLibrary} from '../server/media-library.js';
import {defaults} from '../server/content.js';
test('Library includes current artwork and deduplicates draft, published and uploaded images',()=>{
 const id='12345678-1234-1234-1234-123456789012.webp',url='/media/'+id;
 const uploaded=[{id,original_name:'Ảnh khách tải lên',size:1000}];
 const changed={...defaults,'section.0.image.0.src':url};
 const items=mediaLibrary(uploaded,[defaults,changed,changed]);
 assert.equal(items.filter(item=>item.url===url).length,1);
 assert(items.find(item=>item.url===url).in_use);
 assert(items.some(item=>item.url==='/assets/sun-saphia-heritage-apsara.webp'));
 for(const field of Object.keys(defaults).filter(key=>key.endsWith('.src'))){const source=defaults[field];assert(items.some(item=>item.url===(source.startsWith('assets/')?'/'+source:source)));}
 const extra=mediaLibrary([],[{'section.0.image.0.src':'https://images.example.test/cover.webp','section.0.image.0.alt':'Ảnh bìa mới'}]);
 assert(extra.some(item=>item.original_name==='Ảnh bìa mới'&&item.url==='https://images.example.test/cover.webp'));
 assert(!mediaLibrary([],[{'section.0.image.0.src':'javascript:alert(1)'}]).some(item=>item.url.startsWith('javascript:')));
});
