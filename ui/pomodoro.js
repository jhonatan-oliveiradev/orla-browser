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

export function finishCycle(state, now, token = state.deadline) {
  if (!state.deadline || state.deadline !== token || now < state.deadline) return null;
  return { mode: state.mode, remaining: 0, deadline: 0 };
}

export function initPomodoro(card, { syncAlarm, onNotice }) {
  const byId = id => card.querySelector('#' + id);
  const time = byId('pomodoro-time');
  const status = byId('pomodoro-status');
  const toggle = byId('pomodoro-toggle');
  const modes = [...card.querySelectorAll('[data-pomodoro-mode]')];
  let state = resetTimer('focus');
  let pendingNotice = false;
  let interval;
  let timeout;
  let visible = false;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    state = timerState(saved, Date.now());
    pendingNotice = state.remaining === 0 && (saved?.pendingNotice === true || saved?.deadline > 0);
  } catch { /* Optional storage. */ }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ ...state, pendingNotice })); } catch { /* The current timer still works. */ }
  }

  function draw() {
    const now = Date.now();
    const complete = finishCycle(state, now);
    if (complete) {
      state = complete;
      pendingNotice = !visible || document.hidden;
      clearInterval(interval);
      save();
    }
    const seconds = secondsLeft(state, now);
    const formatted = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
    if (time.textContent !== formatted) time.textContent = formatted;
    const label = state.deadline ? 'Pausar' : seconds === 0 ? (state.mode === 'focus' ? 'Iniciar pausa' : 'Iniciar foco') : secondsLeft(resetTimer(state.mode), now) === seconds ? 'Iniciar' : 'Continuar';
    if (toggle.textContent !== label) toggle.textContent = label;
    for (const button of modes) button.setAttribute('aria-pressed', String(button.dataset.pomodoroMode === state.mode));
    const message = seconds === 0 ? (state.mode === 'focus' ? 'Foco concluído. Hora da pausa.' : 'Pausa concluída.') : '';
    if (status.textContent !== message) status.textContent = message;
    card.toggleAttribute('data-complete', seconds === 0);
    onNotice(pendingNotice && !visible ? message : '');
  }

  function waitForCompletion() {
    clearTimeout(timeout);
    if (!state.deadline) return;
    timeout = setTimeout(() => {
      draw();
      if (state.deadline) waitForCompletion();
    }, Math.max(1, state.deadline - Date.now()));
  }

  function arm() {
    const deadline = state.deadline || null;
    const delay = deadline ? Math.max(0, Math.min(TIMES[state.mode], deadline - Date.now())) : null;
    syncAlarm(deadline, delay);
    waitForCompletion();
  }

  function show(next) {
    visible = next;
    clearInterval(interval);
    if (visible && !document.hidden && pendingNotice) {
      pendingNotice = false;
      save();
    }
    draw();
    if (visible && !document.hidden && state.deadline) interval = setInterval(draw, 250);
  }

  function commit(next) {
    state = next;
    pendingNotice = false;
    save();
    arm();
    show(visible);
  }

  for (const button of modes) button.addEventListener('click', () => {
    if (button.dataset.pomodoroMode !== state.mode) commit(resetTimer(button.dataset.pomodoroMode));
  });
  toggle.addEventListener('click', () => {
    const now = Date.now();
    commit(state.deadline && state.deadline > now ? pauseTimer(state, now) : startTimer(state, now));
  });
  byId('pomodoro-reset').addEventListener('click', () => commit(resetTimer(state.mode)));
  document.addEventListener('visibilitychange', () => show(visible));
  arm();
  draw();
  return {
    show,
    completed(token) {
      if (token !== state.deadline) return;
      draw();
    },
    acknowledge() {
      pendingNotice = false;
      save();
      draw();
    },
  };
}
