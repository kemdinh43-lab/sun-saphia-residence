import { HttpError } from './http.js';
export function imageDimensions(data,type) {
  const v=new DataView(data.buffer,data.byteOffset,data.byteLength);
  const u16=(offset,little=false)=>v.getUint16(offset,little), u32=(offset,little=false)=>v.getUint32(offset,little);
  let width=0,height=0;
  try {
    if(type==='image/png'&&data.length>=24){width=u32(16);height=u32(20);}
    if(type==='image/jpeg'){
      let offset=2;
      while(offset+9<data.length){
        if(data[offset++]!==255)break;
        while(data[offset]===255)offset++;
        const marker=data[offset++];
        if(marker===217||marker===218)break;
        if(marker===1||(marker>=208&&marker<=215))continue;
        const length=u16(offset);
        if(length<2)break;
        if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)){height=u16(offset+3);width=u16(offset+5);break;}
        offset+=length;
      }
    }
    if(type==='image/webp'){
      let offset=12;
      while(offset+8<data.length){
        const kind=String.fromCharCode(...data.slice(offset,offset+4)),size=u32(offset+4,true),p=offset+8;
        if(kind==='VP8X'){width=1+data[p+4]+(data[p+5]<<8)+(data[p+6]<<16);height=1+data[p+7]+(data[p+8]<<8)+(data[p+9]<<16);break;}
        if(kind==='VP8 '){width=u16(p+6,true)&16383;height=u16(p+8,true)&16383;break;}
        if(kind==='VP8L'){const bits=u32(p+1,true);width=1+(bits&16383);height=1+((bits>>>14)&16383);break;}
        offset=p+size+(size%2);
      }
    }
  }catch{}
  if(!width||!height)throw new HttpError(415,'Không đọc được kích thước ảnh. Hãy xuất lại PNG, JPEG hoặc WebP.');
  if(Math.min(width,height)<320||width>8192||height>8192||width*height>32000000)throw new HttpError(400,'Ảnh cần cạnh ngắn từ 320 px, mỗi cạnh tối đa 8192 px và tối đa 32 megapixel.');
  return {width,height};
}
