import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {imageDimensions} from '../server/image-dimensions.js';
test('Upload dimension checks read actual WebP dimensions and reject malformed or oversized images',async()=>{
 const bytes=new Uint8Array(await readFile('public/assets/sun-saphia-hero-panorama-960.webp'));
 assert.deepEqual(imageDimensions(bytes,'image/webp'),{width:960,height:411});
 assert.throws(()=>imageDimensions(new Uint8Array(12),'image/jpeg'));
 const png=new Uint8Array(24),view=new DataView(png.buffer);view.setUint32(16,9000);view.setUint32(20,1000);
 assert.throws(()=>imageDimensions(png,'image/png'));
 view.setUint32(16,1200);view.setUint32(20,200);assert.throws(()=>imageDimensions(png,'image/png'));
});
