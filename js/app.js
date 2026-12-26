import { TYPES, TYPE_COLORS, getEffectiveness } from '../data/type-chart.js?v=40';
import { generateQuestion } from './quiz-engine.js?v=40';
import { playTypeAttackEffect } from './type-vfx.js?v=40';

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
  bestStreak: 0,
  dailyStreak: 0,
  lastCompletedDate: null,
  xp: 0,
  solved: 0,
  correct: 0,
  roundCount: 0,
  roundCorrect: 0,
  roundXp: 0,
  roundBestStreak: 0,
  roundResults: [],
  roundWasDaily: false,
  soundEnabled: true,
  chartBuilt: false,
};

const els = {
  modeTabs: Array.from(document.querySelectorAll('.mode-tab')),
  soundToggleBtn: document.getElementById('sound-toggle-btn'),
  lessonStreak: document.getElementById('lesson-streak'),
  lessonXp: document.getElementById('lesson-xp'),
  statDaily: document.getElementById('stat-daily'),
  dailyStatusPill: document.getElementById('daily-status-pill'),
  statBest: document.getElementById('stat-best'),
  statAccuracy: document.getElementById('stat-accuracy'),
  statSolved: document.getElementById('stat-solved'),
  resetStatsBtn: document.getElementById('reset-stats-btn'),
  quizCard: document.getElementById('quiz-card'),
  quizBody: document.getElementById('quiz-body'),
  roundCompleteCard: document.getElementById('round-complete-card'),
  roundCompleteHeader: document.getElementById('round-complete-header'),
  dailyStreakBanner: document.getElementById('daily-streak-banner'),
  roundSummaryAccuracy: document.getElementById('round-summary-accuracy'),
  roundSummaryXp: document.getElementById('round-summary-xp'),
  roundSummaryStreak: document.getElementById('round-summary-streak'),
  roundShareGrid: document.getElementById('round-share-grid'),
  shareResultBtn: document.getElementById('share-result-btn'),
  startNextRoundBtn: document.getElementById('start-next-round-btn'),
  progressTrack: document.querySelector('.progress-track'),
  progressFill: document.getElementById('round-progress-fill'),
  progressLabel: document.getElementById('round-progress-label'),
  comboBadge: document.getElementById('combo-badge'),
  roundCounter: document.getElementById('round-counter'),
  subject: document.getElementById('question-subject'),
  prompt: document.getElementById('question-prompt'),
  optionsGrid: document.getElementById('options-grid'),
  feedbackSheet: document.getElementById('feedback-sheet'),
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
  streakCelebration: document.getElementById('streak-celebration'),
  streakCelebrationCount: document.getElementById('streak-celebration-count'),
  streakCelebrationTitle: document.getElementById('streak-celebration-title'),
  streakWeekStrip: document.getElementById('streak-week-strip'),
  streakContinueBtn: document.getElementById('streak-continue-btn'),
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

function playStreakFanfare() {
  playTone(523.25, 0, 0.14, 'triangle', 0.08);
  playTone(659.25, 0.09, 0.14, 'triangle', 0.08);
  playTone(783.99, 0.18, 0.16, 'triangle', 0.09);
  playTone(1046.5, 0.27, 0.24, 'sine', 0.11);
  playTone(1318.5, 0.39, 0.38, 'sine', 0.11);
}

function playLevelUpFanfare() {
  playTone(523.25, 0, 0.11, 'triangle', 0.08);
  playTone(587.33, 0.08, 0.11, 'triangle', 0.08);
  playTone(659.25, 0.16, 0.12, 'triangle', 0.09);
  playTone(783.99, 0.24, 0.14, 'sine', 0.1);
  playTone(1046.5, 0.34, 0.28, 'sine', 0.12);
  playTone(1318.5, 0.44, 0.34, 'sine', 0.09);
}

/* Persistence */
function getLocalDateStr(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayStr() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return getLocalDateStr(d);
}

function loadStats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed.streak === 'number') state.streak = parsed.streak;
      if (typeof parsed.bestStreak === 'number') state.bestStreak = parsed.bestStreak;
      if (typeof parsed.dailyStreak === 'number') state.dailyStreak = parsed.dailyStreak;
      if (typeof parsed.lastCompletedDate === 'string') state.lastCompletedDate = parsed.lastCompletedDate;
      if (typeof parsed.xp === 'number') state.xp = parsed.xp;
      if (typeof parsed.solved === 'number') state.solved = parsed.solved;
      if (typeof parsed.correct === 'number') state.correct = parsed.correct;
    }
    const today = getLocalDateStr();
    const yesterday = getYesterdayStr();
    if (state.lastCompletedDate !== today && state.lastCompletedDate !== yesterday) {
      state.dailyStreak = 0;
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
        bestStreak: state.bestStreak,
        dailyStreak: state.dailyStreak,
        lastCompletedDate: state.lastCompletedDate,
        xp: state.xp,
        solved: state.solved,
        correct: state.correct,
      })
    );
  } catch {
    // Ignore storage errors
  }
}

