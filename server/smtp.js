
const encoder = new TextEncoder();
const base64 = value => btoa(String.fromCharCode(...encoder.encode(value)));
const encodedSubject = value => {
  const chunks=[]; let current='';
  for (const char of value) {
    if (encoder.encode(current+char).length>42) { chunks.push(current); current=''; }
    current+=char;
  }
  if (current) chunks.push(current);
  return chunks.map(chunk => `=?UTF-8?B?${base64(chunk)}?=`).join('\r\n ');
};
const address = value => {
  if (typeof value !== 'string' || !/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(value)) throw new Error('Invalid email address');
  return value;
};
export function messageSource({ from, to, replyTo, subject, text, html, id }) {
  const encoded = value => base64(value).match(/.{1,76}/g).join('\r\n');
  const safeId = id.replace(/[^a-zA-Z0-9-]/g, '');
  const boundary = 'saphia-alt-' + safeId;
  const headers = [
    `From: Sun Saphia Residence <${address(from)}>`, `To: <${address(to)}>`,
    `Reply-To: <${address(replyTo)}>`, `Subject: ${encodedSubject(subject)}`,
    `Date: ${new Date().toUTCString()}`, `Message-ID: <${safeId}@duansunsaphiadanang.vn>`, 'MIME-Version: 1.0'
  ];
  if (!html) return [...headers, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', encoded(text), ''].join('\r\n');
  return [...headers, `Content-Type: multipart/alternative; boundary="${boundary}"`, '',
    `--${boundary}`, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', encoded(text),
    `--${boundary}`, 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', encoded(html),
    `--${boundary}--`, ''
  ].join('\r\n');
}
export async function sendSmtp(env, message, connectSocket) {
  const connect = connectSocket || (await import('cloudflare:sockets')).connect;
  const socket = connect({ hostname: env.SMTP_HOST, port: 465 }, { secureTransport: 'on' });
  socket.closed.catch(() => {});
  let ambiguous = false, accepted = false;
  const timer = setTimeout(() => { socket.close().catch(() => {}); }, 18000);
  try {
    await socket.opened;
    const reader = socket.readable.getReader(), writer = socket.writable.getWriter();
    let buffer = '';
    const decoder = new TextDecoder();
    async function response(expected) {
      let size = 0;
      while (true) {
        while (buffer.includes('\r\n')) {
          const end = buffer.indexOf('\r\n'), line = buffer.slice(0, end); buffer = buffer.slice(end + 2);
          size += line.length;
          if (size > 16384 || !/^\d{3}[- ]/.test(line)) throw new Error('Invalid SMTP response');
          if (line[3] === ' ') {
            const code = Number(line.slice(0, 3));
            if (!expected.includes(code)) {
              const error = new Error(`SMTP ${code}`); error.smtpCode = code; throw error;
            }
            return;
          }
        }
        const { value, done } = await reader.read();
        if (done) throw new Error('SMTP connection closed');
        buffer += decoder.decode(value, { stream: true });
        if (buffer.length > 16384) throw new Error('SMTP response too large');
      }
    }
    async function command(value, expected) { await writer.write(encoder.encode(value + '\r\n')); await response(expected); }
    await response([220]);
    await command('EHLO duansunsaphiadanang.vn', [250]);
    await command('AUTH LOGIN', [334]);
    await command(base64(env.SMTP_USER), [334]);
    await command(base64(env.SMTP_PASSWORD), [235]);
    await command(`MAIL FROM:<${address(env.SMTP_USER)}>`, [250]);
    await command(`RCPT TO:<${address(message.to)}>`, [250,251]);
    await command('DATA', [354]);
    ambiguous = true;
    await writer.write(encoder.encode(messageSource({ ...message, from: env.SMTP_USER }) + '.\r\n'));
    await response([250]);
    accepted = true;
    // Once accepted, a disconnect during QUIT must never trigger a duplicate delivery.
    try { await command('QUIT', [221]); } catch {}
  } catch (error) {
    if (accepted) return;
    const failure = new Error(error.smtpCode ? `SMTP ${error.smtpCode}` : 'SMTP connection failed');
    failure.uncertain = ambiguous && !error.smtpCode;
    throw failure;
  } finally { clearTimeout(timer); await socket.close().catch(() => {}); }
}
