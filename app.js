// Pomoduo - Minimal Pomodoro Timer
// Frontend-only; stores preferences + stats in localStorage

const el = id => document.getElementById(id);

const progress = el('progress');
const timeEl = el('time');
const modeLabel = el('modeLabel');
const statusEl = el('status');
const todayCountEl = el('todayCount');
const cycleEl = el('cycle');

const startBtn = el('start');
const pauseBtn = el('pause');
const resetBtn = el('reset');
const applyBtn = el('apply');

const darkToggle = el('darkToggle');

// inputs
const focusMin = el('focusMin');
const shortMin = el('shortMin');
const longMin = el('longMin');
const longEvery = el('longEvery');
const soundSel = el('sound');

// ring circumference (2πr) r=54
const CIRC = 2 * Math.PI * 54;
progress.style.strokeDasharray = CIRC;

let timerId = null;
let remaining = 25 * 60;
let total = remaining;
let isRunning = false;
let mode = 'focus'; // 'focus' | 'short' | 'long'
let cycle = 1; // 1..longEvery
let startedAt = null;

function loadPrefs(){
  const p = JSON.parse(localStorage.getItem('pomoduo:prefs') || '{}');
  focusMin.value = p.focus || 25;
  shortMin.value = p.short || 5;
  longMin.value = p.long || 15;
  longEvery.value = p.every || 4;
  soundSel.value = p.sound || 'chime';

  const dark = JSON.parse(localStorage.getItem('pomoduo:dark') || 'false');
  document.body.classList.toggle('dark', dark);
  darkToggle.checked = dark;

  updateDisplay();
  updateStats();
  setMode('focus');
}

function savePrefs(){
  const p = {
    focus: clampInt(focusMin.value, 1, 60),
    short: clampInt(shortMin.value, 1, 30),
    long: clampInt(longMin.value, 5, 60),
    every: clampInt(longEvery.value, 2, 12),
    sound: soundSel.value
  };
  focusMin.value = p.focus;
  shortMin.value = p.short;
  longMin.value = p.long;
  longEvery.value = p.every;
  localStorage.setItem('pomoduo:prefs', JSON.stringify(p));
  if (mode === 'focus') setSeconds(p.focus * 60);
  else if (mode === 'short') setSeconds(p.short * 60);
  else setSeconds(p.long * 60);
  updateDisplay();
}

function clampInt(v, lo, hi){
  const n = Math.round(Number(v)||0);
  return Math.min(hi, Math.max(lo, n));
}

function setSeconds(s){
  remaining = s;
  total = s;
  renderTime();
  renderProgress();
}

function setMode(next){
  mode = next;
  const p = getPrefs();
  if (mode === 'focus') setSeconds(p.focus * 60);
  if (mode === 'short') setSeconds(p.short * 60);
  if (mode === 'long') setSeconds(p.long * 60);
  modeLabel.textContent = mode === 'focus' ? 'Focus' : (mode === 'short' ? 'Short Break' : 'Long Break');
  statusEl.textContent = 'Ready';
}

function renderTime(){
  const m = Math.floor(remaining / 60);
  const s = remaining % 60;
  timeEl.textContent = `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
}

function renderProgress(){
  const frac = 1 - (remaining / total);
  progress.style.strokeDashoffset = frac * CIRC;
}

function tick(){
  if (remaining > 0){
    remaining--;
    renderTime();
    renderProgress();
  } else {
    finishInterval();
  }
}

function start(){
  if (isRunning) return;
  isRunning = true;
  statusEl.textContent = 'Running';
  startedAt = Date.now();
  timerId = setInterval(tick, 1000);
}

function pause(){
  if (!isRunning) return;
  isRunning = false;
  statusEl.textContent = 'Paused';
  clearInterval(timerId);
  timerId = null;
}

function reset(){
  pause();
  const p = getPrefs();
  if (mode === 'focus') setSeconds(p.focus * 60);
  if (mode === 'short') setSeconds(p.short * 60);
  if (mode === 'long') setSeconds(p.long * 60);
  statusEl.textContent = 'Ready';
}

function finishInterval(){
  pause();
  playSound(soundSel.value);
  statusEl.textContent = 'Done';
  // increment stats if focus interval completed
  if (mode === 'focus'){
    incTodayFocus();
    // progress cycle count
    const every = getPrefs().every;
    if (cycle < every){
      cycle++;
      setMode('short');
    } else {
      cycle = 1;
      setMode('long');
    }
  } else {
    setMode('focus');
  }
  updateCycleLabel();
}

function updateCycleLabel(){
  const every = getPrefs().every;
  cycleEl.textContent = `${cycle} / ${every}`;
}

function getPrefs(){
  const p = JSON.parse(localStorage.getItem('pomoduo:prefs') || '{}');
  return {
    focus: p.focus || 25,
    short: p.short || 5,
    long: p.long || 15,
    every: p.every || 4,
    sound: p.sound || 'chime'
  };
}

function incTodayFocus(){
  const key = 'pomoduo:stats';
  const today = new Date().toISOString().slice(0,10);
  const s = JSON.parse(localStorage.getItem(key) || '{}');
  s[today] = (s[today] || 0) + 1;
  localStorage.setItem(key, JSON.stringify(s));
  updateStats();
}

function updateStats(){
  const key = 'pomoduo:stats';
  const today = new Date().toISOString().slice(0,10);
  const s = JSON.parse(localStorage.getItem(key) || '{}');
  todayCountEl.textContent = s[today] || 0;
  updateCycleLabel();
}

function playSound(kind){
  if (kind === 'mute') return;
  const id = kind === 'bell' ? 'bell' : 'chime';
  const a = document.getElementById(id);
  if (a) { a.currentTime = 0; a.play().catch(()=>{}); }
}

// Events
startBtn.addEventListener('click', start);
pauseBtn.addEventListener('click', pause);
resetBtn.addEventListener('click', reset);
applyBtn.addEventListener('click', ()=> { savePrefs(); statusEl.textContent = 'Settings applied'; });

darkToggle.addEventListener('change', (e)=>{
  document.body.classList.toggle('dark', e.target.checked);
  localStorage.setItem('pomoduo:dark', JSON.stringify(e.target.checked));
});

// Keyboard shortcuts
document.addEventListener('keydown', (e)=>{
  if (e.key.toLowerCase() === 's') start();
  if (e.key.toLowerCase() === 'p') pause();
  if (e.key.toLowerCase() === 'r') reset();
});

// Init
loadPrefs();
