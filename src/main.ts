import './style.css';
import { createWorld } from './world';
import { createInterface } from './interface';
import { generateProblem, checkAnswer } from './math';
import { editAnswer } from './answer';
import { enterAction } from './keyboard';
import {
  REGIONS,
  loadProgress,
  saveProgress,
  totalSolved,
  unlockedRegion,
  completeChallenge,
  activeSolved,
  startReplay,
} from './progress';
import type { GameWorld, InterfaceState, MathProblem, Screen } from './types';

const app = document.querySelector<HTMLElement>('#app')!;
app.innerHTML = `
  <main id="world" aria-label="Blockmatte spelvärld" tabindex="0"></main>
  <form id="answer-form" class="sr-only">
    <label for="answer">Ditt svar</label>
    <p id="problem-description"></p>
    <input id="answer" name="answer" type="text" inputmode="decimal"
      autocomplete="off" enterkeyhint="done" maxlength="24"
      aria-describedby="problem-description" disabled />
  </form>
`;

const container = document.querySelector<HTMLElement>('#world')!;
const answer = document.querySelector<HTMLInputElement>('#answer')!;
const form = document.querySelector<HTMLFormElement>('#answer-form')!;
const progress = loadProgress();
const state: InterfaceState = {
  progress,
  touch: navigator.maxTouchPoints > 0 || matchMedia('(any-pointer: coarse)').matches,
  roundSolved: progress.replays[progress.region]?.solved ?? null,
  screen: 'play',
  problem: null,
  answer: '',
  feedback: 'none',
  hint: false,
  practice: false,
  toast: '',
  error: '',
};
answer.readOnly = state.touch;
answer.inputMode = state.touch ? 'none' : 'decimal';
let world: GameWorld | undefined;
let activeChallenge: string | null = null;
let pendingCelebration = false;
let practiceSeed = Date.now() >>> 0;
let toastTimer = 0;
let audio: AudioContext | undefined;

const ui = createInterface(container, {
  onAction: handleAction,
  onMove: (x, z) => world?.setInput(x, z),
  onInvalidate: () => world?.requestRender(),
});

function refresh() {
  container.dataset.screen = state.screen;
  state.roundSolved = progress.replays[progress.region]?.solved ?? null;
  const canAnswer = state.screen === 'problem' && state.feedback !== 'correct';
  answer.disabled = !canAnswer;
  answer.setAttribute('aria-invalid', String(state.feedback === 'wrong'));
  ui.setState(state);
}

function showScreen(screen: Screen) {
  state.screen = screen;
  world?.setPaused(screen !== 'play');
  if (screen !== 'problem') answer.blur();
  refresh();
}

function returnToWorld() {
  state.problem = null;
  activeChallenge = null;
  answer.blur();
  if (pendingCelebration) {
    pendingCelebration = false;
    showScreen('celebration');
  } else {
    showScreen('play');
    container.focus({ preventScroll: true });
  }
}

function toast(message: string) {
  state.toast = message;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    state.toast = '';
    refresh();
  }, 4500);
  refresh();
}

function persist() {
  if (!saveProgress(progress)) {
    toast('Det går inte att spara i den här webbläsaren. Du kan fortsätta spela.');
  }
}

function playTone(success: boolean) {
  if (!progress.sound) return;
  try {
    audio ??= new AudioContext();
    void audio.resume();
    const notes = success ? [523.25, 659.25, 783.99] : [392];
    notes.forEach((frequency, index) => {
      const oscillator = audio!.createOscillator();
      const gain = audio!.createGain();
      const start = audio!.currentTime + index * 0.09;
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.08, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
      oscillator.connect(gain);
      gain.connect(audio!.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.31);
      oscillator.onended = () => {
        oscillator.disconnect();
        gain.disconnect();
      };
    });
  } catch {
    toast('Ljud kunde inte startas. Du kan fortsätta spela utan ljud.');
  }
}

function openProblem(problem: MathProblem, id: string | null) {
  activeChallenge = id;
  state.problem = problem;
  state.practice = id === null;
  state.answer = '';
  state.feedback = 'none';
  state.hint = false;
  answer.value = '';
  document.querySelector('#problem-description')!.textContent =
    `${problem.title}. ${problem.prompt}`;
  showScreen('problem');
  if (!state.touch) answer.focus({ preventScroll: true });
}

function submitAnswer() {
  if (state.screen !== 'problem' || !state.problem || state.feedback === 'correct') return;
  state.answer = answer.value;
  if (!checkAnswer(state.answer, state.problem.answer)) {
    state.feedback = 'wrong';
    refresh();
    if (!state.touch) {
      answer.focus({ preventScroll: true });
      answer.select();
    }
    playTone(false);
    return;
  }

  state.feedback = 'correct';
  answer.blur();
  playTone(true);
  if (activeChallenge !== null) {
    const result = completeChallenge(progress, activeChallenge);
    pendingCelebration = result.levelUp;
    world?.setSolved(activeSolved(progress));
    if (progress.replays[progress.region] && activeSolved(progress).length === 6) {
      toast('Alla sex klara igen! Starta en ny träningsrunda från kartan när du vill.');
    }
    persist();
  }
  refresh();
}

