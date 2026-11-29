// global-stats.js
(async function(){
  try { await (window.__pullI18nReady || Promise.resolve()); } catch (_) { }
  const qs = (sel)=>document.querySelector(sel);
  const lang = (() => {
    try {
      if (window.PullTrackerI18n && typeof window.PullTrackerI18n.lang === 'function') {
        return window.PullTrackerI18n.lang();
      }
      return (new URLSearchParams(location.search).get('lang')||'kr').toLowerCase();
    } catch (_) {
      return 'kr';
    }
  })();

  function tr(key, fallback) {
    try {
      if (window.PullTrackerI18n && typeof window.PullTrackerI18n.t === 'function') {
        return window.PullTrackerI18n.t(key, fallback);
      }
    } catch (_) { }
    return (fallback !== undefined) ? fallback : key;
  }

  function format(template, vars = {}) {
    let out = String(template || '');
    Object.entries(vars).forEach(([k, v]) => {
      out = out.replaceAll(`{${k}}`, String(v));
    });
    return out;
  }

  const LABELS = {
    navhome: tr('global.nav.home', '홈'),
    title: tr('global.pageTitle', '전체 통계'),
    avg: tr('global.labels.avg', '평균'),
    count: tr('global.labels.count', '5★ 합계'),
    loseRate: tr('global.labels.loseRate', '50:50 패배율'),
    pullsByDay: tr('global.labels.pullsByDay', '5★ 일별 횟수'),
    charAvg: tr('global.labels.charAvg', '캐릭터 5★ 평균'),
    charLimitedAvg: tr('global.labels.charLimitedAvg', '캐릭터 한정 5★ 평균'),
    charCnt: tr('global.labels.charCnt', '캐릭터 5★ 획득 수'),
    weapAvg: tr('global.labels.weapAvg', '무기 5★ 평균'),
    weapLimitedAvg: tr('global.labels.weapLimitedAvg', '무기 한정 5★ 평균'),
    weapCnt: tr('global.labels.weapCnt', '무기 5★ 획득 수')
  };

  const WORDS = {
    unitTimes: tr('global.words.unitTimes', '회'),
    unitCount: tr('global.words.unitCount', '번'),
    obtained: tr('global.words.obtained', '획득'),
    pickupSuccess: tr('global.words.pickupSuccess', '한정 비율')
  };

  const NAME = {
    Confirmed: tr('global.names.Confirmed', '확정'),
    Fortune: tr('global.names.Fortune', '운명'),
    Gold: tr('global.names.Gold', '일반'),
    Weapon: tr('global.names.Weapon', '무기'),
    Weapon_Confirmed: tr('global.names.Weapon_Confirmed', '무기 확정'),
    Newcomer: tr('global.names.Newcomer', '신규')
  };

  const ICONS = { Confirmed:'정해진 운명.png', Fortune:'정해진 운명.png', Gold:'미래의 운명.png', Weapon:'정해진 코인.png', Weapon_Confirmed:'정해진 코인.png', Newcomer:'미래의 운명.png' };

  const homeEl = qs('#navhome');
  const regionEl = qs('#globalRegion');
  const titleEl = qs('#pageTitle');
  const cardsWrap = qs('#globalCards');
  const infoWrap = qs('#globalInfoCards');
  const chartCanvas = qs('#globalDailyChart');
  const threeListsWrap = qs('#gsCards');
  const tabsWrap = qs('#gsTabs');
  // tooltip helpers
  function makeTooltipHost(canvas){ try { const host = canvas && canvas.parentElement; if (!host) return null; if (getComputedStyle(host).position === 'static') host.style.position = 'relative'; let tip = host.querySelector('.chart-tip'); if (!tip){ tip = document.createElement('div'); tip.className='chart-tip'; tip.style.position='absolute'; tip.style.pointerEvents='none'; tip.style.background='rgba(0,0,0,0.8)'; tip.style.border='1px solid rgba(255,255,255,0.25)'; tip.style.borderRadius='6px'; tip.style.padding='6px 8px'; tip.style.fontSize='12px'; tip.style.color='#fff'; tip.style.whiteSpace='pre-line'; tip.style.transform='translate(8px, -32px)'; tip.style.display='none'; host.appendChild(tip);} return tip; } catch(_) { return null; } }
  const dailyTipEl = chartCanvas ? makeTooltipHost(chartCanvas) : null;

  // Shared include safety: skip execution outside global-stats page.
  if (!regionEl) return;

  if (homeEl) homeEl.textContent = LABELS.navhome;
  if (titleEl) titleEl.textContent = LABELS.title;
  if (regionEl) {
    const def = lang==='en'? 'EN' : lang==='jp'? 'JP' : 'KR';
    regionEl.value = def;
    regionEl.addEventListener('change', ()=>{ refreshAll(); refreshPity(); });
  }
  try {
    const note = document.getElementById('globalStatsNote');
    if (note) {
      note.textContent = tr('global.note');
    }
  } catch(_) {}

  function numberFmt(n, frac=0){ try { return new Intl.NumberFormat(undefined, { maximumFractionDigits: frac, minimumFractionDigits: frac }).format(n); } catch(_) { return String(n); } }
  function baseUrl(){ try { return window.BASE_URL || ''; } catch(_) { return ''; } }

  // --- Character/Weapon helpers (reused from pull-tracker.js logic) ---
  function getCharData(){ try { return (typeof characterData !== 'undefined') ? characterData : (window.characterData||null); } catch(_) { return null; } }
  function getWeaponData(){ try { return (typeof WeaponData !== 'undefined') ? WeaponData : (window.WeaponData||null); } catch(_) { return null; } }
  function getWeaponManifestNames(){
    try {
      if (Array.isArray(window.WEAPON_FILE_CHARACTER_NAMES) && window.WEAPON_FILE_CHARACTER_NAMES.length) {
        return new Set(window.WEAPON_FILE_CHARACTER_NAMES);
      }
    } catch(_) {}
    return null;
  }
  let __weaponManifestPromise = null;
  function ensureWeaponManifestLoaded(){
    if (getWeaponManifestNames()) return Promise.resolve();
    if (__weaponManifestPromise) return __weaponManifestPromise;
    __weaponManifestPromise = new Promise((resolve) => {
      try {
        const base = (typeof window.BASE_URL !== 'undefined') ? window.BASE_URL : '';
        const s = document.createElement('script');
        s.src = `${base}/data/weapon-manifest.js?v=${Date.now()}`;
        s.onload = () => resolve();
        s.onerror = () => resolve();
        document.head.appendChild(s);
      } catch(_) { resolve(); }
    });
    return __weaponManifestPromise;
  }
  function charNameByLang(info){ if(!info) return ''; if(lang==='en') return String(info.codename_en||info.codename||info.name_en||info.name||'').trim(); if(lang==='jp') return String(info.name_jp||info.name||'').trim(); if(lang==='cn') return String(info.name_cn||info.name||'').trim(); return String(info.name||'').trim(); }
  function candidateNames(info){
    if (!info) return [];
    const base=[info.name,info.name_en,info.name_jp,info.name_cn,info.codename,info.codename_en].map(v=>v?String(v).trim():'').filter(Boolean);
    if (lang==='jp'){
      const extra=[]; for (const s of base){ try{ const no=String(s).replace(/[\s\u3000]+/g,''); if(no && no!==s) extra.push(no);}catch(_){} }
      return Array.from(new Set(base.concat(extra)));
    }
    return Array.from(new Set(base));
  }
  const NAME_FIXUPS = { 'Yui':'YUI', 'ＹＵＩ':'YUI', 'Kotone Montagne':'Montagne Kotone' };
  function applyNameFixups(raw){ try { const k=String(raw||'').trim(); return NAME_FIXUPS[k] || k; } catch(_) { return raw; } }
  function resolveCharacterClass(displayName){
    try {
      const g=getCharData(); if(!g) return null;
      let wanted=String(applyNameFixups(displayName)).trim();
      const wantedNorm = (lang==='jp') ? wanted.replace(/[\s\u3000]+/g,'') : wanted;
      const baseOf=(s)=> String(s).split('·')[0].trim();
      const hasVar=(s)=> String(s).includes('·');
      const wantedBase=baseOf(wanted);
      const wantedHasVar=hasVar(wanted);
      for (const [cls,info] of Object.entries(g)){
        const cands=candidateNames(info);
        if (cands.some(nm=> nm===wanted || (lang==='jp' && nm.replace(/[\s\u3000]+/g,'')===wantedNorm))) return cls;
      }
      const candidates=[];
      for (const [cls,info] of Object.entries(g)){
        const cands=candidateNames(info);
        for (const nm of cands){ if(!nm) continue; const nmBase=baseOf(nm); if (nmBase===wantedBase){ candidates.push({cls,nm,hasVar:hasVar(nm)}); break; } }
      }
      if (candidates.length===0) return null;
      if (wantedHasVar){ const exact=candidates.find(c=>c.nm===wanted); return exact? exact.cls : candidates[0].cls; }
      const plain=candidates.find(c=>!c.hasVar); return plain? plain.cls : candidates[0].cls;
    } catch(_) { return null; }
  }
  function characterThumbFor(name){ try { const cls=resolveCharacterClass(name); if(!cls) return null; const img=document.createElement('img'); const base=baseUrl(); const ts=Date.now(); const fallback=`${base}/assets/img/character-half/${cls}.webp?v=${ts}`; let triedFallback=false; TierImages.set(img, `${base}/assets/img/tier/${cls}.webp?v=${ts}`, '32px'); img.alt=cls; img.loading='lazy'; img.onerror=function(){ if(!triedFallback){ triedFallback=true; this.removeAttribute('srcset'); this.src=fallback; return; } this.onerror=null; this.style.display='none'; }; img.width=32; img.height=32;  return img; } catch(_) { return null; } }
  function resolveWeaponMeta(name){
    try {
      const datasets = [];
      const kr = getWeaponData(); if (kr) datasets.push(kr);
      if (window.enCharacterWeaponData) datasets.push(window.enCharacterWeaponData);
      if (window.jpCharacterWeaponData) datasets.push(window.jpCharacterWeaponData);
      if (window.cnCharacterWeaponData) datasets.push(window.cnCharacterWeaponData);
      const needle = String(name||'').trim(); if (!needle) return null;
      const baseOf = (s)=> String(s).split('·')[0].trim();
      const needleBase = baseOf(needle);
      let ownerFallback = null;
      for (const db of datasets){
        for (const [ownerKey, obj] of Object.entries(db)){
          for (const [k,v] of Object.entries(obj)){
            if (!k.startsWith('weapon')) continue;
            const vname = v && typeof v.name==='string' ? v.name.trim() : '';
            if (vname && vname === needle) return { ownerKey, weaponKey: k };
            // fallback: 동일 캐릭터 무기군(변형명 제거) 매칭 → grade 5-1로 고정
            if (!ownerFallback && vname && baseOf(vname) === needleBase) ownerFallback = ownerKey;
          }
        }
      }
      if (ownerFallback) {
        const db = datasets.find(d=> d && d[ownerFallback]);
        const entries = db ? Object.keys(db[ownerFallback]).filter(k=>k.startsWith('weapon5-')) : [];
        if (entries.length){
          const pref = entries.includes('weapon5-1') ? 'weapon5-1' : entries.sort()[0];
          return { ownerKey: ownerFallback, weaponKey: pref };
        }
      }
      return null;
    } catch(_) { return null; }
  }
  function weaponThumbFor(name){ try { const meta=resolveWeaponMeta(name); if(!meta) return null; const m=meta.weaponKey.match(/^weapon(\d+)-(\d+)$/); if(!m) return null; const num1=m[1]; const num2=String(m[2]).padStart(2,'0'); const base=baseUrl(); const file=`${meta.ownerKey}-${num1}-${num2}.png`; const img=document.createElement('img'); img.src=`${base}/assets/img/character-weapon/${file}?v=${Date.now()}`; img.alt=`${meta.ownerKey}-${meta.weaponKey}`; img.loading='lazy'; img.onerror=function(){ this.style.display='none'; }; img.width=32; img.height=32; img.style.objectFit='cover'; return img; } catch(_) { return null; } }
  function weaponNameByLang(ownerKey, weaponKey){
    try {
      const db = (lang==='en') ? (window.enCharacterWeaponData||getWeaponData())
               : (lang==='jp') ? (window.jpCharacterWeaponData||getWeaponData())
               : (lang==='cn') ? (window.cnCharacterWeaponData||getWeaponData())
               : getWeaponData();
      const entry = db && db[ownerKey] && db[ownerKey][weaponKey];
      const n = entry && entry.name ? String(entry.name).trim() : '';
      return n || null;
    } catch(_) { return null; }
  }
  function resolveDisplayName(name, label){ try { const fixed = applyNameFixups(name); if (label==='weapon' || label==='weapon_confirmed'){ const meta = resolveWeaponMeta(fixed); const alt = meta ? weaponNameByLang(meta.ownerKey, meta.weaponKey) : null; return alt || name; } const cls = resolveCharacterClass(fixed); if(!cls) return name; const info=(getCharData()||{})[cls]; const alt=charNameByLang(info); return alt || name; } catch(_) { return name; } }

  async function fetchSummary(region){
    const key = String(region||'KR').toLowerCase();
    const url = `https://raw.githubusercontent.com/iantCode/P5X_Gacha_Statistics/refs/heads/main/stats/stats_${encodeURIComponent(key)}.json`;
    const r = await fetch(url, { cache:'no-store' });
    if (!r.ok) throw new Error('stat fetch failed');
    return await r.json();
  }

  async function fetchDaily(region, days=30){
    const key = String(region||'KR').toLowerCase();
    const url = `https://raw.githubusercontent.com/iantCode/P5X_Gacha_Statistics/refs/heads/main/stats/stats_${encodeURIComponent(key)}_${days}d.json`;  
    const r = await fetch(url, { cache:'no-store' });
    if (!r.ok) throw new Error('day stat fetch failed');
    return await r.json();
  }

  // character distribution for 3-column lists
  async function fetchCharacters(region){
    const key = String(region||'KR').toLowerCase();
    const url = `https://raw.githubusercontent.com/iantCode/P5X_Gacha_Statistics/refs/heads/main/character/character_${encodeURIComponent(key)}.json`;
    const r = await fetch(url, { cache:'no-store' });
    if (!r.ok) throw new Error('character fetch failed');
    return await r.json();
  }

  async function fetchCharactersWeek(region, weeks){
    const key = String(region||'KR').toLowerCase();
    const url = `https://raw.githubusercontent.com/iantCode/P5X_Gacha_Statistics/refs/heads/main/character/character_${encodeURIComponent(key)}_${Number(weeks||2)}w.json`;
    const r = await fetch(url, { cache:'no-store' });
    if (!r.ok) throw new Error('character week fetch failed');
    return await r.json();
  }

  async function fetchCharactersDay(region, days){
    const key = String(region||'KR').toLowerCase();
    const url = `https://raw.githubusercontent.com/iantCode/P5X_Gacha_Statistics/refs/heads/main/character/character_${encodeURIComponent(key)}_${Number(days||30)}d.json`;
    const r = await fetch(url, { cache:'no-store' });
    if (!r.ok) throw new Error('character day fetch failed');
    return await r.json();
  }

  function mergePeriodSummaries(periodJson){
    // periodJson: { data: [ { summary: {...} }, ... ] }
    const acc = { Confirmed:{}, Fortune:{}, Gold:{}, Newcomer:{}, Weapon:{}, Weapon_Confirmed:{} };
    try {
      const arr = periodJson ? periodJson : [];
      for (const row of arr){
        const s = row && row.summary ? row.summary : {};
        for (const type of Object.keys(acc)){
          const obj = s[type] || {};
          for (const [name, meta] of Object.entries(obj)){
            const cur = acc[type][name] || { ...meta, count:0 };
            cur.count += Number(meta.count||0);
            acc[type][name] = cur;
          }
        }
      }
    } catch(_) {}
    return acc;
  }

  function aggregateCharacters(json){
    const data = (json) || {};
    const byId = new Map();
    const add = (obj)=>{ for (const [name, meta] of Object.entries(obj||{})){ const id = Number(meta.char_id||0); const c = Number(meta.count||0); if (!Number.isFinite(c)) continue; if (!byId.has(id)) byId.set(id, { name, count:0, id }); byId.get(id).count += c; } };
    add(data.Confirmed); add(data.Fortune); add(data.Gold); add(data.Newcomer);
    const loseSet = (typeof window !== 'undefined' && Array.isArray(window.LOSE_5050_LIST)) ? new Set(window.LOSE_5050_LIST.map(v=>Number(v))) : new Set();
    const limited = []; const standard = [];
    for (const v of byId.values()) { (loseSet.has(Number(v.id)) ? standard : limited).push({ name:v.name, count:v.count }); }
    const weapons = new Map(); 
    for (const [name, meta] of Object.entries(data.Weapon||{})){ const c = Number(meta.count||0); if (!Number.isFinite(c)) continue; weapons.set(name, (weapons.get(name)||0)+c); }
    for (const [name, meta] of Object.entries(data.Weapon_Confirmed||{})){ const c = Number(meta.count||0); if (!Number.isFinite(c)) continue; weapons.set(name, (weapons.get(name)||0)+c); }
    const toEntries = (arrOrMap)=> Array.isArray(arrOrMap) ? arrOrMap.sort((a,b)=> b.count-a.count) : Array.from(arrOrMap.entries()).map(([name,count])=>({ name, count })).sort((a,b)=> b.count-a.count);
    return { limited: toEntries(limited), standard: toEntries(standard), weapon: toEntries(weapons) };
  }

  function createListCard(title, entries, type, limit){
    const card = document.createElement('div'); card.className='rank-card';
    const h = document.createElement('h3'); h.textContent = title; card.appendChild(h);
    const total = entries.reduce((s,it)=> s+it.count, 0) || 1;
    const head = document.createElement('div');
    head.className='rank-row rank-head';
    head.innerHTML = `<div>${tr('global.list.header.name', 'Name')}</div><div style="text-align:right">${tr('global.list.header.total', 'Total')}</div><div style="text-align:right">${tr('global.list.header.percent', '%')}</div>`;
    card.appendChild(head);
    const renderRow = (it, host = card)=>{
      const row = document.createElement('div'); row.className='rank-row';
      const left = document.createElement('div'); left.className='rank-name';
      const thumb = (type==='weapon') ? weaponThumbFor(it.name) : characterThumbFor(it.name);
      if (thumb) left.appendChild(thumb);
      const nm = document.createElement('span');
      try {
        const disp = resolveDisplayName(it.name, (type==='weapon'?'weapon':'character'));
        nm.textContent = disp;
      } catch(_) { nm.textContent = it.name; }
      left.appendChild(nm);
      const ratio = Math.max(0, Math.min(1, it.count/total));
      const mid = document.createElement('div'); mid.className='rank-num'; mid.textContent = numberFmt(it.count);
      const right = document.createElement('div'); right.className='rank-perc'; right.textContent = numberFmt(ratio*100, 2);
      row.style.setProperty('--ratio', String(ratio));
      row.classList.add('has-bar');
      row.appendChild(left); row.appendChild(mid); row.appendChild(right);
      host.appendChild(row);
    };
    const initial = (typeof limit==='number' && limit>0) ? entries.slice(0, limit) : entries;
    initial.forEach(item => renderRow(item));
    if (entries.length > initial.length){
      const foot = document.createElement('div'); foot.className='rank-more';
      const extra = document.createElement('div');
      extra.hidden = true;
      const btn = document.createElement('button'); btn.className='more-btn'; btn.type = 'button';
      btn.setAttribute('aria-expanded', 'false');
      btn.innerHTML = '<span></span> <svg aria-hidden="true" viewBox="0 0 18 18" width="16" height="16"><path d="M4 7l5 5 5-5" stroke="currentColor" stroke-width="1.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      const label = btn.querySelector('span');
      label.textContent = tr('global.list.more', 'More');
      btn.addEventListener('click', ()=>{
        const open = btn.getAttribute('aria-expanded') !== 'true';
        btn.setAttribute('aria-expanded', String(open));
        label.textContent = open ? tr('global.list.less', 'Show less') : tr('global.list.more', 'More');
        const motion = window.disclosureMotion;
        if (open) {
          if (!extra.childElementCount) entries.slice(initial.length).forEach(item => renderRow(item, extra));
          extra.hidden = false;
          motion?.reveal(extra);
        } else if (motion) {
          motion.collapse(extra, () => { extra.hidden = true; });
        } else {
          extra.hidden = true;
        }
      });
      foot.appendChild(btn); card.append(extra, foot);
    }
    return card;
  }

  let listRequest = 0;
  async function renderThreeLists(region){
    const request = ++listRequest;
    if (!threeListsWrap) return;
    try {
      // source selector from active tab
      const range = (tabsWrap && tabsWrap.querySelector('.gs-tab.active') ? tabsWrap.querySelector('.gs-tab.active').dataset.range : 'all') || 'all';
      let json;
      if (range==='all') json = await fetchCharacters(region);
      else if (range==='3w') json = mergePeriodSummaries(await fetchCharactersWeek(region, 3)); 
      else if (range==='6w') json = mergePeriodSummaries(await fetchCharactersWeek(region, 6));
      else if (range==='9w') json = mergePeriodSummaries(await fetchCharactersWeek(region, 9));
      // else if (range==='3m') json = mergePeriodSummaries(await fetchCharactersDay(region, 90));
      else json = await fetchCharacters(region);
      //console.log('json: ',json)

      await ensureWeaponsLoaded();
      if (request !== listRequest || region !== regionEl.value) return;
      const ag = aggregateCharacters(json);
      threeListsWrap.innerHTML = '';
      const tLimited = tr('global.list.titles.limited', '5★ Limited List');
      const tStandard = tr('global.list.titles.standard', '5★ Standard List');
      const tWeapon = tr('global.list.titles.weapon', '5★ Weapon List');
      threeListsWrap.appendChild(createListCard(tLimited, ag.limited, 'character', 10));
      threeListsWrap.appendChild(createListCard(tStandard, ag.standard, 'character', 10));
      threeListsWrap.appendChild(createListCard(tWeapon, ag.weapon, 'weapon', 10));
    } catch(_) {
      if (request !== listRequest || region !== regionEl.value) return;
      threeListsWrap.innerHTML = `<div class="rank-card">${tr('global.status.loadFailed', 'Load failed')}</div>`;
    }
  }

  function renderTabs(){
    if (!tabsWrap) return;
    tabsWrap.innerHTML = '';
    const items = [
      { key:'all', label: tr('global.tabs.all', 'All') },
      { key:'3w',  label: tr('global.tabs.w3', '3 Weeks') },
      { key:'6w',  label: tr('global.tabs.w6', '6 Weeks') },
      { key:'9w',  label: tr('global.tabs.w9', '9 Weeks') },
      //{ key:'1m',  label: (lang==='en'?'1 Month':(lang==='jp'?'1ヶ月':'1개월')) },
    ];
    for (const it of items){
      const b = document.createElement('button'); b.className='gs-tab'; b.textContent = it.label; b.dataset.range = it.key;
      if (it.key==='all') b.classList.add('active');
      b.addEventListener('click', ()=>{
        tabsWrap.querySelectorAll('.gs-tab').forEach(x=> x.classList.remove('active'));
        b.classList.add('active');
        renderThreeLists(regionEl?regionEl.value:'KR');
      });
      tabsWrap.appendChild(b);
    }
  }

  // Pity distribution chart
  const pityCanvas = qs('#pityChart');
  const pityTabs = qs('#pityTabs');
  const PITY_MAX = { Confirmed:110, Fortune:80, Gold:80, Weapon:70, Weapon_Confirmed:95, Newcomer:50 };
  let pityDataCache = null; // region별 최근 가져온 원본 JSON 캐시
  const pityTipEl = pityCanvas ? makeTooltipHost(pityCanvas) : null;
  let pityRenderCache = null; // { kind, maxX, bars, acc, padL, padR, padT, padB, cssW, cssH }
  let dailyRenderCache = null; // { labels, values, padL, padR, padT, padB, width, height }
  function renderPityTabs(){
    if (!pityTabs) return;
    pityTabs.innerHTML=''; pityTabs.classList.add('plain');
    const kinds = ['Fortune','Confirmed','Gold','Weapon','Weapon_Confirmed','Newcomer'];
    kinds.forEach((k,idx)=>{
      const b=document.createElement('button'); b.className='gs-tab'; b.textContent=(NAME[k]||k); b.dataset.kind=k;
      if (k==='Fortune') b.classList.add('active');
      b.addEventListener('click', ()=>{
        pityTabs.querySelectorAll('.gs-tab').forEach(x=>x.classList.remove('active'));
        b.classList.add('active');
        if (pityDataCache) { drawPityChart(pityDataCache); } else { refreshPity(); }
      });
      pityTabs.appendChild(b);
      if (idx < kinds.length-1){ const sep=document.createElement('span'); sep.className='sep'; sep.textContent='|'; pityTabs.appendChild(sep); }
    });
  }

  async function fetchPity(region){
    const key = String(region||'KR').toLowerCase();
    const url = `https://raw.githubusercontent.com/iantCode/P5X_Gacha_Statistics/refs/heads/main/pity/pity_${encodeURIComponent(key)}.json`;
    console.log(url);
    const r = await fetch(url, { cache:'no-store' }); if (!r.ok) throw new Error('pity fetch failed');
    return await r.json();
  }

  function drawPityChart(json) {
    if (!pityCanvas) return;
    const ctx = pityCanvas.getContext('2d'); if (!ctx) return;
  
    // ---- data ----
    const kind = pityTabs && pityTabs.querySelector('.gs-tab.active')
      ? pityTabs.querySelector('.gs-tab.active').dataset.kind : 'Fortune';
    const src = (json && json[kind]) || {};
    const maxX = PITY_MAX[kind] || 80;
  
    const bars = []; let total = 0;
    for (let i = 1; i <= maxX; i++) { const c = Number(src[i] || 0); bars.push(c); total += c; }
    const acc = []; { let s = 0; for (let i = 0; i < bars.length; i++) { s += bars[i]; acc.push(total ? (s / total * 100) : 0); } }
  
    // ---- canvas & DPR ----
    const cssW = pityCanvas.clientWidth || 640;
    const cssH = pityCanvas.clientHeight || 240;
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    pityCanvas.width = Math.floor(cssW * dpr);
    pityCanvas.height = Math.floor(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
  
    // ---- layout ----
    // 768 이하면 padL PadR 24px
    const padL = window.innerWidth <= 768 ? 24 : 48;
    const padR = window.innerWidth <= 768 ? 24 : 48;
    const padT = 28, padB = 38;
    const W = cssW - padL - padR, H = cssH - padT - padB;
  
    const leftLabelX  = 8;           // 왼쪽 y축 숫자 살짝 안쪽
    const rightLabelX = cssW - 8;    // 오른쪽 y축 숫자 살짝 안쪽
  
    // 좌표
    const colW = W / maxX;
    const px = (i) => padL + (i - 0.5) * colW;        // 칸의 중앙
    const maxBarVal = Math.max(1, ...bars);
    const pyBar  = (v) => padT + (H - (v / maxBarVal) * H);
    const pyLine = (v) => padT + (H - (v / 100) * H);
    const crisp = (y) => Math.round(y) + 0.5;
  
    // 좌측 눈금 nice
    function niceMax(x){ const e=Math.floor(Math.log10(x)); const f=x/10**e; const nf=(f<=1)?1:(f<=2)?2:(f<=5)?5:10; return nf*10**e; }
    const niceMaxBar = niceMax(maxBarVal);
  
    // ---- grid (균등 간격으로 소수만) ----
    const GRID = 5;                           // 5 구간 = 6줄
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    for (let j = 0; j <= GRID; j++) {
      const y = crisp(padT + H * (j / GRID));
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + W, y); ctx.stroke();
    }
  
    // ---- bars (윗부분만 라운드) ----
    const bw = Math.max(2, colW * 0.72);
    ctx.fillStyle = '#ffdd6b';
    ctx.globalAlpha = 0.9;
    function roundTopRect(x, y, w, h, r){
      const rr = Math.max(0, Math.min(r, w/2, h/2));
      ctx.beginPath();
      ctx.moveTo(x, y + rr);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x + w, y + rr);
      ctx.quadraticCurveTo(x + w, y, x + w - rr, y);
      ctx.lineTo(x + rr, y);
      ctx.quadraticCurveTo(x, y, x, y + rr);
      ctx.closePath();
    }
    for (let i = 1; i <= maxX; i++) {
      const v = bars[i - 1]; if (!v) continue;
      const x = px(i) - bw / 2;
      const y = pyBar(v);
      const h = (padT + H) - y;
      roundTopRect(x, y, bw, h, Math.min(6, bw * 0.4));
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  
    // ---- line + area ----
    // area (마지막 점 → 우측 끝까지 수평으로 연장해 빈 공간 제거)
    let lastY = pyLine(acc[maxX - 1] || 0);
    ctx.beginPath();
    for (let i = 1; i <= maxX; i++) {
      const x = px(i), y = pyLine(acc[i - 1] || 0);
      if (i === 1) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.lineTo(padL + W, lastY);            // ← 추가: 우측 끝까지
    ctx.lineTo(padL + W, padT + H);
    ctx.lineTo(padL, padT + H);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,126,143,0.14)';
    ctx.fill();
  
    // line (선도 우측 끝까지 수평 연장)
    ctx.strokeStyle = '#ff7e8f'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 1; i <= maxX; i++) {
      const x = px(i), y = pyLine(acc[i - 1] || 0);
      if (i === 1) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.lineTo(padL + W, lastY);            // ← 추가
    ctx.stroke();
  
    // dots
    ctx.fillStyle = '#ff7e8f';
    const dotStep = Math.max(1, Math.round(maxX / 24));
    for (let i = 1; i <= maxX; i += dotStep) {
      const x = px(i), y = pyLine(acc[i - 1] || 0);
      ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
  
    // ---- axes labels ----
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '12px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
  
    // 왼쪽 y (GRID에 맞춰서)
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    for (let j = 0; j <= GRID; j++) {
        const t = j / GRID;
        const y = padT + H * t;                          // 그리드 위치는 그대로
        const v = Math.round(niceMaxBar * (1 - t));      // ← 값만 반대로
        ctx.fillText(String(v), leftLabelX, y);
    }
  
    // 오른쪽 y (GRID에 맞춰서)
    ctx.textAlign = 'right';
    for (let j = 0; j <= GRID; j++) {
        const t = j / GRID;
        const y = padT + H * t;
        const p = Math.round(100 * (1 - t));             // ← 값만 반대로
        ctx.fillText(String(p), rightLabelX, y);
    }
  
    // x labels (2 단위 고정)
    ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    // 1200 px 이하면 4단위, 768 이하면 8단위
    for (let i = 2; i <= maxX; i += (window.innerWidth <= 768 ? 8 : (window.innerWidth <= 1200 ? 4 : 2))) {
      const x = padL + i * colW - colW / 2 + 4;       // px(i)
      const y = padT + H + 14;
      ctx.save(); ctx.translate(x, y); ctx.rotate(-28 * Math.PI / 180);
      ctx.fillText(String(i), 0, 0); ctx.restore();
    }
  
    // ---- legend (겹침 방지) ----
    const legendY = 10; let lx = padL;
    ctx.textAlign = 'left';
    const legend = (color, text) => {
      ctx.fillStyle = color; ctx.fillRect(lx, legendY, 12, 8);
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillText(text, lx + 18, legendY + 8);
      lx += ctx.measureText(text).width + 34;
    };
    legend('#ff7e8f', tr('global.pity.legendChance', 'Cumulative %'));
    legend('#ffdd6b', tr('global.pity.legendTotal5', '5★ count'));
    // cache for hover
    pityRenderCache = { kind, maxX, bars, acc, padL, padR, padT, padB, cssW, cssH };
  }
  
  
  
  async function refreshPity(){
    const request = beginChartLoad(pityCanvas);
    pityDataCache = null;
    pityRenderCache = null;
    pityCanvas.getContext('2d')?.clearRect(0, 0, pityCanvas.width, pityCanvas.height);
    pityTipEl.style.display = 'none';
    try {
      const region = regionEl?regionEl.value:'KR';
      const data = await fetchPity(region);
      if (request !== chartRequests.get(pityCanvas)) return;
      pityDataCache = data;
      drawPityChart(pityDataCache);
      revealChart(pityCanvas);
    } catch(_){} finally {
      finishChartLoad(pityCanvas, request);
    }
  }

  function makeGlobalCard(kind, obj){
    const el = document.createElement('div');
    el.className = 'global-card section-card-cut';
    const avg = obj && obj.avg_pity!=null ? Number(obj.avg_pity) : null;
    const cnt = obj && obj.count!=null ? Number(obj.count) : null;
    const lose = (kind==='Fortune' || kind==='Weapon') && obj && obj.lose_5050_rate!=null ? (Number(obj.lose_5050_rate)) : null;

    const top = document.createElement('div'); top.style.display='flex'; top.style.alignItems='center'; top.style.justifyContent='space-between';
    const title = document.createElement('div'); title.style.opacity=.9; title.style.fontSize='13px'; title.style.fontWeight='700'; title.textContent = NAME[kind] || kind;
    top.appendChild(title);
    const icon = document.createElement('img'); icon.className='card-title-icon'; icon.alt=kind; icon.src = baseUrl()+`/assets/img/pay/${ICONS[kind]}`; top.appendChild(icon);
    el.appendChild(top);

    const big = document.createElement('p'); big.className='big ' + (kind==='Weapon'?'weapon':'char');
    const small = document.createElement('span'); small.textContent = '★5 '; small.style.opacity = .9; small.style.fontSize='12px'; small.style.marginRight='4px';
    big.textContent = avg!=null? `${numberFmt(avg,1)} ${WORDS.unitTimes}` : '-';
    big.prepend(small);
    el.appendChild(big);

    const sub = document.createElement('div'); sub.className='sub';
    const success = (lose!=null) ? (1 - lose) : null;
    const successTxt = (success!=null) ? `, ${WORDS.pickupSuccess} ${numberFmt(success*100,1)}%` : '';
    sub.textContent = `${cnt!=null? numberFmt(cnt):'-'}${WORDS.unitCount} ${WORDS.obtained}${successTxt}`;
    el.appendChild(sub);
    return el;
  }

  function renderCards(summary){
    if (!cardsWrap) return;
    cardsWrap.innerHTML = '';
    const data = (summary) || {};
    const order = ['Fortune','Confirmed','Gold','Weapon','Weapon_Confirmed','Newcomer'];
    for (const k of order){ cardsWrap.appendChild(makeGlobalCard(k, data[k] || null)); }
  }

  function renderInfoCards(summary){
    if (!infoWrap) return;
    const data = (summary) || {};
    const charKeys = ['Fortune','Confirmed','Gold','Newcomer'];
    const weapKeys = ['Weapon','Weapon_Confirmed'];
    const pick = (keys, field)=> keys.reduce((s,k)=> s + (Number((data[k]||{})[field]||0)||0), 0);
    const weightedAvg = (keys)=>{
      let num = 0, den = 0;
      for (const k of keys){
        const obj = data[k] || {};
        const a = Number(obj.avg_pity);
        const c = Number(obj.count);
        if (!Number.isFinite(a) || !Number.isFinite(c) || c <= 0) continue;
        num += a * c;
        den += c;
      }
      return den > 0 ? (num / den) : null;
    };
    // 캐릭터 평균은 공식 가이드에 따라 확정/운명/일반 기준 가중 평균
    const charAvg = weightedAvg(['Confirmed','Fortune','Gold']);
    const charCnt = pick(charKeys, 'count');
    const weapAvg = weightedAvg(weapKeys);
    const weapCnt = pick(weapKeys, 'count');

    // 픽업 성공 확률 = 1 - lose_5050_rate (운명/무기만 의미 있음)
    const fortune = data['Fortune'] || {};
    const weapon = data['Weapon'] || {};
    const fortuneWin = (Number(fortune.lose_5050_rate) != null && !isNaN(Number(fortune.lose_5050_rate))) ? (1 - Number(fortune.lose_5050_rate)) : null;
    const weaponWin = (Number(weapon.lose_5050_rate) != null && !isNaN(Number(weapon.lose_5050_rate))) ? (1 - Number(weapon.lose_5050_rate)) : null;

    // 캐릭터 한정 5★ 평균: (확정 avg*확정 cnt + 운명 avg*운명 cnt) / (확정 cnt + 운명 cnt * 픽업성공확률)
    const confirmedAvg = Number((data['Confirmed']||{}).avg_pity);
    const confirmedCnt = Number((data['Confirmed']||{}).count);
    const fortuneAvg = Number((data['Fortune']||{}).avg_pity);
    const fortuneCnt = Number((data['Fortune']||{}).count);
    let charLimitedAvg = null;
    {
      const numerator = (Number.isFinite(confirmedAvg) && Number.isFinite(confirmedCnt) ? confirmedAvg*confirmedCnt : 0)
                      + (Number.isFinite(fortuneAvg) && Number.isFinite(fortuneCnt) ? fortuneAvg*fortuneCnt : 0);
      const denom = (Number.isFinite(confirmedCnt)? confirmedCnt : 0)
                  + (Number.isFinite(fortuneCnt) && fortuneWin!=null ? fortuneCnt * fortuneWin : 0);
      charLimitedAvg = denom>0 ? (numerator/denom) : null;
    }

    // 무기 한정 5★ 평균: (무기 avg*무기 cnt) / (무기 cnt * 픽업성공확률)
    let weapLimitedAvg = null;
    {
      const wAvg = Number((data['Weapon']||{}).avg_pity);
      const wCnt = Number((data['Weapon']||{}).count);
      const num = (Number.isFinite(wAvg) && Number.isFinite(wCnt)) ? (wAvg*wCnt) : 0;
      const den = (Number.isFinite(wCnt) && weaponWin!=null) ? (wCnt*weaponWin) : 0;
      weapLimitedAvg = den>0 ? (num/den) : null;
    }

    infoWrap.innerHTML = '';
    const items = [
      { label: LABELS.charAvg, value: charAvg!=null? numberFmt(charAvg,1):'-', unit:tr('global.units.avgSuffix'), cls:'val-char' },
      { label: LABELS.charLimitedAvg, value: charLimitedAvg!=null? numberFmt(charLimitedAvg,1):'-', unit:tr('global.units.avgSuffix'), cls:'val-char' },
      { label: LABELS.charCnt, value: numberFmt(charCnt), unit:'', cls:'val-char' },
      { label: LABELS.weapAvg, value: weapAvg!=null? numberFmt(weapAvg,1):'-', unit:tr('global.units.avgSuffix'), cls:'val-weapon' },
      { label: LABELS.weapLimitedAvg, value: weapLimitedAvg!=null? numberFmt(weapLimitedAvg,1):'-', unit:tr('global.units.avgSuffix'), cls:'val-weapon' },
      { label: LABELS.weapCnt, value: numberFmt(weapCnt), unit:'', cls:'val-weapon' }
    ];
    for (const it of items){
      const d = document.createElement('div'); d.className='info-card';
      const h4 = document.createElement('h4'); h4.textContent = it.label; d.appendChild(h4);
      const val = document.createElement('div'); val.className='val '+it.cls; val.textContent = it.value + it.unit; d.appendChild(val);
      infoWrap.appendChild(d);
    }
  }

  function drawSmoothLine(ctx, points, tension = 0.5) {
    if (!points || points.length === 0) return;
  
    // 1~2개 포인트는 그대로 그리기
    if (points.length === 1) {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      ctx.lineTo(points[0].x, points[0].y);
      ctx.stroke();
      return;
    }
    if (points.length === 2) {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      ctx.lineTo(points[1].x, points[1].y);
      ctx.stroke();
      return;
    }
  
    const t = Math.max(0, Math.min(1, tension)); // 0=직선, 0.35~0.6 권장
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
  
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i - 1] || points[i];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[i + 2] || p2;
  
      const cp1x = p1.x + (p2.x - p0.x) * (t / 6);
      const cp1y = p1.y + (p2.y - p0.y) * (t / 6);
      const cp2x = p2.x - (p3.x - p1.x) * (t / 6);
      const cp2y = p2.y - (p3.y - p1.y) * (t / 6);
  
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
    }
  
    ctx.stroke();
  }

  function drawDailyChart(json){
    if (!chartCanvas) return;
    const ctx = chartCanvas.getContext('2d');
    if (!ctx) return;
    const rows = (json)? json: [];
    const labels = [];
    const values = [];
    for (const d of rows){
      const sum = d && d.summary ? Object.values(d.summary).reduce((s,v)=> s + (Number(v && v.count || 0) || 0), 0) : 0;
      const day = (d && d.startTime) ? d.startTime.slice(5,10).replace('-','/') : '';
      labels.push(day);
      values.push(sum);
    }
    const width = chartCanvas.clientWidth || 600;
    const height = chartCanvas.clientHeight || 180;
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    chartCanvas.width = Math.floor(width * dpr);
    chartCanvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,width,height);


    // 768 이하면 padL 24
    const padL = window.innerWidth <= 768 ? 24 : 48;
    const padR = window.innerWidth <= 768 ? 12 : 12;
    const padT = 28, padB = 28;
    const W = width - padL - padR, H = height - padT - padB;
    const maxV = Math.max(1, Math.max(...values, 1));
    const maxY = maxV * 1.05;
    const px = (i)=> padL + (labels.length<=1? 0 : (i * (W/(labels.length-1))));
    const py = (v)=> padT + (H - (v/maxY)*H);

    // legend
    const legendText = LABELS.pullsByDay;
    ctx.fillStyle = '#ff7e8f';
    ctx.globalAlpha = 1; ctx.fillRect(padL + 8, 8, 28, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.font = '12px sans-serif'; ctx.fillText(legendText, padL + 44, 18);

    // axes
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(padL, padT); ctx.lineTo(padL, padT+H); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(padL, padT+H); ctx.lineTo(padL+W, padT+H); ctx.stroke();

    // grid + y labels
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.font = '12px sans-serif';
    const steps = 4;
    for (let i=1;i<=steps;i++){
      const v = Math.round((maxV/steps)*i);
      const y = py(v);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL+W, y); ctx.stroke();
      ctx.fillText(String(v), 10, y+4);
    }

    // x labels
    // 768이하면 4일 단위
    for (let i=0;i<labels.length;i+=Math.max(1, Math.floor(labels.length/(window.innerWidth <= 768 ? 4 : 10)))){ const x=px(i); const y=padT+H+16; ctx.fillText(labels[i], x-14, y); }

    // line
    const points = values.map((v,i)=>({ x: px(i), y: py(v) }));
    ctx.strokeStyle = '#ff7e8f';
    ctx.lineWidth = 2.5;
    drawSmoothLine(ctx, points);
    // no dots (요청 사항)
    // cache for hover
    dailyRenderCache = { labels, values, padL, padR, padT, padB, width, height };
  }

  // --- Weapon data loader: /data/characters/<캐릭터>/weapon.js 에서만 참조 ---
  let __weaponAllPromise = null;
  function ensureWeaponsLoaded(){
    if (__weaponAllPromise) return __weaponAllPromise;
    __weaponAllPromise = (async () => {
      try {
        window.WeaponData = window.WeaponData || {};
        window.enCharacterWeaponData = window.enCharacterWeaponData || {};
        window.jpCharacterWeaponData = window.jpCharacterWeaponData || {};
        window.cnCharacterWeaponData = window.cnCharacterWeaponData || {};
        const base = (typeof window.BASE_URL !== 'undefined') ? window.BASE_URL : '';
        const ver = (typeof window.APP_VERSION !== 'undefined') ? window.APP_VERSION : Date.now();
        await ensureWeaponManifestLoaded();
        const weaponManifest = getWeaponManifestNames();
        const chars = (typeof characterData !== 'undefined' && characterData)
          ? Object.keys(characterData)
          : (window.characterData ? Object.keys(window.characterData) : []);
        const filteredChars = chars.filter((name) => !weaponManifest || weaponManifest.has(name));
        if (!filteredChars.length) return;
        const tasks = filteredChars.map(async (name) => {
          try {
            const url = `${base}/data/characters/${encodeURIComponent(name)}/weapon.js?v=${ver}`;
            const response = await fetch(url, { cache: 'no-store' });
            if (!response.ok) return;
            const code = await response.text();
            if (!code) return;
            const s = document.createElement('script');
            s.text = `${code}\n//# sourceURL=${url}`;
            document.head.appendChild(s);
            s.remove();
          } catch(_) {}
        });
        await Promise.all(tasks);
      } catch(_) {}
    })();
    return __weaponAllPromise;
  }

  const chartRequests = new WeakMap();
  function beginChartLoad(canvas){
    const request = {};
    if (canvas) {
      chartRequests.set(canvas, request);
      if (!canvas.dataset.revealed) canvas.closest('.chart-card')?.setAttribute('aria-busy', 'true');
    }
    return request;
  }

  function finishChartLoad(canvas, request){
    if (canvas && chartRequests.get(canvas) === request) canvas.closest('.chart-card')?.removeAttribute('aria-busy');
  }

  function revealChart(canvas){
    if (!canvas || canvas.dataset.revealed) return;
    canvas.dataset.revealed = 'true';
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    canvas.animate?.([{ opacity: 0.35 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
  }

  function refreshAll(){
    const region = regionEl.value;
    const request = beginChartLoad(chartCanvas);
    const current = () => request === chartRequests.get(chartCanvas);
    const initialListRequest = ++listRequest;
    threeListsWrap?.replaceChildren();
    infoWrap?.replaceChildren();
    cardsWrap?.replaceChildren();
    chartCanvas.getContext('2d')?.clearRect(0, 0, chartCanvas.width, chartCanvas.height);
    dailyRenderCache = null;
    dailyTipEl.style.display = 'none';

    fetchSummary(region).then(summary => {
      if (!current()) return;
      renderInfoCards(summary);
      renderCards(summary);
      if (initialListRequest === listRequest) renderThreeLists(region);
    }).catch(() => {
      if (current() && cardsWrap) cardsWrap.innerHTML = `<div class="global-card">${tr('global.status.loadFailed', 'Load failed')}</div>`;
    }).finally(() => {
      if (current()) window.LufelPageEntrance?.finish();
    });

    fetchDaily(region, 30).then(daily => {
      if (!current()) return;
      drawDailyChart(daily);
      revealChart(chartCanvas);
    }).catch(() => {}).finally(() => finishChartLoad(chartCanvas, request));
  }

  if (tabsWrap) renderTabs();
  if (pityTabs) renderPityTabs();
  if (regionEl){ refreshAll(); refreshPity(); }
  // hover handlers
  function attachDailyHover(){
    if (!chartCanvas || !dailyTipEl) return;
    chartCanvas.addEventListener('mouseleave', ()=>{ dailyTipEl.style.display='none'; });
    chartCanvas.addEventListener('mousemove', (ev)=>{
      try {
        if (!dailyRenderCache) return;
        const rect = chartCanvas.getBoundingClientRect();
        const x = ev.clientX - rect.left;
        const { labels, values, padL, padR, padT, padB, width, height } = dailyRenderCache;
        const W = (width||chartCanvas.clientWidth) - padL - padR;
        const H = (height||chartCanvas.clientHeight) - padT - padB;
        if (W<=0) return;
        const idx = Math.max(0, Math.min(labels.length-1, Math.round(((x - padL)/W)*(labels.length-1))));
        const lx = padL + (labels.length<=1?0:(idx*(W/(labels.length-1))));
        const ly = padT + (H - (values[idx]/Math.max(1, Math.max(...values,1)))*H);
        dailyTipEl.style.left = `${lx}px`;
        dailyTipEl.style.top = `${ly}px`;
        dailyTipEl.style.display = 'block';
        dailyTipEl.textContent = format(tr('global.hover.daily', '{date}\nTotal 5★: {count}'), {
          date: labels[idx],
          count: numberFmt(values[idx])
        });
      } catch(_){}
    });
  }

  function attachPityHover(){
    if (!pityCanvas || !pityTipEl) return;
    pityCanvas.addEventListener('mouseleave', ()=>{ pityTipEl.style.display='none'; });
    pityCanvas.addEventListener('mousemove', (ev)=>{
      try {
        if (!pityRenderCache) return;
        const { kind, maxX, bars, acc, padL, padR, padT, padB, cssW, cssH } = pityRenderCache;
        const rect = pityCanvas.getBoundingClientRect();
        const x = ev.clientX - rect.left;
        const W = (cssW||pityCanvas.clientWidth) - padL - padR;
        const colW = W / maxX;
        const idx = Math.max(1, Math.min(maxX, Math.round((x - padL)/colW + 0.5)));
        const bx = padL + (idx - 0.5)*colW;
        const by = padT + 8;
        pityTipEl.style.left = `${bx}px`;
        pityTipEl.style.top = `${by}px`;
        pityTipEl.style.display='block';
        const chance = acc[idx-1]||0;
        const cnt = bars[idx-1]||0;
        pityTipEl.textContent = format(tr('global.hover.pity', 'Pity {pity}\nCumulative: {chance}%\n5★ count: {count}'), {
          pity: idx,
          chance: numberFmt(chance, 2),
          count: numberFmt(cnt)
        });
      } catch(_){}
    });
  }
  attachDailyHover();
  attachPityHover();
})();
