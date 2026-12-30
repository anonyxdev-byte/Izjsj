/* Siraj AI : Coran, étude des versets et bibliothèque. Données : API publique de Quranpedia (quranpedia.net). */
const QP='https://api.quranpedia.net/v2';
const qMem=new Map();

/* Lecture avec réserve sur l'appareil : ce qui a été ouvert une fois reste lisible hors ligne. */
async function qp(path){
 if(qMem.has(path))return qMem.get(path);
 const url=QP+path,stable=!/^\/(ayahs\/random|search|fatwas\?)/.test(path);
 let cache=null,hit=null;
 try{cache=await caches.open('siraj-qp');hit=await cache.match(url)}catch{}
 const keep=j=>{if(stable)qMem.set(path,j);return j};
 if(hit&&stable)return keep(await hit.json());
 const ctrl=new AbortController(),t=setTimeout(()=>ctrl.abort(),15000);
 try{
  const res=await fetch(url,{signal:ctrl.signal,credentials:'omit',headers:{Accept:'application/json'}});
  if(res.status===429)throw new Error('Beaucoup de demandes en peu de temps. Réessaie dans une minute.');
  if(res.status===404)throw new Error('Rien à afficher pour le moment.');
  if(!res.ok)throw new Error('Quranpedia ne répond pas pour le moment.');
  const copy=res.clone(),j=await res.json();
  cache?.put(url,copy).catch(()=>{});
  return keep(j);
 }catch(e){
  if(hit)return hit.json();
  if(navigator.onLine===false)throw new Error('Connecte-toi à internet pour charger ce contenu.');
  if(e.name==='AbortError'||e instanceof TypeError||e instanceof SyntaxError)throw new Error('Chargement impossible. Vérifie ta connexion.');
  throw e;
 }finally{clearTimeout(t)}
}
/* Les textes reçus sont toujours nettoyés avant affichage. */
const txt=s=>esc(String(s??'').replace(/<(script|style|sup)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<br\s*\/?>|<\/(p|div|li|h\d)>/gi,'\n').replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').replace(/\n{3,}/g,'\n\n').trim());
const list=j=>Array.isArray(j?.data)?j.data:[];
const chap=n=>Quran.chapters[n-1];
const empty=m=>`<p class="empty">${m}</p>`;

/* ---------- Réglages et récitateurs ---------- */
const Q={trad:1949,riwaya:'hafs',size:'m',tafsir:0,...lsGet('siraj-lecture',{})};
const qKeep=()=>lsSet('siraj-lecture',Q);
const TRADS=[[1949,'Français · Noor'],[27812,'Français · Hamidullah'],[27838,'Français · Maach'],[27866,'Mooré'],[27868,'Fulfulde'],[27874,'Hausa'],[0,'Arabe seul']];
const TLANG={fr:'Français',en:'English',mos:'Mooré',ff:'Fulfulde',ha:'Hausa'};
const RIWAYAS={hafs:'Hafs',warsh:'Warsh',qalun:'Qalun',duri:'Ad-Duri',susi:'As-Susi',shuba:'Shu‘ba',bazzi:'Al-Bazzi',qunbul:'Qunbul'};
const riwayaName=r=>RIWAYAS[r]||String(r).replace(/^./,c=>c.toUpperCase()).replace(/_/g,' ');
for(const v of lsGet('siraj-voix',[]))if(v?.id&&/^https:\/\//.test(v.server)&&!Quran.voices.some(x=>x.id===v.id))Quran.voices.push(v);
const voiceOf=id=>Quran.voices.find(v=>v.id===id)||Quran.voices[0];

const bare=s=>String(s??'').replace(/<(script|style|sup)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<[^>]*>/g,'');
/* ---------- Versets connus : utilisables partout (favoris, cartes, réponses de l’IA) ---------- */
function remember(a,keyOverride){
 const key=keyOverride||a.key,[s]=key.split(':').map(Number),c=chap(s);if(!c||!a.text)return null;
 const fr=bare(a.translations?.find(t=>t.language==='fr')?.text).trim();
 if(READINGS.some(r=>r.id===key))return verse(key);
 const old=EXTRA_V[key];
 EXTRA_V[key]={id:key,ar:String(a.text).replace(/<[^>]*>/g,''),fr:fr||old?.fr||'',sura:c.name,title:c.name,note:'',question:'Explique-moi ce verset',tags:''};
 const extra=Object.keys(EXTRA_V).filter(k=>!S.saved.includes(k));
 if(extra.length>200)for(const k of extra.slice(0,extra.length-200))delete EXTRA_V[k];
 lsSet('siraj-versets',EXTRA_V);
 return EXTRA_V[key];
}
async function ensureVerses(keys){
 const missing=keys.filter(k=>!verse(k)?.fr);
 if(missing.length)list(await qp(`/ayahs?keys=${missing.join(',')}&translations=1949`)).forEach(a=>remember(a));
}

/* ---------- Onglet Coran ---------- */
const C={tab:'suras',q:'',res:null,busy:false,err:''};
const plainName=s=>norm(s).replace(/^sourate /,'').replace(/^(al|an|ar|as|at|az|ad|ash)[- ]/,'').replace(/[- ]/g,'');
function suraMatches(q){
 const k=plainName(q);
 if(!k)return Quran.chapters;
 return Quran.chapters.filter(c=>/^\d+$/.test(k)?c.id===+k:plainName(c.name).includes(k)||plainName(c.fr).includes(k)||norm(c.ar).replace(/ /g,'').includes(k));
}
const suraLine=c=>`<div class="item"><button class="row" data-a="sura" data-v="${c.id}"><span class="no">${c.id}</span><span><b>${c.name}</b><small>${c.fr} · ${c.count} versets</small></span><span lang="ar" dir="rtl">${c.ar}</span></button>${b('track','play','Écouter '+c.name,'ic-btn',c.id,17,true)}</div>`;
const suraRows=()=>suraMatches(C.q).map(suraLine).join('');
const hit=a=>`<button class="hit" data-a="qopen" data-v="${esc(a.key)}"><small>${esc(chap(+a.key.split(':')[0])?.name||'')} · ${esc(a.key)}</small><span class="ar" lang="ar" dir="rtl">${txt(a.text)}</span>${a.translations?.[0]?`<span>${txt(a.translations[0].text)}</span>`:''}</button>`;
const lastRead=()=>{const m=lsGet('siraj-marque',null);return m&&(m.type!=='sura'||chap(m.n))?m:null};

function coranBody(){
 const q=C.q.trim();
 if(q){
  const key=q.match(/^(\d{1,3})\s*[:.]\s*(\d{1,3})$/),names=key?[]:suraMatches(q);
  if(key){const c=chap(+key[1]);return c&&+key[2]>=1&&+key[2]<=c.count?`<button class="cta" data-a="qopen" data-v="${+key[1]}:${+key[2]}">Ouvrir ${c.name}, verset ${+key[2]}</button>`:empty('Ce verset n’existe pas.')}
  let out=names.length?`<div class="list">${names.slice(0,8).map(suraLine).join('')}</div>`:'';
  if(q.length>1&&!/^\d+$/.test(q))out+=`<button class="cta" data-a="qsearch">Chercher « ${esc(q)} » dans les versets</button>`;
  if(C.busy)out+=empty('Recherche…');
  if(C.err)out+=empty(esc(C.err));
  if(C.res&&C.res.q===q)out+=C.res.data.length?`<p class="note">${C.res.total} verset${C.res.total>1?'s':''} trouvé${C.res.total>1?'s':''}</p>${C.res.data.map(hit).join('')}${C.res.page<C.res.last?'<button class="cta" data-a="qmore">Voir la suite</button>':''}`:empty('Aucun verset trouvé.');
  return out||empty('Aucune sourate à ce nom.');
 }
 const m=lastRead();
 const resume=m?`<button class="resume" data-a="qresume">${ico('book',19)}<span><small>Reprendre la lecture</small><b>${m.type==='sura'?chap(m.n).name:m.type==='juz'?'Juz '+m.n:'Page '+m.n}${m.key?', verset '+esc(m.key.split(':')[1]):''}</b></span>${ico('next',16)}</button>`:'';
 const seg=`<div class="seg qtabs">${[['suras','Sourates'],['juz','Juz'],['fav','Favoris']].map(([k,l])=>`<button data-a="qtab" data-v="${k}" aria-pressed="${C.tab===k}">${l}</button>`).join('')}</div>`;
 let body;
 if(C.tab==='suras')body=`<div class="list" id="suras">${suraRows()}</div>`;
 else if(C.tab==='juz')body=`<div class="nums">${Array.from({length:30},(_,i)=>`<button data-a="qjuz" data-v="${i+1}"><small>Juz</small>${i+1}</button>`).join('')}</div><button class="cta" data-a="dlamma">${ico('download',17)} Télécharger l’audio du Juz ‘Amma</button>`;
 else{const fav=S.saved.map(verse).filter(Boolean);body=fav.length?fav.map(r=>hit({key:r.id,text:r.ar,translations:[{text:r.fr}]})).join(''):empty('Touche le marque-page d’un verset pour le garder ici.')}
 return `${resume}<div class="chips"><button class="chip" data-a="qvoices">${ico('headphones',15)} ${esc(voiceOf(P.voice).name)}</button><button class="chip" data-a="qrandom">Verset au hasard</button><button class="chip" data-a="qpageask">Aller à une page</button></div>${seg}${body}`;
}
const coranPage=()=>`<div class="col in coran"><h2 class="page">Coran</h2><label class="search">${ico('search',17)}<input id="qfind" type="search" enterkeyhint="search" value="${esc(C.q)}" placeholder="Sourate, 2:255 ou un mot" aria-label="Rechercher dans le Coran"></label><div id="qbody">${coranBody()}</div></div>`;
const qPaint=()=>{const el=$('#qbody');if(el&&S.page==='coran')el.innerHTML=coranBody()};
async function qSearch(page=1){
 const q=C.q.trim();if(q.length<2||C.busy)return;
 C.busy=true;C.err='';if(page===1)C.res=null;qPaint();
 try{
  const t=Q.trad||1949;
  const j=await qp(`/search?q=${encodeURIComponent(q)}&translation=fr&translations=${t}&per_page=20&page=${page}`);
  const data=list(j);
  C.res={q,data:page===1?data:[...C.res.data,...data],total:j.meta?.total??data.length,page,last:j.meta?.last_page??1};
 }catch(e){C.err=e.message}
 C.busy=false;qPaint();
}

/* ---------- Lecture ---------- */
const R={type:'sura',n:1,data:null,err:'',id:'',offline:false};
const readTitle=()=>R.type==='sura'?chap(R.n).name:R.type==='juz'?'Juz '+R.n:'Page '+R.n;
/* La clé « Hafs » sert à l’étude et à l’audio. */
const hafsKey=a=>{const h=Q.riwaya!=='hafs'&&a.hafs_ayahs?.[0];return typeof h==='number'?a.surah+':'+h:typeof h==='string'&&h.includes(':')?h:a.key};
function openRead(type,n,ayah){
 closeSheet();Object.assign(R,{type,n:+n,data:null,err:'',offline:false});
 go('sura');$('#view').scrollTop=0;
 loadRead(ayah);
}
async function loadRead(ayah){
 const {type,n}=R,id=[type,n,Q.riwaya,Q.trad].join(':');R.id=id;
 const params=[Q.trad?'translations='+Q.trad:'',Q.riwaya!=='hafs'?'mushaf='+Q.riwaya:''].filter(Boolean).join('&');
 const path=(type==='sura'?`/surahs/${n}/ayahs`:type==='juz'?`/juzs/${n}/ayahs`:`/pages/${n}/ayahs`)+(params?'?'+params:'');
 let data,err='',offline=false;
 try{data=list(await qp(path));if(!data.length)throw new Error('Rien à afficher pour le moment.')}
 catch(e){
  err=e.message;
  if(type==='sura'&&Q.riwaya==='hafs'){try{data=(await Quran.verses(n)).map((text,i)=>({key:n+':'+(i+1),surah:n,ayah:i+1,text}));offline=true;err=''}catch{}}
 }
 if(R.id!==id)return;
 Object.assign(R,{data:data||null,err,offline});
 if(S.page!=='sura')return;
 draw();
 const target=ayah&&(String(ayah).includes(':')?String(ayah):n+':'+ayah);
 if(R.data){const first=R.data.find(a=>a.key===target)||R.data[0];lsSet('siraj-marque',{type,n,key:first.key,ayah:first.ayah})}
 if(target)requestAnimationFrame(()=>{const el=$(`#view .ay[data-n="${target}"]`);if(el){el.scrollIntoView({block:'start'});el.classList.add('flash')}});
 mushafFont();
 loadTimings();
}
const BASMALA='بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
const ARABIC=/[\u0621-\u064A\u0671]/;
const spans=text=>txt(text).split(/(\s+)/).map(w=>ARABIC.test(w)?`<span class="w">${w}</span>`:w).join('');
function ayBlock(a){
 const key=hafsKey(a),tr=a.translations?.[0];
 return `<article class="ay" data-n="${esc(a.key)}" data-key="${esc(key)}" data-ayah="${a.ayah}">
 <div class="ar" lang="ar" dir="rtl" data-a="verse" data-v="${esc(key)}">${spans(a.text)} <i>﴿${new Intl.NumberFormat('ar-EG',{useGrouping:false}).format(a.ayah)}﴾</i></div>
 ${tr?`<p class="fr">${txt(tr.text)}</p>`:''}
 <footer><small>${esc(a.key)}${a.sajdah?' · prosternation':''}</small>${b('qplay','play','Écouter à partir d’ici','ic-btn',key,15,true)}${b('qfav','save','Favori','ic-btn',key,17,S.saved.includes(key))}<button class="more" data-a="verse" data-v="${esc(key)}">Étudier${ico('next',14)}</button></footer></article>`;
}
const dlChip=()=>!canDownload()?'':DL.job?.n===R.n?'<button class="chip" data-a="dlstop">Arrêter</button>':isSaved(P.voice,R.n)?`<span class="chip saved">${ico('check',15)} Hors ligne</span>`:`<button class="chip" data-a="dl" data-v="${R.n}">${ico('download',15)} Audio</button>`;
function readPage(){
 const head=R.type==='sura'?`<div class="shead"><b lang="ar">${chap(R.n).ar}</b><small>${chap(R.n).fr} · ${chap(R.n).count} versets${Q.riwaya!=='hafs'?' · '+esc(riwayaName(Q.riwaya)):''}</small></div>`:'';
 if(!R.data)return `<div class="col reader">${head}${R.err?`${empty(esc(R.err))}<button class="cta" data-a="qreload">Réessayer</button>`:empty('Chargement…')}</div>`;
 let last=0,body='';
 for(const a of R.data){
  if(a.surah!==last){
   last=a.surah;
   if(R.type!=='sura')body+=`<h3 class="sname">${chap(a.surah)?.name||''}</h3>`;
   if(a.ayah===1&&a.surah!==1&&a.surah!==9&&!R.offline)body+=`<p class="basmala" lang="ar" dir="rtl">${BASMALA}</p>`;
  }
  body+=ayBlock(a);
 }
 const max={sura:114,juz:30,page:604}[R.type],label=n=>R.type==='sura'?chap(n).name:(R.type==='juz'?'Juz ':'Page ')+n;
 return `<div class="col in reader q${Q.size}">${head}
 <div class="chips center wrap">${R.type==='sura'?`<button class="chip solid" data-a="track" data-v="${R.n}">${ico('play',14,true)} Écouter</button><button class="chip" data-a="qfrall" data-v="${R.n}" ${R.data&&!R.offline?'':'hidden'}>${F.all===R.n?'Arrêter':'En français'}</button><button class="chip" data-a="qintro" data-v="${R.n}">À propos</button><span id="dlchip">${dlChip()}</span>`:''}</div>
 ${R.offline?'<p class="note center">Hors ligne : texte arabe seul.</p>':''}
 ${body}
 <div class="pager">${R.n>1?`<button class="chip" data-a="qnav" data-v="${R.n-1}">${ico('prev',15)} ${label(R.n-1)}</button>`:'<span></span>'}${R.n<max?`<button class="chip solid" data-a="qnav" data-v="${R.n+1}">${label(R.n+1)} ${ico('next',15)}</button>`:''}</div>
 <p class="note center">Texte et traduction : Quranpedia.net</p></div>`;
}
async function mushafFont(){
 const r=Q.riwaya,d=document.documentElement;
 if(r==='hafs'){d.style.removeProperty('--mushaf');return}
 try{
  const m=list(await qp('/mushafs')).find(x=>x.riwayah===r),src=m?.font_woff2_url||m?.font_url;
  if(!src||!/^https:\/\//.test(src))return;
  const name='mushaf-'+m.id;
  if(![...document.fonts].some(f=>f.family.includes(name))){const f=new FontFace(name,`url("${encodeURI(src)}")`);await f.load();document.fonts.add(f)}
  if(Q.riwaya===r)d.style.setProperty('--mushaf',`"${name}"`);
 }catch{d.style.removeProperty('--mushaf')}
}
/* Le dernier verset affiché est retenu sans rien demander. */
let readT;
document.addEventListener('scroll',e=>{
 if(S.page!=='sura'||e.target.id!=='view'||!R.data)return;
 clearTimeout(readT);
 readT=setTimeout(()=>{
  if(S.page!=='sura')return;
  const top=$('#view').getBoundingClientRect().top+40;
  const el=[...document.querySelectorAll('#view .ay')].find(x=>x.getBoundingClientRect().bottom>top);
  if(el)lsSet('siraj-marque',{type:R.type,n:R.n,key:el.dataset.n,ayah:+el.dataset.ayah});
 },400);
},true);

/* ---------- Audio qui suit le texte ---------- */
const TM={};
let loopKey='',lastOn=null;
async function loadTimings(n=P.started?P.n:R.n){
 const v=voiceOf(P.voice);if(!v.rec)return null;
 const id=v.rec+'-'+n;
 if(!TM[id])try{TM[id]=(await qp(`/recitations/${v.rec}/surahs/${n}`)).data?.ayahs||[]}catch{return null}
 return TM[id];
}
const timing=()=>{const v=voiceOf(P.voice);return v.rec&&P.loaded===P.voice+'-'+P.n?TM[v.rec+'-'+P.n]:null};
async function playFrom(key){
 const [s,a]=key.split(':').map(Number);
 const v=voiceOf(P.voice);
 if(!v.rec){play(s);toast('Ce récitateur ne permet pas de commencer à un verset précis.');return}
 const ready=TM[v.rec+'-'+s];
 if(loopKey)loopKey=key;
 play(s);
 const t=(ready||await loadTimings(s))?.find(x=>x.key===key);
 if(!t)return;
 const seek=()=>{audio.currentTime=t.start_ms/1000};
 audio.readyState?seek():audio.addEventListener('loadedmetadata',seek,{once:true});
}
function follow(){
 const marks=timing();
 if(!marks?.length)return;
 const ms=audio.currentTime*1000;
 if(loopKey){const l=marks.find(x=>x.key===loopKey);if(l&&ms>=l.end_ms-60){audio.currentTime=l.start_ms/1000;return}}
 let now=null;
 for(const x of marks){if(x.start_ms<=ms)now=x;else break}
 const same=(voiceOf(P.voice).riwaya||'hafs')===Q.riwaya;
 const el=S.page==='sura'&&now&&same?document.querySelector(`#view .ay[data-key="${now.key}"]`):null;
 if(el!==lastOn){
  lastOn?.classList.remove('on');lastOn?.querySelectorAll('.w.on').forEach(w=>w.classList.remove('on'));
  lastOn=el;
  if(el){el.classList.add('on');if(!audio.paused&&!dialog.open)el.scrollIntoView({block:'center',behavior:'smooth'})}
  syncAudio();
 }
 if(el&&now.words){
  const words=el.querySelectorAll('.w');
  if(words.length===now.words.length){
   const i=now.words.findIndex(w=>ms>=w.start_ms&&ms<w.end_ms);
   words.forEach((w,j)=>w.classList.toggle('on',j===i));
  }
 }
}
addEventListener('DOMContentLoaded',()=>{audio.addEventListener('timeupdate',follow);audio.addEventListener('play',()=>{loadTimings(P.n)})});
function miniBar(){
 const m=$('#mini');
 m.hidden=!P.started;
 if(!P.started){m.innerHTML='';return}
 const rec=voiceOf(P.voice).rec,verseNo=lastOn?.isConnected?lastOn.dataset.n.split(':')[1]:'';
 const html=`<button class="mtitle" data-a="qplaying"><b>${chap(P.n).name}</b><small>${esc(voiceOf(P.voice).name)}${verseNo?' · verset '+esc(verseNo):''}</small></button>${rec?`<button type="button" class="ic-btn" data-a="qloop" aria-label="Répéter le verset" title="Répéter le verset" aria-pressed="${!!loopKey}">${ico('loop',18)}</button>`:''}${b('prev','rew','Sourate précédente','ic-btn','',17)}<button class="ic-btn" data-a="play" aria-label="${P.on?'Pause':'Écouter'}">${ico(P.on?'pause':'play',18,true)}</button>${b('next','forw','Sourate suivante','ic-btn','',17)}${b('stopaudio','close','Fermer le lecteur','ic-btn','',17)}`;
 if(m.dataset.html!==html){m.dataset.html=html;m.innerHTML=html}
}
function toggleLoop(){
 if(loopKey)loopKey='';
 else{const marks=timing(),ms=audio.currentTime*1000;let now=null;for(const x of marks||[]){if(x.start_ms<=ms)now=x}if(!now)return toast('Lance d’abord la lecture d’un verset.');loopKey=now.key}
 toast(loopKey?'Le verset '+loopKey.split(':')[1]+' sera répété.':'Répétition arrêtée.');
 miniBar();
}

/* ---------- Feuilles à chargement ---------- */
let again=null;
async function qSheet(title,id,load){
 const sid='q:'+id;again=()=>qSheet(title,id,load);
 sheet(title,empty('Chargement…'),sid);
 let html;
 try{html=await load()}catch(e){html=empty(esc(e.message||'Chargement impossible.'))+'<button class="cta" data-a="qagain">Réessayer</button>'}
 if(dialog.dataset.id===sid)$('#sheet .body').innerHTML=html;
}
const back=key=>`<button class="back" data-a="verse" data-v="${key}">${ico('prev',15)} Verset ${key}</button>`;
const ref=key=>{const [s,a]=String(key).split(':');return (chap(+s)?.name||'')+' · verset '+a};
const prose=(text,lang)=>`<div class="prose" dir="auto"${lang?` lang="${esc(lang)}"`:''}>${txt(text)}</div>`;

/* ---------- Étude d’un verset ---------- */
const STUDY=[
 ['tafsir','book','Tafsir'],['trad','share','Traductions'],['mots','grid','Mot à mot'],['proches','loop','Versets proches'],['themes','stars','Thèmes'],['fatwas','info','Fatwas']
];
const DEEP=[['vocab','Vocabulaire'],['irab','Grammaire'],['causes','Causes de la révélation'],['lectures','Lectures (qira’at)'],['notes','Méditations'],['recits','Récits transmis']];
function verseSheet(key){
 const [s,a]=String(key).split(':').map(Number),c=chap(s);if(!c||!a||a>c.count)return;
 qSheet(ref(key),'verse-'+key,async()=>{
  const shown=S.page==='sura'&&R.data?.find(x=>hafsKey(x)===key);
  if(shown)remember(shown,key);
  let r=verse(key);
  if(!r?.fr){try{await ensureVerses([key])}catch(e){if(!r)throw e}r=verse(key)}
  if(!r)throw new Error('Verset indisponible.');
  const act=(a,icon,label,v)=>`<button class="act" data-a="${a}" data-v="${v}">${ico(icon,19)}<span>${label}</span></button>`;
  const ar_=shown?shown.text:r.ar,fr_=shown?.translations?.[0]?.text||r.fr;
  const tap=GLOSS[key]&&(!shown||Q.riwaya==='hafs');
  return `<div class="vbig" lang="ar" dir="rtl">${tap?arabicWords(key,r.ar):txt(ar_)}</div>${tap?'<p class="note center">Touche un mot pour son sens.</p>':''}${fr_?`<p class="vfr">${txt(fr_)}</p>`:''}
  <div class="chips center"><button class="chip" data-a="qfr" data-v="${key}">${frLabel(key)}</button></div><p class="note center">Voix française : traduction de Rachid Maach.</p>
  <div class="acts">${act('qplay','headphones','Écouter',key)}${act('qfav','save',S.saved.includes(key)?'Gardé':'Garder',key)}${act('copyverse','copy','Copier',key)}${act('qshare','share','Partager',key)}${act('versecard','card','Carte',key)}</div>
  <button class="cta" data-a="study" data-v="${key}">Demander à Siraj AI</button>
  <h3>Comprendre</h3><div class="study">${STUDY.map(([k,icon,l])=>`<button data-a="qstudy" data-v="${k}|${key}">${ico(icon,18)}${l}</button>`).join('')}</div>
  <h3>Aller plus loin <small>en arabe</small></h3><div class="chips wrap">${DEEP.map(([k,l])=>`<button class="chip" data-a="qstudy" data-v="${k}|${key}">${l}</button>`).join('')}</div>
  <button class="link" data-a="qopen" data-v="${key}">Lire dans la sourate</button>`;
 });
}
/* Livres liés à un verset : le texte du livre choisi. */
async function ayahBooks(key,kind){
 const books=list(await qp(`/ayahs/${key}/books?kind=${kind}`)).filter(x=>x.has_text!==false);
 const rank=x=>(x.language==='fr'?0:x.language==='ar'?2:x.language==='en'?3:4)-(x.id===2012?1:0)-(x.is_fundamental?.5:0);
 return books.sort((x,y)=>rank(x)-rank(y));
}
async function bookOn(key,book){
 return list(await qp(`/ayahs/${key}/books/${book}`)).map(p=>prose(p.text)).join('')||empty('Aucun texte pour ce verset.');
}
const bookName=x=>txt(x.language==='ar'?x.name_ar:x.name_en||x.name_ar);
function fromBooks(key,kind,none,chosen){
 return async()=>{
  const books=await ayahBooks(key,kind);
  if(!books.length)return back(key)+empty(none);
  const x=books.find(b=>b.id===chosen)||books.find(b=>b.language==='fr')||books.find(b=>b.id===chosen)||books[0];
  return `${back(key)}<button class="picker" data-a="qbooks" data-v="${kind}|${key}"><span><b>${bookName(x)}</b><small>${txt(x.author_ar||x.author_en||'')}${x.language==='ar'?' · en arabe':''}</small></span>${ico('down',16)}</button>${await bookOn(key,x.id)}`;
 };
}
const KINDS={tafsir:['Tafsir','Aucun tafsir pour ce verset.'],irab:['Grammaire','Aucune analyse grammaticale pour ce verset.'],asbab_al_nuzul:['Causes de la révélation','Aucune cause de révélation rapportée pour ce verset.']};
const fatwaRow=f=>`<button class="hit" data-a="qfatwa" data-v="${+f.id}"><span dir="auto"><b>${txt(f.title||f.question_summary||f.question||'Fatwa')}</b></span>${f.question_summary&&f.title?`<small dir="auto">${txt(f.question_summary).slice(0,160)}</small>`:''}</button>`;
const keysOf=v=>(Array.isArray(v)?v:[]).map(x=>typeof x==='string'?x:x?.key||(x?.surah&&x?.ayah?x.surah+':'+x.ayah:'')).filter(k=>/^\d{1,3}:\d{1,3}$/.test(k));
const keyChips=keys=>keys.length?`<div class="chips wrap">${keys.slice(0,60).map(k=>`<button class="chip" data-a="verse" data-v="${k}">${k}</button>`).join('')}</div>`:'';
const PANELS={
 tafsir:key=>['Tafsir',fromBooks(key,'tafsir',KINDS.tafsir[1],Q.tafsir)],
 irab:key=>['Grammaire',fromBooks(key,'irab',KINDS.irab[1])],
 causes:key=>['Causes de la révélation',fromBooks(key,'asbab_al_nuzul',KINDS.asbab_al_nuzul[1])],
 trad:key=>['Traductions',async()=>{
  const j=await qp(`/ayahs/${key}?translations=all`),meta=new Map((j.meta?.translations||[]).map(m=>[m.id,m]));
  const rows=(j.data?.translations||[]).filter(t=>TLANG[t.language]).sort((x,y)=>Object.keys(TLANG).indexOf(x.language==='en'?'ha':x.language)-Object.keys(TLANG).indexOf(y.language==='en'?'ha':y.language));
  return back(key)+(rows.map(t=>`<section class="block"><h4>${TLANG[t.language]} · ${txt(meta.get(t.id)?.name_en||'')}</h4>${prose(t.text,t.language)}</section>`).join('')||empty('Aucune traduction disponible.'));
 }],
 mots:key=>['Mot à mot',async()=>{
  const rows=list(await qp(`/ayahs/${key}/words`));
  return back(key)+(rows.length?`<div class="wgrid" dir="rtl">${rows.map(w=>`<div><b lang="ar">${txt(w.text)}</b><span dir="ltr">${txt(w.transliteration)}</span><small dir="ltr">${txt(w.translation_en)}</small>${w.root?`<em lang="ar">${txt(w.root)}</em>`:''}</div>`).join('')}</div><p class="note">Sens en anglais. La petite ligne du bas est la racine arabe.</p>`:empty('Aucune analyse pour ce verset.'));
 }],
 proches:key=>['Versets proches',async()=>{
  const d=(await qp(`/ayahs/${key}/mutashabihat`)).data||{};
  const rows=[...(d.identical||[]),...(d.similar||[])].filter(x=>x?.key).slice(0,30);
  return back(key)+(rows.map(x=>`<button class="hit" data-a="verse" data-v="${esc(x.key)}"><small>${esc(ref(x.key))}</small><span class="ar" lang="ar" dir="rtl">${txt(x.text)}</span></button>`).join('')||empty('Aucun verset proche répertorié.'));
 }],
 themes:key=>['Thèmes',async()=>{
  const rows=list(await qp(`/ayahs/${key}/topics`));
  return back(key)+(rows.length?`<div class="group">${rows.map(t=>`<button class="opt" data-a="qtopic" data-v="${+t.id}"><span dir="auto">${txt(t.name_ar)}${t.parent?`<br><small class="note">${txt(t.parent.name_ar)}</small>`:''}</span>${ico('next',15)}</button>`).join('')}</div>`:empty('Aucun thème pour ce verset.'));
 }],
 fatwas:key=>['Fatwas',async()=>{
  const rows=list(await qp(`/ayahs/${key}/fatwas?fatwa_language=fr&per_page=15`));
  return back(key)+(rows.map(fatwaRow).join('')||empty('Aucune fatwa liée à ce verset.'));
 }],
 vocab:key=>['Vocabulaire',async()=>{
  const rows=list(await qp(`/ayahs/${key}/word-meanings`));
  return back(key)+(rows.map(r=>`<section class="block"><h4 dir="auto">${txt(r.book?.name_ar)}</h4>${(r.words||[]).map(w=>`<p dir="rtl" lang="ar"><b>${txt(w.text)}</b> : ${txt(w.meaning)}</p>`).join('')}</section>`).join('')||empty('Aucun mot expliqué pour ce verset.'));
 }],
 lectures:key=>['Lectures (qira’at)',async()=>{
  const rows=list(await qp(`/ayahs/${key}/qiraahs`));
  return back(key)+(rows.map(w=>`<section class="block"><h4 dir="rtl" lang="ar">${txt(w.word)}</h4>${(w.readings||[]).map(r=>`<div class="reading"><b lang="ar" dir="rtl">${txt(r.text)}</b><small>${(r.riwayahs||[]).map(x=>txt(x.name_en||x.name_ar)).join(', ')}</small>${(r.riwayahs||[]).filter(x=>/^https:\/\//.test(x.audio_url||'')).slice(0,1).map(x=>b('qsound','play','Écouter','ic-btn',x.audio_url,14,true)).join('')}</div>`).join('')}</section>`).join('')||empty('Aucune différence de lecture pour ce verset.'));
 }],
 notes:key=>['Méditations',async()=>{
  const rows=list(await qp(`/ayahs/${key}/reflections`));
  return back(key)+(rows.map(r=>`<section class="block">${prose(r.text)}<small class="note" dir="auto">${txt(r.author_ar)}</small></section>`).join('')||empty('Aucune méditation pour ce verset.'));
 }],
 recits:key=>['Récits transmis',async()=>{
  const rows=list(await qp(`/ayahs/${key}/tafsir-mathur?per_page=20`));
  return back(key)+(rows.map(r=>`<section class="block"><h4 dir="auto">${txt(r.type_ar)}</h4>${prose(r.text)}${r.narrators?.length?`<small class="note" dir="auto">${r.narrators.map(x=>txt(x.name_ar)).join('، ')}</small>`:''}</section>`).join('')||empty('Aucun récit pour ce verset.'));
 }]
};
function study(v){
 const [kind,key]=v.split('|');if(!PANELS[kind])return;
 const [title,load]=PANELS[kind](key);
 qSheet(title,kind+'-'+key,load);
}
function chooseBook(v){
 const [kind,key]=v.split('|');
 qSheet('Choisir un livre','books-'+kind+key,async()=>{
  const books=await ayahBooks(key,kind);
  return `${back(key)}<div class="group">${books.map(x=>`<button class="opt" data-a="qbook" data-v="${kind}|${key}|${+x.id}"><span dir="auto">${bookName(x)}<br><small class="note">${txt(x.author_ar||x.author_en||'')} · ${txt(x.language_name_ar||x.language)}</small></span>${ico('next',15)}</button>`).join('')}</div>`;
 });
}
function pickBook(v){
 const [kind,key,id]=v.split('|');
 if(kind==='tafsir'){Q.tafsir=+id;qKeep()}
 qSheet(KINDS[kind][0],kind+'-'+key,fromBooks(key,kind,KINDS[kind][1],+id));
}
function introSheet(n){
 qSheet(chap(+n).name,'intro-'+n,async()=>{
  const rows=list(await qp(`/surahs/${+n}/introduction`));
  return rows.map(r=>`<section class="block"><h4 dir="auto">${txt(r.title_ar||r.title_en)}</h4>${prose(r.text)}</section>`).join('')||empty('Pas encore de présentation pour cette sourate.');
 });
}
function fatwaSheet(id){
 qSheet('Fatwa','fatwa-'+id,async()=>{
  const f=(await qp(`/fatwas/${+id}?language=fr`)).data||{};
  const src=f.source?.url&&/^https:\/\//.test(f.source.url)?`<a href="${esc(f.source.url)}" target="_blank" rel="noopener noreferrer">${txt(f.source.name_en||f.source.name_ar||'Source')}</a>`:txt(f.source?.name_en||f.source?.name_ar||'');
  return `<h3 dir="auto">${txt(f.title)}</h3>${f.question?`<h4>Question</h4>${prose(f.question)}`:''}<h4>Réponse</h4>${prose(f.answer||f.answer_summary)}<p class="note">${[txt(f.mufti_ar),src].filter(Boolean).join(' · ')}</p><p class="note">Une fatwa répond à une situation précise. Pour la tienne, consulte une personne qualifiée.</p>`;
 });
}

/* ---------- Réglages de lecture ---------- */
const seg=(act,items,now)=>`<div class="seg">${items.map(([v,l])=>`<button data-a="${act}" data-v="${v}" aria-pressed="${String(now)===String(v)}">${l}</button>`).join('')}</div>`;
function readSettings(){
 const paint=riwayas=>sheet('Réglages de lecture',`<h3>Traduction</h3><div class="chips wrap">${TRADS.map(([v,l])=>`<button class="chip" data-a="qtrad" data-v="${v}" aria-pressed="${Q.trad===v}">${l}</button>`).join('')}</div>
 <h3>Lecture (riwaya)</h3><div class="chips wrap">${riwayas.map(r=>`<button class="chip" data-a="qriwaya" data-v="${esc(r)}" aria-pressed="${Q.riwaya===r}">${esc(riwayaName(r))}</button>`).join('')}</div>
 <h3>Taille de l’arabe</h3>${seg('qsize',[['s','Petit'],['m','Normal'],['l','Grand']],Q.size)}
 <div class="group">${opt('qvoices','headphones','Récitateur : '+esc(voiceOf(P.voice).name))}${canDownload()?opt('downloads','download','Audios hors ligne'):''}</div>`,'qset');
 const base=['hafs','warsh','qalun'];paint(base);
 qp('/mushafs').then(j=>{const all=[...new Set([...base,...list(j).map(m=>m.riwayah).filter(r=>/^[a-z_]+$/.test(r||''))])];if(dialog.dataset.id==='qset'&&all.length>base.length)paint(all)}).catch(()=>{});
}
function reread(){
 readSettings();
 if(S.page==='sura'){const m=lastRead(),key=m&&m.type===R.type&&m.n===R.n?m.key:'';R.data=null;draw(true);loadRead(key)}
}
function voiceSheet(){
 qSheet('Récitateur','voices',async()=>{
  const row=(v,sub)=>`<button class="opt" data-a="qvoice" data-v="${esc(v.id)}"><span>${esc(v.name)}${sub?`<br><small class="note">${sub}</small>`:''}</span>${P.voice===v.id?ico('check',18):''}</button>`;
  const mine=`<div class="group">${Quran.voices.map(v=>row(v,v.rec?'Suit le texte verset par verset':'')).join('')}</div>`;
  let more='';
  try{
   const rows=list(await qp(`/recitations?files=surah${Q.riwaya!=='hafs'?'&riwayah='+Q.riwaya:''}`)).filter(r=>!Quran.voices.some(v=>v.rec===r.id));
   more=rows.length?`<h3>Plus de récitateurs</h3><div class="group">${rows.map(r=>`<button class="opt" data-a="qadd" data-v="${+r.id}|${esc(r.reciter_en||r.reciter_ar)}|${esc(r.riwayah)}"><span>${txt(r.reciter_en||r.reciter_ar)}<br><small class="note">${txt(r.style)} · ${txt(riwayaName(r.riwayah))}</small></span>${ico('add',17)}</button>`).join('')}</div>`:'';
  }catch(e){more=empty(esc(e.message))}
  return mine+more;
 });
}
function useVoice(id){
 const playing=P.on;P.voice=id;loopKey='';
 store.set('siraj-v3:coran',{voice:id,index:P.n});
 closeSheet();
 if(playing)play(P.n,id);else{loadTimings(R.n);refreshAudio()}
 if(S.page==='coran')qPaint();
 toast('Récitateur : '+voiceOf(id).name);
}
async function addVoice(v){
 const [rec,name,riwaya]=v.split('|');
 try{
  const list_=list(await qp(`/recitations/${+rec}/surahs`));
  const url=list_[0]?.url||'',m=url.match(/^(https:\/\/.+\/)\d{3}\.mp3$/);
  if(!m||!/\.mp3quran\.net$/.test(new URL(url).hostname))throw new Error();
  const voice={id:'qp'+rec,name,server:m[1],rec:+rec,riwaya};
  Quran.voices.push(voice);
  lsSet('siraj-voix',[...lsGet('siraj-voix',[]),voice]);
  useVoice(voice.id);
 }catch{toast('Ce récitateur n’est pas disponible pour le moment.')}
}

/* ---------- Écouter le sens en français (voix enregistrée, QuranEnc.com) ---------- */
const frUrl=key=>{const [s,a]=String(key).split(':');return 'https://d.quranenc.com/data/audio/french_rashid/'+s.padStart(3,'0')+a.padStart(3,'0')+'.mp3'};
const F={a:null,keys:[],i:0,key:'',all:0};
const frLabel=key=>F.key===key&&!F.all?'Arrêter':'Écouter le sens en français';
function frPaint(){
 document.querySelectorAll('[data-a=qfr]').forEach(el=>el.textContent=frLabel(el.dataset.v));
 const all=$('[data-a=qfrall]');if(all)all.textContent=F.all===+all.dataset.v?'Arrêter':'En français';
 document.querySelectorAll('.ay.frnow').forEach(el=>el.classList.remove('frnow'));
 if(F.all){const el=$(`#view .ay[data-n="${F.key}"]`);if(el){el.classList.add('frnow');el.scrollIntoView({block:'center',behavior:'smooth'})}}
}
function frStop(){
 if(!F.key)return;
 if(F.a){F.a.onended=F.a.onerror=null;F.a.pause();F.a=null}
 Object.assign(F,{key:'',keys:[],all:0});frPaint();
}
function frStep(){
 const key=F.keys[F.i];if(!key)return frStop();
 F.key=key;
 const a=F.a||=new Audio();
 const fail=()=>{if(F.a!==a||F.key!==key)return;frStop();toast('Audio en français indisponible. Vérifie ta connexion.')};
 a.onended=()=>{F.i++;frStep()};a.onerror=fail;
 a.src=frUrl(key);a.play().catch(e=>{if(e?.name!=='AbortError')fail()});
 frPaint();
}
function frPlay(keys,all=0){
 frStop();if(!keys.length)return;
 audio.pause();Object.assign(F,{keys,i:0,all});frStep();
}

/* ---------- Bibliothèque ---------- */
const L={tab:'hadiths',q:'',lang:'fr',page:1,rows:[],last:1,busy:false,err:'',key:'',deep:false};
function libPage(){
 return `<div class="col in"><h2 class="page">Bibliothèque</h2><div class="seg qtabs">${[['hadiths','Hadiths'],['fatwas','Fatwas'],['themes','Thèmes'],['books','Livres']].map(([k,l])=>`<button data-a="ltab" data-v="${k}" aria-pressed="${L.tab===k}">${l}</button>`).join('')}</div>
 ${L.tab!=='themes'?`<label class="search">${ico('search',17)}<input id="lfind" type="search" enterkeyhint="search" value="${esc(L.q)}" placeholder="${L.tab==='books'?'Titre d’un livre':'Ex. : prière, jeûne, zakat'}" aria-label="Rechercher"></label>`:''}
 ${L.tab==='hadiths'?hadithTop():''}
 ${L.tab==='books'?`<div class="chips">${[['fr','En français'],['ar','En arabe']].map(([v,l])=>`<button class="chip" data-a="llang" data-v="${v}" aria-pressed="${L.lang===v}">${l}</button>`).join('')}<button class="chip" data-a="ldeep">Chercher dans le texte</button></div>`:''}
 <div id="lbody">${libBody()}</div><p class="note center">Contenus : ${L.tab==='hadiths'?'HadeethEnc.com':'Quranpedia.net'}</p></div>`;
}
function libBody(){
 if(L.err)return empty(esc(L.err))+'<button class="cta" data-a="lreload">Réessayer</button>';
 if(L.tab==='hadiths')return hadithList();
 let html='';
 if(L.deep)html=L.rows.map(r=>`<button class="hit" data-a="qbookview" data-v="${+r.book?.id}"><small dir="auto">${txt(r.book?.name_ar||r.book?.name_en)}${r.page?' · page '+txt(r.page):''}</small><span dir="auto">${txt((r.snippets||[]).join(' … '))}</span></button>`).join('');
 else if(L.tab==='fatwas')html=L.rows.map(fatwaRow).join('');
 else if(L.tab==='themes')html=L.rows.length?`<p class="note">Les thèmes sont en arabe.</p><div class="group">${L.rows.map(t=>`<button class="opt" data-a="qtopic" data-v="${+t.id}"><span dir="auto">${txt(t.name_ar)}</span>${ico('next',15)}</button>`).join('')}</div>`:'';
 else html=L.rows.map(x=>`<button class="hit" data-a="qbookview" data-v="${+x.id}"><span dir="auto"><b>${txt(L.lang==='ar'?x.name_ar:x.name_en||x.name_ar)}</b></span><small dir="auto">${txt(x.author_ar||x.author_en||'')}</small></button>`).join('');
 if(L.busy)return html+empty('Chargement…');
 return html?html+(L.page<L.last?'<button class="cta" data-a="lmore">Voir la suite</button>':''):empty('Aucun résultat.');
}
const lPaint=()=>{const el=$('#lbody');if(el&&S.page==='biblio')el.innerHTML=libBody()};
async function libLoad(page=1){
 const q=encodeURIComponent(L.q.trim()),tab=L.tab,key=[tab,q,L.lang,page,L.deep].join('|');
 L.key=key+(tab==='hadiths'?[H.lang,H.path.at(-1)?.id].join('|'):'');L.busy=true;L.err='';if(page===1)L.rows=[];lPaint();
 if(tab==='hadiths')return hadithLoad(page,L.key);
 const path=L.deep?`/search/books?q=${q}&per_page=20&page=${page}`:tab==='themes'?'/topics?parent=0&per_page=100':tab==='fatwas'?`/fatwas?fatwa_language=fr&per_page=20&page=${page}${q?'&q='+q:''}`:`/books?language=${L.lang}&has_text=1&per_page=20&page=${page}${q?'&q='+q:''}`;
 try{
  const j=await qp(path);if(L.key!==key)return;
  L.rows=page===1?list(j):[...L.rows,...list(j)];L.page=page;L.last=j.meta?.last_page??1;
 }catch(e){if(L.key!==key)return;L.err=e.message}
 L.busy=false;lPaint();
}
function openLib(){go('biblio');if(!L.rows.length)libLoad()}
function topicSheet(id){
 qSheet('Thème','topic-'+id,async()=>{
  const [t,kids]=await Promise.all([qp(`/topics/${+id}`),qp(`/topics?parent=${+id}&per_page=100`).catch(()=>({data:[]}))]);
  const d=t.data||{},children=list(kids).length?list(kids):d.children||[];
  const keys=keysOf(d.ayahs);
  return `<h3 dir="auto">${txt(d.name_ar)}</h3>${keys.length?`<h4>Versets</h4>${keyChips(keys)}`:''}${children.length?`<div class="group">${children.map(x=>`<button class="opt" data-a="qtopic" data-v="${+x.id}"><span dir="auto">${txt(x.name_ar)}</span>${ico('next',15)}</button>`).join('')}</div>`:''}${!keys.length&&!children.length&&/^https:\/\/quranpedia\.net\//.test(d.url||'')?`<a class="cta" href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">Voir les versets sur Quranpedia</a>`:''}`;
 });
}
function bookSheet(id){
 qSheet('Livre','book-'+id,async()=>{
  const [info,chapters]=await Promise.all([qp(`/books/${+id}`),qp(`/books/${+id}/chapters?per_page=200`).catch(()=>({data:[]}))]);
  const x=info.data||{},rows=list(chapters);
  return `<h3 dir="auto">${txt(x.language==='ar'?x.name_ar:x.name_en||x.name_ar)}</h3><p class="note" dir="auto">${txt(x.author_ar||x.author?.name_ar||x.author_en||'')}</p>${x.about?prose(x.about):''}<button class="cta" data-a="qpassage" data-v="${+id}|0|1">Lire</button>${rows.length?`<h4>Chapitres</h4><div class="group">${rows.map(c=>`<button class="opt" data-a="qpassage" data-v="${+id}|${+c.id}|1"><span dir="auto">${txt(c.title_ar)}</span>${ico('next',15)}</button>`).join('')}</div>`:''}`;
 });
}
function passageSheet(v){
 const [book,chapter,page]=v.split('|').map(Number);
 qSheet('Lecture','passage-'+v,async()=>{
  const j=await qp(`/books/${book}/passages?per_page=10&page=${page}${chapter?'&chapter='+chapter:''}`);
  return `<button class="back" data-a="qbookview" data-v="${book}">${ico('prev',15)} Le livre</button>${list(j).map(p=>`<section class="block">${p.chapter?.title_ar?`<h4 dir="auto">${txt(p.chapter.title_ar)}</h4>`:''}${prose(p.text)}</section>`).join('')||empty('Ce passage n’a pas de texte.')}<div class="pager">${page>1?`<button class="chip" data-a="qpassage" data-v="${book}|${chapter}|${page-1}">Précédent</button>`:'<span></span>'}${page<(j.meta?.last_page||1)?`<button class="chip solid" data-a="qpassage" data-v="${book}|${chapter}|${page+1}">Suivant</button>`:''}</div>`;
 });
}

/* ---------- Branchements ---------- */
Object.assign(PAGES,{coran:coranPage,sura:readPage,biblio:libPage});
function suraSheet(value){const [n,a]=String(value).split(':').map(Number);if(chap(n))openRead('sura',n,a)}
function pageAsk(){
 sheet('Aller à une page',`<form id="pageform"><input class="field" id="pageno" type="number" min="1" max="604" inputmode="numeric" placeholder="1 à 604" aria-label="Numéro de page"><button class="cta">Ouvrir</button></form><p class="note">Pagination du mushaf de Médine.</p>`,'page');
}
Object.assign(MORE,{
 sura:suraSheet,verse:verseSheet,
 qtab:v=>{C.tab=v;qPaint();sidebar()},qsearch:()=>qSearch(1),qmore:()=>qSearch(C.res.page+1),
 qopen:v=>suraSheet(v),qjuz:v=>openRead('juz',v),qnav:v=>openRead(R.type,v),qreload:()=>{R.err='';draw();loadRead()},
 qresume:()=>{const m=lastRead();if(m)openRead(m.type,m.n,m.key)},
 qpageask:pageAsk,qset:readSettings,
 qtrad:v=>{Q.trad=+v;qKeep();reread()},qriwaya:v=>{Q.riwaya=v;qKeep();reread()},qsize:v=>{Q.size=v;qKeep();readSettings();if(S.page==='sura')draw(true)},
 qvoices:voiceSheet,qvoice:useVoice,qadd:addVoice,
 qplay:v=>{closeSheet();playFrom(v)},qloop:toggleLoop,qplaying:()=>openRead('sura',P.n,lastOn?.isConnected?+lastOn.dataset.ayah:undefined),
 qfav:v=>{if(!verse(v)){const a=R.data?.find(x=>hafsKey(x)===v);if(a)remember(a,v)}
  const done=()=>{const inSheet=dialog.open&&dialog.dataset.id==='q:verse-'+v;toggleSaved(v);if(inSheet)verseSheet(v)};
  verse(v)?.fr?done():ensureVerses([v]).then(done).catch(e=>verse(v)?done():toast(e.message))},
 qshare:v=>{const data={text:verseText(v),url:location.origin+location.pathname+'?v='+v};navigator.share?navigator.share(data).catch(()=>{}):copy(data.text+'\n'+data.url)},
 qrandom:()=>qSheet('Verset au hasard','random',async()=>{
  const a=(await qp('/ayahs/random?translations=1949')).data;remember(a);
  return `<div class="vbig" lang="ar" dir="rtl">${txt(a.text)}</div><p class="vfr">${txt(a.translations?.[0]?.text)}</p><p class="note center">${esc(ref(a.key))}</p><button class="cta" data-a="verse" data-v="${esc(a.key)}">Étudier ce verset</button><button class="link" data-a="qrandom">Un autre</button>`;
 }),
 qstudy:study,qbooks:chooseBook,qbook:pickBook,qintro:introSheet,qagain:()=>again?.(),
 qfatwa:fatwaSheet,qtopic:topicSheet,qbookview:bookSheet,qpassage:passageSheet,
 qsound:v=>{if(!/^https:\/\//.test(v))return;audio.pause();new Audio(v).play().catch(()=>toast('Audio indisponible.'))},
 biblio:openLib,qfr:v=>F.key===v&&!F.all?frStop():frPlay([v]),
 qfrall:v=>F.all===+v?frStop():frPlay((R.data||[]).map(hafsKey),+v),
 ltab:v=>{H.path=[];Object.assign(L,{tab:v,q:'',deep:false,rows:[],page:1,last:1});draw();libLoad()},
 llang:v=>{Object.assign(L,{lang:v,deep:false});draw(true);libLoad()},ldeep:()=>{if(L.q.trim().length<2)return toast('Écris d’abord un mot dans la recherche.');L.deep=true;clearTimeout(findT);libLoad()},lmore:()=>libLoad(L.page+1),lreload:()=>libLoad()
});
let findT;
document.addEventListener('input',e=>{
 if(e.target.id==='qfind'){C.q=e.target.value;C.err='';qPaint()}
 if(e.target.id==='lfind'){L.q=e.target.value;L.deep=false;clearTimeout(findT);findT=setTimeout(()=>libLoad(),600)}
});
document.addEventListener('keydown',e=>{
 if(e.key!=='Enter')return;
 if(e.target.id==='qfind'){e.preventDefault();e.target.blur();const q=C.q.trim();/^\d{1,3}\s*[:.]\s*\d{1,3}$/.test(q)?suraSheet(q.replace(/\s/g,'').replace('.',':')):qSearch(1)}
 if(e.target.id==='lfind'){e.preventDefault();e.target.blur();clearTimeout(findT);libLoad()}
});
document.addEventListener('submit',e=>{
 if(e.target.id!=='pageform')return;
 e.preventDefault();const n=+$('#pageno').value;
 n>=1&&n<=604?openRead('page',n):toast('Entre un numéro de 1 à 604.');
});
addEventListener('DOMContentLoaded',()=>{
 audio.addEventListener('play',frStop);
 dialog.addEventListener('close',()=>{if(!F.all)frStop()});
 const v=new URLSearchParams(location.search).get('v');
 if(v&&/^\d{1,3}:\d{1,3}$/.test(v))setTimeout(()=>suraSheet(v),0);
});
