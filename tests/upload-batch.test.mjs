import test from 'node:test';
import assert from 'node:assert/strict';
import {uploadBatch} from '../public/admin/upload-batch.js';
test('Batch uploads serialize requests, keep successful images and continue after individual failures',async()=>{
 const files=['a.webp','bad.png','c.jpg'],calls=[];let active=0;
 const rows=await uploadBatch(files,{upload:async file=>{assert.equal(active++,0);calls.push(file);await Promise.resolve();active--;if(file==='bad.png')throw new Error('Invalid image');return{url:'/media/'+file};}});
 assert.deepEqual(calls,files);assert.deepEqual(rows.map(row=>row.status),['success','error','success']);assert.equal(rows[1].error,'Invalid image');
 const retried=await uploadBatch(rows.filter(row=>row.status!=='success').map(row=>row.file),{upload:async file=>{assert.equal(file,'bad.png');return{url:'/media/retry.png'};}});assert.equal(retried[0].status,'success');
});
test('Stopping leaves remaining files retryable and an expired session stops the queue',async()=>{
 let stop=false;const rows=await uploadBatch(['a','b','c'],{upload:async()=>{stop=true;return{};},shouldStop:()=>stop});assert.deepEqual(rows.map(row=>row.status),['success','stopped','stopped']);
 const denied=await uploadBatch(['a','b'],{upload:async()=>{const error=new Error('Expired session');error.status=401;throw error;}});assert.deepEqual(denied.map(row=>row.status),['error','stopped']);
 await assert.rejects(uploadBatch(new Array(21).fill('x'),{upload:async()=>{throw new Error('must not upload');}}),/20/);
});
