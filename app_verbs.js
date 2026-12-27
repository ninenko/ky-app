/* Кыргызча — app_verbs.js: тренировка форм глагола (настоящее-будущее время). v1.5.0, 2026-12-27.
   Три части: 1) спряжение — порт content/verb_forms.py, обе версии сверяет content/test_verb_forms.py;
   2) связь форм с банком слов; 3) экран и упражнения.
   Русские формы — wordbank/verbs/items = {r<ранг глагола>:[я,ты,он,мы,вы,они]} (content/verb_drill.py).
   Нет узла — кнопки на главной нет, остальное работает как раньше.
   Classic-скрипт, общий scope: имена начинаются с ky/KY_/v/V_. */
'use strict';
/* ---------- 1. Спряжение ---------- */
const KY_V='аоуыэеиөүёяю', KY_VL='кпстчшфхцщ', KY_SOFT={'к':'г','п':'б'};
const KY_AH={'а':'а','ы':'а','у':'а','я':'а','ю':'а','е':'е','и':'е','э':'е','о':'о','ё':'о','ө':'ө','ү':'ө'};
const KY_IH={'а':'ы','ы':'ы','я':'ы','е':'и','и':'и','э':'и','о':'у','ё':'у','у':'у','ю':'у','ө':'ү','ү':'ү'};
const KY_IRR={'же':'жеш','де':'деш','жуу':'жууш','туу':'туу','саа':'сааш'};
const kyIsV=c=>KY_V.includes(c), kyEnd=s=>s.slice(-1), kyVl=c=>KY_VL.includes(c);
function kyLastV(s){for(let i=s.length-1;i>=0;i--)if(kyIsV(s[i]))return s[i]; return 'а';}
function kySoft(s){const L=kyEnd(s); return KY_SOFT[L]&&s.length>1&&kyIsV(s[s.length-2])?s.slice(0,-1)+KY_SOFT[L]:s;}
function kyAttach(stem,v){
  const s=kySoft(stem), L=kyEnd(s);
  if(kyIsV(L))return s+'й';
  if(L==='й')return s.slice(0,-1)+({'а':'я','о':'ё','у':'ю'}[v]||'й'+v);
  return s+v;}
function kyPlural(stem){const s=kySoft(stem); return kyIsV(kyEnd(s))?s+'ш':kyAttach(s,KY_IH[kyLastV(s)])+'ш';}
function kyVerbalNoun(stem){
  if(KY_IRR[stem])return KY_IRR[stem];
  const back='аоуыя'.includes(kyLastV(stem)), U=back?'уу':'үү', O=back?'оо':'өө', L=kyEnd(stem), cut=stem.slice(0,-1);
  if(kyIsV(L)){
    if('аоя'.includes(L))return cut+O;
    if('еө'.includes(L))return cut+'өө';
    if('уү'.includes(L))return stem+U[1];
    if('ыи'.includes(L))return cut+U;
    return stem+U;}
  if(L==='й')return back?cut+'юу':stem+'үү';
  return kySoft(stem)+U;}
const KY_PE={'а':['м','сың','сыз','т','быз','сыңар','мын','сыздар'],'е':['м','сиң','сиз','т','биз','сиңер','мин','сиздер'],
  'о':['м','суң','суз','т','буз','суңар','мун','суздар'],'ө':['м','сүң','сүз','т','бүз','сүңөр','мүн','сүздөр']};
function kyPersons(base,v,pl3){const e=KY_PE[v];
  return {'1sg':base+e[0],'1sg_alt':base+e[6],'2sg':base+e[1],'2sg_pol':base+e[2],'3sg':base+e[3],
    '1pl':base+e[4],'2pl':base+e[5],'2pl_pol':base+e[7],'3pl':pl3};}
function kyNeg(stem){return stem+(kyVl(kyEnd(stem))?'п':'б')+KY_AH[kyLastV(stem)];}
function kyPres(stem){const v=KY_AH[kyLastV(stem)], ish=kyPlural(stem);
  return kyPersons(kyAttach(stem,v),v,kyAttach(ish,KY_AH[kyLastV(ish)])+'т');}
