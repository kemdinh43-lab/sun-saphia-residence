export const MAX_UPLOAD_BATCH = 20;
export async function uploadBatch(files,{upload,onChange=()=>{},shouldStop=()=>false}) {
  if(!files.length||files.length>MAX_UPLOAD_BATCH)throw new Error(`Chọn từ 1 đến ${MAX_UPLOAD_BATCH} ảnh mỗi lần.`);
  const rows=files.map(file=>({file,status:'waiting',error:null}));
  onChange(rows);
  for(const row of rows){
    if(shouldStop())break;
    row.status='uploading';onChange(rows);
    try{row.result=await upload(row.file);row.status='success';}
    catch(error){row.status='error';row.error=error.message||'Không tải được ảnh.';if([401,403].includes(error.status)){onChange(rows);break;}}
    onChange(rows);
  }
  for(const row of rows)if(row.status==='waiting')row.status='stopped';
  onChange(rows);
  return rows;
}
