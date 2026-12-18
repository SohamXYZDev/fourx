import { TYPES, TYPE_COLORS, getEffectiveness } from '../data/type-chart.js';
import { generateQuestion } from './quiz-engine.js';

const STORAGE_KEY = 'poketype_quiz_stats_v1';
const SOUND_KEY = 'poketype_sound_v1';
const ROUND_SIZE = 10;

const state = {
  mode: 'all',
  currentQuestion: null,
  answered: false,
  loading: false,
  requestSeq: 0,
  streak: 0,
  xp: 0,
  solved: 0,
  correct: 0,
  roundCount: 0,
  roundCorrect: 0,
  roundXp: 0,
  roundBestStreak: 0,
  soundEnabled: true,
  chartBuilt: false,
};

const els = {
  modeTabs: Array.from(document.querySelectorAll('.mode-tab')),
  soundToggleBtn: document.getElementById('sound-toggle-btn'),
  statStreak: document.getElementById('stat-streak'),
  statXp: document.getElementById('stat-xp'),
  statAccuracy: document.getElementById('stat-accuracy'),
  statSolved: document.getElementById('stat-solved'),
  resetStatsBtn: document.getElementById('reset-stats-btn'),
  quizCard: document.getElementById('quiz-card'),
  quizBody: document.getElementById('quiz-body'),
  roundCompleteCard: document.getElementById('round-complete-card'),
  roundSummaryAccuracy: document.getElementById('round-summary-accuracy'),
  roundSummaryXp: document.getElementById('round-summary-xp'),
  roundSummaryStreak: document.getElementById('round-summary-streak'),
  startNextRoundBtn: document.getElementById('start-next-round-btn'),
  progressTrack: document.querySelector('.progress-track'),
  progressFill: document.getElementById('round-progress-fill'),
  progressLabel: document.getElementById('round-progress-label'),
  comboBadge: document.getElementById('combo-badge'),
  modeLabel: document.getElementById('question-mode-label'),
  subject: document.getElementById('question-subject'),
  prompt: document.getElementById('question-prompt'),
  optionsGrid: document.getElementById('options-grid'),
  feedbackBar: document.getElementById('feedback-bar'),
  feedbackIcon: document.getElementById('feedback-icon'),
  feedbackPill: document.getElementById('feedback-pill'),
  feedbackMultiplier: document.getElementById('feedback-multiplier'),
  feedbackXp: document.getElementById('feedback-xp'),
  feedbackExplanation: document.getElementById('feedback-explanation'),
  nextBtn: document.getElementById('next-question-btn'),
  openChartBtn: document.getElementById('open-chart-btn'),
  closeChartBtn: document.getElementById('close-chart-btn'),
  chartModal: document.getElementById('chart-modal'),
  chartTable: document.getElementById('type-chart-table'),
  chartReadout: document.getElementById('chart-hover-readout'),
};

/* Web Audio API Chimes */
let audioCtx = null;

function ensureAudioContext() {
  if (!state.soundEnabled) return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, startOffset, duration, type = 'sine', peakGain = 0.08) {
  const ctx = ensureAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function playCorrectChime() {
  playTone(523.25, 0, 0.14, 'sine', 0.08);
  playTone(659.25, 0.08, 0.2, 'sine', 0.09);
}

function playWrongTone() {
  playTone(220, 0, 0.14, 'triangle', 0.07);
  playTone(174.61, 0.09, 0.2, 'triangle', 0.07);
}

function playRoundCompleteArpeggio() {
  playTone(523.25, 0, 0.14, 'sine', 0.07);
  playTone(659.25, 0.09, 0.14, 'sine', 0.07);
  playTone(783.99, 0.18, 0.16, 'sine', 0.08);
  playTone(1046.5, 0.28, 0.28, 'sine', 0.09);
}

/* Persistence */
function loadStats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed.streak === 'number') state.streak = parsed.streak;
      if (typeof parsed.xp === 'number') state.xp = parsed.xp;
      if (typeof parsed.solved === 'number') state.solved = parsed.solved;
      if (typeof parsed.correct === 'number') state.correct = parsed.correct;
    }
    const soundRaw = localStorage.getItem(SOUND_KEY);
    if (soundRaw !== null) {
      state.soundEnabled = soundRaw === 'true';
    }
  } catch {
    // Ignore storage errors
  }
}