function recordDailyRoundCompletion() {
  const today = getLocalDateStr();
  if (state.lastCompletedDate === today) {
    return false;
  }
  const yesterday = getYesterdayStr();
  if (state.lastCompletedDate === yesterday) {
    state.dailyStreak += 1;
  } else {
    state.dailyStreak = 1;
  }
  state.lastCompletedDate = today;
  saveStats();
  return true;
}

function saveSoundPref() {
  try {
    localStorage.setItem(SOUND_KEY, String(state.soundEnabled));
  } catch {
    // Ignore storage errors
  }
}

let levelToastTimer = null;

function triggerLevelUpAnimation(newLevel) {
  if (els.lessonXp) {
    els.lessonXp.classList.remove('is-leveling-up');
    void els.lessonXp.offsetWidth;
    els.lessonXp.classList.add('is-leveling-up');
    spawnParticleBurst(els.lessonXp);
  }

  let toast = document.getElementById('level-up-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'level-up-toast';
    toast.className = 'level-up-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    document.body.appendChild(toast);
  }
  toast.innerHTML = `<span class="level-up-badge">LVL ${newLevel}</span><span class="level-up-copy"><strong>Level Up!</strong><span>Keep the streak alive</span></span>`;
  toast.classList.remove('is-visible');
  void toast.offsetWidth;
  toast.classList.add('is-visible');

  if (levelToastTimer) clearTimeout(levelToastTimer);
  levelToastTimer = setTimeout(() => {
    toast.classList.remove('is-visible');
  }, 2600);
}
function triggerPop(el) {
  if (!el) return;
  el.classList.remove('is-popping');
  void el.offsetWidth;
  el.classList.add('is-popping');
}

function spawnXpFloat(targetBtn, text) {
  if (!targetBtn) return;
  const tag = document.createElement('span');
  tag.className = 'xp-float';
  tag.textContent = text;
  targetBtn.appendChild(tag);
  setTimeout(() => tag.remove(), 700);
}

function spawnParticleBurst(targetEl) {
  if (!targetEl) return;
  const rect = targetEl.getBoundingClientRect();
  const burst = document.createElement('div');
  burst.className = 'particle-burst';
  burst.style.left = `${rect.left + rect.width / 2}px`;
  burst.style.top = `${rect.top + rect.height / 2}px`;

  const palette = ['#1d5fbf', '#2e7d32', '#0a0a0a', '#1d5fbf'];
  for (let i = 0; i < 8; i += 1) {
    const angle = (Math.PI * 2 * i) / 8;
    const dist = 24 + (i % 2) * 10;
    const dot = document.createElement('span');
    dot.className = 'particle-dot';
    dot.style.backgroundColor = palette[i % palette.length];
    dot.style.setProperty('--tx', `${Math.round(Math.cos(angle) * dist)}px`);
    dot.style.setProperty('--ty', `${Math.round(Math.sin(angle) * dist)}px`);
    burst.appendChild(dot);
  }

  document.body.appendChild(burst);
  setTimeout(() => burst.remove(), 520);
}

function animateCounter(el, targetValue, prefix = '', suffix = '', duration = 480) {
  if (!el) return;
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced || targetValue === 0) {
    el.textContent = `${prefix}${targetValue}${suffix}`;
    return;
  }

  const start = performance.now();
  function tick(now) {
    const t = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - t, 3);
    const val = Math.round(targetValue * eased);
    el.textContent = `${prefix}${val}${suffix}`;
    if (t < 1) {
      requestAnimationFrame(tick);
    }
  }
  requestAnimationFrame(tick);
}

