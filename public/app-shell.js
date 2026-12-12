import { animate as motionAnimate } from './vendor/motion.js';
import { createCharacterRoaming } from './character-roaming.js';
import { staggerEnter } from './motion.js';

// The actual character and composer survive route rendering; only their slots change.
export function createAppShell({ screen, characterMarkup, composerMarkup }) {
  const parking = document.createElement('div');
  parking.hidden = true;
  parking.id = 'shell-parking';
  document.querySelector('#main').append(parking);
  const parse = html => { const t=document.createElement('template'); t.innerHTML=html; return t.content.firstElementChild; };
  const character = parse(characterMarkup);
  const composer = parse(composerMarkup);
  parking.append(character, composer);
  const roaming = createCharacterRoaming(character);
  let positions, focus, prevTabRect = null, transition = 0;
  const running = new WeakMap();
  const reduced = () => document.documentElement.dataset.motion === 'reduced' || (document.documentElement.dataset.motion !== 'full' && matchMedia('(prefers-reduced-motion: reduce)').matches);

  function remember() {
    positions = new Map([character,composer].filter(el => el.getClientRects().length).map(el=>[el,el.getBoundingClientRect()]));
    const activeTab = screen.querySelector('.project-tabs a[aria-current="page"]');
    prevTabRect = activeTab?.getClientRects().length ? activeTab.getBoundingClientRect() : null;
    const active=document.activeElement;
    focus=composer.contains(active)?{el:active,start:active.selectionStart,end:active.selectionEnd}:null;
  }

  function move(parent,element) {
    if(parent.moveBefore && element.isConnected) parent.moveBefore(element,null);
    else parent.append(element);
  }

  function animate(el, before, duration) {
    running.get(el)?.stop();
    el.getAnimations().forEach(a=>a.cancel());
    el.style.transform='none';
    if(!before?.width || !before?.height || reduced()) return;
    const after=el.getBoundingClientRect();
    if(!after.width || !after.height) return;
    const dx=before.x-after.x,dy=before.y-after.y;
    if(Math.abs(dx)+Math.abs(dy)<2) return;
    el.style.transformOrigin='top left';
    const control=motionAnimate(el,{transform:[`translate(${dx}px,${dy}px) scale(${before.width/after.width},${before.height/after.height})`,'translate(0px,0px) scale(1,1)']},{duration:duration/1000,ease:[.16,1,.3,1]});
    running.set(el,control);
  }

  function slideProjectTab() {
    if (reduced() || !prevTabRect) return;
    const tabsBar = screen.querySelector('.project-tabs');
    const nextTab = tabsBar?.querySelector('a[aria-current="page"]');
    if (!tabsBar || !nextTab) return;
    const after = nextTab.getBoundingClientRect();
    const dx = prevTabRect.left - after.left;
    if (Math.abs(dx) < 4) return;
    const barRect = tabsBar.getBoundingClientRect();
    const pill = document.createElement('span');
    pill.className = 'tab-slide-ghost';
    pill.style.left = `${prevTabRect.left - barRect.left + tabsBar.scrollLeft}px`;
    pill.style.width = `${prevTabRect.width}px`;
    tabsBar.append(pill);
    nextTab.style.setProperty('--tab-hide-bg', '1');
    const anim = pill.animate(
      [
        { transform: 'translateX(0px)', width: `${prevTabRect.width}px`, opacity: 0.92 },
        { transform: `translateX(${after.left - prevTabRect.left}px)`, width: `${after.width}px`, opacity: 1 },
      ],
      { duration: 230, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
    );
    anim.finished.catch(() => {}).finally(() => {
      pill.remove();
      nextTab.style.removeProperty('--tab-hide-bg');
    });
  }

  function render(html) {
    remember();
    for(const el of [character,composer]){running.get(el)?.stop();el.getAnimations().forEach(a=>a.cancel());el.style.transform='none';}
    move(parking,character);move(parking,composer);
    screen.innerHTML=html;
    attach();
    if(!reduced()) {
      slideProjectTab();
      const home = screen.querySelector('.home');
      if (home) {
        const welcome = home.querySelector('.welcome');
        if (welcome) motionAnimate(welcome, { opacity: [0, 1], y: [8, 0] }, { duration: .26, ease: [.16, 1, .3, 1] });
        const cards = home.querySelectorAll('.launch-card');
        if (cards.length) staggerEnter(cards, { distance: 12, duration: 260, step: 42, scale: 0.975 });
      } else {
        const content = screen.querySelector('.project-shell,.utility,.ps-layout,.provider-workspace');
        if (content) motionAnimate(content, { opacity: [0, 1], y: [8, 0] }, { duration: .24, ease: [.16, 1, .3, 1] });
        const listItems = screen.querySelectorAll('.project-library-page .library-item');
        if (listItems.length) staggerEnter([...listItems].slice(0, 10), { distance: 8, duration: 220, step: 26, scale: 0.99 });
      }
    }
  }

  function attach() {
    const seq=++transition;
    const p=screen.querySelector('[data-composer-slot]');
    const c=p || screen.querySelector('[data-character-slot]');
    if(c) { c.classList.add('character-composer-dock'); move(c,character); }
    if(p)move(p,composer);
    if(focus?.el.isConnected && p){focus.el.focus({preventScroll:true});if(focus.start!=null)focus.el.setSelectionRange(focus.start,focus.end);}
    requestAnimationFrame(()=>{
      if(seq!==transition)return;
      if(c)animate(character,positions?.get(character),520);
      if(p)animate(composer,positions?.get(composer),520);
      roaming.refresh();
    });
  }

  function depart(active) {
    const home=screen.querySelector('.home'); if(!home)return;
    remember();home.classList.toggle('is-departing',active);
    const status=home.querySelector('[data-send-status]');
    if(status)status.hidden=!active;
    animate(character,positions.get(character),520);
    animate(composer,positions.get(composer),520);
  }

  screen.addEventListener('moshu-character-slot-ready',()=>{
    if (screen.querySelector('[data-composer-slot]')) return;
    const dock=screen.querySelector('[data-character-slot]');
    if(dock){dock.classList.add('character-composer-dock');move(dock,character);roaming.refresh();}
  });

  return {render,depart,character,composer};
}

// Update changed rows without replacing unrelated messages, selections or details.
export function reconcileRows(container, html) {
  if(!container || container.dataset.rendered===html)return;
  const t=document.createElement('template');t.innerHTML=html;
  const key=el=>el.dataset.message||el.dataset.task;
  const old=new Map([...container.children].map(el=>[key(el),el]));
  const keep=new Set();let anchor=container.firstElementChild;
  for(const fresh of [...t.content.children]){
    const id=key(fresh), existing=id&&old.get(id);let row=existing||fresh;
    if(existing && existing.outerHTML!==fresh.outerHTML){
      const beforeStream=existing.querySelector('.live-answer'),nextStream=fresh.querySelector('.live-answer');
      if(beforeStream&&nextStream){beforeStream.textContent=nextStream.textContent;}
      if(existing.outerHTML!==fresh.outerHTML){
        const opened=[...existing.querySelectorAll('details')].map(d=>d.open);
        existing.className=fresh.className;
        existing.innerHTML=fresh.innerHTML;
        existing.querySelectorAll('details').forEach((d,i)=>{if(opened[i]!=null)d.open=opened[i];});
      }
    }
    keep.add(row);
    if(row!==anchor)container.insertBefore(row,anchor);
    anchor=row.nextElementSibling;
  }
  for(const child of [...container.children])if(!keep.has(child))child.remove();
  container.dataset.rendered=html;
}
