const stage = document.querySelector('.slide-stage');
const slides = [...stage.querySelectorAll('[data-slide]')];
const controls = document.querySelector('.slide-arrows');
const previous = document.querySelector('#previous-slide');
const next = document.querySelector('#next-slide');
const contents = document.querySelector('#slide-contents');
const count = document.querySelector('#slide-count');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let active = -1;
let transition;

function indexFromHash() {
  const id = location.hash.slice(1);
  const index = slides.findIndex((slide) => slide.id === id);
  return index === -1 ? 0 : index;
}

function showSlide(index, { push = false } = {}) {
  if (index < 0 || index >= slides.length || index === active) return;
  transition?.cancel();
  const outgoing = slides[active];
  const incoming = slides[index];
  const moveFocus = outgoing?.contains(document.activeElement);
  const direction = index > active ? 1 : -1;
  const animate = outgoing && !reducedMotion.matches && typeof incoming.animate === 'function';

  slides.forEach((slide) => {
    slide.hidden = slide !== incoming;
    slide.inert = slide !== incoming;
    slide.classList.remove('outgoing-slide');
  });
  if (animate) {
    outgoing.hidden = false;
    outgoing.classList.add('outgoing-slide');
    outgoing.animate([
      { transform: 'translateX(0)', opacity: 1 },
      { transform: `translateX(${-direction * 100}%)`, opacity: 0 },
    ], { duration: 240, easing: 'ease-out' });
    transition = incoming.animate([
      { transform: `translateX(${direction * 100}%)`, opacity: 0.5 },
      { transform: 'translateX(0)', opacity: 1 },
    ], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' });
    transition.finished.then(() => {
      outgoing.hidden = true;
      outgoing.classList.remove('outgoing-slide');
    }).catch(() => {});
  }

  active = index;
  previous.disabled = index === 0;
  next.disabled = index === slides.length - 1;
  contents.value = String(index);
  count.textContent = `${index + 1} / ${slides.length}`;
  if (push) history.pushState(null, '', `#${incoming.id}`);
  if (moveFocus) stage.focus({ preventScroll: true });
  stage.scrollTop = 0;
}

for (const [index, slide] of slides.entries()) {
  contents.add(new Option(slide.dataset.slide, String(index)));
}
showSlide(indexFromHash());
controls.hidden = false;
contents.closest('.slide-jump').hidden = false;
document.body.classList.add('presentation-mode');

const navigate = (index) => showSlide(index, { push: true });
previous.addEventListener('click', () => navigate(active - 1));
next.addEventListener('click', () => navigate(active + 1));
contents.addEventListener('change', () => navigate(Number(contents.value)));
window.addEventListener('hashchange', () => showSlide(indexFromHash()));
window.addEventListener('popstate', () => showSlide(indexFromHash()));
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const index = slides.findIndex((slide) => `#${slide.id}` === link.hash);
  if (index === -1) return;
  event.preventDefault();
  navigate(index);
});
document.addEventListener('keydown', (event) => {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      event.target.closest('input, select, textarea, [contenteditable]')) return;
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  navigate(active + (event.key === 'ArrowRight' ? 1 : -1));
});