function renderSoundButton() {
  els.soundToggleBtn.textContent = state.soundEnabled ? 'Sound: On' : 'Sound: Off';
  els.soundToggleBtn.setAttribute('aria-pressed', state.soundEnabled ? 'true' : 'false');
}

function getLevelInfo(totalXp) {
  let level = 1;
  let remaining = Math.max(0, totalXp);
  let needed = 100;
  while (remaining >= needed) {
    remaining -= needed;
    level += 1;
    needed = 50 + 50 * level;
  }
  return { level, currentXp: remaining, neededXp: needed };
}

function renderStats(popFields = {}) {
  const accuracy = state.solved > 0 ? Math.round((state.correct / state.solved) * 100) : 0;
  const doneToday = state.lastCompletedDate === getLocalDateStr();
  const { level } = getLevelInfo(state.xp);
  els.lessonStreak.textContent = String(state.streak);
  els.lessonXp.textContent = String(level);
  els.lessonXp.title = `${state.xp} total XP`;
  els.statDaily.textContent = `${state.dailyStreak}d`;
  els.dailyStatusPill.textContent = doneToday ? 'Done today' : '1 round today';
  els.dailyStatusPill.classList.toggle('is-done', doneToday);
  els.statBest.textContent = String(state.bestStreak);
  els.statAccuracy.textContent = `${accuracy}%`;
  els.statSolved.textContent = String(state.solved);
  els.resetStatsBtn.hidden = state.solved === 0 && state.dailyStreak === 0;

  if (popFields.streak) triggerPop(els.lessonStreak);
  if (popFields.xp) triggerPop(els.lessonXp);
  if (popFields.daily) triggerPop(els.statDaily);
  if (popFields.best) triggerPop(els.statBest);
  if (popFields.solved) triggerPop(els.statSolved);

  if (state.streak >= 2) {
    els.comboBadge.textContent = `${state.streak}x`;
    els.comboBadge.hidden = false;
  } else {
    els.comboBadge.hidden = true;
  }
}

