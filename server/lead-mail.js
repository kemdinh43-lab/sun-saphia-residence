import { sendSmtp } from './smtp.js';
import { consultationHtml } from './email-template.js';

export function consultationMessage(lead, kind, env) {
  const details = `Họ tên: ${lead.name}\nSố điện thoại: ${lead.phone}\nEmail: ${lead.email}\nMã yêu cầu: ${lead.id}`;
  if (kind === 'admin') return {
    to: env.LEAD_NOTIFY_EMAIL,
    replyTo: lead.email,
    subject: 'Sun Saphia Residence - Có yêu cầu tư vấn mới',
    html: consultationHtml(lead,kind,env),
    text: `Website vừa nhận được một yêu cầu tư vấn mới.\n\n${details}\n\nXem và cập nhật trạng thái tại:\n${env.SITE_ORIGIN}/admin/\n\nVui lòng liên hệ khách hàng để xác nhận nhu cầu và thời gian tư vấn.`
  };
  return {
    to: lead.email,
    replyTo: env.LEAD_NOTIFY_EMAIL,
    subject: 'Sun Saphia Residence - Đã nhận yêu cầu tư vấn của bạn',
    html: consultationHtml(lead,kind,env),
    text: `Xin chào ${lead.name},\n\nCảm ơn bạn đã quan tâm Sun Saphia Residence. Chúng tôi đã nhận được yêu cầu tư vấn với thông tin:\n\n${details}\n\nChuyên viên Phạm Mạnh Hiếu sẽ liên hệ để trao đổi nhu cầu và xác nhận thời gian tư vấn phù hợp. Đây là thư xác nhận đã nhận yêu cầu; lịch hẹn sẽ được thống nhất khi chuyên viên liên hệ.\n\nLiên hệ: 0986026790\nWebsite: ${env.SITE_ORIGIN}/\n\nTrân trọng,\nSun Saphia Residence`
  };
}
export async function deliverLeadMail(env, leadId) {
  if (!env.SMTP_PASSWORD || !env.SMTP_HOST || !env.SMTP_USER || !env.LEAD_NOTIFY_EMAIL || env.LEAD_MAIL_ENABLED !== 'true') return;
  const now = Math.floor(Date.now()/1000);
  // An interrupted DATA exchange may already have delivered: require manual review, never resend blindly.
  await env.DB.prepare("UPDATE lead_mail SET status='uncertain',last_error='Interrupted delivery; check Sent logs',updated_at=? WHERE status='sending' AND updated_at<?").bind(now,now-300).run();
  const rows = await env.DB.prepare(`SELECT m.id AS mail_id,m.kind,m.attempts,l.* FROM lead_mail m JOIN leads l ON l.id=m.lead_id WHERE m.status IN ('pending','failed') AND m.attempts<5 AND m.next_attempt<=? ${leadId ? 'AND m.lead_id=?' : ''} ORDER BY l.created_at LIMIT 10`).bind(...(leadId ? [now,leadId] : [now])).all();
  for (const row of rows.results) {
    const claim = await env.DB.prepare("UPDATE lead_mail SET status='sending',attempts=attempts+1,updated_at=? WHERE id=? AND status IN ('pending','failed') AND next_attempt<=?").bind(now,row.mail_id,now).run();
    if (!claim.meta.changes) continue;
    let accepted = false;
    try {
      await sendSmtp(env,{ ...consultationMessage(row,row.kind,env),id:row.mail_id });
      accepted = true;
      await env.DB.prepare("UPDATE lead_mail SET status='sent',last_error=NULL,updated_at=? WHERE id=?").bind(Math.floor(Date.now()/1000),row.mail_id).run();
    } catch (error) {
      const status=accepted || error.uncertain ? 'uncertain' : 'failed';
      await env.DB.prepare('UPDATE lead_mail SET status=?,last_error=?,next_attempt=?,updated_at=? WHERE id=?')
        .bind(status,error.message,now+Math.min(3600,60*2**row.attempts),Math.floor(Date.now()/1000),row.mail_id).run();
      console.error('Lead email delivery failed',{mailId:row.mail_id,status});
    }
  }
}
