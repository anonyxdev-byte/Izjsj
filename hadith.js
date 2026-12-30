/* ---------- Hadiths : HadeethEnc.com (gratuit, sans clé, source à citer, texte non modifié) ---------- */
const HE='https://hadeethenc.com/api/v1';
const HLANGS=[['fr','Français'],['mos','Mooré'],['ff','Fulfulde'],['bm','Bambara'],['ar','العربية']];
const H={lang:lsGet('siraj-hadith-langue','fr'),path:[],all:{},rows:[],one:null};
if(!HLANGS.some(([v])=>v===H.lang))H.lang='fr';
const heMem=new Map();

/* Ce qui a déjà été ouvert s’affiche tout de suite, puis se met à jour en arrière-plan. */
async function he(path){
 const url=HE+path;
 if(heMem.has(url))return heMem.get(url);
 let cache,hit;
 try{cache=await caches.open('siraj-hadith');hit=await cache.match(url)}catch{}
 const net=async()=>{
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),15000);
  try{
   const r=await fetch(url,{signal:ctrl.signal});
   if(r.status===204||r.status===404)return null;
   if(!r.ok)throw new Error(r.status);
   const copy=r.clone(),j=await r.json();
   cache?.put(url,copy).catch(()=>{});heMem.set(url,j);
   return j;
  }finally{clearTimeout(timer)}
 };
 if(hit){const j=await hit.json();heMem.set(url,j);if(navigator.onLine)net().catch(()=>{});return j}
 try{return await net()}
 catch{throw new Error(navigator.onLine?'Chargement impossible. Vérifie ta connexion.':'Hors ligne. Cette page n’a pas encore été ouverte sur cet appareil.')}
}
const heRows=j=>Array.isArray(j)?j:Array.isArray(j?.data)?j.data:[];

/* ---------- Liste (dans la bibliothèque) ---------- */
async function hadithLoad(page,key){
 const q=L.q.trim(),cat=H.path.at(-1),lang=H.lang;
 try{
  let rows=[],last=1,subs=[];
  if(q.length>=3)rows=heRows(await he(`/hadeeths/search/?phrase=${encodeURIComponent(q.slice(0,120))}&language=${lang}`)).map(h=>({id:h.id,title:h.title||h.hadith_text,hadith:1}));
  else if(!cat)rows=heRows(await he(`/categories/roots/?language=${lang}`));
  else{
   if(page===1){H.all[lang]||=heRows(await he(`/categories/list/?language=${lang}`));subs=H.all[lang].filter(c=>String(c.parent_id)===String(cat.id))}
   const j=await he(`/hadeeths/list/?language=${lang}&category_id=${+cat.id}&page=${page}&per_page=20`);
   rows=[...subs,...heRows(j).map(h=>({id:h.id,title:h.title,hadith:1}))];last=+j?.meta?.last_page||1;
  }
  if(L.key!==key)return;
  L.rows=page===1?rows:[...L.rows,...rows];L.page=page;L.last=last;
 }catch(e){if(L.key!==key)return;L.err=e.message}
 L.busy=false;lPaint();
}
const hadithTop=()=>`<div class="chips" role="group" aria-label="Langue des hadiths">${HLANGS.map(([v,l])=>`<button class="chip" data-a="hlang" data-v="${v}" aria-pressed="${H.lang===v}">${l}</button>`).join('')}</div>${H.path.length&&L.q.trim().length<3?`<button class="back" data-a="hback">${ico('prev',15)} ${H.path.length>1?txt(H.path.at(-2).title):'Catégories'}</button><h3 dir="auto">${txt(H.path.at(-1).title)}</h3>`:''}`;
function hadithList(){
 const rows=L.rows.map(x=>x.hadith
  ?`<button class="hit" data-a="hopen" data-v="${+x.id}"><span dir="auto">${txt(x.title)}</span></button>`
  :`<button class="opt hcat" data-a="hcat" data-v="${+x.id}"><span dir="auto">${txt(x.title)}<br><small class="note">${+x.hadeeths_count||0} hadiths</small></span>${ico('next',15)}</button>`).join('');
 if(L.busy)return rows+empty('Chargement…');
 if(!rows)return empty(L.q.trim().length>=3?'Aucun hadith trouvé.':H.lang==='fr'?'Aucun hadith à afficher.':'Pas encore de hadiths ici dans cette langue.');
 return rows+(L.page<L.last?'<button class="cta" data-a="lmore">Voir la suite</button>':'');
}