function renderRoundProgress(xpGained = false, leveledUp = false) {
  const { currentXp, neededXp } = getLevelInfo(state.xp);
  const ratio = Math.min(currentXp / neededXp, 1);
  els.progressFill.style.transform = `scaleX(${ratio})`;
  els.progressLabel.textContent = `${currentXp}/${neededXp}`;
  if (els.progressTrack) {
    els.progressTrack.setAttribute('aria-valuemax', String(neededXp));
    els.progressTrack.setAttribute('aria-valuenow', String(currentXp));
  }
  els.progressFill.classList.remove('is-advancing', 'is-full');
  if (xpGained || leveledUp) {
    void els.progressFill.offsetWidth;
    els.progressFill.classList.add(leveledUp ? 'is-full' : 'is-advancing');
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
    return `<svg width="16" height="16" viewBox="0 0 18 18" fill="none"><path class="feedback-svg-stroke" d="M4.25 9.5L7.5 12.75L13.75 5.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }
  return `<svg width="16" height="16" viewBox="0 0 18 18" fill="none"><path class="feedback-svg-stroke" d="M5 5L13 13M13 5L5 13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
}

function createPokemonArtwork(name, sprite, id = '') {
  const artWrap = document.createElement('div');
  artWrap.className = 'pokemon-artwork-wrap';
  if (id) artWrap.id = id;

  const img = document.createElement('img');
  img.className = 'pokemon-artwork';
  img.src = sprite;
  img.alt = name;
  img.loading = 'eager';
  img.width = 72;
  img.height = 72;
  if (img.complete) {
    img.classList.add('is-loaded');
  } else {
    img.addEventListener('load', () => img.classList.add('is-loaded'), { once: true });
  }
  img.addEventListener('error', () => {
    artWrap.innerHTML = '';
    const fallback = document.createElement('span');
    fallback.className = 'pokemon-fallback';
    fallback.textContent = name.slice(0, 3);
    artWrap.appendChild(fallback);
  });

  artWrap.appendChild(img);
  return artWrap;
}

function createBattleSide(mon, roleLabel, statText, artId = '') {
  const side = document.createElement('div');
  side.className = 'battle-side';

  const artWrap = createPokemonArtwork(mon.name, mon.sprite, artId);
  const info = document.createElement('div');
  info.className = 'subject-info';

  const role = document.createElement('span');
  role.className = 'battle-role';
  role.textContent = roleLabel;

  const nameEl = document.createElement('div');
  nameEl.className = 'pokemon-name battle-name';
  nameEl.textContent = mon.name;

  const badgeRow = document.createElement('div');
  badgeRow.className = 'type-badge-row';
  for (const t of mon.types) {
    badgeRow.appendChild(createTypeBadge(t));
  }

  const statsEl = document.createElement('span');
  statsEl.className = 'battle-stats';
  statsEl.textContent = statText;

  info.appendChild(role);
  info.appendChild(nameEl);
  info.appendChild(badgeRow);
  info.appendChild(statsEl);

  side.appendChild(artWrap);
  side.appendChild(info);
  return side;
}

function renderSubject(question) {
  els.subject.innerHTML = '';

  const primaryType =
    question.attacker?.types?.[0] ||
    question.pokemon?.types?.[0] ||
    question.targetTypes?.[0];
  const typeColor = primaryType ? TYPE_COLORS[primaryType] : null;
  if (typeColor) {
    els.quizCard.style.setProperty('--type-bg', typeColor.bg);
    els.quizCard.style.setProperty('--type-border', typeColor.border);
    els.quizCard.style.setProperty('--type-text', typeColor.text);
  } else {
    els.quizCard.style.removeProperty('--type-bg');
    els.quizCard.style.removeProperty('--type-border');
    els.quizCard.style.removeProperty('--type-text');
  }

  if (question.attacker && question.defender) {
    const matchup = document.createElement('div');
    matchup.className = 'battle-matchup';
    matchup.appendChild(
      createBattleSide(
        question.attacker,
        'Your attacker',
        `Atk ${question.attacker.lv50Atk} · SpA ${question.attacker.lv50Spa}`,
        'battle-attacker-art'
      )
    );

    const vs = document.createElement('span');
    vs.className = 'battle-vs';
    vs.textContent = 'VS';
    matchup.appendChild(vs);

    matchup.appendChild(
      createBattleSide(
        question.defender,
        'Opponent',
        `Def ${question.defender.lv50Def} · SpD ${question.defender.lv50Spd}`,
        'battle-defender-art'
      )
    );

    els.subject.appendChild(matchup);
    return;
  }

  if (question.pokemon) {
    const { name, types, sprite } = question.pokemon;
    const artWrap = createPokemonArtwork(name, sprite, 'pokemon-artwork-wrap');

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

let cardHeightTimer = null;

function animateCardHeight(updateDomFn) {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (cardHeightTimer) {
    clearTimeout(cardHeightTimer);
    cardHeightTimer = null;
  }
  const startHeight = els.quizCard.offsetHeight;
  if (prefersReduced || startHeight === 0) {
    els.quizCard.style.height = '';
    updateDomFn();
    return;
  }
  els.quizCard.style.height = `${startHeight}px`;
  updateDomFn();
  els.quizCard.style.height = '';
  const endHeight = els.quizCard.offsetHeight;
  if (Math.abs(endHeight - startHeight) < 2) {
    return;
  }
  els.quizCard.style.height = `${startHeight}px`;
  void els.quizCard.offsetHeight;
  els.quizCard.style.height = `${endHeight}px`;
  cardHeightTimer = setTimeout(() => {
    els.quizCard.style.height = '';
    cardHeightTimer = null;
  }, 260);
}
let feedbackHideTimer = null;
let chartHideTimer = null;

function showFeedbackSheet(isCorrect) {
  if (feedbackHideTimer) {
    clearTimeout(feedbackHideTimer);
    feedbackHideTimer = null;
  }
  els.feedbackSheet.classList.remove('is-closing', 'is-positive', 'is-negative');
  els.feedbackSheet.classList.add(isCorrect ? 'is-positive' : 'is-negative');
  els.feedbackSheet.hidden = false;
}

function hideFeedbackSheet(immediate = false) {
  if (feedbackHideTimer) {
    clearTimeout(feedbackHideTimer);
    feedbackHideTimer = null;
  }
  if (els.feedbackSheet.hidden) return;
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (immediate || prefersReduced) {
    els.feedbackSheet.hidden = true;
    els.feedbackSheet.classList.remove('is-closing', 'is-positive', 'is-negative');
    return;
  }
  els.feedbackSheet.classList.add('is-closing');
  feedbackHideTimer = setTimeout(() => {
    els.feedbackSheet.hidden = true;
    els.feedbackSheet.classList.remove('is-closing', 'is-positive', 'is-negative');
    feedbackHideTimer = null;
  }, 150);
}

async function renderQuestion({ animateSlide = false } = {}) {
  const seq = ++state.requestSeq;
  state.loading = true;
  state.answered = false;
  els.quizBody.hidden = false;
  els.roundCompleteCard.hidden = true;
  els.nextBtn.disabled = true;
  hideFeedbackSheet();
  els.quizCard.classList.remove('is-shaking');

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const exitPromise =
    animateSlide && !prefersReduced
      ? new Promise((resolve) => {
          els.quizBody.classList.remove('is-entering');
          els.quizBody.classList.add('is-exiting');
          setTimeout(resolve, 160);
        })
      : Promise.resolve();

  if (!state.currentQuestion) {
    els.prompt.textContent = 'Loading question...';
  }

  let q;
  try {
    const isDailyRound = state.lastCompletedDate !== getLocalDateStr();
    if (state.roundCount === 0) {
      state.roundWasDaily = isDailyRound;
    }
    const utcDay = new Date().toISOString().slice(0, 10);
    const seed = state.roundWasDaily
      ? `fourx-daily:${utcDay}:${state.mode}:${state.roundCount}`
      : null;
    const [questionResult] = await Promise.all([
      generateQuestion(state.mode, { seed }),
      exitPromise,
    ]);
    q = questionResult;
  } catch {
    if (seq !== state.requestSeq) return;
    state.loading = false;
    els.quizBody.classList.remove('is-exiting');
    els.prompt.textContent = 'Could not load question. Try again.';
    els.optionsGrid.innerHTML = '';
    els.nextBtn.disabled = false;
    return;
  }

  if (seq !== state.requestSeq) return;
  state.loading = false;
  state.currentQuestion = q;
  els.nextBtn.disabled = false;

  animateCardHeight(() => {
    if (els.roundCounter) {
      els.roundCounter.textContent = `${Math.min(state.roundCount + 1, ROUND_SIZE)} / ${ROUND_SIZE}`;
    }
    els.prompt.textContent = q.prompt;
    renderSubject(q);

    els.optionsGrid.innerHTML = '';

    q.options.forEach((opt, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option-btn';
      btn.dataset.index = String(idx);

      const optColor = TYPE_COLORS[opt.sublabel];
      if (optColor) {
        btn.style.setProperty('--opt-bg', optColor.bg);
        btn.style.setProperty('--opt-border', optColor.border);
        btn.style.setProperty('--opt-text', optColor.text);
      }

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

      const sublabelText = opt.metaLabel || (opt.sublabel && opt.sublabel !== opt.label ? opt.sublabel : '');
      if (sublabelText) {
        const sublabel = document.createElement('span');
        sublabel.className = 'option-sublabel';
        sublabel.textContent = sublabelText;
        textWrap.appendChild(sublabel);
      }

      left.appendChild(key);
      left.appendChild(textWrap);

      const mult = document.createElement('span');
      mult.className = 'option-multiplier';
      mult.textContent = opt.resultBadge || formatMultiplier(opt.multiplier);
      mult.hidden = true;

      btn.appendChild(left);
      btn.appendChild(mult);

      btn.addEventListener('click', () => handleSelect(idx));
      els.optionsGrid.appendChild(btn);
    });
  });

  els.quizBody.classList.remove('is-exiting');
  if (animateSlide && !prefersReduced) {
    els.quizBody.classList.remove('is-entering');
    void els.quizBody.offsetWidth;
    els.quizBody.classList.add('is-entering');
  }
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
  state.roundResults.push(Boolean(isCorrect));

  let earnedXp = 0;
  let newBest = false;
  let leveledUp = false;
  const prevLevel = getLevelInfo(state.xp).level;
  if (isCorrect) {
    state.correct += 1;
    state.streak += 1;
    if (state.streak > state.bestStreak) {
      state.bestStreak = state.streak;
      newBest = true;
    }
    state.roundCorrect += 1;
    state.roundBestStreak = Math.max(state.roundBestStreak, state.streak);
    earnedXp = 10 + Math.min(state.streak - 1, 5) * 2;
    state.xp += earnedXp;
    state.roundXp += earnedXp;
    const nextLevel = getLevelInfo(state.xp).level;
    leveledUp = nextLevel > prevLevel;
    if (leveledUp) {
      playLevelUpFanfare();
    } else {
      playCorrectChime();
    }
  } else {
    state.streak = 0;
    playWrongTone();
  }

  saveStats();
  renderStats({
    streak: isCorrect,
    xp: leveledUp,
    best: newBest,
    solved: true,
  });
  renderRoundProgress(earnedXp > 0, leveledUp);

  const artWrap = document.getElementById('pokemon-artwork-wrap');
  const defenderArt = document.getElementById('battle-defender-art');
  if (isCorrect && defenderArt) {
    defenderArt.classList.remove('is-hit');
    void defenderArt.offsetWidth;
    defenderArt.classList.add('is-hit');
    playTypeAttackEffect(defenderArt, correctOpt.sublabel);
  } else if (isCorrect && artWrap) {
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

  if (isCorrect) {
    const selectedBtn = buttons[selectedIdx];
    const xpLabel = state.streak >= 2 ? `+${earnedXp} XP · ${state.streak}x` : `+${earnedXp} XP`;
    spawnXpFloat(selectedBtn, xpLabel);
    if (state.streak >= 3) {
      spawnParticleBurst(els.lessonStreak);
    }
    if (leveledUp) {
      triggerLevelUpAnimation(getLevelInfo(state.xp).level);
    }
  }

  els.feedbackIcon.innerHTML = createFeedbackSvg(isCorrect);
  els.feedbackIcon.className = `feedback-icon ${isCorrect ? 'is-positive' : 'is-negative'}`;
  els.feedbackPill.textContent = isCorrect ? 'Correct' : 'Incorrect';
  els.feedbackPill.className = `feedback-pill ${isCorrect ? 'is-positive' : 'is-negative'}`;
  els.feedbackMultiplier.textContent = correctOpt.resultBadge || formatMultiplier(correctOpt.multiplier);
  if (earnedXp > 0) {
    els.feedbackXp.textContent = `+${earnedXp} XP`;
    els.feedbackXp.hidden = false;
  } else {
    els.feedbackXp.hidden = true;
  }
  els.feedbackExplanation.textContent = q.explanation;
  els.nextBtn.textContent = state.roundCount >= ROUND_SIZE ? 'View Summary' : 'Continue';

  showFeedbackSheet(isCorrect);
}

function spawnStreakConfetti() {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced || !els.streakCelebration) return;
  const cx = window.innerWidth / 2;
  const cy = window.innerHeight / 2 - 60;
  const palette = ['#2563eb', '#111827', '#2e7d32', '#f97316', '#3b82f6'];

  const burst = document.createElement('div');
  burst.className = 'particle-burst';
  burst.style.left = `${cx}px`;
  burst.style.top = `${cy}px`;
  burst.style.zIndex = '65';

  for (let i = 0; i < 24; i += 1) {
    const angle = (Math.PI * 2 * i) / 24 + (Math.random() - 0.5) * 0.18;
    const dist = 70 + (i % 4) * 32;
    const dot = document.createElement('span');
    dot.className = 'particle-dot';
    dot.style.width = i % 2 === 0 ? '8px' : '6px';
    dot.style.height = i % 2 === 0 ? '8px' : '6px';
    dot.style.borderRadius = i % 3 === 0 ? '999px' : '2px';
    dot.style.backgroundColor = palette[i % palette.length];
    dot.style.setProperty('--tx', `${Math.round(Math.cos(angle) * dist)}px`);
    dot.style.setProperty('--ty', `${Math.round(Math.sin(angle) * dist)}px`);
    burst.appendChild(dot);
  }
  document.body.appendChild(burst);
  setTimeout(() => burst.remove(), 600);
}

let streakHideTimer = null;

function showDailyStreakCelebration(newStreak) {
  if (!els.streakCelebration) return;
  if (streakHideTimer) {
    clearTimeout(streakHideTimer);
    streakHideTimer = null;
  }

  const dayNames = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  const todayIdx = new Date().getDay();
  const activeBackCount = Math.min(newStreak, 7);

  if (els.streakWeekStrip) {
    els.streakWeekStrip.innerHTML = '';
    for (let offset = 6; offset >= 0; offset -= 1) {
      const dayIdx = (todayIdx - offset + 7) % 7;
      const col = document.createElement('div');
      col.className = 'streak-day-col';

      const lbl = document.createElement('span');
      lbl.className = 'streak-day-label';
      lbl.textContent = dayNames[dayIdx];

      const dot = document.createElement('span');
      const isToday = offset === 0;
      const isActive = offset < activeBackCount;
      dot.className = `streak-day-dot${isToday ? ' is-today' : isActive ? ' is-active' : ''}`;
      if (isActive || isToday) {
        dot.innerHTML = `<svg width="14" height="14" viewBox="0 0 18 18" fill="none"><path d="M4.25 9.5L7.5 12.75L13.75 5.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      }

      col.appendChild(lbl);
      col.appendChild(dot);
      els.streakWeekStrip.appendChild(col);
    }
  }

  const prevStreak = Math.max(0, newStreak - 1);

  if (els.streakCelebrationTitle) {
    els.streakCelebrationTitle.textContent = newStreak === 1 ? 'Day Streak Started!' : 'Day Streak!';
  }
  if (els.streakCelebrationCount) {
    els.streakCelebrationCount.innerHTML = `<span class="streak-slot"><span class="streak-slot-prev">${prevStreak}</span><span class="streak-slot-next">${newStreak}</span></span>`;
    els.streakCelebrationCount.classList.remove('is-rolled');
  }

  els.streakCelebration.classList.remove('is-closing', 'is-ignited');
  els.streakCelebration.classList.add('is-igniting');
  els.streakCelebration.hidden = false;
  els.streakContinueBtn?.focus();

  setTimeout(() => {
    if (els.streakCelebration.hidden) return;
    els.streakCelebration.classList.remove('is-igniting');
    els.streakCelebration.classList.add('is-ignited');
    els.streakCelebrationCount?.classList.add('is-rolled');
    playStreakFanfare();
    spawnStreakConfetti();
  }, 440);
}

function closeDailyStreakCelebration() {
  if (!els.streakCelebration || els.streakCelebration.hidden) return;
  if (streakHideTimer) {
    clearTimeout(streakHideTimer);
    streakHideTimer = null;
  }
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) {
    els.streakCelebration.hidden = true;
    els.streakCelebration.classList.remove('is-closing');
    return;
  }
  els.streakCelebration.classList.add('is-closing');
  streakHideTimer = setTimeout(() => {
    els.streakCelebration.hidden = true;
    els.streakCelebration.classList.remove('is-closing');
    streakHideTimer = null;
    els.startNextRoundBtn?.focus();
  }, 180);
}

function showRoundComplete() {
  hideFeedbackSheet();
  els.quizBody.hidden = true;
  els.roundCompleteCard.hidden = false;

  const extendedDaily = recordDailyRoundCompletion();
  renderStats({ daily: extendedDaily });

  if (els.dailyStreakBanner) {
    const dayLabel = state.dailyStreak === 1 ? '1 day' : `${state.dailyStreak} days`;
    els.dailyStreakBanner.innerHTML = extendedDaily
      ? `<span>Daily streak extended</span><strong>${dayLabel}</strong>`
      : `<span>Daily goal complete</span><strong>${dayLabel}</strong>`;
    els.dailyStreakBanner.classList.toggle('is-extended', extendedDaily);
    els.dailyStreakBanner.hidden = false;
  }

  const roundAcc = Math.round((state.roundCorrect / ROUND_SIZE) * 100);
  animateCounter(els.roundSummaryAccuracy, roundAcc, '', '%');
  animateCounter(els.roundSummaryXp, state.roundXp, '+', '');
  els.roundSummaryStreak.textContent = String(state.roundBestStreak);

  if (els.roundShareGrid) {
    const squares = state.roundResults.map((ok) => (ok ? '🟩' : '🟥')).join('');
    els.roundShareGrid.textContent = squares;
    els.roundShareGrid.hidden = !squares;
  }
  if (els.shareResultBtn) {
    els.shareResultBtn.textContent = 'Share Result';
  }

  if (extendedDaily) {
    showDailyStreakCelebration(state.dailyStreak);
  } else {
    spawnParticleBurst(els.roundCompleteHeader);
    playRoundCompleteArpeggio();
  }
}

function getDailyNumber() {
  const now = new Date();
  const utcToday = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const epoch = Date.UTC(2026, 11, 20);
  return Math.max(1, Math.floor((utcToday - epoch) / 86400000) + 1);
}

function buildShareText() {
  const grid = state.roundResults.map((ok) => (ok ? '🟩' : '🟥')).join('');
  const label = state.roundWasDaily ? `FourX Daily #${getDailyNumber()}` : 'FourX Endless';
  const streakPart = state.dailyStreak > 0 ? ` · ${state.dailyStreak}d streak` : '';
  return `${label} · ${state.roundCorrect}/${ROUND_SIZE}${streakPart}\n${grid}\nhttps://www.sohamxyz.com/fourx/`;
}

function startNextRound() {
  state.roundCount = 0;
  state.roundCorrect = 0;
  state.roundXp = 0;
  state.roundBestStreak = 0;
  state.roundResults = [];
  state.roundWasDaily = false;
  renderRoundProgress();
  renderQuestion({ animateSlide: true });
}

function advanceAfterQuestion() {
  if (state.roundCount >= ROUND_SIZE) {
    showRoundComplete();
  } else {
    renderQuestion({ animateSlide: true });
  }
}

function setMode(nextMode) {
  state.mode = nextMode;
  els.modeTabs.forEach((tab) => {
    const active = tab.dataset.mode === nextMode;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  renderQuestion({ animateSlide: true });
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
  if (chartHideTimer) {
    clearTimeout(chartHideTimer);
    chartHideTimer = null;
  }
  buildTypeChart();
  els.chartModal.classList.remove('is-closing');
  els.chartModal.hidden = false;
  els.closeChartBtn.focus();
}

function closeChartModal() {
  if (els.chartModal.hidden) return;
  if (chartHideTimer) {
    clearTimeout(chartHideTimer);
    chartHideTimer = null;
  }
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) {
    els.chartModal.hidden = true;
    els.chartModal.classList.remove('is-closing');
    els.openChartBtn.focus();
    return;
  }
  els.chartModal.classList.add('is-closing');
  chartHideTimer = setTimeout(() => {
    els.chartModal.hidden = true;
    els.chartModal.classList.remove('is-closing');
    chartHideTimer = null;
    els.openChartBtn.focus();
  }, 160);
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
  if (els.shareResultBtn) {
    els.shareResultBtn.addEventListener('click', async () => {
      const text = buildShareText();
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      els.shareResultBtn.textContent = 'Copied!';
      setTimeout(() => {
        if (els.shareResultBtn) els.shareResultBtn.textContent = 'Share Result';
      }, 2000);
    });
  }

  els.startNextRoundBtn.addEventListener('click', startNextRound);

  els.resetStatsBtn.addEventListener('click', () => {
    state.roundResults = [];
    state.streak = 0;
    state.bestStreak = 0;
    state.dailyStreak = 0;
    state.lastCompletedDate = null;
    state.xp = 0;
    state.solved = 0;
    state.correct = 0;
    saveStats();
    renderStats();
    renderRoundProgress();
  });

  els.openChartBtn.addEventListener('click', openChartModal);
  els.closeChartBtn.addEventListener('click', closeChartModal);
  els.streakContinueBtn?.addEventListener('click', closeDailyStreakCelebration);
  els.streakCelebration?.addEventListener('click', (e) => {
    if (e.target === els.streakCelebration) {
      closeDailyStreakCelebration();
    }
  });

  els.chartModal.addEventListener('click', (e) => {
    if (e.target === els.chartModal) {
      closeChartModal();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (els.streakCelebration && !els.streakCelebration.hidden) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        closeDailyStreakCelebration();
      }
      return;
    }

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
