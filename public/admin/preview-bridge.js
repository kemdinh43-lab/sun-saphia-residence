/* Authenticated, same-origin studio preview. Values stay in memory until Save. */
'use strict';
if (window.parent !== window) {
  const style = document.createElement('style');
  style.textContent = `html{scroll-behavior:auto!important}body{padding-top:0!important}.cms-preview-bar,.cookie-banner,.consent-banner{display:none!important}[data-cms]{overflow-wrap:anywhere;white-space:pre-line}.hero-tvc-pause{display:none!important}.media-reveal img{clip-path:none!important;opacity:1!important}[data-cms],[data-cms-image],[data-cms-source]{cursor:pointer;pointer-events:auto!important}[data-editor-selected]{outline:3px solid #bd8752!important;outline-offset:5px}.reveal{opacity:1!important;transform:none!important}*{animation-duration:0s!important;transition-duration:0s!important}`;
  document.head.append(style);
  let lastSection = null;
  const send = data => parent.postMessage(data, location.origin);
  const editable = node => node.closest('[data-cms],[data-cms-image],[data-cms-source]');
  const keyOf = node => node.dataset.cms || node.dataset.cmsSource || `${node.dataset.cmsImage}.src`;
  const nodes = () => [...document.querySelectorAll('[data-cms],[data-cms-image],[data-cms-source]')];
  const safeImage = value => {
    try { const url = new URL(value, location.origin + '/'); return (url.origin === location.origin || url.protocol === 'https:') && !url.username && !url.password; } catch { return false; }
  };
  function highlight(key, scroll) {
    document.querySelectorAll('[data-editor-selected]').forEach(node => node.removeAttribute('data-editor-selected'));
    const node = nodes().find(node => keyOf(node) === key || (node.dataset.cmsImage && key === `${node.dataset.cmsImage}.alt`));
    if (node) { node.setAttribute('data-editor-selected',''); if (scroll) node.scrollIntoView({block:'center',inline:'nearest'}); }
  }
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== parent || !event.data || event.data.type !== 'saphia:render') return;
    const {values, anchor, sectionId, key, focus} = event.data;
    if (!values || typeof values !== 'object') return;
    for (const node of nodes()) {
      const field = keyOf(node), value = values[field];
      if (typeof value !== 'string') continue;
      if (node.dataset.cms) { if (node.textContent !== value) node.textContent = value; }
      else if (safeImage(value)) {
        if (node.getAttribute('src') !== value) { node.removeAttribute('srcset'); node.src = value; }
        if (node.dataset.cmsImage) node.alt = values[`${node.dataset.cmsImage}.alt`] || '';
      }
    }
    let seo=document.getElementById('studio-seo-preview');
    if(sectionId==='seo'){
      if(!seo){seo=document.createElement('aside');seo.id='studio-seo-preview';seo.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#fff;padding:80px 10%;font-family:Arial,sans-serif';const title=document.createElement('h2');title.dataset.cms='seo.title';title.style.color='#1a0dab';const description=document.createElement('p');description.dataset.cms='seo.description';seo.append(title,description);document.body.append(seo);}
      seo.hidden=false;seo.querySelector('h2').textContent=values['seo.title'];seo.querySelector('p').textContent=values['seo.description'];
    }else if(seo)seo.hidden=true;
    const apartment=document.getElementById('apartments');
    if(anchor==='apartments'&&!apartment.open)apartment.showModal();else if(anchor!=='apartments'&&apartment.open)apartment.close();
    document.querySelectorAll('video').forEach(video => {video.pause();video.removeAttribute('autoplay');video.style.visibility='hidden';});
    // Keep the actual page layout and scrolling, including neighbouring sections.
    if (anchor && anchor !== lastSection) {
      lastSection = anchor;
      const section = document.getElementById(anchor);
      if (section) section.scrollIntoView({block:'start'});
    }
    highlight(key, focus);
    send({type:'saphia:rendered'});
  });
  document.addEventListener('click', event => {
    const target = editable(event.target);
    if (target) { event.preventDefault();event.stopImmediatePropagation(); const key=keyOf(target);highlight(key,false);send({type:'saphia:select',key}); }
    else if (event.target.closest('a,button')) {
      // Local carousel controls remain usable. Links cannot leave the editor.
      if (event.target.closest('a') || !event.target.closest('.carousel-controls')) {event.preventDefault();event.stopImmediatePropagation();}
    }
  },true);
  document.addEventListener('submit',event=>event.preventDefault(),true);
  window.addEventListener('DOMContentLoaded',()=>requestAnimationFrame(()=>send({type:'saphia:ready'})),{once:true});
}
