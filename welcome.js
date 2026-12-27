// The start screen: the first visit begins with it, and the ? in the bar opens it again. A new picture is one entry in CARDS (file welcome/<id>.jpg, 640 x 400, also in server.mjs), what it does is act[id] in app.js
// key = the name of its key in hotkeys.js. The key works here too
import { keyOf, caps } from './hotkeys.js'; import { nameOf } from './tips.js'; import { PHONE } from './phone.js';
export const CARDS = [
  { id: 'mission', name: 'Watch a full mission', text: 'From the countdown to both catches.', key: 'Fly the full mission' },
  { id: 'booster', name: 'Catch a booster', text: 'Land it between the arms of the tower.', key: 'Booster catch' },
  { id: 'hand', name: 'Fly it yourself', text: 'Launch it and steer it to orbit.', key: 'Fly it yourself' },
  { id: 'xray', name: 'Look inside', text: 'See the tanks fill through the hull.', key: 'See-through hull' },
  { id: 'orbit', name: 'Explore orbit', text: 'Circle the Earth, then set off for the Moon or Mars.' },
];
export const PLACES = ['hangar', 'roll', 'reentry', 'mars'];      // scenes in the line below; their names come from the buttons under Scenes
const KEY = 'starshipWelcome', CSS = `#hello{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;box-sizing:border-box;margin:0;border:0;padding:clamp(16px,4vh,48px) clamp(20px,4vw,64px);background:#05070bb8;color:#fff;overflow:auto;scrollbar-width:thin;scrollbar-color:#ffffff50 #0000;outline:none;opacity:0;transition:opacity .4s} #hello[open]{display:grid} #hello.on{opacity:1} #hello::backdrop{background:none}
#hello>div{margin:auto;width:min(1320px,100%,calc((100vh - 250px)*2.35));min-width:min(100%,560px)} #hello h1{font-size:clamp(26px,4vh,38px);line-height:1.2} #hello h1+p{margin:4px 0 clamp(12px,2.6vh,26px);font-size:18px;color:#ffffffc8}
#helloC{display:grid;grid-template-columns:2fr 1fr 1fr;gap:12px} #helloC button{position:relative;overflow:hidden;aspect-ratio:16/10;background:#141a24;text-shadow:0 1px 5px #000c;transition:transform .45s var(--spring)} #helloC button:first-child{grid-row:span 2;aspect-ratio:auto} #hello.on #helloC button{animation:rise .75s var(--spring) backwards;animation-delay:calc(var(--i)*45ms)}
#helloC img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:scale .8s var(--soft)} #helloC button::after{content:"";position:absolute;inset:0;background:linear-gradient(#0000 40%,#05070be0)} #helloC button:hover{transform:translateY(-4px)} #helloC button:hover img{scale:1.05} #helloC span.t{position:absolute;z-index:1;left:16px;right:16px;bottom:12px;line-height:1.3;font-size:14px;color:#ffffffd8} #helloC b{display:block;font-weight:400;font-size:20px;color:#fff} #helloC button:first-child b{font-size:30px} #helloC button:first-child .t{font-size:17px;left:24px;bottom:20px} #helloC .caps{position:absolute;z-index:1;right:10px;top:10px;font-size:15px;text-shadow:none}
#helloF{display:flex;flex-wrap:wrap;align-items:center;gap:10px 24px;margin-top:clamp(12px,2.4vh,24px)} #helloF>span{color:#ffffffa8} #helloF button{padding:6px 0;border-bottom:2px solid #ffffff50} #helloF button:hover{border-color:#fff} #helloF .end{display:flex;align-items:center;gap:24px;margin-left:auto} #helloF #helloT{display:flex;align-items:center;gap:10px;border:0} #helloF .main{padding:10px 20px;border:0}
@media (max-width:760px){#hello>div{width:100%;min-width:0} #helloC{grid-template-columns:1fr 1fr} #helloC button:first-child{grid-column:1/-1;grid-row:auto;aspect-ratio:16/9} #helloC b{font-size:17px} #helloC button:not(:first-child) .t{left:10px;right:10px;bottom:8px;font-size:13px} #helloF .end{margin-left:0;flex-wrap:wrap}} @media (max-width:760px),(pointer:coarse){#helloC .caps,#helloC+* .caps{display:none}}`;
export function createWelcome({ tips, act }) {
  const el = (t, o = {}, ...kids) => { const e = Object.assign(document.createElement(t), o); e.append(...kids); return e; }, capBox = k => el('span', { className: 'caps' }, ...caps(k));
  let box = null, sw = null, shut = 0, open = false;
  const close = then => { if (!open) return; open = false; box.classList.remove('on'); box.inert = true; tips.start(); try { localStorage[KEY] = '1'; } catch {} clearTimeout(shut); shut = setTimeout(() => { box.close(); box.inert = false; document.activeElement?.blur?.(); }, 400); then?.(); };
  const build = () => {      // made when it is first needed, with its pictures
    document.head.append(el('style', { textContent: CSS })); const pick = (b, f) => { b.onclick = () => close(f); return b; };
    const cards = CARDS.map((c, i) => { const b = pick(el('button', {}, el('img', { src: 'welcome/' + c.id + '.jpg', alt: '' }), el('span', { className: 't' }, el('b', { textContent: c.name }), c.text)), act[c.id]); if (c.key && keyOf(c.key)) b.append(capBox(keyOf(c.key))); b.style.setProperty('--i', i); return b; });
    sw = el('button', { id: 'helloT' }, 'Tips while you explore', el('i', { className: 'sw' })); sw.onclick = () => { tips.on = !tips.on; sw.setAttribute('aria-pressed', tips.on); };
    box = el('dialog', { id: 'hello', tabIndex: -1 }, el('div', {}, el('h1', { textContent: 'Starship Simulator', id: 'helloH' }), el('p', { textContent: 'Where do you want to start?' }), el('div', { id: 'helloC' }, ...cards),
      el('div', { id: 'helloF' }, el('span', { textContent: 'Or go to' }), ...PLACES.map(s => [s, nameOf(`[data-s=${s}]`)]).filter(p => p[1]).map(([s, n]) => pick(el('button', { textContent: n }), () => act.scene(s))), pick(el('button', { textContent: PHONE ? 'Help' : 'All keys' }), act.keys), el('div', { className: 'end' }, sw, pick(el('button', { className: 'main', textContent: 'Just look around' }))))));
    box.setAttribute('aria-labelledby', 'helloH'); box.addEventListener('cancel', e => { e.preventDefault(); close(); }); box.addEventListener('click', e => { if (e.target === box) close(); }); document.body.append(box);
  };
  // no key gets through to the simulator behind it. The keys on the pictures start what they say; Enter on a button that was reached with Tab presses that button
  addEventListener('keydown', e => { if (!open) return; e.stopImmediatePropagation(); if (e.key === 'Escape') { e.preventDefault(); close(); return; } if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('button') && (e.key === 'Enter' || e.key === ' ')) return; const k = ((e.shiftKey ? 'Shift+' : '') + e.key).toLowerCase(), c = CARDS.find(c => c.key && keyOf(c.key).toLowerCase() === k); if (c) { e.preventDefault(); close(act[c.id]); } }, true);
  const api = { get open() { return open; }, show() { if (open) return; if (!box) build(); clearTimeout(shut); open = true; box.inert = false; sw.setAttribute('aria-pressed', tips.on); if (!box.open) box.showModal(); box.focus(); /* not the first picture: Enter has a meaning of its own here */ void box.offsetWidth; box.classList.add('on'); }, close };
  // the first visit: as soon as the loading picture is gone
  let been = false; try { been = !!localStorage[KEY]; } catch { been = true; } if (!been) { const t = setInterval(() => { const b = document.getElementById('boot'); if (b && !b.className) return; clearInterval(t); api.show(); }, 100); }
  return api;
}
