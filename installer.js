/* ---------- Rappel d’installation : à chaque ouverture, puis de temps en temps, tant que ce n’est pas fait ---------- */
const UA=navigator.userAgent;
const onPhone=/android|iphone|ipad|ipod/i.test(UA);
const insideApp=/; wv\)|FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Snapchat|TikTok|musical_ly|Line\//i.test(UA);
const MINUTE=60000;
const Nag={count:0,later:0,last:Date.now(),due:true,timer:0,hidden:0};

function needsInstall(){
 if(!location.protocol.startsWith('http')||standalone())return false;
 if(installEvent)return true;
 if(lsGet('siraj-installee',''))return false;
 return onPhone;
}
/* Jamais au milieu d’une saisie, d’une écoute, d’un panneau ou d’une présentation. */
const calm=()=>!$('#splash')&&!$('#intro')&&!$('#update')&&!dialog.open&&!S.busy&&!rec&&!talk&&audio.paused&&!F.key&&!hSaying
 &&!document.body.classList.contains('side-open')&&!document.body.classList.contains('typing')&&!/INPUT|TEXTAREA/.test(document.activeElement?.tagName)&&!document.hidden;

function nagHide(){
 const el=$('#inst');if(!el)return;
 clearTimeout(Nag.timer);el.removeAttribute('id');el.classList.add('out');setTimeout(()=>el.remove(),350);
}
function nagShow(){
 if($('#inst')||!needsInstall()||!calm())return;
 const first=Nag.due;Nag.due=false;Nag.last=Date.now();if(!first)Nag.count++;
 const el=document.createElement('aside');el.id='inst';el.className=first?'':'small';el.setAttribute('role','status');el.setAttribute('aria-label','Installer Siraj AI');
 el.innerHTML=`<img src="icon-192.png" alt="" width="44" height="44"><div class="inst-text"><small>Siraj AI · maintenant</small><b>Installe Siraj AI</b>${first?'<p>Ajoute-la à ton écran d’accueil : elle s’ouvre comme une application, même sans connexion.</p>':''}</div>
 <div class="inst-acts"><button type="button" data-a="instlater">Plus tard</button><button type="button" class="yes" data-a="install">${ico('download',16)}Installer</button></div>`;
 document.body.append(el);
 let y=null;
 el.addEventListener('pointerdown',e=>y=e.clientY);
 el.addEventListener('pointerup',e=>{if(y!==null&&y-e.clientY>28){Nag.later++;nagHide()}y=null});
 Nag.timer=setTimeout(nagHide,first?13000:9000);
}
/* Pendant l’usage : au plus 3 rappels, espacés de 5 minutes, puis 10, puis 20 si on les repousse. */
const nagTime=()=>Nag.due||(Nag.count<3&&Date.now()-Nag.last>=5*MINUTE*2**Math.min(Nag.later,2));
const nagTry=()=>{if(nagTime())nagShow()};

const installPlain=ACT.install;
ACT.install=()=>{
 nagHide();
 if(!installEvent&&insideApp){closeSheet();sheet('Installer Siraj AI','<p>Tu es dans le navigateur d’une autre application, qui ne permet pas d’installer.</p><p>Touche son menu (<b>⋮</b> ou <b>…</b>), puis <b>Ouvrir dans le navigateur</b>. Tu pourras installer Siraj AI depuis Chrome ou Safari.</p><button class="cta" data-a="instcopy">Copier le lien</button>','install');return}
 installPlain();
};
ACT.instlater=()=>{Nag.later++;nagHide()};
ACT.instcopy=()=>copy(location.origin+location.pathname);

if(standalone())lsSet('siraj-installee','1');
addEventListener('beforeinstallprompt',()=>lsSet('siraj-installee',''));
addEventListener('appinstalled',()=>{lsSet('siraj-installee','1');nagHide()});

/* À l’ouverture : dès que l’écran est libre. Ensuite : on regarde de temps en temps, et à chaque changement de page. */
const opening=setInterval(()=>{if(!needsInstall()&&!onPhone)return;nagTry();if(!Nag.due)clearInterval(opening)},700);
setInterval(nagTry,30000);
addEventListener('click',e=>{if(e.target.closest('[data-a=go]'))setTimeout(nagTry,900)});
/* Revenir après une demi-heure compte comme une nouvelle ouverture. */
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){Nag.hidden=Date.now();return}
 if(Nag.hidden&&Date.now()-Nag.hidden>30*MINUTE){Object.assign(Nag,{count:0,later:0,due:true});setTimeout(nagTry,1200)}
});
