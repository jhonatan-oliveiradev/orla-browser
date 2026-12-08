const KEY = 'orla.pomodoro.v1';
const TIMES = { focus: 25 * 60_000, rest: 5 * 60_000 };

export function resetTimer(mode) {
  mode = mode === 'rest' ? 'rest' : 'focus';
  return { mode, remaining: TIMES[mode], deadline: 0 };
}

export function timerState(value, now) {
  if (!value || !Object.hasOwn(TIMES, value.mode)) return resetTimer('focus');
  const { mode, remaining, deadline } = value;
  const max = TIMES[mode];
  if (!Number.isFinite(remaining) || remaining < 0 || remaining > max ||
      !Number.isFinite(deadline) || deadline < 0 || deadline > now + max) return resetTimer(mode);
  if (deadline > 0) return deadline <= now ? { mode, remaining: 0, deadline: 0 } : { mode, remaining, deadline };
  return { mode, remaining, deadline: 0 };
}

export function secondsLeft(timer, now) {
  return Math.ceil(Math.max(0, timer.deadline ? timer.deadline - now : timer.remaining) / 1000);
}

export function startTimer(timer, now) {
  const state = timerState(timer, now);
  if (state.deadline) return state;
  const next = state.remaining ? state : resetTimer(state.mode === 'focus' ? 'rest' : 'focus');
  return { ...next, deadline: now + next.remaining };
}

export function pauseTimer(timer, now) {
  const state = timerState(timer, now);
  return state.deadline ? { ...state, remaining: state.deadline - now, deadline: 0 } : state;
}

export function initPomodoro(card) {
  const byId = id => card.querySelector('#' + id);
  const time = byId('pomodoro-time');
  const status = byId('pomodoro-status');
  const toggle = byId('pomodoro-toggle');
  const modes = [...card.querySelectorAll('[data-pomodoro-mode]')];
  let state = resetTimer('focus');
  let interval;
  let visible = false;
  try { state = timerState(JSON.parse(localStorage.getItem(KEY)), Date.now()); } catch { /* Optional storage. */ }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* The current timer still works. */ }
  }

  function draw() {
    const now = Date.now();
    const next = timerState(state, now);
    if (state.deadline !== next.deadline) {
      state = next;
      save();
      if (!state.deadline) clearInterval(interval);
    }
    const seconds = secondsLeft(state, now);
    const formatted = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
    if (time.textContent !== formatted) time.textContent = formatted;
    const label = state.deadline ? 'Pausar' : seconds === 0 ? (state.mode === 'focus' ? 'Iniciar pausa' : 'Iniciar foco') : secondsLeft(resetTimer(state.mode), now) === seconds ? 'Iniciar' : 'Continuar';
    if (toggle.textContent !== label) toggle.textContent = label;
    for (const button of modes) button.setAttribute('aria-pressed', String(button.dataset.pomodoroMode === state.mode));
    const message = seconds === 0 ? (state.mode === 'focus' ? 'Foco concluído. Hora da pausa.' : 'Pausa concluída.') : '';
    if (status.textContent !== message) status.textContent = message;
  }

  function show(next) {
    visible = next;
    clearInterval(interval);
    if (!visible || document.hidden) return;
    draw();
    if (state.deadline) interval = setInterval(draw, 250);
  }

  for (const button of modes) button.addEventListener('click', () => {
    if (button.dataset.pomodoroMode === state.mode) return;
    state = resetTimer(button.dataset.pomodoroMode);
    save();
    show(visible);
  });
  toggle.addEventListener('click', () => {
    const now = Date.now();
    state = timerState(state, now);
    state = state.deadline ? pauseTimer(state, now) : startTimer(state, now);
    save();
    show(visible);
  });
  byId('pomodoro-reset').addEventListener('click', () => {
    state = resetTimer(state.mode);
    save();
    show(visible);
  });
  document.addEventListener('visibilitychange', () => show(visible));
  draw();
  return show;
}
