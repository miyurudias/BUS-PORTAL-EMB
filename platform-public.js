(() => {
  const visit=()=>fetch('api/platform.php?action=visit',{method:'POST',keepalive:true}).catch(()=>{});
  visit(); setInterval(()=>{ if (!document.hidden) visit(); },120000);
  document.addEventListener('visibilitychange',()=>{ if (!document.hidden) visit(); });
  fetch('api/platform.php?action=public').then(r=>r.json()).then(data=>{ const used=new Set(); (data.ads||[]).forEach(ad=>{ if(used.has(ad.placement)) return; const slot=document.querySelector(`[data-ad-slot="${ad.placement}"]`); if (!slot) return; used.add(ad.placement); const container=document.createElement(ad.link_url?'a':'div'); if(ad.link_url) { container.href=ad.link_url; container.target='_blank'; container.rel='noopener noreferrer sponsored'; } const label=document.createElement('span'); label.textContent='Advertisement'; const image=document.createElement('img'); image.src=ad.image_url; image.alt=ad.title; image.loading='lazy'; image.addEventListener('error',()=>slot.remove()); container.append(label,image); slot.append(container); }); }).catch(()=>{});
})();