/* ---------- Un hadith ---------- */
const HVOICE={fr:'fr-FR',ar:'ar-SA'};
const plain=s=>String(s??'').replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]*>/g,'').trim();
function hadithSheet(id,lang=H.lang){
 qSheet('Hadith','hadith-'+id+'-'+lang,async()=>{
  const x=await he(`/hadeeths/one/?id=${+id}&language=${lang}`);
  if(!x?.hadeeth)return empty('Ce hadith n’est pas encore traduit dans cette langue.')+(lang!=='fr'?`<button class="cta" data-a="hfr" data-v="${+id}">Le lire en français</button>`:'');
  H.one={...x,lang};
  const hints=(Array.isArray(x.hints)?x.hints:[]).filter(Boolean),arabic=lang!=='ar'&&x.hadeeth_ar;
  const act=(a,icon,label)=>`<button class="act" data-a="${a}">${ico(icon,19)}<span>${label}</span></button>`;
  return `<h3 dir="auto">${txt(x.title)}</h3>${prose(x.hadeeth,lang)}<p class="note">${[x.attribution,x.grade].filter(Boolean).map(txt).join(' · ')}</p>
  <div class="acts">${canSpeak&&HVOICE[lang]?act('hsay','headphones','Écouter'):''}${act('hcopy','copy','Copier')}${act('hshare','share','Partager')}</div>
  <button class="cta" data-a="hask">Expliquer avec Siraj AI</button>
  ${x.explanation?`<h4>${lang==='ar'?'الشرح':'Explication'}</h4>${prose(x.explanation,lang)}`:''}
  ${hints.length?`<h4>Enseignements</h4><ul class="hints" dir="auto">${hints.map(h=>`<li>${txt(h)}</li>`).join('')}</ul>`:''}
  ${arabic?`<h4>En arabe</h4><p class="harab" lang="ar" dir="rtl">${txt(x.hadeeth_ar)}</p>`:''}
  <p class="note center">Source : <a href="https://hadeethenc.com" target="_blank" rel="noopener noreferrer">HadeethEnc.com</a></p>`;
 });
}
const hadithText=()=>{const x=H.one;return [plain(x.hadeeth),[x.attribution,x.grade].filter(Boolean).map(plain).join(' · '),'Source : HadeethEnc.com'].filter(Boolean).join('\n')};

/* Lecture à voix haute par la voix de l’appareil, morceau par morceau (les longs textes coupent sinon). */
let hSaying=0;
function hadithStop(){if(!hSaying)return;hSaying=0;if(canSpeak)speechSynthesis.cancel();hadithSayLabel()}
function hadithSayLabel(){const el=$('[data-a=hsay] span');if(el)el.textContent=hSaying?'Arrêter':'Écouter'}
function hadithSay(){
 if(hSaying)return hadithStop();
 const x=H.one;if(!x||!canSpeak)return;
 const voiceLang=HVOICE[x.lang],text=[x.hadeeth,x.explanation].map(plain).filter(Boolean).join('. ');
 const parts=text.match(/[^.!?؟\n]{1,180}(?:[.!?؟\n]|\s|$)|\S+/g)||[];
 const voice=speechSynthesis.getVoices().find(v=>v.lang.toLowerCase().startsWith(voiceLang.slice(0,2)));
 const turn=hSaying=Date.now();let i=0;
 speechSynthesis.cancel();hadithSayLabel();
 const next=()=>{
  if(hSaying!==turn)return;
  if(i>=parts.length)return hadithStop();
  const u=new SpeechSynthesisUtterance(parts[i++]);u.lang=voiceLang;if(voice)u.voice=voice;u.rate=.95;
  u.onend=next;u.onerror=()=>{if(hSaying===turn){hadithStop();toast('La voix de cet appareil n’est pas disponible.')}};
  speechSynthesis.speak(u);
 };
 next();
}

Object.assign(MORE,{
 hlang:v=>{H.lang=v;lsSet('siraj-hadith-langue',v);H.path=[];Object.assign(L,{rows:[],page:1,last:1});draw(true);libLoad()},
 hcat:v=>{const c=L.rows.find(x=>!x.hadith&&String(x.id)===String(v));if(!c)return;H.path.push({id:c.id,title:c.title});Object.assign(L,{q:'',rows:[],page:1,last:1});draw();$('#view').scrollTop=0;libLoad()},
 hback:()=>{H.path.pop();Object.assign(L,{rows:[],page:1,last:1});draw();libLoad()},
 hopen:v=>hadithSheet(v),hfr:v=>hadithSheet(v,'fr'),hsay:hadithSay,
 hcopy:()=>copy(hadithText()),
 hshare:()=>{const text=hadithText();navigator.share?navigator.share({text}).catch(()=>{}):copy(text)},
 hask:()=>{const x=H.one;if(!x)return;const q='Explique-moi simplement ce hadith ('+plain(x.attribution)+') : « '+plain(x.hadeeth).slice(0,600)+' »';hadithStop();closeSheet();stop();S.thread=null;S.page='chat';ask(q)}
});
addEventListener('DOMContentLoaded',()=>dialog.addEventListener('close',hadithStop));
