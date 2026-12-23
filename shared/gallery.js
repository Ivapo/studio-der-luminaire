import { PROJECTS } from './projects.js';
const dlg = document.createElement('dialog');
dlg.className = 'gallery';
document.body.append(dlg);
let restoreScroll = '';
export function openProject(key) {
  const p = PROJECTS[key];
  dlg.setAttribute('aria-label', p.title);
  dlg.innerHTML = `<div class="gallery-head"><h2>${p.title}</h2><button type="button" class="gallery-close">Close</button></div>
    <p>${p.text}</p><div class="gallery-images">${p.images.map(([f, alt]) => `<img src="../img/${f}.webp" alt="${alt}">`).join('')}</div>`;
  dlg.querySelector('button').onclick = () => dlg.close();
  restoreScroll = document.documentElement.style.overflow;
  document.documentElement.style.overflow = 'hidden';
  dlg.showModal(); dlg.scrollTop = 0;
}
dlg.addEventListener('close', () => { document.documentElement.style.overflow = restoreScroll; });
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-project]');
  if (b) openProject(b.dataset.project);
});
