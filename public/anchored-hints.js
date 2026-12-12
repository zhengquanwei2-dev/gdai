import {computePosition,offset,flip,shift,autoUpdate} from './vendor/floating.js';

function isTextTruncated(el) {
  const candidates = [el, ...el.querySelectorAll('.recent-item-title, span, strong')];
  for (const node of candidates) {
    if (node.clientWidth > 0 && node.scrollWidth > node.clientWidth + 1) return true;
  }
  return false;
}

function shouldShowHint(target, title) {
  if (!title) return false;
  if (target.dataset.forceHint === 'true') return true;
  const visibleText = (target.textContent || '').replace(/\s+/g, ' ').trim();
  if (!visibleText || target.classList.contains('icon-button')) return true;
  if (visibleText === title.trim()) return isTextTruncated(target);
  if (target.classList.contains('recent-item')) return isTextTruncated(target);
  return true;
}

export function installAnchoredHints() {
  const tip=document.createElement('div');tip.className='anchored-hint';tip.id='moshu-hint';tip.role='tooltip';tip.hidden=true;document.body.append(tip);
  let active,cleanup,timer;
  function hide(){
    clearTimeout(timer);cleanup?.();cleanup=null;
    tip.classList.remove('is-visible');
    tip.hidden=true;
    if(active){active.removeAttribute('aria-describedby');if(active.dataset.hintTitle)active.title=active.dataset.hintTitle;}
    active=null;
  }
  function show(target){
    if(!target || target===active)return;hide();
    const title=target.title||target.dataset.hintTitle;
    if(!shouldShowHint(target, title))return;
    active=target;target.dataset.hintTitle=title;target.removeAttribute('title');
    timer=setTimeout(()=>{
      if(active!==target||!target.isConnected)return;
      tip.textContent=title;tip.hidden=false;target.setAttribute('aria-describedby',tip.id);
      cleanup=autoUpdate(target,tip,()=>computePosition(target,tip,{strategy:'fixed',placement:'top',middleware:[offset(8),flip(),shift({padding:8})]}).then(({x,y,placement})=>{
        tip.style.left=x+'px';tip.style.top=y+'px';
        tip.dataset.side = placement.startsWith('bottom') ? 'bottom' : 'top';
        requestAnimationFrame(()=>{ if(active===target && !tip.hidden) tip.classList.add('is-visible'); });
      }));
    },300);
  }
  document.addEventListener('pointerover',e=>{if(e.pointerType!=='touch')show(e.target.closest('button[title],a[title],[data-hint-title]'));});
  document.addEventListener('pointerout',e=>{if(active&&!active.contains(e.relatedTarget))hide();});
  document.addEventListener('focusin',e=>show(e.target.closest('button[title],a[title],[data-hint-title]')));
  document.addEventListener('focusout',hide);document.addEventListener('pointerdown',hide);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')hide();});window.addEventListener('hashchange',hide);
}
