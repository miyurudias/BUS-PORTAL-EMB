(() => {
  const form = document.getElementById('adForm');
  if (!form) return;
  const message = document.getElementById('adMessage'), list = document.getElementById('adList');
  const copy = {
    en: {statsTitle:'Platform Stats', adsTitle:'Ads Manager', statsDescription:'Visitors are counted per browser. Active means seen in the last 5 minutes.', adsDescription:'Manage banner images and their display dates.', title:'Title', image:'Desktop Image URL', mobileImage:'Mobile Image URL (optional)', destination:'Destination URL (optional)', placement:'Placement', expiry:'Expiry date (inclusive)', active:'Active', sizeHint:'Desktop: 1600 × 240 px (20:3 wide banner). Mobile (optional): 900 × 300 px (3:1) or 800 × 250 px (16:5) so text stays crisp on phones. Images never stretch or crop; if Mobile URL is omitted, the desktop image scales proportionally.', mobileReady:'Mobile banner set', save:'Save banner', clear:'Clear', homeSlot:'Home · above search', faresSlot:'Fares · above fare revision', footerSlot:'Before footer', unique:'Unique visitors', current:'Active visitors', past:'Past visitors', inactive:'Inactive', expired:'Expired', expires:'Expires', empty:'No banners yet.', edit:'Edit', delete:'Delete', saved:'Banner saved.', conflict:'An active banner already exists in this placement. Deactivate it before activating another, even if it has expired.', confirm:'Delete this banner? This cannot be undone.'},
    si: {statsTitle:'පද්ධති සංඛ්‍යාලේඛන', adsTitle:'දැන්වීම් කළමනාකරණය', statsDescription:'එක් බ්‍රවුසරයක් එක් අමුත්තෙකු ලෙස ගණන් කෙරේ. සක්‍රිය යනු අවසන් මිනිත්තු 5 තුළ පැමිණි අයයි.', adsDescription:'බැනර් රූප සහ ඒවා පෙන්වන කාලය කළමනාකරණය කරන්න.', title:'නම', image:'ඩෙස්ක්ටොප් රූප URL', mobileImage:'ජංගම රූප URL (අවශ්‍ය නම්)', destination:'සබැඳිය (අවශ්‍ය නම්)', placement:'පෙන්වන ස්ථානය', expiry:'අවසන් දිනය (ඇතුළුව)', active:'සක්‍රිය', sizeHint:'ඩෙස්ක්ටොප්: 1600 × 240 px (20:3). ජංගම (අවශ්‍ය නම්): 900 × 300 px (3:1) හෝ 800 × 250 px (16:5) — දුරකථනවල පැහැදිලිව පෙනේ. රූප ඇදීම හෝ කැපීම සිදු නොවේ; ජංගම රූපයක් නැතිනම් ඩෙස්ක්ටොප් රූපය සමානුපාතිකව කුඩා වේ.', mobileReady:'ජංගම බැනරය ඇත', save:'බැනරය සුරකින්න', clear:'හිස් කරන්න', homeSlot:'මුල් පිටුව · සෙවුමට පෙර', faresSlot:'ගාස්තු · සංශෝධනයට පෙර', footerSlot:'පිටු පාදයට පෙර', unique:'මුළු අමුත්තන්', current:'සක්‍රිය අමුත්තන්', past:'පෙර අමුත්තන්', inactive:'අක්‍රිය', expired:'කල් ඉකුත් වී ඇත', expires:'අවසන් දිනය', empty:'තවමත් බැනර් නැත.', edit:'සංස්කරණය', delete:'මකන්න', saved:'බැනරය සුරකින ලදී.', conflict:'මෙම ස්ථානයට දැනටමත් සක්‍රිය බැනරයක් ඇත. වෙනත් බැනරයක් සක්‍රිය කිරීමට පෙර එය අක්‍රිය කරන්න (කල් ඉකුත් වී තිබුණත්).', confirm:'මෙම බැනරය මකන්නද? මෙය ආපසු හැරවිය නොහැක.'}
  };
  const tr = () => copy[document.documentElement.lang === 'en' ? 'en' : 'si'];
  let lastStats = null, lastAds = null;
  const request = async (action, options) => { const response = await fetch(`api/platform.php?action=${action}`, options); const data = await response.json(); if (!response.ok || !data.success) throw new Error(data.code === 'placement_conflict' ? tr().conflict : (data.error || 'Request failed')); return data; };
  function renderStats() {
    if (!lastStats) return;
    const target = document.getElementById('platformStats'); target.replaceChildren();
    [['unique',lastStats.total,'fa-users'],['current',lastStats.active || 0,'fa-signal'],['past',lastStats.past || 0,'fa-clock-rotate-left']].forEach(([label,value,icon]) => {
      const card=document.createElement('div'); card.className='platform-stat-card';
      const symbol=document.createElement('span'); symbol.className='platform-stat-icon'; symbol.setAttribute('aria-hidden','true'); symbol.innerHTML=`<i class="fas ${icon}"></i>`;
      const text=document.createElement('span'); text.className='platform-stat-label'; text.textContent=tr()[label];
      const number=document.createElement('strong'); number.textContent=value;
      card.append(symbol,text,number); target.append(card);
    });
  }
  async function stats() { try { lastStats=(await request('stats')).stats; renderStats(); } catch(e) { document.getElementById('platformStats').textContent=e.message; } }
  function renderAds() {
    if (!lastAds) return;
    list.replaceChildren();
    if (!lastAds.length) { const empty=document.createElement('p'); empty.className='ad-empty'; empty.textContent=tr().empty; list.append(empty); return; }
    lastAds.forEach(ad => {
      const row=document.createElement('div'); row.className='ad-row';
      const info=document.createElement('div'), title=document.createElement('strong'), detail=document.createElement('small'); title.textContent=ad.title;
      const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Colombo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
      const status=!Number(ad.active) ? tr().inactive : ad.expires_at && ad.expires_at < today ? tr().expired : tr().active;
      detail.textContent=`${tr()[{home_top:'homeSlot',fares_top:'faresSlot',footer:'footerSlot'}[ad.placement]]} · ${status}${ad.expires_at ? ` · ${tr().expires} ${ad.expires_at}` : ''}${ad.mobile_image_url ? ` · ${tr().mobileReady}` : ''}`;
      info.append(title,detail);
      const edit=document.createElement('button'); edit.type='button'; edit.className='glass-btn glass-btn-sm glass-btn-icon admin-row-action-btn'; edit.setAttribute('aria-label', `${tr().edit}: ${ad.title}`); edit.title=tr().edit; edit.innerHTML='<i class="fas fa-pen" aria-hidden="true"></i>'; 
      edit.onclick=()=>{ for (const key of ['id','title','image_url','mobile_image_url','link_url','placement','expires_at']) form.elements[key].value=ad[key] || ''; form.elements.active.checked=Boolean(Number(ad.active)); form.scrollIntoView({behavior:'smooth',block:'start'}); form.elements.title.focus({preventScroll:true}); };
      const del=document.createElement('button'); del.type='button'; del.className='glass-btn glass-btn-danger glass-btn-sm glass-btn-icon admin-row-action-btn'; del.setAttribute('aria-label', `${tr().delete}: ${ad.title}`); del.title=tr().delete; del.innerHTML='<i class="fas fa-trash" aria-hidden="true"></i>'; 
      del.onclick=async()=>{ if (!confirm(tr().confirm)) return; try { await save({operation:'delete',id:ad.id}); await ads(); } catch(e) { message.textContent=e.message; } };
      row.append(info,edit,del); list.append(row);
    });
  }
  async function ads() { try { lastAds=(await request('ads')).ads; renderAds(); } catch(e) { message.textContent=e.message; } }
  function save(data) { return request('ads',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-TOKEN':window.ADMIN_BOOT.csrfToken},body:JSON.stringify(data)}); }
  function translate() { document.querySelectorAll('[data-platform-copy]').forEach(el => { el.textContent=tr()[el.dataset.platformCopy]; }); renderStats(); renderAds(); }
  form.addEventListener('submit',async e=>{ e.preventDefault(); const data=Object.fromEntries(new FormData(form)); data.active=form.elements.active.checked; try { await save(data); form.reset(); form.elements.id.value=''; message.textContent=tr().saved; await ads(); } catch(err) { message.textContent=err.message; } });
  form.addEventListener('reset',()=>{ form.elements.id.value=''; message.textContent=''; });
  document.querySelector('[data-admin-tab="stats"]').addEventListener('click',stats);
  document.querySelector('[data-admin-tab="ads"]').addEventListener('click',ads);
  new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  translate();
})();