function kyPresNeg(stem){const ns=kyNeg(stem); return kyPersons(ns+'й',KY_AH[kyLastV(ns)],kyNeg(kyPlural(stem))+'йт');}
/* вопрос: частица -бы/-би/-бу/-бү; в 3-м лице -т выпадает: барат → барабы */
function kyPresQ(stem){const f=kyPres(stem), o={};
  for(const p in f){const b=(p==='3sg'||p==='3pl')?f[p].slice(0,-1):f[p]; o[p]=b+'б'+KY_IH[kyLastV(b)];}
  return o;}
function kyPast(stem){
  const v=KY_IH[kyLastV(stem)], b=stem+(kyVl(kyEnd(stem))?'т':'д')+v, pl=kyPlural(stem);
  const m={'ы':['ңыз','ңар'],'и':['ңиз','ңер'],'у':['ңуз','ңар'],'ү':['ңүз','ңөр']}[v];
  return {'1sg':b+'м','2sg':b+'ң','2sg_pol':b+m[0],'3sg':b,'1pl':b+'к','2pl':b+m[1],'3pl':pl+'т'+KY_IH[kyLastV(pl)]};}
function kyPerf(stem){
  const v=KY_AH[kyLastV(stem)], short=stem+(kyVl(kyEnd(stem))?'к':'г')+v, b=short+'н';
  const m={'а':['мын','сың','сыз','быз','сыңар'],'е':['мин','сиң','сиз','биз','сиңер'],
    'о':['мун','суң','суз','буз','суңар'],'ө':['мүн','сүң','сүз','бүз','сүңөр']}[v];
  return {'1sg':short+'м','1sg_alt':b+m[0],'2sg':b+m[1],'2sg_pol':b+m[2],'3sg':b,'1pl':b+m[3],'2pl':b+m[4],
    '3pl':b+('ао'.includes(v)?'дар':'дер')};}
const KY_TENSES={pres:kyPres,pres_neg:kyPresNeg,pres_q:kyPresQ,past:kyPast,perf:kyPerf};
function kyConjugate(stem,t){return KY_TENSES[t](stem);}

/* ---------- 2. Клетки (лицо × вид) и связь с банком ---------- */
const V_P={'1sg':{ky:'мен',ru:'я',i:0},'2sg':{ky:'сен',ru:'ты',i:1},'3sg':{ky:'ал',ru:'он/она',i:2},'1pl':{ky:'биз',ru:'мы',i:3},
  '2sg_pol':{ky:'сиз',ru:'вы (вежливо, одному)',i:4},'2pl':{ky:'силер',ru:'вы (нескольким, на «ты»)',i:4},
  '2pl_pol':{ky:'сиздер',ru:'вы (вежливо, нескольким)',i:4},'3pl':{ky:'алар',ru:'они',i:5}};
const V_T={a:'pres',n:'pres_neg',q:'pres_q'};
const V_A=['1sg','2sg','3sg'], V_B=['1pl','2sg_pol','2pl','2pl_pol','3pl'];
/* единица повторения — клетка, а не глагол: окончание у всех глаголов одно, по нему и видно, что западает */
const V_LES=[{t:'я · ты · он/она',m:'a',p:V_A},{t:'мы · вы · они',m:'a',p:V_B},{t:'Отрицание: я · ты · он/она',m:'n',p:V_A},
  {t:'Отрицание: мы · вы · они',m:'n',p:V_B},{t:'Вопрос: я · ты · он/она',m:'q',p:V_A},{t:'Вопрос: мы · вы · они',m:'q',p:V_B}];
const V_END={'1sg':'-м','2sg':'-сың / -сиң / -суң / -сүң','3sg':'-т','1pl':'-быз / -биз / -буз / -бүз','2sg_pol':'-сыз / -сиз / -суз / -сүз',
  '2pl':'-сыңар / -сиңер / -суңар / -сүңөр','2pl_pol':'-сыздар / -сиздер / -суздар / -сүздөр','3pl':'-ышат / -ишет / -ушат / -үшөт'};
