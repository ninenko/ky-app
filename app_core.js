/* Кыргызча — app_core.js: ядро: IndexedDB, состояние, аудио, уровни, стрик, SM-2-lite, контент RTDB, маскот, экраны.
   Часть разбивки index.html (этап 2, 2026-07-07). Classic-скрипт (НЕ ES-модуль): общий глобальный scope, порядок тегов в index.html обязателен. */
/* ============ Кыргызча v0.3 — оболочка без контента.
   Микро-уроки, геймификация, маскот Суур, дизайн в духе Duolingo.
   Весь словарь/курс/фразы приходят из Firebase RTDB после входа. ============ */
'use strict';

const firebaseConfig = {
  apiKey: "AIzaSyAt9StrSkg4cxpvI-d5SmPba-nMiPXsEa8",
  authDomain: "ky-app-9c14d.firebaseapp.com",
  databaseURL: "https://ky-app-9c14d-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "ky-app-9c14d",
  storageBucket: "ky-app-9c14d.firebasestorage.app",
  messagingSenderId: "576618146726",
  appId: "1:576618146726:web:c30d90621278208f80bd67"
};
firebase.initializeApp(firebaseConfig);

/* ---------- IndexedDB ---------- */
const DB_NAME='kyapp', DB_VER=2;
let idb;
function idbOpen(){return new Promise((res,rej)=>{
  const r=indexedDB.open(DB_NAME,DB_VER);
  r.onupgradeneeded=()=>{const d=r.result;
    if(!d.objectStoreNames.contains('kv'))d.createObjectStore('kv');
    if(!d.objectStoreNames.contains('srs'))d.createObjectStore('srs');
    if(!d.objectStoreNames.contains('audio'))d.createObjectStore('audio');};
  r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error);});}
function kvGet(k,store='kv'){if(S.demo)return Promise.resolve(undefined);return new Promise((res,rej)=>{
  const t=idb.transaction(store).objectStore(store).get(k);
  t.onsuccess=()=>res(t.result); t.onerror=()=>rej(t.error);});}
function kvSet(k,v,store='kv'){if(S.demo)return Promise.resolve();return new Promise((res,rej)=>{
  const t=idb.transaction(store,'readwrite').objectStore(store).put(v,k);
  t.onsuccess=()=>res(); t.onerror=()=>rej(t.error);});}
function srsAll(){return new Promise((res,rej)=>{
  const out={}; const c=idb.transaction('srs').objectStore('srs').openCursor();
  c.onsuccess=()=>{const cur=c.result; if(cur){out[cur.key]=cur.value;cur.continue();}else res(out);};
  c.onerror=()=>rej(c.error);});}

/* ---------- Состояние ---------- */
let S={user:null, wordbank:null, course:null, byRank:{}, topicByRank:{}, srs:{}, vsrs:{}, confus:{},
  phrases:null, byPid:{}, pcourse:null, noAudio:{}, /* ранги без озвучки — им не даём «что ты услышал» */
  streak:{count:0,last:null,freezes:2}, xp:0, goal:1, doneToday:0, doneLessons:{}, settings:null};
const PID0=20000; // id фраз начинаются с 20001 — не пересекаются с freq_rank слов

const $=s=>document.querySelector(s);
const app=$('#app');
function toast(m){const t=$('#toast');t.textContent=m;t.style.opacity=1;
  setTimeout(()=>t.style.opacity=0,2200);}
