'use strict';
const $ = selector => document.querySelector(selector);
let model = null, values = {}, saved = '', busy = false, selectedSection = '0', tab = 'content', pickerKey = null, pickerCallback = null;
const tabNames = { content: 'Nội dung landing page', posts:'Bài viết', media: 'Thư viện ảnh', history: 'Lịch sử phiên bản', leads: 'Yêu cầu tư vấn' };
function el(tag, text, className) { const node = document.createElement(tag); if (text !== undefined) node.textContent = text; if (className) node.className = className; return node; }
function message(text, error = false) { const node = $('#studio-status'); node.textContent = text; node.classList.toggle('error', error); }
function dirty() { return JSON.stringify(values) !== saved; }
function controls() {
  if (!model) return;
  $('#save').disabled = busy || !dirty();
  $('#publish').disabled = busy || imageProblems.size > 0 || (!dirty() && model.draftId === model.publishedId);
  $('#publish').textContent=busy?'Đang xử lý…':'Cập nhật website';
  $('#preview').disabled = busy || dirty();
  $('#save-state').textContent = busy ? 'Đang xử lý…' : dirty() ? 'Preview đã đổi · Bấm Cập nhật website để áp dụng.' : 'Đã lưu · Bản nháp riêng với website công khai';
  $('#draft-badge').textContent = dirty() ? 'Chưa lưu' : model.draftId === model.publishedId ? 'Đã xuất bản' : 'Bản nháp';
  $('#content-form').querySelectorAll('input,textarea,button').forEach(input => { input.disabled = busy; });
  $('#section-preview').setAttribute('aria-disabled',String(dirty()));
}
async function api(path, options = {}) {
  const response = await fetch('/api/admin/' + path, { credentials: 'same-origin', ...options, headers: { ...(options.body && typeof options.body === 'string' ? { 'content-type': 'application/json' } : {}), ...(new URLSearchParams(location.search).get('local')==='1'?{'x-studio-local':'1'}:{}),...options.headers } });
  let data; try { data = await response.json(); } catch { throw new Error('Không đọc được phản hồi máy chủ. Vui lòng thử lại.'); }
  if (!response.ok) {
    if (response.status === 401 && path !== 'login') { $('#studio-view').hidden = true; $('#login-view').hidden = false; }
    const error=new Error(data.error || 'Không xử lý được yêu cầu.');error.status=response.status;throw error;
  }
  return data;
}
async function task(action) {
  if (busy) return; busy = true; controls();
  try { await action(); } catch (error) { message(error.message, true); }
  finally { busy = false; controls(); }
}
function date(value) { return value ? new Date(value).toLocaleString('vi-VN') : 'Chưa xuất bản lần đầu'; }
function sections() {
  const select = $('#section-select'); select.replaceChildren();
  for (const [i,section] of model.sections.entries()) { const option = el('option', (section.settings?'':`${i+1}. `)+section.title); option.value = section.id; select.append(option); }
  if (![...select.options].some(option => option.value === selectedSection)) selectedSection = select.options[0].value;
  select.value = selectedSection;
  renderSectionMap();
}
function chooseSection(id) { selectedSection=id;$('#section-select').value=id;$('#field-search').value='';renderFields();renderSectionMap();if(matchMedia('(max-width:900px)').matches)$('#section-map').open=false; }
function renderSectionMap() {
  const list=$('#section-list');list.replaceChildren();
  const landing=model.sections.filter(section=>!section.settings);
  $('#section-count').textContent=`${landing.length} khu vực · ${landing.length-1} hiện có + Tin tức`;
  for(const section of model.sections) {
    const fields=model.schema.filter(field=>field.sectionId===section.id);
    const button=el('button',undefined,'section-option'+(selectedSection===section.id?' selected':''));button.type='button';button.setAttribute('aria-current',selectedSection===section.id?'true':'false');
    const copy=el('span');copy.append(el('strong',(section.settings?'':String(landing.indexOf(section)+1).padStart(2,'0')+'. ')+section.title));
    const types=[fields.some(field=>['text','textarea'].includes(field.type))?'Tiêu đề / nội dung':'',fields.some(field=>field.type==='image')?'Ảnh':'',fields.some(field=>field.type==='youtube')?'Video':''].filter(Boolean);
    copy.append(el('small',types.join(' · ')));button.append(copy);
    button.addEventListener('click',()=>chooseSection(section.id));list.append(button);
  }
}
function updateField(key, value) { values[key] = value; previewKey=key; clearTimeout(previewTimer); previewTimer=setTimeout(()=>syncLivePreview(),80); controls(); }
function renderFields() {
  const form = $('#content-form'); form.replaceChildren();
  const search = $('#field-search').value.trim().toLocaleLowerCase('vi');
  const section=model.sections.find(section=>section.id===selectedSection);
  $('#section-title').textContent=search?'Kết quả tìm kiếm':section.title;
  $('#section-description').textContent=search?'Các trường phù hợp trên toàn landing page.':section.description;
  $('#section-position').textContent=section.settings?'THIẾT LẬP':`SECTION ${model.sections.filter(s=>!s.settings).indexOf(section)+1} TRÊN LANDING PAGE`;
  $('#section-preview').hidden=!section.anchor||section.id==='apartments';$('#section-preview').href='/preview#'+(section.anchor||'');
  const fields = model.schema.filter(field => search ? `${field.section} ${field.label} ${values[field.key]}`.toLocaleLowerCase('vi').includes(search) : field.sectionId === selectedSection);
  if (!fields.length) { form.append(el('p', 'Không tìm thấy trường phù hợp.', 'empty-state')); return; }
  const groups=new Map(), imageAdvanced=new Map();
  fields.forEach((field, index) => {
    const groupName=search?`${model.sections.find(s=>s.id===field.sectionId)?.title} · ${field.group}`:field.group;
    if(!groups.has(groupName)){
      const accordion=el('details',undefined,'editor-group');
      const siblings=fields.filter(item=>item.group===field.group);
      const titleField=siblings.find(item=>item.key.endsWith('.title'));
      const title=titleField?values[titleField.key]:field.group.replace('Tiêu đề & nội dung','Nội dung chính').replace('Hình ảnh','Ảnh');
      accordion.append(el('summary',search?groupName:title));
      const group=el('fieldset',undefined,'field-group');group.append(el('legend',groupName));accordion.append(group);
      accordion.open=search!==''||groups.size===0||siblings.some(item=>item.key===previewKey);
      groups.set(groupName,group);form.append(accordion);
    }
    const wrapper = el('div', undefined, 'field'); wrapper.dataset.fieldKey=field.key;
    const label = el('label', field.type==='image'?'Đường dẫn ảnh (nâng cao)':field.key.endsWith('.alt')?'Mô tả ảnh (không bắt buộc)':field.label); const input = document.createElement(field.type === 'textarea' || values[field.key].includes('\n') ? 'textarea' : 'input');
    if (input.tagName === 'INPUT') input.type = field.key==='advisor.email'?'email':field.key==='advisor.phone'?'tel':'text';
    input.value = values[field.key]; input.maxLength = field.maxLength; input.name = field.key; input.id = `cms-field-${index}`;
    input.addEventListener('input', () => updateField(field.key, input.value));
    input.addEventListener('focus',()=>{previewKey=field.key;syncLivePreview(true);});
    label.append(input); wrapper.append(label);
    if (field.type === 'image') {
      const row = el('div', undefined, 'image-field-row'); const image = el('img'); image.src = new URL(input.value, location.origin + '/').href; image.alt = 'Ảnh đang chọn'; image.loading = 'lazy';
      const actions = el('div');
      const buttons = el('div', undefined, 'image-actions'); const choose = el('button', 'Đổi ảnh'); choose.type = 'button';
      choose.addEventListener('click', () => openPicker(field.key));
      const upload = el('label', 'Tải ảnh lên', 'button upload-button'); const file = el('input'); file.type = 'file'; file.accept = 'image/png,image/jpeg,image/webp';
      file.addEventListener('change', () => { if (file.files[0]) task(async () => { const uploaded = await uploadImage(file.files[0]); updateField(field.key, uploaded.url); renderFields(); message('Đã tải ảnh. Lưu nháp để giữ lựa chọn.'); }); });
      upload.append(file); upload.hidden=model.mediaEnabled===false; buttons.append(choose, upload); actions.append(buttons); row.append(image, actions); wrapper.append(row);
      const advanced=el('details',undefined,'image-advanced');advanced.append(el('summary','Mô tả và đường dẫn ảnh'));advanced.append(label);wrapper.append(advanced);imageAdvanced.set(field.key,advanced);
      const check=el('small','Đang kiểm tra ảnh…','image-check');wrapper.append(check);checkImage(field.key,input.value,check);
      input.addEventListener('input', () => { image.src = new URL(input.value,location.origin+'/').href; imageProblems.set(field.key,'Đang kiểm tra ảnh');checkImage(field.key,input.value,check); });
    }
    const meta = el('small', search ? field.section : field.type === 'youtube' ? 'Dùng link youtube.com/watch hoặc youtu.be.' : `Tối đa ${field.maxLength.toLocaleString('vi')} ký tự.`, 'field-meta'); if(field.type!=='image')wrapper.append(meta);
    if(['text','textarea'].includes(field.type)){const count=()=>{meta.textContent=`${input.value.length} / ${field.maxLength} ký tự`;meta.classList.toggle('near-limit',input.value.length>=field.maxLength*.9);meta.classList.toggle('invalid',input.value.length>field.maxLength);};input.addEventListener('input',count);count();}
    const advanced=field.key.endsWith('.alt')?imageAdvanced.get(field.key.replace(/\.alt$/,'.src')):null;
    (advanced||groups.get(groupName)).append(wrapper);
  });
  if(selectedSection==='news'&&!search){const button=el('button','Soạn và quản lý bài viết','primary');button.type='button';button.addEventListener('click',()=>switchTab('posts'));form.append(button);}
  controls(); syncLivePreview();
}
async function loadModel() {
  model = await api('content'); values = { ...model.values }; saved = JSON.stringify(values);
  $('#admin-email').textContent = model.email; imageProblems.clear();sections(); renderFields(); controls();
  if($('#live-frame').getAttribute('src')==='about:blank')$('#live-frame').src='/preview?studio=1';else syncLivePreview();
}
async function openStudio() {
  await loadModel(); $('#login-view').hidden = true; $('#studio-view').hidden = false;
  for(const id of ['media-upload','post-cover-upload','post-inline-upload']) {
    const file=$('#'+id);file.disabled=model.mediaEnabled===false;
    file.closest('label').hidden=model.mediaEnabled===false;
  }
  message(model.draftId === model.publishedId ? 'Bạn đang biên tập từ nội dung đã xuất bản. Thay đổi sẽ được lưu thành bản nháp riêng.' : 'Có bản nháp chưa xuất bản. Website công khai vẫn giữ phiên bản trước.');
}
async function save() {
  const snapshot = { ...values };
  const result = await api('draft', { method: 'PUT', body: JSON.stringify({ values: snapshot, version: model.version }) });
  Object.assign(model, result); saved = JSON.stringify(snapshot); message('Đã lưu bản nháp. Bạn có thể xem trước hoặc xuất bản.');
}
async function uploadImage(file) {
  if(model?.mediaEnabled===false)throw new Error('Tải ảnh mới đang tạm tắt. Hãy dùng đường dẫn ảnh hiện có; kho ảnh sẽ được bật sau.');
  if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 8*1024*1024) throw new Error('Chọn PNG, JPEG hoặc WebP tối đa 8 MB.');
  const bitmap=await createImageBitmap(file).catch(()=>{throw new Error('Không đọc được ảnh. Hãy xuất lại PNG, JPEG hoặc WebP.');});
  const width=bitmap.width,height=bitmap.height;bitmap.close();
  if(width>8192||height>8192||width*height>32000000||Math.min(width,height)<320)throw new Error('Ảnh cần cạnh ngắn từ 320 px, mỗi cạnh tối đa 8192 px và tối đa 32 megapixel.');
  message('Đang tải ảnh lên thư viện…');
  return api('media', { method: 'POST', body: file, headers: { 'content-type': file.type, 'x-file-name': encodeURIComponent(file.name) } });
}
function mediaCard(item, choose) {
  const card = el('article', undefined, 'media-item'), image = el('img'); image.src = item.url; image.alt = item.original_name; image.loading = 'lazy';
  const button = el('button', choose ? 'Dùng ảnh này' : 'Sao chép đường dẫn'); button.type = 'button';
  button.addEventListener('click', async () => {
    if (choose) { $('#media-picker').close(); if(pickerCallback){const callback=pickerCallback;pickerCallback=null;callback(item.url);}else{updateField(pickerKey, item.url);renderFields();message('Đã chọn ảnh cho bản nháp. Hãy lưu để giữ thay đổi.');} }
    else { try { await navigator.clipboard.writeText(item.url); message('Đã sao chép đường dẫn ảnh.'); } catch { message('Đường dẫn ảnh: ' + item.url); } }
  });
  card.append(image, el('p', item.original_name), el('small', [item.in_use?'Đang dùng trên website':item.source==='website'?'Ảnh có sẵn':'Ảnh tải lên',item.size?`${Math.ceil(item.size/1024)} KB`:''].filter(Boolean).join(' · ')), button); return card;
}
async function renderMedia(container, choose = false) {
  const data = await api('media'); container.replaceChildren();
  if (!data.media.length) container.append(el('p', model?.mediaEnabled===false?'Kho ảnh chưa được kích hoạt. Bạn vẫn có thể dùng đường dẫn ảnh hiện có trong nội dung và bài viết.':'Chưa có ảnh tải lên. Bạn có thể tải ảnh mới từ trường ảnh trong phần Nội dung.', 'empty-state'));
  const filter=el('input');filter.type='search';filter.placeholder='Tìm ảnh theo tên…';filter.setAttribute('aria-label','Tìm ảnh trong thư viện');const toolbar=el('div',undefined,'library-filter');const total=el('small',`${data.media.length} ảnh`);toolbar.append(filter,total);container.append(toolbar);const grid=el('div',undefined,'library-results');container.append(grid);
  const draw=()=>{const query=filter.value.toLocaleLowerCase('vi');const items=data.media.filter(item=>item.original_name.toLocaleLowerCase('vi').includes(query));grid.replaceChildren(...items.map(item=>mediaCard(item,choose)));total.textContent=`${items.length} ảnh`;if(!items.length)grid.append(el('p','Không tìm thấy ảnh phù hợp.','empty-state'));};filter.addEventListener('input',draw);draw();
}
async function openPicker(key) {
  pickerCallback=null;
  pickerKey = key;
  try { await renderMedia($('#picker-grid'), true); $('#media-picker').showModal(); } catch (error) { message(error.message, true); }
}
async function renderHistory() {
  const data = await api('history'), list = $('#history-list'); list.replaceChildren();
  data.revisions.forEach(item => {
    const row = el('article', undefined, 'history-item'), copy = el('div'); copy.append(el('p', item.label), el('small', `${date(item.created_at)} · ${item.created_by}`));
    const tags = [item.id === model.publishedId ? 'Đang công khai' : '', item.id === model.draftId ? 'Bản nháp hiện tại' : ''].filter(Boolean).join(' · '); if (tags) copy.append(el('span', tags, 'history-tags'));
    const button = el('button', 'Khôi phục thành bản nháp'); button.type = 'button';
    button.addEventListener('click', () => {
      if (dirty()) { message('Bạn còn thay đổi chưa lưu. Hãy lưu nháp trước khi khôi phục.', true); return; }
      task(async () => { await api('restore', { method: 'POST', body: JSON.stringify({ revisionId: item.id, version: model.version }) }); await loadModel(); await renderHistory(); message('Đã khôi phục thành bản nháp mới. Xem trước rồi xuất bản nếu phù hợp.'); });
    });
    row.append(copy, button); list.append(row);
  });
}
async function renderLeads() {
  const { leads } = await api('leads'), list = $('#lead-list'); list.replaceChildren();
  if (!leads.length) { const row = el('tr'), cell = el('td', 'Chưa có yêu cầu tư vấn.'); cell.colSpan = 4; row.append(cell); list.append(row); }
  for (const lead of leads) {
    const row = el('tr'), name = el('td', lead.name), contact = el('td'); contact.append(el('p',lead.phone),el('small',lead.email)); const timestamp = el('td', date(lead.created_at)); const status = el('td'), select = el('select'); select.setAttribute('aria-label','Trạng thái tư vấn của '+lead.name);
    for (const [value, label] of [['new','Mới nhận'],['contacted','Đã liên hệ'],['closed','Đã hoàn tất']]) { const option = el('option',label);option.value=value;select.append(option); } select.value=lead.status;
    select.addEventListener('change', () => task(async () => { const chosen=select.value; try { await api('leads', { method:'PATCH',body:JSON.stringify({id:lead.id,status:chosen}) }); lead.status=chosen; message('Đã cập nhật trạng thái tư vấn.'); } catch(error) { select.value=lead.status; throw error; } }));
    status.append(select); row.append(name,contact,timestamp,status);list.append(row);
  }
}
async function switchTab(name) {
  tab=name; $('#page-title').textContent=tabNames[name]; $('#page-eyebrow').textContent=name==='content'?'BIÊN TẬP NỘI DUNG':'QUẢN LÝ WEBSITE';
  document.querySelectorAll('[data-tab]').forEach(button=>{button.classList.toggle('active',button.dataset.tab===name);button.setAttribute('aria-current',button.dataset.tab===name?'page':'false');});
  for(const key of Object.keys(tabNames)) $('#'+key+'-panel').hidden=key!==name;
  if(name==='content'){message('Chỉnh trường bên trái hoặc bấm chữ, ảnh trong preview. Lưu nháp rồi xuất bản khi hoàn tất.');requestAnimationFrame(sizeLivePreview);}
  if(name==='posts')message('Bài viết có bản nháp và đường dẫn riêng. Chỉ bài đã xuất bản mới xuất hiện trong mục tin tức.');
  $('#draft-badge').hidden=name!=='content';
  try { if(name==='posts'){if(!window.SaphiaPosts){$('#post-new').disabled=true;await import('/admin/posts-editor.js?v=3');}await window.SaphiaPosts.mount();}if(name==='media')await renderMedia($('#media-grid'));if(name==='history')await renderHistory();if(name==='leads')await renderLeads(); }catch(error){message(error.message,true);}
}
$('#login-form').addEventListener('submit', async event => {
  event.preventDefault(); const form=event.currentTarget,button=form.querySelector('button');button.disabled=true;$('#login-status').textContent='Đang đăng nhập…';
  try {const data=new FormData(form);await api('login',{method:'POST',body:JSON.stringify({email:data.get('email'),password:data.get('password')})});form.reset();$('#login-status').textContent='';await openStudio();}
  catch(error){$('#login-status').textContent=error.message;}finally{button.disabled=false;}
});
$('#logout').addEventListener('click',()=>task(async()=>{if(dirty()||window.SaphiaPosts?.isDirty())throw new Error('Bạn còn thay đổi chưa lưu. Hãy lưu nháp trước khi đăng xuất.');await api('logout',{method:'POST'});location.reload();}));
$('#section-select').addEventListener('change',event=>chooseSection(event.target.value));
$('#field-search').addEventListener('input',renderFields);
$('#content-form').addEventListener('submit',event=>event.preventDefault());
$('#save').addEventListener('click',()=>task(save));
$('#preview').addEventListener('click',()=>{if(!dirty())window.open('/preview','_blank','noopener');});
$('#publish').addEventListener('click',()=>task(async()=>{
  if(imageProblems.size)throw new Error('Vui lòng kiểm tra ảnh trước khi cập nhật website.');
  if(dirty())await save();
  const result=await api('publish',{method:'POST',body:JSON.stringify({draftId:model.draftId,version:model.version})});
  Object.assign(model,result);
  try{
    const response=await fetch('/?cms-check='+encodeURIComponent(result.publishedId),{cache:'no-store'});
    if(!response.ok||response.headers.get('x-cms-revision')!==result.publishedId)throw new Error('Chưa xác nhận được bản công khai.');
    message('Đã cập nhật website chính thức. Bạn có thể bấm Xem website để kiểm tra.');
  }catch{message('Đã xuất bản. Chưa kiểm tra được trang công khai; bấm Xem website để kiểm tra lại.',true);}
}));
document.querySelectorAll('[data-tab]').forEach(button=>button.addEventListener('click',()=>switchTab(button.dataset.tab)));
let bulkUploadRunning=false,stopBulkUpload=false,retryUploadFiles=[];
async function startBulkUpload(files){
  if(busy){message('Đang xử lý yêu cầu trước. Vui lòng chờ.',true);return;}
  if(!files.length)return;
  if(files.length>20){message('Mỗi lần chọn tối đa 20 ảnh, mỗi ảnh tối đa 8 MB.',true);$('#media-upload').value='';return;}
  await task(async()=>{
    bulkUploadRunning=true;stopBulkUpload=false;retryUploadFiles=[];
    $('#upload-progress').hidden=false;$('#upload-stop').hidden=false;$('#upload-stop').disabled=false;$('#upload-retry').hidden=true;$('#media-upload').disabled=true;
    try{
      const {uploadBatch}=await import('/admin/upload-batch.js');
      const rows=await uploadBatch(files,{upload:uploadImage,shouldStop:()=>stopBulkUpload,onChange:rows=>{
        const success=rows.filter(row=>row.status==='success').length,failed=rows.filter(row=>row.status==='error').length;
        $('#upload-summary').textContent=`${success} / ${rows.length} ảnh đã tải xong${failed?` · ${failed} ảnh lỗi`:''}`;
        $('#upload-meter').max=rows.length;$('#upload-meter').value=rows.filter(row=>['success','error','stopped'].includes(row.status)).length;
        $('#upload-results').replaceChildren(...rows.map(row=>{const item=el('li',undefined,'upload-row '+row.status);const status={waiting:'Đang chờ',uploading:'Đang tải…',success:'Đã tải xong',error:row.error,stopped:'Chưa tải (đã dừng)'}[row.status];item.append(el('span',row.file.name),el('small',status));return item;}));
      }});
      retryUploadFiles=rows.filter(row=>row.status!=='success').map(row=>row.file);
      $('#upload-retry').hidden=retryUploadFiles.length===0;
      const count=rows.length-retryUploadFiles.length;
      await renderMedia($('#media-grid'));
      message(`Đã tải ${count} / ${rows.length} ảnh vào thư viện.${retryUploadFiles.length?' Bạn có thể thử lại các ảnh chưa tải được.':' Bạn có thể chọn dùng các ảnh này ngay.'}`,retryUploadFiles.length>0);
    }finally{bulkUploadRunning=false;$('#media-upload').disabled=model.mediaEnabled===false;$('#media-upload').value='';$('#upload-stop').hidden=true;}
  });
}
$('#media-upload').addEventListener('change',event=>startBulkUpload([...event.target.files]));
$('#upload-stop').addEventListener('click',()=>{stopBulkUpload=true;$('#upload-stop').disabled=true;});
$('#upload-retry').addEventListener('click',()=>startBulkUpload([...retryUploadFiles]));
$('#close-picker').addEventListener('click',()=>$('#media-picker').close());
$('#section-preview').addEventListener('click',event=>{if(dirty()){event.preventDefault();message('Hãy lưu nháp trước khi xem section vừa sửa.',true);}});
$('#section-map').open=false;
window.SaphiaStudio={api,el,message,uploadImage,date,chooseMedia:async callback=>{pickerCallback=callback;await renderMedia($('#picker-grid'),true);$('#media-picker').showModal();}};
window.addEventListener('beforeunload',event=>{if(dirty()||bulkUploadRunning||window.SaphiaPosts?.isDirty()){event.preventDefault();event.returnValue='';}});
api('session').then(openStudio).catch(error=>{if(!error.message.includes('đăng nhập'))$('#login-status').textContent=error.message;});