function saveStats() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        streak: state.streak,
        xp: state.xp,
        solved: state.solved,
        correct: state.correct,
      })
    );
  } catch {
    // Ignore storage errors
  }
}

function saveSoundPref() {
  try {
    localStorage.setItem(SOUND_KEY, String(state.soundEnabled));
  } catch {
    // Ignore storage errors
  }
}

function triggerPop(el) {
  if (!el) return;
  el.classList.remove('is-popping');
  void el.offsetWidth;
  el.classList.add('is-popping');
}

function renderSoundButton() {
  els.soundToggleBtn.textContent = state.soundEnabled ? 'Sound: On' : 'Sound: Off';
  els.soundToggleBtn.setAttribute('aria-pressed', state.soundEnabled ? 'true' : 'false');
}

function renderStats(popFields = {}) {
  const accuracy = state.solved > 0 ? Math.round((state.correct / state.solved) * 100) : 0;
  els.statStreak.textContent = String(state.streak);
  els.statXp.textContent = String(state.xp);
  els.statAccuracy.textContent = `${accuracy}%`;
  els.statSolved.textContent = String(state.solved);
  els.resetStatsBtn.hidden = state.solved === 0;

  if (popFields.streak) triggerPop(els.statStreak);
  if (popFields.xp) triggerPop(els.statXp);
  if (popFields.solved) triggerPop(els.statSolved);

  if (state.streak >= 2) {
    els.comboBadge.textContent = `${state.streak}x Combo`;
    els.comboBadge.hidden = false;
  } else {
    els.comboBadge.hidden = true;
  }
}

function renderRoundProgress() {
  const ratio = Math.min(state.roundCount / ROUND_SIZE, 1);
  els.progressFill.style.transform = `scaleX(${ratio})`;
  els.progressLabel.textContent = `${state.roundCount}/${ROUND_SIZE}`;
  if (els.progressTrack) {
    els.progressTrack.setAttribute('aria-valuenow', String(state.roundCount));
  }
}

function createTypeBadge(typeName, large = false) {
  const badge = document.createElement('span');
  badge.className = large ? 'type-badge type-badge--lg' : 'type-badge';
  badge.textContent = typeName;

  const colors = TYPE_COLORS[typeName];
  if (colors) {
    badge.style.backgroundColor = colors.bg;
    badge.style.color = colors.text;
    badge.style.borderColor = colors.border;
  }
  return badge;
}

function formatMultiplier(mult) {
  return `${mult}x`;
}

