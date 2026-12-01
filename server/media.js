import { HttpError, bytes, json } from './http.js';
import { imageDimensions } from './image-dimensions.js';

export function cloudinaryEnabled(env) {
  return /^[a-z0-9_-]{1,100}$/.test(env.CLOUDINARY_CLOUD_NAME || '') && Boolean(env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);
}
export const mediaEnabled = env => cloudinaryEnabled(env) || Boolean(env.MEDIA);
const unavailable = () => new HttpError(503,'Kho ảnh chưa được kết nối. Vui lòng thử lại sau.');
const upstreamError = () => new HttpError(502,'Kho ảnh chưa tiếp nhận được tệp. Vui lòng kiểm tra hạn mức hoặc thử lại sau.');
export function validateImage(data,type) {
  const signature = [...data.slice(0,12)].map(n=>String.fromCharCode(n)).join('');
  const valid = (type === 'image/png' && [137,80,78,71,13,10,26,10].every((n,i)=>data[i]===n))
    || (type === 'image/jpeg' && data[0]===255 && data[1]===216 && data[2]===255)
    || (type === 'image/webp' && signature.startsWith('RIFF') && signature.slice(8,12)==='WEBP');
  if (!valid) throw new HttpError(415,'Chỉ nhận PNG, JPEG hoặc WebP hợp lệ, tối đa 8 MB.');
}
export function cloudinaryDeliveryUrl(value,cloud) {
  try {
    const url=new URL(value);
    if(url.protocol==='https:' && url.hostname==='res.cloudinary.com' && !url.username && !url.password && !url.port && url.pathname.startsWith('/'+cloud+'/image/upload/')) return url.href;
  } catch {}
  throw upstreamError();
}
function credentials(env) { return 'Basic '+btoa(env.CLOUDINARY_API_KEY+':'+env.CLOUDINARY_API_SECRET); }
export async function uploadCloudinary(env,data,type,id,requestFetch=fetch) {
  if(!cloudinaryEnabled(env)) throw unavailable();
  const publicId='sun-saphia/'+id.replace(/\.[a-z]+$/,'');
  const form=new FormData();
  form.set('file',new Blob([data],{type}),id);
  form.set('public_id',publicId); form.set('overwrite','false');
  form.set('allowed_formats','jpg,jpeg,png,webp');
  let response;
  try { response=await requestFetch(`https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`,{
    method:'POST',headers:{authorization:credentials(env)},body:form,signal:AbortSignal.timeout(25000)
  }); } catch { throw upstreamError(); }
  let result; try { result=await response.json(); } catch { throw upstreamError(); }
  if(!response.ok || result.public_id!==publicId || result.resource_type!=='image' || !['jpg','jpeg','png','webp'].includes(result.format)) throw upstreamError();
  return {publicId,url:cloudinaryDeliveryUrl(result.secure_url,env.CLOUDINARY_CLOUD_NAME)};
}
async function discardCloudinary(env,publicId) {
  const form=new FormData(); form.set('public_id',publicId);
  const response=await fetch(`https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/destroy`,{method:'POST',headers:{authorization:credentials(env)},body:form,signal:AbortSignal.timeout(10000)});
  if(!response.ok) throw new Error('Media rollback failed');
}
export async function uploadMedia(request,env,ctx) {
  if(!mediaEnabled(env))throw unavailable();
  const data=await bytes(request,8*1024*1024),type=request.headers.get('content-type')?.split(';')[0];
  validateImage(data,type);
  const dimensions=imageDimensions(data,type);
  const ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[type],id=crypto.randomUUID()+'.'+ext;
  let name;try{name=decodeURIComponent(request.headers.get('x-file-name')||'image.'+ext).slice(0,200);}catch{throw new HttpError(400,'Tên ảnh không hợp lệ.');}
  if(cloudinaryEnabled(env)) {
    const uploaded=await uploadCloudinary(env,data,type,id);
    try {
      await env.DB.prepare("INSERT INTO media(id,original_name,content_type,size,provider,public_id,delivery_url) VALUES(?,?,?,?,'cloudinary',?,?)")
        .bind(id,name,type,data.byteLength,uploaded.publicId,uploaded.url).run();
    } catch(error) {
      ctx.waitUntil(discardCloudinary(env,uploaded.publicId).catch(()=>console.error('Media rollback requires review',{id})));
      throw error;
    }
  } else {
    await env.MEDIA.put(id,data,{httpMetadata:{contentType:type}});
    try {await env.DB.prepare('INSERT INTO media(id,original_name,content_type,size) VALUES(?,?,?,?)').bind(id,name,type,data.byteLength).run();}
    catch(error){await env.MEDIA.delete(id);throw error;}
  }
  return json({id,url:'/media/'+id,original_name:name,...dimensions},201);
}
export async function getMedia(env,id) {
  if(!/^[a-f0-9-]{36}\.(png|jpg|webp)$/.test(id))throw new HttpError(404,'Không tìm thấy ảnh.');
  const item=await env.DB.prepare('SELECT provider,delivery_url FROM media WHERE id=?').bind(id).first();
  if(item?.provider==='cloudinary') {
    const url=cloudinaryDeliveryUrl(item.delivery_url,env.CLOUDINARY_CLOUD_NAME);
    return new Response(null,{status:302,headers:{location:url,'cache-control':'public, max-age=300'}});
  }
  if(!env.MEDIA)throw new HttpError(404,'Không tìm thấy ảnh.');
  const object=await env.MEDIA.get(id);
  if(!object)throw new HttpError(404,'Không tìm thấy ảnh.');
  const headers=new Headers({'cache-control':'public, max-age=31536000, immutable'});
  object.writeHttpMetadata(headers);headers.set('etag',object.httpEtag);
  return new Response(object.body,{headers});
}
