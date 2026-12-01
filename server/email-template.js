const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const teal = '#087687', ink = '#23434a', muted = '#4b6269', cream = '#f8f1e5';
const button = (url, label, secondary=false) => `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 12px"><tr><td align="center" bgcolor="${secondary?'#ffffff':teal}" style="border:1px solid ${teal};border-radius:6px;padding:14px 16px"><a href="${escape(url)}" style="display:block;font:700 16px/24px Arial,Helvetica,sans-serif;color:${secondary?teal:'#ffffff'};text-decoration:none">${escape(label)}</a></td></tr></table>`;
const row = (label,value) => `<tr><th scope="row" align="left" valign="top" width="100" style="padding:14px 12px 14px 0;border-bottom:1px solid #e1e8e8;font:400 16px/24px Arial,Helvetica,sans-serif;color:${muted}">${escape(label)}</th><td valign="top" style="padding:14px 0;border-bottom:1px solid #e1e8e8;font:600 16px/24px Arial,Helvetica,sans-serif;color:${ink};overflow-wrap:anywhere;word-break:break-word">${escape(value)}</td></tr>`;
const step = (number, text) => `<tr><td valign="top" width="30" style="padding:0 6px 14px 0;color:${teal};font:700 16px/24px Arial,Helvetica,sans-serif">${number}.</td><td valign="top" style="padding:0 0 14px;font:400 16px/24px Arial,Helvetica,sans-serif;color:${muted}">${text}</td></tr>`;
export function consultationHtml(lead, kind, env) {
  const admin = kind === 'admin';
  const origin = new URL(env.SITE_ORIGIN).origin;
  const title = admin ? 'Có yêu cầu tư vấn mới' : 'Đã nhận yêu cầu tư vấn của bạn';
  const intro = admin
    ? 'Một khách hàng vừa gửi yêu cầu từ website. Vui lòng kiểm tra thông tin và liên hệ để trao đổi nhu cầu tư vấn.'
    : 'Cảm ơn bạn đã quan tâm Sun Saphia Residence. Thông tin của bạn đã được ghi nhận và chuyển đến chuyên viên tư vấn.';
  const timestamp = lead.created_at && Number.isFinite(Date.parse(lead.created_at))
    ? row('Tiếp nhận',new Intl.DateTimeFormat('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(lead.created_at))) : '';
  const actions = admin
    ? button(origin+'/admin/','Xem yêu cầu trong trang quản trị')
    : button('tel:0986026790','Gọi chuyên viên · 0986 026 790') + button('https://zalo.me/0986026790','Trao đổi qua Zalo',true);
  const steps = admin
    ? step('1','Liên hệ khách hàng để xác nhận nhu cầu và thời gian tư vấn phù hợp.') + step('2','Cập nhật trạng thái xử lý trong trang quản trị sau khi liên hệ.')
    : step('1','Chuyên viên <strong>Phạm Mạnh Hiếu</strong> sẽ kiểm tra thông tin và liên hệ với bạn.') + step('2','Thời gian tư vấn được thống nhất trực tiếp theo lịch phù hợp của bạn.');
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · Sun Saphia Residence</title></head>
<body style="margin:0;padding:0;background-color:${cream};color:${ink};font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%">
<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all">${escape(intro)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${cream}"><tr><td align="center" style="padding:24px 12px">
<!--[if mso]><table role="presentation" width="620" align="center"><tr><td><![endif]-->
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:620px;background:#ffffff;border:1px solid #e1e8e8">
<tr><td align="center" bgcolor="${teal}" style="padding:28px 20px;border-bottom:3px solid #e8d8bb"><a href="${escape(origin)}/" aria-label="Sun Saphia Residence" style="text-decoration:none;color:#fff8ed"><span style="font:400 30px/36px Georgia,'Times New Roman',serif;letter-spacing:3px">SUN SAPHIA</span><br><span style="font:400 11px/22px Arial,Helvetica,sans-serif;letter-spacing:5px">RESIDENCE</span></a></td></tr>
<tr><td style="padding:28px 24px 12px"><p style="margin:0 0 12px;font:700 12px/20px Arial,Helvetica,sans-serif;letter-spacing:1px;color:${teal}">${admin?'THÔNG BÁO NỘI BỘ':'YÊU CẦU ĐÃ ĐƯỢC TIẾP NHẬN'}</p><h1 style="margin:0;font:400 30px/38px Georgia,'Times New Roman',serif;color:${teal}">${title}</h1></td></tr>
<tr><td style="padding:8px 24px 24px"><p style="margin:0 0 12px;font:400 16px/26px Arial,Helvetica,sans-serif">${admin?'Xin chào chuyên viên tư vấn,':`Xin chào <strong>${escape(lead.name)}</strong>,`}</p><p style="margin:0;font:400 16px/26px Arial,Helvetica,sans-serif;color:${muted}">${intro}</p></td></tr>
<tr><td style="padding:0 24px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#f8f6f1"><tr><td style="padding:16px 18px"><p style="margin:0 0 5px;font:700 16px/24px Arial,Helvetica,sans-serif;color:${ink}">Sun Saphia Residence</p><p style="margin:0;font:400 16px/24px Arial,Helvetica,sans-serif;color:${muted}">Yêu cầu tư vấn dự án</p></td></tr></table></td></tr>
<tr><td style="padding:24px 24px 8px"><h2 style="margin:0;font:700 18px/26px Arial,Helvetica,sans-serif;color:${ink}">Thông tin ${admin?'khách hàng':'đăng ký'}</h2></td></tr>
<tr><td style="padding:0 24px 24px"><table aria-label="Thông tin yêu cầu tư vấn" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;table-layout:fixed;border-collapse:collapse">${row('Họ tên',lead.name)}${row('Điện thoại',lead.phone)}${row('Email',lead.email)}${timestamp}</table><p style="margin:14px 0 0;font:400 12px/20px Arial,Helvetica,sans-serif;color:${muted};word-break:break-all">Mã yêu cầu: ${escape(lead.id)}</p></td></tr>
<tr><td style="padding:0 24px 10px"><h2 style="margin:0 0 14px;font:700 18px/26px Arial,Helvetica,sans-serif;color:${ink}">Bước tiếp theo</h2><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">${steps}</table></td></tr>
<tr><td style="padding:0 24px 16px">${actions}</td></tr>
<tr><td style="padding:0 24px 24px"><p style="margin:0;padding:16px 18px;background:${cream};font:400 14px/22px Arial,Helvetica,sans-serif;color:${muted}">Đây là xác nhận đã nhận yêu cầu tư vấn. Lịch hẹn sẽ được xác nhận khi chuyên viên liên hệ.</p></td></tr>
<tr><td align="center" style="padding:24px;border-top:1px solid #e1e8e8"><p style="margin:0 0 8px;font:700 16px/24px Arial,Helvetica,sans-serif;color:${ink}">Phạm Mạnh Hiếu</p><p style="margin:0 0 12px;font:400 14px/22px Arial,Helvetica,sans-serif;color:${muted}">Chuyên viên tư vấn Sun Saphia Residence<br><a href="tel:0986026790" style="color:${teal};text-decoration:underline">0986 026 790</a></p><p style="margin:0;font:400 14px/22px Arial,Helvetica,sans-serif"><a href="${escape(origin)}/" style="color:${teal};text-decoration:underline">duansunsaphiadanang.vn</a></p><p style="margin:16px 0 0;font:400 12px/20px Arial,Helvetica,sans-serif;color:${muted}">Thư tự động từ biểu mẫu tư vấn trên website.<br>${admin?'Bạn có thể trả lời thư này để liên hệ khách hàng.':'Bạn có thể trả lời thư này để bổ sung thông tin.'}</p></td></tr>
</table><!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
}