// Live preview never writes to the published revision.
let previewReady = false, previewDevice = 'desktop', previewKey = null, previewTimer;
const imageProblems = new Map(), imageChecks = new Map();
function syncLivePreview(focus = false) {
  if (!previewReady || !model) return;
  const section = model.sections.find(section => section.id === selectedSection);
  $('#live-frame').contentWindow.postMessage({type:'saphia:render', values, anchor:section?.anchor, sectionId:selectedSection, key:previewKey, focus},location.origin);
}
function sizeLivePreview() {
  const stage=$('.preview-stage'), frame=$('#live-frame');
  if (!stage || !stage.clientWidth) return;
  const width=previewDevice==='mobile'?390:1440, height=previewDevice==='mobile'?844:900, scale=Math.min(1,stage.clientWidth/width,Math.max(260,innerHeight-240)/height);stage.style.height=Math.round(height*scale)+'px';
  frame.style.width=width+'px';frame.style.height=height+'px';frame.style.transform=`scale(${scale})`;frame.style.left=Math.max(0,(stage.clientWidth-width*scale)/2)+'px';
}
async function checkImage(key, url, node) {
  const token={}; imageChecks.set(key,token);if(model.values[key]!==url)imageProblems.set(key,'Đang kiểm tra ảnh');
  const field=model.schema.find(field=>field.key===key);
  const image=new Image();
  const result=await new Promise(resolve=>{
    const timeout=setTimeout(()=>resolve({error:'Không đọc được ảnh. Kiểm tra đường dẫn hoặc chọn ảnh từ thư viện.'}),12000);
    image.onload=()=>{clearTimeout(timeout);resolve({width:image.naturalWidth,height:image.naturalHeight});};
    image.onerror=()=>{clearTimeout(timeout);resolve({error:'Ảnh không tải được. Vui lòng chọn ảnh khác.'});};
    image.src=new URL(url,location.origin+'/').href;
  });
  if(imageChecks.get(key)!==token || values[key]!==url)return;
  const original=model.values[key]===url;
  let error=result.error;
  if(!error && (result.width>8192||result.height>8192||result.width*result.height>32000000))error='Ảnh quá lớn. Dùng ảnh tối đa 8192 px mỗi cạnh và 32 megapixel.';
  if(!error && Math.min(result.width,result.height)<320)error='Ảnh quá nhỏ. Cạnh ngắn cần ít nhất 320 px; nên dùng ảnh từ 1200 px.';
  // Existing artwork stays valid; only replacements are blocked by the new safeguards.
  if(error&&!original)imageProblems.set(key,error);else imageProblems.delete(key);
  if(node?.isConnected){node.textContent=error||( `${result.width} × ${result.height} px · Ảnh được cắt vừa khung, không kéo méo.` + (result.width<1200?' Nên dùng ảnh lớn hơn để nét trên desktop.':''));node.classList.toggle('invalid',Boolean(error&&!original));}
  controls();
}
window.addEventListener('message',event=>{
  if(event.origin!==location.origin||event.source!==$('#live-frame').contentWindow)return;
  if(event.data?.type==='saphia:ready'){previewReady=true;syncLivePreview();sizeLivePreview();}
  if(event.data?.type==='saphia:rendered')$('#live-preview-status').textContent='Đang xem nội dung hiện tại · Chưa lưu tự động';
  if(event.data?.type==='saphia:select'){
    const field=model?.schema.find(field=>field.key===event.data.key);if(!field)return;
    previewKey=field.key;if(selectedSection!==field.sectionId||$('#field-search').value)chooseSection(field.sectionId);
    document.querySelectorAll('.field.editor-selected').forEach(node=>node.classList.remove('editor-selected'));
    const input=[...$('#content-form').querySelectorAll('[name]')].find(input=>input.name===field.key);
    if(input){let ancestor=input.parentElement;while(ancestor){if(ancestor.tagName==='DETAILS')ancestor.open=true;ancestor=ancestor.parentElement;}input.closest('.field').classList.add('editor-selected');input.focus({preventScroll:true});input.scrollIntoView({block:'center',behavior:'smooth'});}
    if(matchMedia('(max-width:900px)').matches)setEditorView('fields');
  }
});
function setEditorView(view){$('#content-panel').dataset.editorView=view;document.querySelectorAll('[data-editor-view]').forEach(button=>{if(button.tagName==='BUTTON')button.setAttribute('aria-pressed',String(button.dataset.editorView===view));});requestAnimationFrame(sizeLivePreview);}
document.querySelectorAll('[data-preview-device]').forEach(button=>button.addEventListener('click',()=>{previewDevice=button.dataset.previewDevice;document.querySelectorAll('[data-preview-device]').forEach(node=>node.setAttribute('aria-pressed',String(node===button)));sizeLivePreview();}));
document.querySelectorAll('button[data-editor-view]').forEach(button=>button.addEventListener('click',()=>setEditorView(button.dataset.editorView)));
new ResizeObserver(sizeLivePreview).observe($('.preview-stage'));