function travel(index: number) {
  if (!Number.isInteger(index) || index < 0 || index > unlockedRegion(progress)) return;
  progress.region = index;
  activeChallenge = null;
  state.problem = null;
  pendingCelebration = false;
  world?.setRegion(index);
  world?.setAvatar(progress.skin);
  world?.setSolved(activeSolved(progress));
  showScreen('play');
  container.focus({ preventScroll: true });
  persist();
  toast(`Välkommen till ${REGIONS[index].name}!`);
}

function onApproach(id: string) {
  if (state.screen !== 'play') return;
  if (id === 'portal') {
    if (activeSolved(progress).length !== 6) return;
    if (progress.region < REGIONS.length - 1) travel(progress.region + 1);
    else showScreen('celebration');
  } else if (!activeSolved(progress).includes(id)) {
    const seed = progress.replays[progress.region]?.seed ?? progress.seed;
    openProblem(generateProblem(progress.region, Number(id.split('-')[1]), seed), id);
  }
}

function handleAction(action: string) {
  if (action.startsWith('key:')) {
    if (state.screen !== 'problem' || state.feedback === 'correct') return;
    const key = action.slice(4);
    const previous = state.feedback === 'wrong' && (/^\d$/.test(key) || key === 'decimal') ? '' : state.answer;
    state.answer = editAnswer(previous, key);
    answer.value = state.answer;
    state.feedback = 'none';
    refresh();
    return;
  }
  if (action.startsWith('region:')) {
    travel(Number(action.slice(7)));
    return;
  }
  if (action.startsWith('skin:')) {
    const skin = action.slice(5);
    const index = REGIONS.findIndex(region => region.skin === skin);
    if (index >= 0 && index <= unlockedRegion(progress)) {
      progress.skin = skin;
      world?.setAvatar(skin);
      persist();
      refresh();
    }
    return;
  }
  switch (action) {
    case 'replay':
      if (startReplay(progress)) {
        travel(progress.region);
        toast('Ny träningsrunda! Sex nya textproblem väntar. Dina upplåsta områden och kläder finns kvar.');
      }
      break;
    case 'map':
    case 'wardrobe':
    case 'help':
      showScreen(action);
      break;
    case 'sound':
      progress.sound = !progress.sound;
      persist();
      refresh();
      if (progress.sound) playTone(true);
      break;
    case 'practice':
      practiceSeed++;
      openProblem(generateProblem(progress.region, practiceSeed % 6, practiceSeed), null);
      break;
    case 'close':
    case 'continue':
      returnToWorld();
      break;
    case 'submit':
      submitAnswer();
      break;
    case 'hint':
      state.hint = !state.hint;
      refresh();
      break;
    case 'answer':
      if (!state.touch && !answer.disabled) answer.focus({ preventScroll: true });
      break;
    case 'jump':
      if (state.screen === 'play') world?.jump();
      break;
    case 'next':
      if (totalSolved(progress) === 48) returnToWorld();
      else travel(Math.min(REGIONS.length - 1, progress.region + 1));
      break;
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  submitAnswer();
});
answer.addEventListener('input', () => {
  state.answer = answer.value;
  if (state.feedback === 'wrong') state.feedback = 'none';
  refresh();
});

function onKeyDown(event: KeyboardEvent) {
  if (state.touch && state.screen === 'problem' && state.feedback !== 'correct' &&
      !event.ctrlKey && !event.metaKey && !event.altKey) {
    const key = /^\d$/.test(event.key) ? event.key :
      event.key === ',' || event.key === '.' ? 'decimal' :
      event.key === 'Backspace' ? 'backspace' : event.key === 'Delete' ? 'clear' : null;
    if (key !== null) {
      event.preventDefault();
      handleAction(`key:${key}`);
      return;
    }
    if (event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      submitAnswer();
      return;
    }
  }
  if (event.key === 'Escape' && state.screen !== 'play' && state.screen !== 'error') {
    event.preventDefault();
    returnToWorld();
  } else if (event.key === 'Enter') {
    const action = enterAction(state.screen, state.feedback, event.target instanceof HTMLButtonElement);
    if (action) {
      event.preventDefault();
      if (!event.repeat) handleAction(action);
    }
  }
}
window.addEventListener('keydown', onKeyDown);

try {
  world = createWorld(container, {
    onInteract: onApproach,
    onRender: renderer => ui.render(renderer),
    onSecret: message => { toast(message); playTone(true); },
  });
  if (progress.region !== 0) world.setRegion(progress.region);
  world.setAvatar(progress.skin);
  world.setSolved(activeSolved(progress));
  refresh();
} catch (error) {
  ui.dispose();
  container.textContent = '';
  const message = document.createElement('p');
  message.className = 'webgl-error';
  message.setAttribute('role', 'alert');
  message.textContent = 'Spelet behöver WebGL 2. Aktivera maskinvaruacceleration eller prova en uppdaterad webbläsare. Dina sparade framsteg finns kvar.';
  container.append(message);
  console.error('Unable to initialize WebGL game', error);
}

window.addEventListener('pagehide', persist);
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    clearTimeout(toastTimer);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('pagehide', persist);
    world?.dispose();
    ui.dispose();
    void audio?.close();
  });
}