const vCell=(p,m)=>'pres_'+p+'_'+m;
function vParse(c){const m=c.slice(-1); return {m,p:c.slice(5,-2)};}
const vEsc=s=>String(s).toLowerCase().replace(/ё/g,'е');
function vItems(){const v=S.wordbank&&S.wordbank.verbs; return (v&&v.items)||{};}
function vForm(w,c,alt){const {p,m}=vParse(c), i=w.word.lastIndexOf(' ');
  return w.word.slice(0,i+1)+kyConjugate(w.stem.replace(/-+$/,''),V_T[m])[alt?p+'_alt':p];}
function vRu(w,c){const {p,m}=vParse(c), f=vItems()['r'+w.freq_rank][V_P[p].i];
  return V_P[p].ru+' '+(m==='n'?'не ':'')+f+(m==='q'?'?':'');}
/* Формы, которые уже есть в банке отдельными словами (барат, барабыз, барбайсыз…): своя запись и прогресс остаются,
   тренировка их использует. Связь строим по написанию, а перевод сверяем — чтобы не поймать омоним. */
let vLinksFor=null, vByForm={}, vByWord={};
function vLinks(){
  if(vLinksFor===S.wordbank)return;
  vLinksFor=S.wordbank; vByForm={}; vByWord={};
  const byWord={}; for(const w of S.wordbank.words)byWord[w.word]=w;
  for(const k in vItems()){
    const w=S.byRank[+k.slice(1)]; if(!w||!w.stem||w.word.includes(' '))continue;
    for(const m of ['a','n'])for(const p in V_P){
      const c=vCell(p,m), e=byWord[vForm(w,c)]; if(!e||e===w)continue;
      const ru=(m==='n'?'не ':'')+vItems()[k][V_P[p].i];
      if(!trSenses((e.translation||'')+';'+(e.translation2||'')).some(x=>x.bare===vEsc(ru)))continue;
      vByForm[w.freq_rank+':'+c]=e.freq_rank; vByWord[e.freq_rank]={w,c};}
  }}
const vSeen=r=>!!(S.srs[r]&&S.srs[r].seen>0);
/* глаголы, которые уже можно тренировать: выучено слово на -уу или любая его форма */
function vKnown(){
  vLinks(); const viaForm=new Set(Object.keys(vByWord).filter(vSeen).map(r=>vByWord[r].w.freq_rank));
  return Object.keys(vItems()).map(k=>S.byRank[+k.slice(1)]).filter(w=>w&&w.stem&&(vSeen(w.freq_rank)||viaForm.has(w.freq_rank)));}
/* строка «форма глагола …» на карточке слова и в «Моих словах» */
function verbNote(r){
  if(!S.wordbank)return ''; vLinks(); const L=vByWord[r]; if(!L)return '';
  return `<div class="also">🧩 Форма глагола <b>${kyW(L.w)}</b> (${esc(vInf(L.w))}): ${esc(V_P[vParse(L.c).p].ky)}</div>`;}
function vInf(w){return shortTr(w).split(',')[0].replace(/\s*\([^)]*\)/g,'').trim();}
/* Прогресс слов-форм: верный ответ засчитывает повторение, если его срок пришёл; невыученная форма считается выученной,
   только если её написали; ошибка возвращает слово в повторение. */
async function vCredit(log){
  const by={}; for(const x of log){const o=by[x.r]=by[x.r]||{ok:true,typed:false}; if(!x.ok)o.ok=false; if(x.typed)o.typed=true;}
  for(const r in by){const o=by[r], st=S.srs[r];
    if(vSeen(r)?(!o.ok||(st.due&&st.due<=today())):(o.ok&&o.typed)){
      S.srs[r]=srsOnResult(st||srsInit(),o.ok); await kvSet(r,S.srs[r],'srs');}}
}

/* ---------- 3. Экран и упражнения ---------- */
const V_MIN=4;
function vDue(){const t=today(); return Object.keys(S.vsrs||{}).filter(c=>S.vsrs[c].due&&S.vsrs[c].due<=t);}
function vHomeHTML(){
  if(S.demo||!Object.keys(vItems()).length)return '';
  const d=vDue().length;
  return `<button class="btn ghost" id="vforms" style="margin:8px 0">🧩 Формы глаголов${d?` · повторить ${d}`:''}</button>`;}
