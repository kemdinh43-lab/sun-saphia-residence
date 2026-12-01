(() => {
  const id = document.currentScript?.dataset.measurementId;
  if (!/^G-[A-Z0-9]+$/.test(id || '')) return;
  const key = 'saphia-analytics-consent';
  let choice = null, started = false;
  try { choice = localStorage.getItem(key); } catch {}
  function start() {
    if (started) return;
    started = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', id, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: location.origin + location.pathname,
      page_referrer: document.referrer ? new URL(document.referrer).origin : '',
    });
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.append(script);
  }
  const existing = document.querySelector('.cookie-banner');
  const banner = existing || document.createElement('aside');
  if (!existing) {
    banner.className = 'analytics-consent';
    banner.setAttribute('aria-label', 'Thông báo đo lường');
    banner.innerHTML = '<p>Website dùng Google Analytics để đo lượt truy cập và tương tác khi bạn đồng ý. Không gửi thông tin bạn điền trong form sang Google. <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">Tìm hiểu thêm</a></p><button type="button" class="cookie-accept">ĐỒNG Ý</button>';
    document.body.append(banner);
  }
  const decline = document.createElement('button');
  decline.type = 'button';
  decline.className = 'text-button analytics-decline';
  decline.textContent = 'KHÔNG ĐỒNG Ý';
  banner.append(decline);
  banner.hidden = choice === 'accepted' || choice === 'declined';
  const save = value => { choice = value; banner.hidden = true; try { localStorage.setItem(key, value); } catch {} };
  banner.querySelector('.cookie-accept').addEventListener('click', () => { save('accepted'); start(); });
  decline.addEventListener('click', () => save('declined'));
  if (choice === 'accepted') start();
  document.addEventListener('click', event => {
    if (!started) return;
    const link = event.target.closest?.('a[href]');
    if (!link) return;
    const href = link.getAttribute('href') || '';
    const method = href.startsWith('tel:') ? 'phone' : /^https:\/\/zalo\.me\//.test(href) ? 'zalo' : href.startsWith('mailto:') ? 'email' : null;
    if (method) window.gtag('event', 'contact_click', { contact_method: method });
  });
  window.addEventListener('saphia:lead-saved', () => {
    if (started) window.gtag('event', 'generate_lead', { form_name: 'consultation' });
  });
})();
