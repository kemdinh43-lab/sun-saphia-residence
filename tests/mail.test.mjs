import test from 'node:test';
import assert from 'node:assert/strict';
import { sendSmtp, messageSource } from '../server/smtp.js';
import { consultationMessage } from '../server/lead-mail.js';
const env={SMTP_HOST:'smtp.test',SMTP_USER:'info@example.test',SMTP_PASSWORD:'test-secret',LEAD_NOTIFY_EMAIL:'admin@example.test',SITE_ORIGIN:'https://example.test'};
const lead={id:'test-id',name:'Nguyễn Văn A',phone:'0900000000',email:'customer@example.test'};
function mockSocket({rejectRecipient=false,disconnectAfterData=false}={}) {
  let enqueue,step=0; const writes=[];
  const readable=new ReadableStream({start(c){enqueue=c;c.enqueue(new TextEncoder().encode('220 ready\r\n'));}});
  const replies=['250-smtp.test\r\n250 AUTH LOGIN\r\n','334 username\r\n','334 password\r\n','235 authenticated\r\n','250 sender\r\n',rejectRecipient?'550 rejected\r\n':'250 recipient\r\n','354 data\r\n','250 queued\r\n'];
  return {writes,readable,opened:Promise.resolve(),closed:Promise.resolve(),
    writable:new WritableStream({write(bytes){writes.push(new TextDecoder().decode(bytes));if(step===7&&disconnectAfterData){enqueue.close();step++;return;}if(step<replies.length)enqueue.enqueue(new TextEncoder().encode(replies[step++]));else enqueue.close();}}),
    async close(){}
  };
}
test('SMTP handles multiline responses, UTF-8 and accepted mail despite QUIT disconnect',async()=>{
 const socket=mockSocket(); await sendSmtp(env,{...consultationMessage(lead,'customer',env),id:'mail-id'},()=>socket);
 assert.equal(socket.writes[0],'EHLO duansunsaphiadanang.vn\r\n');
 assert(socket.writes[7].endsWith('\r\n.\r\n'));
 const source=socket.writes[7];
 assert(source.includes('Content-Type: multipart/alternative;'));
 const parts=[...source.matchAll(/Content-Type: (text\/(?:plain|html)); charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n([A-Za-z0-9+/=\r\n]+?)\r\n--saphia-alt-/g)];
 assert.equal(parts.length,2);
 for(const part of parts) assert(Buffer.from(part[2],'base64').toString().includes('Nguyễn Văn A'));
 assert.equal(parts[0][1],'text/plain'); assert.equal(parts[1][1],'text/html');
});
test('SMTP distinguishes a rejected recipient from an ambiguous DATA disconnect',async()=>{
 for(const [options,uncertain] of [[{rejectRecipient:true},false],[{disconnectAfterData:true},true]]) {
  await assert.rejects(sendSmtp(env,{...consultationMessage(lead,'admin',env),id:'mail-id'},()=>mockSocket(options)),error=>error.uncertain===uncertain);
 }
});
test('Headers reject injection and acknowledgement does not confirm an appointment',()=>{
 assert.throws(()=>messageSource({from:'info@example.test',to:'a@example.test\r\nBcc: bad@example.test',replyTo:'a@example.test',subject:'test',text:'test',id:'id'}));
 const customer=consultationMessage(lead,'customer',env),admin=consultationMessage(lead,'admin',env);
 assert.equal(customer.to,lead.email);assert.equal(admin.to,env.LEAD_NOTIFY_EMAIL);assert.equal(admin.replyTo,lead.email);
 assert(customer.text.includes('lịch hẹn sẽ được thống nhất'));assert(customer.text.includes('0986026790'));
});

test('HTML escapes submitted content and uses distinct actions for staff and customers',()=>{
 const malicious={...lead,name:'<img src=x onerror=alert(1)>',email:'user@example.test'};
 for(const kind of ['admin','customer']) {
  const {html}=consultationMessage(malicious,kind,env);
  assert(!html.includes('<img src=x')); assert(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert(!/<script|<iframe|<form/i.test(html));
  assert(html.includes('max-width:620px')); assert(html.includes('lang="vi"'));
  assert(Buffer.byteLength(html)<80000);
  if(kind==='admin') assert(html.includes('https://example.test/admin/'));
  else {assert(!html.includes('/admin/'));assert(html.includes('https://zalo.me/0986026790'));}
 }
});