function vScreen(){
  const kn=vKnown(), due=vDue(), done=l=>l.p.every(p=>S.vsrs[vCell(p,l.m)]), cur=V_LES.findIndex(l=>!done(l));
  let h=`<div class="wtop"><button class="wback" id="wback">←</button><div><h1 style="margin:0">Формы глаголов</h1>
    <div class="small muted">Настоящее-будущее время: барам — «я иду» и «я пойду»</div></div></div>`;
  if(kn.length<V_MIN)h+=`<div class="wordcard">Здесь тренируются глаголы, которые ты уже выучил. Пока их ${kn.length}, а нужно хотя бы ${V_MIN}.
    Пройди пару уроков из тем «Глаголы» и возвращайся.</div>`;
  else{
    h+=`<p class="small muted">Глаголов для тренировки: ${kn.length}. Новые добавляются сами, когда ты их выучишь.
      Формы, которые уже есть у тебя в словах, засчитываются и там.</p>`;
    if(due.length)h+=`<button class="btn blue" id="vrev" style="margin:8px 0">Повторить формы · ${due.length}</button>`;
    h+=V_LES.map((l,i)=>`<button class="acc part ${done(l)?'fin':i===cur?'go':''}" data-v="${i}"><div class="grow">
      <div class="ttl">${done(l)?'✓':i===cur?'★':i+1} ${esc(l.t)}</div>
      <div class="sub">${esc(l.p.map(p=>vForm(S.byRank[4017]||kn[0],vCell(p,l.m))).join(' · '))}</div></div></button>`).join('');}
  app.innerHTML=h;
  $('#wback').onclick=()=>render(home);
  const rv=$('#vrev'); if(rv)rv.onclick=()=>vRun(shuffle(due).slice(0,5));
  document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{const l=V_LES[+b.dataset.v]; vRun(l.p.map(p=>vCell(p,l.m)));});
}
/* Глагол для клетки: сначала тот, чья форма-слово ждёт повторения; уже закреплённую форму берём реже. */
function vPick(c,kn,used){
  const t=today();
  const sc=w=>{const r=vByForm[w.freq_rank+':'+c], st=r&&S.srs[r];
    return (used[w.freq_rank]||0)*10+(st&&st.seen>0?(st.due&&st.due<=t?-3:2):0)+Math.random()*4;};
  const w=kn.map(x=>[sc(x),x]).sort((a,b)=>a[0]-b[0])[0][1];
  used[w.freq_rank]=(used[w.freq_rank]||0)+1; return w.freq_rank;}
function vBuild(cells){
  const kn=vKnown(), used={}, seq=[], T=[];
  const add=(type,c)=>T.push({type,r:c,v:vPick(c,kn,used)});
  for(const c of cells){if(!S.vsrs[c])T.push({type:'vrule',r:c}); add('vpick',c); seq.push(c);}
  for(const c of spacedOrder(cells,seq))add('vrev',c);
  for(const c of spacedOrder(cells,seq))add('vtype',c);
  return T;}
function vRun(cells){
  S.vlog=[];
  runSession(vBuild(cells),async(res,sess)=>{
    for(const c in res)S.vsrs[c]=srsOnResult(S.vsrs[c]||srsInit(),res[c]===0);
    await kvSet('vsrs',S.vsrs); await vCredit(S.vlog);
    await finishSession(res,10,sess,'Формы потренированы!');
  });}
/* соседние клетки: то же лицо в других видах и другие лица в том же виде — но только из уже показанных видов */
function vOptions(w,c,text){
  const {p,m}=vParse(c), ms=m==='a'?['a']:m==='n'?['a','n']:['a','n','q'], out=[text(w,c)];
  const near=[...shuffle(ms.filter(x=>x!==m)).slice(0,1).map(x=>vCell(p,x)),...shuffle(Object.keys(V_P).filter(x=>x!==p)).map(x=>vCell(x,m))];
  for(const n of near){const v=text(w,n); if(out.length<4&&!out.includes(v))out.push(v);}
  return shuffle(out);}
function vExamples(c){
  const kn=vKnown(), own=kn.filter(w=>vSeen(vByForm[w.freq_rank+':'+c])), rest=shuffle(kn.filter(w=>!own.includes(w)));
  return {own:own.length>0,list:[...shuffle(own),...rest].slice(0,3).map(w=>({w,seen:own.includes(w)}))};}
