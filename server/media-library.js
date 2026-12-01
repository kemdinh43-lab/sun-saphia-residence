import catalog from './site-media.json' with {type:'json'};
import {schema,imageUrl} from './content.js';
const canonical=value=>value.startsWith('assets/')?'/'+value:value;
export function mediaLibrary(uploaded,valueSets=[]) {
 const items=new Map(uploaded.map(item=>{const url='/media/'+item.id;return[url,{...item,url,source:'uploaded'}];}));
 for(const item of catalog)items.set(item.url,{...item,id:'site:'+item.url,created_at:null,source:'website'});
 for(const values of valueSets){
  for(const field of schema.filter(field=>field.type==='image')){
   const value=values[field.key];if(typeof value!=='string'||!imageUrl(value))continue;
   const url=canonical(value),existing=items.get(url);
   if(existing){existing.in_use=true;continue;}
   const alt=values[field.key.replace(/\.src$/,'.alt')];
   const title=values[field.key.replace(/\.image$/,'.title')];
   items.set(url,{id:'site:'+url,url,original_name:alt||title||field.section+' · '+field.group,size:null,created_at:null,source:'website',in_use:true});
  }
 }
 return [...items.values()];
}
