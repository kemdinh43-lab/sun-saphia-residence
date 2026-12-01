import test from 'node:test';
import assert from 'node:assert/strict';
import { cloudinaryEnabled,cloudinaryDeliveryUrl,uploadCloudinary,validateImage,getMedia } from '../server/media.js';
const env={CLOUDINARY_CLOUD_NAME:'sun-saphia-test',CLOUDINARY_API_KEY:'test-key',CLOUDINARY_API_SECRET:'test-secret'};
const id='12345678-1234-1234-1234-123456789012.png',publicId='sun-saphia/'+id.slice(0,-4);
const png=Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,0]);
test('Authenticated Cloudinary uploads send validated files from the server and preserve fixed IDs',async()=>{
 const result=await uploadCloudinary(env,png,'image/png',id,async(url,options)=>{
  assert.equal(url,'https://api.cloudinary.com/v1_1/sun-saphia-test/image/upload');
  assert.equal(options.headers.authorization,'Basic '+Buffer.from('test-key:test-secret').toString('base64'));
  assert.equal(options.body.get('public_id'),publicId);assert.equal(options.body.get('overwrite'),'false');
  assert.equal(options.body.get('allowed_formats'),'jpg,jpeg,png,webp');
  assert.deepEqual(new Uint8Array(await options.body.get('file').arrayBuffer()),png);
  return Response.json({public_id:publicId,resource_type:'image',format:'png',secure_url:'https://res.cloudinary.com/sun-saphia-test/image/upload/v1/'+publicId+'.png'});
 });
 assert.equal(result.publicId,publicId);assert(result.url.includes('/sun-saphia-test/'));
});
test('Uploads reject unavailable credentials and upstream errors without leaking provider credentials',async()=>{
 assert(!cloudinaryEnabled({...env,CLOUDINARY_API_SECRET:''}));assert(!cloudinaryEnabled({...env,CLOUDINARY_CLOUD_NAME:'../evil'}));
 await assert.rejects(uploadCloudinary({},png,'image/png',id),error=>error.status===503);
 for(const response of [Response.json({error:{message:'test-secret'}},{status:401}),Response.json({public_id:'other',resource_type:'image',format:'png'}),new Response('invalid')]) {
  await assert.rejects(uploadCloudinary(env,png,'image/png',id,async()=>response),error=>error.status===502&&!error.message.includes('test-secret'));
 }
});
test('Public media delivery redirects only to this Cloudinary image environment',async()=>{
 const url='https://res.cloudinary.com/sun-saphia-test/image/upload/v1/'+publicId+'.png';
 assert.equal(cloudinaryDeliveryUrl(url,env.CLOUDINARY_CLOUD_NAME),url);
 for(const bad of ['https://evil.test/file.png','https://res.cloudinary.com/other/image/upload/file.png','https://res.cloudinary.com/sun-saphia-test/raw/upload/file.html','https://res.cloudinary.com/sun-saphia-test/image/upload/../../other/file.png'])assert.throws(()=>cloudinaryDeliveryUrl(bad,env.CLOUDINARY_CLOUD_NAME));
 const fake={...env,DB:{prepare:()=>({bind:()=>({first:async()=>({provider:'cloudinary',delivery_url:url})})})}};
 const response=await getMedia(fake,id);assert.equal(response.status,302);assert.equal(response.headers.get('location'),url);
 await assert.rejects(getMedia(fake,'../../index.html'),error=>error.status===404);
});
test('Uploaded bytes must match the declared supported image type',()=>{
 validateImage(png,'image/png');assert.throws(()=>validateImage(png,'image/jpeg'));assert.throws(()=>validateImage(new TextEncoder().encode('<svg onload=alert(1)>'),'image/png'));
});
