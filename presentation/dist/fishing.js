const game = document.querySelector('#fishing-break');
const action = document.querySelector('#fishing-action');
const fishingStatus = document.querySelector('#fishing-status');
const windowMs = 2000;
let state = 'idle';
let timer;
let biteDeadline;

function setState(nextState, label, message) {
  clearTimeout(timer);
  state = nextState;
  game.dataset.state = nextState;
  action.textContent = label;
  fishingStatus.textContent = message;
}

action.addEventListener('click', () => {
  if (state === 'waiting') {
    setState('idle', 'Cast again', 'Too early. Wait for the bite.');
    return;
  }
  if (state === 'bite') {
    const caught = performance.now() < biteDeadline;
    setState('idle', 'Cast again', caught ? 'You caught a fish.' : 'The fish got away.');
    return;
  }
  setState('waiting', 'Reel in', 'Waiting for a bite…');
  timer = setTimeout(() => {
    biteDeadline = performance.now() + windowMs;
    setState('bite', 'Reel in', 'Bite! Reel in now.');
    timer = setTimeout(() => setState('idle', 'Cast again', 'The fish got away.'), windowMs);
  }, 900 + Math.random() * 1800);
});

for (const panel of [game, game.parentElement]) {
  panel.addEventListener('toggle', () => {
    if (!panel.open) setState('idle', 'Cast', '');
  });
}

game.hidden = false;
