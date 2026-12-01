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
 const source=socket.writes[7],body=source.split('\r\n\r\n')[1].replace(/\r\n\.\r\n$/,'');
 assert(Buffer.from(body,'base64').toString().includes('Nguyễn Văn A'));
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