function esc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
/* v1.4.18: день — по местному времени устройства (раньше был UTC: в Бишкеке сутки менялись в 06:00). */
function dayStr(shift=0){const d=new Date(); d.setDate(d.getDate()+shift);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function today(){return dayStr(0);}
function shortTr(w){ // основной перевод: часть до ';'
  let t=(w.translation||'').split(';')[0].trim();
  if(t.length>42){t=t.slice(0,42).replace(/[,\s]+\S*$/,'')+'…';}
  return t||w.translation;}

/* ---------- Аудио: RTDB audio/w|p, кэш в IndexedDB ---------- */
/* Точечная инвалидация кэша: ранг → версия клипа. Клиент хранит версию рядом с
   данными (`__b`) и перекачивает клип, если она разошлась. Без этого IndexedDB
   отдавал бы старую запись вечно — кэш аудио никак не версионировался.
   v1 (2026-08-06): 9 клипов Common Voice перезалиты (алты/сегиз — были не те
   записи, целые предложения; у остальных срезана тишина, уровень выровнен). */
const AUDIO_BUST={4:1,16:1,20:1,96:1,204:1,238:1,359:1,543:1,770:1};
let curAud=null;
async function getAudio(r){
  if(S.demo)return DEMO_AUDIO[r]||null;   // демо: аудио вшито в оболочку
  let o=null;
  try{o=await kvGet(String(r),'audio');}catch(e){}
  if(typeof o==='string')o=null;              // старый плоский AkylAI-кэш → инвалидация
  if(o&&(o.__b||0)!==(AUDIO_BUST[r]||0))o=null;   // клип перезалит — кэш устарел
  if(!o){
    try{
      const snap=await firebase.database().ref((+r<PID0?'audio2/w/r':'audio2/p/r')+r).get();
      if(!snap.exists()){S.noAudio[r]=1; return null;}
      o=snap.val(); o.__b=AUDIO_BUST[r]||0; kvSet(String(r),o,'audio');
    }catch(e){return null;}
  }
  if(!pickVoice(o))S.noAudio[r]=1;
  return o;
}
function pickVoice(o){
  if(!o)return null;
  if(o.cv)return o.cv;                         // живой клип Common Voice — единственный вариант
  const k=(Math.random()<0.5?'m':'f');         // случайное чередование м/ж при каждом плее
  return o[k]||o.m||o.f||null;
}
async function playAudio(r){
  if(S.mute)return;
  const b=pickVoice(await getAudio(r)); if(!b)return;
  try{
    if(curAud){curAud.pause();curAud=null;}
    curAud=new Audio('data:audio/mpeg;base64,'+b);
    curAud.play().catch(()=>{});
  }catch(e){}
}
function prefetchAudio(rs){return Promise.all(rs.map(r=>getAudio(r).catch(()=>null)));}
/* Дожидаемся аудио перед сборкой урока — чтобы buildTasks уже знал, каким словам
   нельзя давать «что ты услышал». С потолком по времени: на медленной сети урок
   не должен ждать, недостающее подстрахует пропуск на лету в runSession. */
function audioReady(rs,ms=1500){
  if(S.mute||S.demo)return Promise.resolve();
  return Promise.race([prefetchAudio(rs),new Promise(r=>setTimeout(r,ms))]);}
document.addEventListener('click',e=>{
  const s=e.target.closest('[data-spk]');
  if(s){e.stopPropagation();e.preventDefault();playAudio(+s.dataset.spk);}
},true);

/* ---------- Тап по слову кыргызской фразы → перевод из банка ---------- */
function kyLookup(tok){
  if(!S.wordbank)return null;
  let best=null;
  for(const w of S.wordbank.words){
    const v=(w.word||'').toLowerCase();
    if(v===tok)return {w,exact:true};
    if(v.length>=3&&tok.startsWith(v)&&tok.length-v.length<=6
       &&(!best||v.length>best.w.word.length))best={w,exact:false};
  }
  return best;
}
function kyTap(text){ /* размечает слова фразы; кликабельны только найденные в банке */
  return String(text).split(' ').map(tok=>{
    const m=tok.match(/^([«("]*)([А-Яа-яЁёӨөҮүҢң-]+)([»").,!?:;…]*)$/);
    if(!m)return esc(tok);
    const hit=kyLookup(m[2].toLowerCase());
    if(!hit)return esc(tok);
    return esc(m[1])+`<span class="kyw" data-kyr="${hit.w.freq_rank}"${hit.exact?'':' data-kyx="1"'}>${esc(m[2])}</span>`+esc(m[3]);
  }).join(' ');
}
let kyPopOwner=null;
document.addEventListener('click',e=>{
  if(e.target.closest('#kypop'))return;      // клик по 🔊 внутри попапа не закрывает его
  const t=e.target.closest('.kyw');
  const old=document.getElementById('kypop');
  if(old)old.remove();
  if(!t||t===kyPopOwner){kyPopOwner=null;return;}
  kyPopOwner=t;
  const w=S.byRank[+t.dataset.kyr]; if(!w)return;
  const d=document.createElement('div'); d.id='kypop';
  d.innerHTML=`<div class="k">${kyW(w)} <span class="spk" data-spk="${w.freq_rank}">🔊</span></div>
    <div class="m">${esc(shortTr(w))}</div>${t.dataset.kyx?'<div class="n">≈ по основе слова</div>':''}`;
  document.body.appendChild(d);
  const rc=t.getBoundingClientRect();
  d.style.left=Math.max(8,Math.min(rc.left+scrollX,scrollX+innerWidth-d.offsetWidth-8))+'px';
  d.style.top=(rc.bottom+scrollY+7)+'px';
},true);
/* Enter (десктоп) = «Дальше»: фидбек урока, интро, чтение/диалоги, финиш.
   Не срабатывает из полей ввода и с фокусом на кнопке (у них свой Enter). */
document.addEventListener('keydown',e=>{
  if(e.key!=='Enter')return;
  const tg=e.target&&e.target.tagName;
  if(tg==='INPUT'||tg==='TEXTAREA'||tg==='SELECT'||tg==='BUTTON')return;
  const b=$('#fnext')||document.querySelector('#rnext .btn')||document.querySelector('#dnext .btn')
    ||document.querySelector('.finish #cont')||$('#ok');
  if(b){e.preventDefault(); b.click();}
});

/* ---------- Уровни ---------- */
const LEVELS=[[0,'Баштоочу 🌱'],[100,'Окуучу 📖'],[300,'Билгич 💡'],[700,'Чебер 🔨'],
  [1500,'Устат 🗻'],[3000,'Акын 🎵'],[6000,'Манасчы 🦅']];
function level(){let cur=LEVELS[0],next=null;
  for(const l of LEVELS){if(S.xp>=l[0])cur=l;else{next=l;break;}}
  return {name:cur[1],next};}

/* ---------- Стрик / цель ---------- */
async function loadMeta(){
  S.streak=await kvGet('streak')||{count:0,last:null,freezes:2};
  S.xp=await kvGet('xp')||0;
  S.goal=await kvGet('goal')||2;
  S.settings=await kvGet('settings')||null;
  S.doneLessons=await kvGet('doneLessons')||{};
  S.confus=await kvGet('confus')||{};
  S.vsrs=await kvGet('vsrs')||{};   // формы глаголов: клетка (лицо × вид) → SRS
  S.week=await kvGet('week')||null;
  S.mute=await kvGet('mute')||false;
  S.tipN=await kvGet('tipn')||0;
  /* последний пройденный раздел: {lvl,uid,d} — «Продолжить» ведёт туда */
  S.lastPos=await kvGet('lastpos')||null;
  if(S.lastPos&&(S.lastPos.lvl===2||S.lastPos.lvl===3))UI.lvl=S.lastPos.lvl;
  const dt=await kvGet('doneToday')||{d:null,n:0};
  S.doneToday=(dt.d===today())?dt.n:0;
  const st=S.streak;
  if(st.last && st.last!==today()){
    const missed=Math.floor((new Date(today())-new Date(st.last))/864e5)-1;
    if(missed>0){
      if(missed<=st.freezes){st.freezes-=missed; st.burn=today(); st.burnN=missed; toast(`❄️ Заморозка спасла стрик (осталось ${st.freezes})`);}
      else {st.count=0; st.freezes=2;}
      st.last=dayStr(-1);
      await kvSet('streak',st);
    }
  }
}
async function registerActivity(){
  const st=S.streak; let newDay=false;
  if(!st.last||st.last<today()){
    st.count+=1; st.last=today(); newDay=true;
    if(st.count%7===0 && st.freezes<2) st.freezes=2;
    await kvSet('streak',st);
  }
  S.doneToday+=1;
  await kvSet('doneToday',{d:today(),n:S.doneToday});
  return newDay;
}
/* запомнить раздел последнего пройденного урока (для «Продолжить») */
async function saveLastPos(lvl,uid){
  S.lastPos={lvl,uid,d:today()};
  await kvSet('lastpos',S.lastPos);
}

/* ---------- SM-2-lite ---------- */
const STEPS=[1,3,7,16,35,80,180];
function srsInit(){return {step:-1,due:null,seen:0,lapses:0};}
function srsOnResult(st,allCorrect){
  st.seen+=1; st.ls=today();
  if(allCorrect){ st.step=Math.min(st.step+1,STEPS.length-1);
    let idx=st.step;
    /* «пиявки»: слово с высокой долей ошибок (≥3 ошибок и >1/3 показов) держим
       в коротком цикле ≤16 дней, пока доля ошибок не разбавится успехами */
    if(st.lapses>=3&&st.lapses*3>st.seen) idx=Math.min(idx,3);
    st.due=dayStr(STEPS[idx]);}
  else { st.lapses+=1; st.step=Math.max(-1,st.step-2); st.due=today(); }
  return st;}
function dueRanks(){
  const t=today(), out=[], bw=S.byRank||{}, bp=S.byPid||{};
  for(const[r,st]of Object.entries(S.srs)){
    if(!(st.due && st.due<=t))continue;
    /* v1.4.12: «призраки». Слово/фраза, удалённые из банка при чистке (болуп, алып…),
       оставались в S.srs с просроченным due: счётчик «Повторение» их считал, а урок строить
       не мог (buildTasks отбрасывает неизвестные ранги) → они вечно висели в очереди
       (у Ивана — ровно 4) и ещё и занимали слоты из 7+3 (сортировка «сначала проблемные»). */
    if(+r<PID0?bw[+r]:bp[+r]) out.push(+r);
  }
  return out;}
/* Корень глагола для показа: stem из банка ('оку-') → <b>оку</b>-у; ал- → <b>ал</b>-уу.
   Окончание имени действия: -уу/-үү/-оо/-өө (после согласной основы) или одна гласная после гласной
   (оку-у, токто-о). Чередование к→г, п→б (чык-→чыг-уу, тап-→таб-уу) учитываем; если гласная основы
   поменялась (сакта-→сакт-оо), корнем считаем общее начало слова и основы. Для составных
   («сатып алуу») разбираем последнее слово, остальные приглушаем. */
function verbSplit(w){
  if(!w||w.pos!=='verb'||!w.stem)return null;
  const parts=String(w.word).split(' '), word=parts.pop();
  const s=w.stem.replace(/-+$/,''), V={'к':'г','п':'б'}, cands=[s];
  if(V[s.slice(-1)])cands.push(s.slice(0,-1)+V[s.slice(-1)]);
  let best='';
  for(const c of cands){let i=0; while(i<c.length&&i<word.length&&c[i]===word[i])i++;
    if(i>best.length)best=word.slice(0,i);}
  if(best.length<2||best.length>=word.length)return null;
  return {pre:parts.join(' '),root:best,end:word.slice(best.length)};}
function kyW(w){
  const sp=verbSplit(w); if(!sp)return esc(w.word);
  return (sp.pre?`<span class="sfx">${esc(sp.pre)}</span> `:'')+
    `<span class="vr">${esc(sp.root)}</span><span class="sfx">-${esc(sp.end)}</span>`;}
/* повторение = только просроченные по сроку.
   слово, отвеченное сегодня правильно, уже получило будущий due (srsOnResult) и
   выпадает из очереди → уходит в длинный цикл; отвеченное неправильно имеет due=today
   и остаётся для доработки в тот же день. */
function reviewRanks(){ return dueRanks(); }

/* ---------- Контент из RTDB ---------- */
async function loadContent(){
  const cached=await kvGet('content');
  if(cached){S.wordbank=cached.wordbank; S.course=cached.course;
    S.phrases=cached.phrases||null; S.pcourse=cached.pcourse||null; index(); render(home);}
  try{
    const db=firebase.database();
    const [wb,co,ph,pc]=await Promise.all([db.ref('wordbank').get(), db.ref('course').get(),
      db.ref('phrases').get(), db.ref('pcourse').get()]);
    if(!wb.exists()||!co.exists()) throw new Error('нет данных в RTDB');
    const fresh={wordbank:wb.val(),course:co.val(),
      phrases:ph.exists()?ph.val():null, pcourse:pc.exists()?pc.val():null};
    const changed=!cached||JSON.stringify(cached.course.meta)!==JSON.stringify(fresh.course.meta)
      ||cached.wordbank.schema!==fresh.wordbank.schema
      ||JSON.stringify((cached.pcourse||{}).meta)!==JSON.stringify((fresh.pcourse||{}).meta);
    S.wordbank=fresh.wordbank; S.course=fresh.course;
    S.phrases=fresh.phrases; S.pcourse=fresh.pcourse; index();
    await kvSet('content',fresh);
    if(!cached){await migrateDone(); render(home);}
    else if(changed){const keep={};for(const k in S.doneLessons)if(k.slice(0,2)==='rb'||k.slice(0,2)==='gd')keep[k]=true;S.doneLessons=keep; await migrateDone(); UI.cat=null;
      toast('Контент обновлён'); render(home);}
  }catch(e){
    if(!cached){
      const denied=/permission.?denied/i.test(e.message||'');
      app.innerHTML=denied
        ?`<div class="center" style="padding-top:5vh">${marmot(140,'wave')}
          <h1>Салам! Я Суур</h1>
          <div class="wordcard" style="text-align:left">Я сурок, живу в горах и помогаю учить кыргызский.
          Но чтобы я начал помогать именно тебе, Иван должен включить тебя в список пользователей —
          а твоего адреса (<b>${esc(S.user?.email||'?')}</b>) я там не нашёл.
          <br><br>Напиши Ивану на <a href="mailto:ivan.ninenko@gmail.com?subject=KY APP">ivan.ninenko@gmail.com</a>
          с темой «KY APP» — он добавит тебя, и начнём! 🐹</div>
          <button class="btn ghost" onclick="firebase.auth().signOut().then(()=>location.reload())">Выйти</button></div>`
        :`<div class="wordcard">Не удалось загрузить контент: ${esc(e.message)}.
          <br><br>Проверь доступ (вход выполнен под ${esc(S.user?.email||'?')}).</div>
          <button class="btn ghost" onclick="firebase.auth().signOut().then(()=>location.reload())">Выйти</button>`;}
    else toast('Оффлайн: использую кэш');
  }
}

/* урок считается пройденным, если все его слова/фразы уже изучались (SRS) */
async function migrateDone(){
  let ch=false;
  for(const u of S.course.units)for(const l of u.lessons)
    if(!S.doneLessons[l.id]&&l.word_ranks.length&&
       l.word_ranks.every(r=>S.srs[r]&&S.srs[r].seen>0)){S.doneLessons[l.id]=true; ch=true;}
  if(S.pcourse)for(const lv of ['level2','level3'])for(const u of S.pcourse[lv]||[])
    for(const l of u.lessons)
      if(!S.doneLessons[l.id]&&l.phrase_ids.length&&
         l.phrase_ids.every(r=>S.srs[r]&&S.srs[r].seen>0)){S.doneLessons[l.id]=true; ch=true;}
  if(ch)await kvSet('doneLessons',S.doneLessons);
}
function index(){
  S.byRank={};
  for(const w of S.wordbank.words) S.byRank[w.freq_rank]=w;
  S.topicByRank={};
  if(S.course)for(const u of S.course.units)for(const w of u.words)
    S.topicByRank[w.freq_rank]=w.topic||u.topic||'';
  S.byPid={};
  if(S.phrases)for(const p of S.phrases.phrases) S.byPid[p.id]=p;
}

/* ---------- Маскот: суур ---------- */
function marmot(size,cls=''){
  return `<span class="marmot ${cls}" style="width:${size}px;height:${Math.round(size*1.12)}px">
  <svg viewBox="0 0 120 134" width="${size}" height="${Math.round(size*1.12)}" aria-label="суур">
    <ellipse cx="96" cy="108" rx="14" ry="8" fill="#8a6a42" transform="rotate(-30 96 108)"/>
    <ellipse cx="60" cy="94" rx="37" ry="38" fill="#c9a15e"/>
    <ellipse cx="60" cy="100" rx="25" ry="29" fill="#ecd3a1"/>
    <g class="arm-l"><ellipse cx="90" cy="90" rx="7.5" ry="16" fill="#b58c4e"/>
      <ellipse cx="90" cy="104" rx="6" ry="5" fill="#9a7648"/></g>
    <g class="arm-r"><ellipse cx="30" cy="90" rx="7.5" ry="16" fill="#b58c4e"/>
      <ellipse cx="30" cy="104" rx="6" ry="5" fill="#9a7648"/></g>
    <ellipse cx="42" cy="128" rx="11" ry="6" fill="#8a6a42"/>
    <ellipse cx="78" cy="128" rx="11" ry="6" fill="#8a6a42"/>
    <g class="head">
      <circle cx="26" cy="26" r="9" fill="#8a6a42"/><circle cx="26" cy="26" r="5" fill="#6b4f2f"/>
      <circle cx="94" cy="26" r="9" fill="#8a6a42"/><circle cx="94" cy="26" r="5" fill="#6b4f2f"/>
      <circle cx="60" cy="42" r="30" fill="#c9a15e"/>
      <ellipse cx="60" cy="56" rx="15" ry="11" fill="#ecd3a1"/>
      <ellipse cx="60" cy="49" rx="5.5" ry="4" fill="#4a3423"/>
      <rect x="55" y="55" width="4.6" height="8" rx="1.5" fill="#fff"/>
      <rect x="60.4" y="55" width="4.6" height="8" rx="1.5" fill="#fff"/>
      <circle cx="42" cy="52" r="5" fill="#d98a6a" opacity=".3"/>
      <circle cx="78" cy="52" r="5" fill="#d98a6a" opacity=".3"/>
      <g class="eye"><circle cx="47" cy="40" r="4.6" fill="#2e2018"/>
        <circle cx="48.6" cy="38.4" r="1.5" fill="#fff"/></g>
      <g class="eye"><circle cx="73" cy="40" r="4.6" fill="#2e2018"/>
        <circle cx="74.6" cy="38.4" r="1.5" fill="#fff"/></g>
    </g>
  </svg></span>`;
}

function marmotCup(size){ /* Суур с кубком в вытянутой левой лапе (итерации Ивана) */
  const cup=`<g>
    <path d="M-7 38 h30 v12 a15 15 0 0 1 -30 0 z" fill="#ffc400" stroke="#d9a600" stroke-width="3"/>
    <path d="M-7 41 c-6 1 -6 13 3 13" fill="none" stroke="#d9a600" stroke-width="3"/>
    <path d="M23 41 c6 1 6 13 -3 13" fill="none" stroke="#d9a600" stroke-width="3"/>
    <path d="M-1 41 q-1 8 3 12" stroke="#fff" stroke-width="2.5" fill="none" opacity=".75" stroke-linecap="round"/>
    <rect x="4" y="65" width="8" height="8" fill="#d9a600"/>
    <rect x="-3" y="73" width="22" height="6" rx="2" fill="#b8860b"/>
    <ellipse cx="8" cy="80" rx="7" ry="5.5" fill="#9a7648"/></g>`;
  return marmot(size)
    .replace('viewBox="0 0 120 134"','viewBox="-14 0 134 134"')
    .replace(/<g class="arm-r">[\s\S]*?<\/g>/,
      '<g class="arm-r"><path d="M30 86 L7 84" stroke="#b58c4e" stroke-width="12" stroke-linecap="round" fill="none"/></g>')
    .replace('</svg>',cup+'</svg>');
}

/* ---------- Экраны ---------- */
function render(fn,...a){window.scrollTo(0,0);
  const p=document.getElementById('kypop'); if(p){p.remove();kyPopOwner=null;}
  fn(...a);}

function loginScreen(){
  app.innerHTML=`<div class="center" style="padding-top:12vh">
    ${marmot(150,'wave')}<h1>Кыргызча</h1>
    <p class="muted">Салам! Я Суур, гималайский сурок.<br>Научу тебя кыргызскому!</p>
    <div style="height:20px"></div>
    <button class="btn blue" id="login">Войти через Google</button>
    <div style="height:10px"></div>
    <button class="btn ghost" id="demo">🐹 Демо-вход</button></div>`;
  $('#demo').onclick=()=>{
    const d=showModal(`<h3>🐹 Салам! Я Суур</h3>
      <p class="small">Демо — это просто попробовать: несколько уроков со словами, упражнения,
      опыт и комбо — всё как по-настоящему, только без регистрации и без звука.</p>
      <p class="small"><b>Прогресс я запоминать не буду</b> — закроешь страницу, и всё обнулится.
      Такие правила: серьёзные вещи я храню только для своих.</p>
      <p class="small">Понравится — заходи через Google и напиши Ивану на
      <a href="mailto:ivan.ninenko@gmail.com?subject=KY APP">ivan.ninenko@gmail.com</a>
      (тема «KY APP»), он подключит тебя, и начнём по-настоящему!</p>
      <button class="btn" id="demogo">Попробовать</button>`);
    d.querySelector('#demogo').onclick=()=>{d.remove(); startDemo();};};
  $('#login').onclick=async()=>{
    const p=new firebase.auth.GoogleAuthProvider();
    try{await firebase.auth().signInWithPopup(p);}
    catch(e){
      // 2026-10-27: редирект-запасной вариант убран — на мобильном Chrome он ведёт на тупиковую
      // страницу firebaseapp.com «The requested action is invalid». Показываем код ошибки.
      const c=(e&&e.code)||'';
      if(c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request') return;
      toast(c==='auth/popup-blocked'?'Браузер заблокировал окно входа — разреши всплывающие окна для этого сайта':'Ошибка входа: '+(c||e));
    }
  };
}