function drawVerb(t,ex,finishTask,skip){
  const c=t.r, {p,m}=vParse(c), P=V_P[p];
  if(t.type==='vrule'){
    const e=vExamples(c);
    const how=m==='a'?`Окончание: <b>${V_END[p]}</b>`
      :m==='n'?`Перед окончанием вставь <b>-ба / -бе / -бо / -бө</b> (после глухих <b>-па / -пе / -по / -пө</b>) и <b>-й</b>`
      :`Добавь в конец <b>-бы / -би / -бу / -бү</b>${p[0]==='3'?', а <b>-т</b> выпадает':''}`;
    ex.innerHTML=`<p class="prompt">${{a:'Новая форма',n:'Отрицание',q:'Вопрос'}[m]}</p><div class="wordcard">
      <div class="kyword">${esc(P.ky)}</div><div class="tr">${esc(P.ru)}</div>
      <div class="exm"><div>${how}</div>${e.list.map(({w,seen})=>`<div style="margin-top:8px"><b>${esc(vForm(w,c))}</b> — ${esc(vRu(w,c))}
        ${seen?'<span class="small muted">· уже в твоих словах</span>':''}</div>`).join('')}</div></div>
      <button class="btn" id="ok">Понятно</button>`;
    $('#ok').onclick=skip; return;}
  const w=S.byRank[t.v], form=vForm(w,c), ru=vRu(w,c), link=vByForm[w.freq_rank+':'+c];
  const end=(ok,typed)=>{if(link&&t.type!=='vrev')S.vlog.push({r:link,ok,typed});
    finishTask(ok,ok?null:`<b>${esc(P.ky)} ${esc(form)}</b> — ${esc(ru)}`);};
  const lemma=`<div class="small muted" style="margin:-4px 0 12px">${kyW(w)} — ${esc(vInf(w))} · основа <b>${esc(w.stem.replace(/-+$/,''))}-</b></div>`;
  if(t.type==='vtype'){
    ex.innerHTML=`<p class="prompt">Поставь глагол в нужную форму</p><div class="ruword">${esc(ru)}</div>${lemma}
      <input type="text" id="inp" autocomplete="off" autocapitalize="off" lang="ky">
      <div class="kyletters">${['ө','ү','ң'].map(x=>`<button data-c="${x}">${x}</button>`).join('')}</div>
      <button class="btn" id="check">Проверить</button>`;
    const inp=$('#inp'); inp.focus();
    document.querySelectorAll('.kyletters button').forEach(b=>b.onclick=()=>{
      const s=inp.selectionStart; inp.value=inp.value.slice(0,s)+b.dataset.c+inp.value.slice(s);
      inp.focus(); inp.selectionStart=inp.selectionEnd=s+1;});
    const check=()=>{
      const v=vEsc(inp.value).replace(/[?.!]/g,'').trim().replace(/\s+/g,' '); if(!v)return;
      const good=[form]; if(p==='1sg'&&m!=='q')good.push(vForm(w,c,true));   // полная форма: барамын
      $('#check').disabled=true; inp.disabled=true;
      end(good.some(g=>v===vEsc(g)||v===P.ky+' '+vEsc(g)),true);};
    $('#check').onclick=check; inp.onkeydown=e=>{if(e.key==='Enter'&&!$('#check').disabled)check();};
    return;}
  const rev=t.type==='vrev', ans=rev?ru:form, opts=vOptions(w,c,rev?vRu:vForm);
  ex.innerHTML=`<p class="prompt">${rev?'Что это значит?':'Выбери нужную форму'}</p>
    <div class="${rev?'kyword':'ruword'}">${esc(rev?form+(m==='q'?'?':''):ru)}</div>${lemma}
    ${opts.map(o=>`<button class="opt">${esc(o)}</button>`).join('')}`;
  const bs=[...document.querySelectorAll('.opt')];
  bs.forEach((b,i)=>b.onclick=()=>{
    const ok=opts[i]===ans; b.classList.add(ok?'ok':'bad'); if(ok)b.classList.add('pop'); else bs[opts.indexOf(ans)].classList.add('ok');
    bs.forEach(x=>x.disabled=true); end(ok,false);});
}
