
(()=>{let pass=false;
document.addEventListener('load',e=>{if(e.target.matches&&e.target.matches('.product-visual img'))e.target.classList.add('ay-vu')},true);
document.addEventListener('click',e=>{
const a=e.target.closest&&e.target.closest('a[data-page],a[data-product],a[data-category],a[data-app-nav]');
if(pass||!a||!document.startViewTransition||e.button||e.metaKey||e.ctrlKey||e.shiftKey||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
e.preventDefault();e.stopImmediatePropagation();
const from=a.closest('.product-card')?.querySelector('.product-visual img');let to;
if(from)from.style.viewTransitionName='ay-produit';
const t=document.startViewTransition(()=>{pass=true;a.click();pass=false;
if(from){from.style.viewTransitionName='';to=document.querySelector('#productView img');if(to)to.style.viewTransitionName='ay-produit'}
if(!a.dataset.homeAnchor)scrollTo({top:0,behavior:'instant'})});
t.finished.finally(()=>{if(to)to.style.viewTransitionName=''});
},true)})();