function createFeedbackSvg(isCorrect) {
  if (isCorrect) {
    return `<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><circle cx="9" cy="9" r="7.5" stroke="currentColor" stroke-width="1.5"/><path d="M5.75 9.25L7.85 11.35L12.25 6.75" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
  return `<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><circle cx="9" cy="9" r="7.5" stroke="currentColor" stroke-width="1.5"/><path d="M6.5 6.5L11.5 11.5M11.5 6.5L6.5 11.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>`;
}

function renderSubject(question) {
  els.subject.innerHTML = '';

  if (question.pokemon) {
    const { name, types, sprite } = question.pokemon;

    const artWrap = document.createElement('div');
    artWrap.className = 'pokemon-artwork-wrap';
    artWrap.id = 'pokemon-artwork-wrap';

    const img = document.createElement('img');
    img.className = 'pokemon-artwork';
    img.src = sprite;
    img.alt = name;
    img.loading = 'eager';
    img.width = 76;
    img.height = 76;
    img.addEventListener('error', () => {
      artWrap.innerHTML = '';
      const fallback = document.createElement('span');
      fallback.className = 'pokemon-fallback';
      fallback.textContent = name.slice(0, 3);
      artWrap.appendChild(fallback);
    });

    artWrap.appendChild(img);

    const info = document.createElement('div');
    info.className = 'subject-info';

    const nameEl = document.createElement('div');
    nameEl.className = 'pokemon-name';
    nameEl.textContent = name;

    const badgeRow = document.createElement('div');
    badgeRow.className = 'type-badge-row';
    for (const t of types) {
      badgeRow.appendChild(createTypeBadge(t));
    }

    info.appendChild(nameEl);
    info.appendChild(badgeRow);
    els.subject.appendChild(artWrap);
    els.subject.appendChild(info);
    return;
  }

  if (Array.isArray(question.targetTypes) && question.targetTypes.length > 0) {
    const badgeRow = document.createElement('div');
    badgeRow.className = 'type-badge-row';
    for (const t of question.targetTypes) {
      badgeRow.appendChild(createTypeBadge(t, true));
    }
    els.subject.appendChild(badgeRow);
  }
}

async function renderQuestion() {
  const seq = ++state.requestSeq;
  state.loading = true;
  state.answered = false;
  els.quizBody.hidden = false;
  els.roundCompleteCard.hidden = true;
  els.nextBtn.disabled = true;
  els.feedbackBar.hidden = true;
  els.quizCard.classList.remove('is-shaking');

  if (!state.currentQuestion) {
    els.modeLabel.textContent = 'Loading';
    els.prompt.textContent = 'Loading question...';
  }

  let q;
  try {
    q = await generateQuestion(state.mode);
  } catch {
    if (seq !== state.requestSeq) return;
    state.loading = false;
    els.modeLabel.textContent = 'Error';
    els.prompt.textContent = 'Could not load question. Try again.';
    els.optionsGrid.innerHTML = '';
    els.nextBtn.disabled = false;
    return;
  }

  if (seq !== state.requestSeq) return;
  state.loading = false;
  state.currentQuestion = q;
  els.nextBtn.disabled = false;

  els.modeLabel.textContent = q.modeLabel || 'Type matchup';
  els.prompt.textContent = q.prompt;
  renderSubject(q);

  els.optionsGrid.innerHTML = '';

  q.options.forEach((opt, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'option-btn';
    btn.dataset.index = String(idx);

    const left = document.createElement('span');
    left.className = 'option-left';

    const key = document.createElement('span');
    key.className = 'option-key';
    key.textContent = String(idx + 1);

    const textWrap = document.createElement('span');
    textWrap.className = 'option-text';

    const label = document.createElement('span');
    label.className = 'option-label';
    label.textContent = opt.label;
    textWrap.appendChild(label);

    if (opt.sublabel && opt.sublabel !== opt.label) {
      const sublabel = document.createElement('span');
      sublabel.className = 'option-sublabel';
      sublabel.textContent = opt.sublabel;
      textWrap.appendChild(sublabel);
    }

    left.appendChild(key);
    left.appendChild(textWrap);

    const mult = document.createElement('span');
    mult.className = 'option-multiplier';
    mult.textContent = formatMultiplier(opt.multiplier);
    mult.hidden = true;

    btn.appendChild(left);
    btn.appendChild(mult);

    btn.addEventListener('click', () => handleSelect(idx));
    els.optionsGrid.appendChild(btn);
  });
}

function handleSelect(selectedIdx) {
  if (state.loading || state.answered || !state.currentQuestion) return;
  state.answered = true;

  const q = state.currentQuestion;
  const chosen = q.options[selectedIdx];
  const isCorrect = Boolean(chosen && chosen.isCorrect);
  const correctOpt = q.options.find((o) => o.isCorrect) || chosen;

  state.solved += 1;
  state.roundCount += 1;

  let earnedXp = 0;
  if (isCorrect) {
    state.correct += 1;
    state.streak += 1;
    state.roundCorrect += 1;
    state.roundBestStreak = Math.max(state.roundBestStreak, state.streak);
    earnedXp = 10 + Math.min(state.streak - 1, 5) * 2;
    state.xp += earnedXp;
    state.roundXp += earnedXp;
    playCorrectChime();
  } else {
    state.streak = 0;
    playWrongTone();
  }

  saveStats();
  renderStats({
    streak: isCorrect,
    xp: isCorrect,
    solved: true,
  });
  renderRoundProgress();

  const artWrap = document.getElementById('pokemon-artwork-wrap');
  if (isCorrect && artWrap) {
    artWrap.classList.remove('is-celebrating');
    void artWrap.offsetWidth;
    artWrap.classList.add('is-celebrating');
  } else if (!isCorrect) {
    els.quizCard.classList.remove('is-shaking');
    void els.quizCard.offsetWidth;
    els.quizCard.classList.add('is-shaking');
  }

  const buttons = Array.from(els.optionsGrid.querySelectorAll('.option-btn'));
  buttons.forEach((btn, idx) => {
    btn.disabled = true;
    const opt = q.options[idx];
    const multEl = btn.querySelector('.option-multiplier');
    if (multEl) multEl.hidden = false;

    if (opt.isCorrect) {
      btn.classList.add('is-correct');
    } else if (idx === selectedIdx) {
      btn.classList.add('is-wrong');
    } else {
      btn.classList.add('is-dimmed');
    }
  });

  els.feedbackIcon.innerHTML = createFeedbackSvg(isCorrect);
  els.feedbackIcon.className = `feedback-icon ${isCorrect ? 'is-positive' : 'is-negative'}`;
  els.feedbackPill.textContent = isCorrect ? 'Correct' : 'Incorrect';
  els.feedbackPill.className = `feedback-pill ${isCorrect ? 'is-positive' : 'is-negative'}`;
  els.feedbackMultiplier.textContent = formatMultiplier(correctOpt.multiplier);
  if (earnedXp > 0) {
    els.feedbackXp.textContent = `+${earnedXp} XP`;
    els.feedbackXp.hidden = false;
  } else {
    els.feedbackXp.hidden = true;
  }
  els.feedbackExplanation.textContent = q.explanation;
  els.nextBtn.textContent = state.roundCount >= ROUND_SIZE ? 'View Summary' : 'Continue';
  els.feedbackBar.hidden = false;
}

function showRoundComplete() {
  els.quizBody.hidden = true;
  els.roundCompleteCard.hidden = false;

  const roundAcc = Math.round((state.roundCorrect / ROUND_SIZE) * 100);
  els.roundSummaryAccuracy.textContent = `${roundAcc}%`;
  els.roundSummaryXp.textContent = `+${state.roundXp}`;
  els.roundSummaryStreak.textContent = String(state.roundBestStreak);

  playRoundCompleteArpeggio();
}

function startNextRound() {
  state.roundCount = 0;
  state.roundCorrect = 0;
  state.roundXp = 0;
  state.roundBestStreak = 0;
  renderRoundProgress();
  renderQuestion();
}

function advanceAfterQuestion() {
  if (state.roundCount >= ROUND_SIZE) {
    showRoundComplete();
  } else {
    renderQuestion();
  }
}

function setMode(nextMode) {
  state.mode = nextMode;
  els.modeTabs.forEach((tab) => {
    const active = tab.dataset.mode === nextMode;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  renderQuestion();
}

function getEffectivenessDesc(multiplier) {
  if (multiplier === 2) return 'Super effective';
  if (multiplier === 0.5) return 'Not very effective';
  if (multiplier === 0) return 'No effect';
  return 'Normal damage';
}

function getCellClass(multiplier) {
  if (multiplier === 2) return 'cell-2x';
  if (multiplier === 0.5) return 'cell-half';
  if (multiplier === 0) return 'cell-0x';
  return 'cell-1x';
}

function buildTypeChart() {
  if (state.chartBuilt) return;
  state.chartBuilt = true;

  const thead = document.createElement('thead');
  const headRow = document.createElement('tr');

  const corner = document.createElement('th');
  corner.scope = 'col';
  corner.textContent = 'Atk / Def';
  headRow.appendChild(corner);

  TYPES.forEach((defType) => {
    const th = document.createElement('th');
    th.scope = 'col';
    th.title = defType;
    th.textContent = defType.slice(0, 3);
    headRow.appendChild(th);
  });
  thead.appendChild(headRow);

  const tbody = document.createElement('tbody');
  TYPES.forEach((atkType, rIdx) => {
    const tr = document.createElement('tr');
    const rowHeader = document.createElement('th');
    rowHeader.scope = 'row';
    rowHeader.textContent = atkType;
    tr.appendChild(rowHeader);

    TYPES.forEach((defType, cIdx) => {
      const { multiplier } = getEffectiveness(atkType, [defType]);
      const td = document.createElement('td');
      td.className = `chart-cell ${getCellClass(multiplier)}`;
      td.textContent = multiplier === 1 ? '1' : `${multiplier}`;
      td.dataset.row = String(rIdx);
      td.dataset.col = String(cIdx);
      td.title = `${atkType} vs ${defType}: ${multiplier}x`;

      const announce = () => {
        highlightChartCrosshair(rIdx, cIdx);
        els.chartReadout.textContent = `${atkType} attacking ${defType}: ${multiplier}x (${getEffectivenessDesc(multiplier)})`;
      };

      td.addEventListener('mouseenter', announce);
      td.addEventListener('click', announce);
      tr.appendChild(td);
    });

    tbody.appendChild(tr);
  });

  els.chartTable.innerHTML = '';
  els.chartTable.appendChild(thead);
  els.chartTable.appendChild(tbody);
}

function highlightChartCrosshair(rowIdx, colIdx) {
  const cells = els.chartTable.querySelectorAll('.chart-cell');
  cells.forEach((cell) => {
    const sameRow = Number(cell.dataset.row) === rowIdx;
    const sameCol = Number(cell.dataset.col) === colIdx;
    cell.classList.toggle('is-highlighted-row', sameRow);
    cell.classList.toggle('is-highlighted-col', sameCol);
  });
}

function openChartModal() {
  buildTypeChart();
  els.chartModal.hidden = false;
  els.closeChartBtn.focus();
}

function closeChartModal() {
  els.chartModal.hidden = true;
  els.openChartBtn.focus();
}

function initEvents() {
  els.modeTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const nextMode = tab.dataset.mode;
      if (nextMode) setMode(nextMode);
    });
  });

  els.soundToggleBtn.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    saveSoundPref();
    renderSoundButton();
    if (state.soundEnabled) {
      playCorrectChime();
    }
  });

  els.nextBtn.addEventListener('click', advanceAfterQuestion);
  els.startNextRoundBtn.addEventListener('click', startNextRound);

  els.resetStatsBtn.addEventListener('click', () => {
    state.streak = 0;
    state.xp = 0;
    state.solved = 0;
    state.correct = 0;
    saveStats();
    renderStats();
  });

  els.openChartBtn.addEventListener('click', openChartModal);
  els.closeChartBtn.addEventListener('click', closeChartModal);

  els.chartModal.addEventListener('click', (e) => {
    if (e.target === els.chartModal) {
      closeChartModal();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (!els.chartModal.hidden) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeChartModal();
      }
      return;
    }

    if (!els.roundCompleteCard.hidden) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        startNextRound();
      }
      return;
    }

    if (['1', '2', '3', '4'].includes(e.key) && !state.answered && !state.loading) {
      e.preventDefault();
      const idx = Number(e.key) - 1;
      const btn = els.optionsGrid.querySelector(`.option-btn[data-index="${idx}"]`);
      if (btn) {
        btn.classList.add('is-pressed');
        setTimeout(() => btn.classList.remove('is-pressed'), 120);
      }
      handleSelect(idx);
      return;
    }

    if ((e.key === 'Enter' || e.key === ' ') && state.answered && !state.loading) {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'BUTTON' && document.activeElement !== els.nextBtn) {
        return;
      }
      e.preventDefault();
      advanceAfterQuestion();
    }
  });
}

loadStats();
renderSoundButton();
renderStats();
renderRoundProgress();
initEvents();
renderQuestion();
