// Catalog existing artwork without uploading duplicates or changing public image URLs.
import fs from 'node:fs/promises';
const schema=JSON.parse(await fs.readFile('server/content-schema.json','utf8'));
const catalog=new Map();
for(const field of schema.filter(field=>field.type==='image')){
 const url=field.default.replace(/^\/?assets\//,'/assets/');
 if(!url.startsWith('/assets/'))continue;
 const alt=schema.find(other=>other.key===field.key.replace(/\.src$/,'.alt'))?.default;
 const title=schema.find(other=>other.key===field.key.replace(/\.image$/,'.title'))?.default;
 if(!catalog.has(url))catalog.set(url,{url,original_name:alt||title||field.section+' · '+field.group});
}
for(const [name,label] of Object.entries({'sun-saphia-heritage-apsara.webp':'Nền họa tiết Apsara','sun-saphia-heritage-swallow.webp':'Nền chim én và đường viền','sun-saphia-heritage-temple.webp':'Nền tháp Chăm','sun-saphia-waves-poster.webp':'Ảnh bìa sóng biển'}))catalog.set('/assets/'+name,{url:'/assets/'+name,original_name:label});
const output=[];
for(const item of catalog.values()){
 const stat=await fs.stat('public'+item.url);
 output.push({...item,size:stat.size,content_type:item.url.endsWith('.webp')?'image/webp':item.url.endsWith('.png')?'image/png':'image/jpeg'});
}
await fs.writeFile('server/site-media.json',JSON.stringify(output,null,2)+'\n');
console.log('Cataloged '+output.length+' existing images.');
