/* FitMyStream – App logic (data in streamsphere-data.js) */

const STEPS = ['welcome', 'student', 'grade', 'interests', 'skills', 'personality', 'results', 'careers', 'guidance'];
const TOTAL_STEPS = STEPS.length;
const STUDENT_TOKEN_RE = /^[A-Za-z0-9_-]{16,128}$/;

function newAuthState() {
  return { phone: '', grade: null, mode: 'verify', busy: false, error: '', fieldErrors: {} };
}

const state = {
  step: 0,
  grade: null,
  interests: new Set(),
  skills: new Set(),
  personality: {},
  personalityIndex: 0,
  recommendations: null,
  careerFilter: 'all',
  careerSearch: '',
  shared: false,
  sharedInvalid: false,
  sharedUnavailable: false,
  sharedToken: null,
  student: null,
  auth: newAuthState(),
  roster: { status: 'idle', items: [] },
  resultSaveStatus: 'idle',
  resultUrl: '',
  resultToken: '',
};

function $(sel) { return document.querySelector(sel); }
function $$(sel) { return document.querySelectorAll(sel); }

/* ---- Student sheet API ---------------------------------------------------- */
function studentsApiBase() {
  const meta = document.querySelector('meta[name="fms-students-api"]');
  return (meta?.content || '/api/students').replace(/\/+$/, '');
}

function apiFailure(code, status, fields = []) {
  const error = new Error(code);
  error.code = code;
  error.status = status;
  error.fields = fields;
  return error;
}

async function readApiResponse(response) {
  let data = null;
  try { data = await response.json(); } catch (e) { /* non-JSON error */ }
  if (!response.ok || !data?.ok) {
    throw apiFailure(data?.code || `http_${response.status}`, response.status, data?.fields || []);
  }
  return data;
}

async function apiGet(path) {
  let response;
  try {
    response = await fetch(`${studentsApiBase()}${path}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
  } catch (e) {
    throw apiFailure('network_error', 0);
  }
  return readApiResponse(response);
}

async function apiPost(path, body) {
  let response;
  try {
    response = await fetch(`${studentsApiBase()}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (e) {
    throw apiFailure('network_error', 0);
  }
  return readApiResponse(response);
}

function studentErrorKey(error) {
  if (error?.code === 'phone_already_registered') return 'studentPhoneExists';
  return 'studentUnavailable';
}

const STREAM_ICONS = {
  pcm: 'images/streamsphere/icon-pcm.svg',
  pcb: 'images/streamsphere/icon-pcb.svg',
  commerce: 'images/streamsphere/icon-commerce.svg',
  arts: 'images/streamsphere/icon-arts.svg',
  vocational: 'images/streamsphere/icon-vocational.svg',
};

function streamIcon(id, alt, className = 'ss-stream-icon') {
  const src = STREAM_ICONS[id];
  return src
    ? `<img src="${src}" alt="${alt}" class="${className}" width="48" height="48" loading="lazy" />`
    : `<span class="ss-result-icon">${STREAMS[id]?.icon || '✨'}</span>`;
}

/* ---- Scoring ---------------------------------------------------------------
   Each answer is turned into a *share* (its weights divided by their sum), so
   every pick counts equally no matter how many streams it touches. Without this,
   streams that appear in more catalogue items (Arts touches 22 of 46 interests)
   win simply by being listed more often.
   Sections are then blended: interests 45%, personality 35%, skills 20%.
   Each stream is then measured against chance (see getBaseline) and the
   result is a profile split that adds up to 1 across the five tracks. */
const STREAM_IDS = ['pcm', 'pcb', 'commerce', 'arts', 'vocational'];
const SECTION_WEIGHTS = { interests: 0.45, personality: 0.35, skills: 0.2 };
const ACADEMIC_STREAMS = ['pcm', 'pcb', 'commerce', 'arts'];
const IMPACT_CAREERS = {
  health: ['doctor', 'nursing', 'dentistry', 'physiotherapy', 'public-health'],
  tech: ['software-dev', 'ai', 'robotics', 'engineering', 'data-science'],
  creative: ['filmmaking', 'design', 'graphic-design', 'content-creation', 'animation-vfx'],
  business: ['entrepreneurship', 'business-mgmt', 'finance', 'ca-cs'],
  social: ['social-work', 'civil-services', 'teaching', 'public-health', 'law'],
};

function emptyScores() {
  return Object.fromEntries(STREAM_IDS.map((id) => [id, 0]));
}

function averageShares(weightList) {
  const out = emptyScores();
  const valid = weightList.filter(Boolean);
  if (!valid.length) return null;
  valid.forEach((weights) => {
    const total = Object.values(weights).reduce((a, b) => a + Math.max(0, b), 0);
    if (!total) return;
    Object.entries(weights).forEach(([stream, w]) => {
      if (out[stream] !== undefined) out[stream] += Math.max(0, w) / total;
    });
  });
  STREAM_IDS.forEach((id) => { out[id] /= valid.length; });
  return out;
}

function calculateScores(selectedInterests, selectedSkills, personalityAnswers) {
  const sections = {
    interests: averageShares(selectedInterests.map((id) => INTERESTS.find((i) => i.id === id)?.weights)),
    skills: averageShares(selectedSkills.map((id) => SKILL_OPTIONS.find((s) => s.id === id)?.weights)),
    personality: averageShares(personalityAnswers.map(({ questionId, value }) => {
      const q = PERSONALITY_QUESTIONS.find((p) => p.id === questionId);
      return q?.options.find((o) => o.value === value)?.weights;
    })),
  };

  // Re-spread weight from any empty section so the split still sums to 1.
  const active = Object.keys(sections).filter((k) => sections[k]);
  const activeWeight = active.reduce((a, k) => a + SECTION_WEIGHTS[k], 0) || 1;
  const raw = emptyScores();
  const base = emptyScores();
  const baseline = getBaseline();
  active.forEach((k) => {
    const share = SECTION_WEIGHTS[k] / activeWeight;
    STREAM_IDS.forEach((id) => {
      raw[id] += sections[k][id] * share;
      base[id] += baseline[k][id] * share;
    });
  });

  // Compare against chance: a stream that shows up in more catalogue items
  // (Arts) would otherwise win for students who answer without a clear lean.
  const lifted = emptyScores();
  STREAM_IDS.forEach((id) => { lifted[id] = base[id] > 0 ? raw[id] / base[id] : 0; });
  const total = STREAM_IDS.reduce((a, id) => a + lifted[id], 0) || 1;
  STREAM_IDS.forEach((id) => { lifted[id] /= total; });
  return lifted;
}

/* What each section scores on average if every option were equally likely. */
let baselineCache = null;
function getBaseline() {
  if (baselineCache) return baselineCache;
  const personality = emptyScores();
  PERSONALITY_QUESTIONS.forEach((q) => {
    const avg = averageShares(q.options.map((o) => o.weights));
    STREAM_IDS.forEach((id) => { personality[id] += avg[id] / PERSONALITY_QUESTIONS.length; });
  });
  baselineCache = {
    interests: averageShares(INTERESTS.map((i) => i.weights)),
    skills: averageShares(SKILL_OPTIONS.map((sk) => sk.weights)),
    personality,
  };
  return baselineCache;
}

/* Deterministic order: higher share first; ties go to the stream backed by more
   of the student's own interest picks, then to a fixed order. */
function rankStreams(scores) {
  const interestHits = emptyScores();
  [...state.interests].forEach((id) => {
    const w = INTERESTS.find((i) => i.id === id)?.weights || {};
    Object.keys(w).forEach((s) => { if (interestHits[s] !== undefined) interestHits[s] += 1; });
  });
  return Object.entries(scores)
    .sort(([a, x], [b, y]) => (y - x) || (interestHits[b] - interestHits[a]) || (STREAM_IDS.indexOf(a) - STREAM_IDS.indexOf(b)));
}

/* Whole-number percentages that always add up to exactly 100. */
function toPercentages(scores) {
  const total = STREAM_IDS.reduce((a, id) => a + scores[id], 0) || 1;
  const raw = STREAM_IDS.map((id) => ({ id, exact: (scores[id] / total) * 100 }));
  raw.forEach((r) => { r.floor = Math.floor(r.exact); });
  let left = 100 - raw.reduce((a, r) => a + r.floor, 0);
  [...raw].sort((a, b) => (b.exact - b.floor) - (a.exact - a.floor)).forEach((r) => { if (left > 0) { r.floor += 1; left -= 1; } });
  return Object.fromEntries(raw.map((r) => [r.id, r.floor]));
}

function getRecommendations() {
  const personalityAnswers = Object.entries(state.personality).map(([questionId, value]) => ({ questionId, value }));
  const scores = calculateScores([...state.interests], [...state.skills], personalityAnswers);
  const sorted = rankStreams(scores).filter(([, v]) => v > 0);
  const topScore = sorted[0]?.[1] || 1;

  // After 10th (or still exploring) the student must still pick an academic
  // stream for 11th–12th, so "Any Stream + Skills" can't be the main answer —
  // it becomes a companion suggestion instead.
  const needsAcademicStream = state.grade !== 'after-12';
  const ranked = needsAcademicStream ? sorted.filter(([id]) => ACADEMIC_STREAMS.includes(id)) : sorted;
  const primaryId = ranked[0]?.[0] || 'pcm';
  const primaryScore = ranked[0]?.[1] || topScore;

  const streamIds = [primaryId];
  ranked.slice(1).forEach(([id, v]) => {
    if (streamIds.length < 3 && v >= primaryScore * 0.7) streamIds.push(id);
  });
  const streams = streamIds.map((id) => STREAMS[id]);

  const vocationalShare = scores.vocational || 0;
  const skillsCompanion = needsAcademicStream && vocationalShare >= primaryScore * 0.6 ? STREAMS.vocational : null;

  const runnerUp = ranked[1];
  const closeCall = runnerUp && runnerUp[1] >= primaryScore * 0.9 ? STREAMS[runnerUp[0]] : null;

  // Careers: everything from the recommended tracks, plus any career the student
  // linked to directly through an interest (even outside those tracks).
  // Link strength: an interest's first-listed career is its most central one.
  const linkCount = {};
  [...state.interests].forEach((intId) => {
    (INTEREST_CAREERS[intId] || []).forEach((cid, i) => {
      linkCount[cid] = (linkCount[cid] || 0) + Math.max(0.4, 1 - i * 0.15);
    });
  });
  // What the student wants their work to achieve nudges matching careers up.
  const impactPicks = IMPACT_CAREERS[state.personality.impact] || [];
  const trackIds = [...streamIds, ...(skillsCompanion ? ['vocational'] : [])];
  const careerIds = new Set([...trackIds.flatMap((id) => STREAMS[id].careers), ...Object.keys(linkCount)]);
  const streamOfCareer = {};
  STREAM_IDS.forEach((sid) => STREAMS[sid].careers.forEach((cid) => { streamOfCareer[cid] = sid; }));

  const careers = [...careerIds]
    .map((id) => {
      const fit = scores[streamOfCareer[id]] || 0;
      const links = linkCount[id] || 0;
      const impact = impactPicks.includes(id) ? 0.5 : 0;
      return { id, ...CAREERS[id], links, relevance: fit / topScore + links * 0.6 + impact };
    })
    .filter((c) => c.title)
    .sort((a, b) => b.relevance - a.relevance || a.title.localeCompare(b.title))
    // "Top match" stays meaningful: only the best few that the student linked to directly.
    .map((c, i) => ({ ...c, boost: c.links > 0 && i < 6 }));

  const shares = toPercentages(scores);

  return {
    scores, shares, sorted, streams, careers, closeCall, skillsCompanion,
    primary: STREAMS[primaryId],
    strengths: deriveStrengths(personalityAnswers),
    profile: buildProfileSummary(),
    interestLabels: [...state.interests].map((id) => INTERESTS.find((i) => i.id === id)?.label).filter(Boolean),
  };
}

function deriveStrengths(personalityAnswers) {
  const strengths = [];
  const groupCounts = {};
  [...state.interests].forEach((id) => {
    const g = INTERESTS.find((i) => i.id === id)?.group;
    if (g) groupCounts[g] = (groupCounts[g] || 0) + 1;
  });
  const topGroup = Object.entries(groupCounts).sort(([, a], [, b]) => b - a)[0];
  const groupLabels = t('groupStrength');
  if (topGroup) strengths.push(groupLabels[topGroup[0]] || topGroup[0]);

  [...state.skills].forEach((id) => {
    const s = SKILL_OPTIONS.find((sk) => sk.id === id);
    if (s) strengths.push(s.label);
  });

  personalityAnswers.forEach(({ questionId, value }) => {
    const q = PERSONALITY_QUESTIONS.find((p) => p.id === questionId);
    const opt = q?.options.find((o) => o.value === value);
    if (opt?.sub) strengths.push(opt.sub);
  });

  return [...new Set(strengths)].slice(0, 8);
}

function buildProfileSummary() {
  const count = state.interests.size;
  const groups = {};
  [...state.interests].forEach((id) => {
    const g = INTERESTS.find((i) => i.id === id)?.group;
    if (g) groups[g] = (groups[g] || 0) + 1;
  });
  const dominant = Object.entries(groups).sort(([, a], [, b]) => b - a)[0];
  return t('profile', { count, grade: state.grade, group: dominant?.[0] });
}

/* ---- UI ------------------------------------------------------------------ */

const ICON_PATHS = {
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  restart: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>',
  share: '<path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/>',
  download: '<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
  chat: '<path d="M20 11.5a8 8 0 0 1-11.8 7L4 20l1.5-4A8 8 0 1 1 20 11.5z"/>',
};
function icon(name, size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name]}</svg>`;
}

function navBar({ back = true, label = t('continue'), action = 'next', disabled = false, status = '', iconName = 'arrow' } = {}) {
  return `
    <div class="ss-nav">
      <div class="ss-nav-inner">
        ${back ? `<button type="button" class="ss-btn ss-btn-icon" data-action="back" aria-label="${t('back')}">${icon('back', 22)}</button>` : ''}
        ${status ? `<span class="ss-nav-status">${status}</span>` : '<span class="ss-nav-spacer"></span>'}
        <button type="button" class="ss-btn ss-btn-primary ss-nav-next" data-action="${action}" ${disabled ? 'disabled' : ''}>${label}${icon(iconName, 18)}</button>
        <span class="ss-nav-hint" aria-hidden="true">${t('pressEnter')}</span>
      </div>
    </div>`;
}

function stepHeader(kicker, title, desc, center = false) {
  return `<div class="ss-step-header${center ? ' ss-step-header--center' : ''}">
    <span class="ss-step-kicker">${kicker}</span>
    <h2 class="ss-step-title">${title}</h2>
    ${desc ? `<p class="ss-step-desc">${desc}</p>` : ''}
  </div>`;
}

const check = () => `<span class="ss-check" aria-hidden="true">${icon('check', 13)}</span>`;

function updateProgress() {
  const name = STEPS[state.step];
  const root = $('.ss-root');
  if (root) root.dataset.step = name;
  const pct = (state.step / (TOTAL_STEPS - 1)) * 100;
  const bar = $('#progress-bar');
  if (bar) bar.style.width = `${pct}%`;
  const segWrap = $('#progress-segments');
  if (segWrap) {
    segWrap.innerHTML = name === 'welcome'
      ? ''
      : STEPS.slice(1).map((_, idx) => {
        const cls = idx + 1 < state.step ? ' is-done' : (idx + 1 === state.step ? ' is-active' : '');
        return `<span class="fms-seg${cls}"></span>`;
      }).join('');
  }
  const stepName = $('#step-name');
  if (stepName) stepName.textContent = t('stepNames')[name];
  const label = $('#step-label');
  if (label) {
    const text = t('stepOf', state.step + 1, TOTAL_STEPS);
    if (label.textContent !== text) {
      label.textContent = text;
      label.classList.remove('ss-tick');
      void label.offsetWidth;
      label.classList.add('ss-tick');
    }
  }
}

/* ---- Motion helpers ------------------------------------------------------
   render() replaces the whole step, so we work out *why* it re-rendered:
   moving forward/back slides the step in from that side; a selection change
   keeps the step still and only pops the item that was just picked. */
const prefersReducedMotion = () =>
  window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let lastPosition = null;
const SELECTABLE = '[data-grade], [data-interest], [data-skill], [data-question], [data-filter]';
const selectionKey = (el) =>
  ['grade', 'interest', 'skill', 'question', 'filter']
    .map((k) => (el.dataset[k] !== undefined ? `${k}:${el.dataset[k]}:${el.dataset.value || ''}` : ''))
    .join('');

function animateScoreBars(app) {
  if (prefersReducedMotion()) return;
  const fills = app.querySelectorAll('.ss-score-fill');
  fills.forEach((fill) => {
    fill.dataset.target = fill.style.width;
    fill.style.transition = 'none';
    fill.style.width = '0%';
  });
  void app.offsetWidth;
  fills.forEach((fill, i) => {
    fill.style.transition = '';
    fill.style.transitionDelay = `${150 + i * 90}ms`;
    fill.style.width = fill.dataset.target;
  });
}

function render() {
  updateProgress();
  const app = $('#app');
  if (!app) return;

  const position = state.step * 100 + (STEPS[state.step] === 'personality' ? state.personalityIndex : 0);
  let mode = 'forward';
  if (lastPosition !== null) {
    if (position === lastPosition) mode = 'update';
    else if (position < lastPosition) mode = 'back';
  }
  lastPosition = position;

  const focusedKey = mode === 'update' && document.activeElement?.matches?.(SELECTABLE)
    ? selectionKey(document.activeElement) : null;
  const wasSelected = new Set(
    mode === 'update' ? [...app.querySelectorAll(`${SELECTABLE}`)].filter((el) => el.classList.contains('selected') || el.classList.contains('active')).map(selectionKey) : []
  );

  const stepName = STEPS[state.step];
  const renderers = {
    welcome: renderWelcome, student: renderStudent, grade: renderGrade, interests: renderInterests,
    skills: renderSkills, personality: renderPersonality, results: renderResults,
    careers: renderCareers, guidance: renderGuidance,
  };
  app.dataset.motion = mode;
  app.innerHTML = renderers[stepName]?.() || '';

  if (mode === 'update') {
    app.querySelectorAll(SELECTABLE).forEach((el) => {
      const on = el.classList.contains('selected') || el.classList.contains('active');
      if (on && !wasSelected.has(selectionKey(el))) el.classList.add('ss-just-selected');
      if (focusedKey && selectionKey(el) === focusedKey) el.focus({ preventScroll: true });
    });
    app.querySelector('.ss-nav-status strong')?.classList.add('ss-bump');
  } else {
    animateScoreBars(app);
    staggerIn(app);
    if (stepName === 'results') celebrateResults(app, mode === 'forward');
  }
  bindEvents();
}

/* ---- Signature motion ---------------------------------------------------- */
let autoAdvanceTimer = null;
// Light tap feedback on Android (iOS Safari has no vibration API). Only after a real tap.
const haptic = (ms = 8) => {
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try { navigator.vibrate?.(ms); } catch (e) { /* unsupported */ }
};

/* Lists and tiles arrive one after another instead of all at once. */
function staggerIn(root) {
  if (prefersReducedMotion()) return;
  root.querySelectorAll('.ss-tile, .ss-row, .ss-career-card, .ss-result-stream, .ss-results-grid > .ss-card, .ss-guidance-steps li, .ss-group-title')
    .forEach((el, i) => {
      el.style.setProperty('--i', Math.min(i, 16));
      el.classList.add('ss-stagger');
    });
}

/* Count the best-fit percentage up and stamp the hero on first arrival. */
function celebrateResults(app, fresh) {
  const num = app.querySelector('.ss-result-hero-pct strong');
  const ring = app.querySelector('.fms-ring-progress');
  const target = parseInt(num?.textContent, 10);
  const circumference = ring ? Number(ring.dataset.c || 326.73) : 0;
  if (num && target && !prefersReducedMotion()) {
    const start = performance.now();
    const dur = 1100;
    num.textContent = '0%';
    if (ring) ring.style.strokeDashoffset = String(circumference);
    const tick = (t) => {
      const p = Math.min(1, (t - start - 250) / dur);
      if (p > 0) {
        const v = Math.round(target * (1 - Math.pow(1 - p, 3)));
        num.textContent = `${v}%`;
        if (ring) ring.style.strokeDashoffset = String(circumference * (1 - v / 100));
      }
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  } else if (ring && target) {
    ring.style.strokeDashoffset = String(circumference * (1 - target / 100));
  }
  const hero = app.querySelector('.ss-result-hero');
  if (!fresh || !hero || prefersReducedMotion()) return;
  hero.classList.add('ss-fresh');
  haptic([8, 30, 8]);
}

/* A short "matching" moment between the last question and the results. */
function showAnalyzing(done) {
  const app = $('#app');
  if (!app || prefersReducedMotion()) { done(); return; }
  updateProgress();
  app.dataset.motion = 'forward';
  app.innerHTML = `
    <div class="ss-step ss-analyzing" role="status" aria-live="polite">
      <div class="fms-analyzing-inner">
        <div class="ss-flow-loader" aria-hidden="true">
          <svg viewBox="0 0 290 190" fill="none">
            <g class="fms-flow-g" style="--i:0;--flow:var(--flow-pcm)"><path class="fms-draw" pathLength="1" d="M18 95C112 95 138 20 254 20" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/><circle cx="266" cy="20" r="6" fill="currentColor"/></g>
            <g class="fms-flow-g" style="--i:1;--flow:var(--flow-pcb)"><path class="fms-draw" pathLength="1" d="M18 95C120 95 160 58 254 58" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/><circle cx="266" cy="58" r="6" fill="currentColor"/></g>
            <g class="fms-flow-g" style="--i:2;--flow:var(--flow-commerce)"><path class="fms-draw" pathLength="1" d="M18 95C130 95 180 95 254 95" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/><circle cx="266" cy="95" r="6" fill="currentColor"/></g>
            <g class="fms-flow-g" style="--i:3;--flow:var(--flow-arts)"><path class="fms-draw" pathLength="1" d="M18 95C120 95 160 132 254 132" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/><circle cx="266" cy="132" r="6" fill="currentColor"/></g>
            <g class="fms-flow-g" style="--i:4;--flow:var(--flow-vocational)"><path class="fms-draw" pathLength="1" d="M18 95C112 95 138 170 254 170" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/><circle cx="266" cy="170" r="6" fill="currentColor"/></g>
            <circle cx="18" cy="95" r="12" class="fms-pulse" />
            <circle cx="18" cy="95" r="8" class="fms-origin" />
          </svg>
        </div>
        <h2 class="ss-step-title">${t('matching')}</h2>
        <ul class="ss-analyzing-steps">
          <li style="--i:0"><span class="fms-badge-check" aria-hidden="true">${icon('check', 13)}</span><span>${t('weighing', state.interests.size)}</span></li>
          <li style="--i:1"><span class="fms-badge-check" aria-hidden="true">${icon('check', 13)}</span><span>${t('adding', state.skills.size)}</span></li>
          <li style="--i:2"><span class="fms-badge-check" aria-hidden="true">${icon('check', 13)}</span><span>${t('reading')}</span></li>
        </ul>
      </div>
    </div>`;
  window.scrollTo({ top: 0 });
  setTimeout(done, 2300);
}

/* Home-page sections fade up as they scroll into view. */
function setupScrollReveal() {
  if (prefersReducedMotion() || !('IntersectionObserver' in window)) return;
  const els = document.querySelectorAll('.ssg-head, .ssg-steps li, .ssg-card, .ssg-note, .ssg-faq, .ssg-cta');
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  els.forEach((el) => {
    const sibs = [...el.parentElement.children];
    el.style.setProperty('--i', Math.min(sibs.indexOf(el), 6));
    el.classList.add('ss-reveal');
    io.observe(el);
  });
}

/* iOS-style: drag the career sheet down to dismiss it. */
function setupSheetDrag(modal) {
  const sheet = modal.querySelector('.ss-modal-content');
  if (!sheet || sheet.dataset.drag) return;
  sheet.dataset.drag = '1';
  let startY = null;
  let dy = 0;
  const narrow = () => window.matchMedia('(max-width: 719px)').matches;
  sheet.addEventListener('touchstart', (e) => {
    if (!narrow() || sheet.scrollTop > 0) { startY = null; return; }
    startY = e.touches[0].clientY; dy = 0;
    sheet.style.transition = 'none';
  }, { passive: true });
  sheet.addEventListener('touchmove', (e) => {
    if (startY === null) return;
    dy = Math.max(0, e.touches[0].clientY - startY);
    if (dy > 0) { sheet.style.transform = `translateY(${dy}px)`; e.cancelable && e.preventDefault(); }
  }, { passive: false });
  sheet.addEventListener('touchend', () => {
    if (startY === null) return;
    sheet.style.transition = '';
    if (dy > 110) closeCareerModal();
    else sheet.style.transform = '';
    startY = null;
  });
}

function renderWelcome() {
  let invalidShared = '';
  if (state.sharedInvalid || state.sharedUnavailable) {
    const title = state.sharedUnavailable ? t('sharedUnavailableTitle') : t('sharedInvalidTitle');
    const body = state.sharedUnavailable ? t('sharedUnavailable') : t('sharedInvalid');
    invalidShared = `
      <div class="ss-shared-banner ss-shared-banner--invalid" role="alert">
        <div><strong>${title}</strong><span>${body}</span></div>
        <button type="button" class="ss-btn ss-btn-primary ss-btn-sm" data-action="next">${t('startExploring')}${icon('arrow', 18)}</button>
      </div>`;
  }

  const isMl = LANG === 'ml';
  const howHref = isMl ? '#ssg-how-ml' : '#ssg-how';
  const stickers = STREAM_IDS.map((id, i) => `
    <li class="fms-sticker fms-sticker--${id}" style="--stream:var(--stream-${id})">
      <div class="fms-sticker-top">
        <img src="${STREAM_ICONS[id]}" alt="" width="44" height="44" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} />
        <svg class="fms-sticker-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg>
      </div>
      <span class="fms-sticker-name">${STREAMS[id].name}</span>
    </li>`).join('');

  return `
    <div class="ss-step ss-welcome">
      <section class="fms-hero" aria-labelledby="welcome-title">
        <div class="fms-hero-grid">
          <div class="fms-hero-copy">
            ${invalidShared}
            <span class="fms-pill fms-rise" style="--i:0">
              <span class="fms-pill-dot" aria-hidden="true"><span class="fms-pulse"></span><span class="fms-dot-core"></span></span>
              ${t('pill')}
            </span>
            <h1 class="fms-hero-title fms-rise" id="welcome-title" style="--i:1">${t('heroTitle')}</h1>
            <figure class="fms-student-collage fms-rise" style="--i:2">
              <span class="fms-collage-blob" aria-hidden="true"></span>
              <span class="fms-torn-paper" aria-hidden="true"></span>
              <div class="fms-photo fms-photo-main">
                <img src="images/streamsphere/streamsphere-hero.webp" alt="${isMl ? 'കരിയർ വഴികൾ തേടുന്ന വിദ്യാർത്ഥികളുടെ ചിത്രം' : 'Students exploring career paths together'}" width="1200" height="800" fetchpriority="high" />
                <span class="fms-photo-tape" aria-hidden="true"></span>
              </div>
              <div class="fms-photo fms-photo-friends">
                <img src="images/streamsphere/hero/hero-student-lilac.webp" alt="${isMl ? 'സന്തോഷത്തോടെ ചിരിക്കുന്ന വിദ്യാർത്ഥിയുടെ ചിത്രം' : 'Smiling student exploring streams'}" width="520" height="520" loading="eager" decoding="async" />
              </div>
              <figcaption class="fms-collage-note fms-collage-note-top">
                ${isMl ? 'വലിയ സ്വപ്നങ്ങൾ.<br />ചെറിയ ചുവടുകൾ.' : 'Big dreams.<br />Small steps.'}
              </figcaption>
              <span class="fms-collage-note fms-collage-note-bottom">
                ${isMl ? 'നിങ്ങളുടെ ഭാവി.<br />നിങ്ങളുടെ വഴി.' : 'Your future.<br />Your own path.'}
                <svg class="fms-note-arrow" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg>
              </span>
              <span class="fms-collage-smile" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/></svg>
              </span>
              <span class="fms-collage-heart" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>
              </span>
            </figure>
            <p class="fms-hero-sub fms-rise" style="--i:2">${t('heroSub')}</p>
            <div class="fms-hero-actions fms-rise" style="--i:3">
              <button type="button" class="fms-cta-pill fms-cta-hero" data-action="next">
                <span>${t('startExploring')}</span>
                <span class="fms-cta-circle" aria-hidden="true">${icon('arrow', 18)}</span>
              </button>
              <a href="${howHref}" class="fms-btn-ghost">${t('howItWorks')}</a>
            </div>
            <ul class="fms-facts fms-rise" style="--i:4">
              <li><strong>50+</strong><span>${t('factCareers')}</span></li>
              <li><strong>5</strong><span>${t('factStreams')}</span></li>
              <li><strong>${TOTAL_STEPS}</strong><span>${t('factSteps')}</span></li>
            </ul>
          </div>

          <div class="fms-scrapbook fms-rise" style="--i:4">
            <div class="fms-paper">
              <div class="fms-paper-head">
                <span class="fms-paper-title">${t('floatTitle')}</span>
                <span class="fms-seal" aria-hidden="true">05</span>
              </div>
              <ul class="fms-sticker-grid">${stickers}</ul>
              <p class="fms-paper-foot">${t('floatSub')}</p>
            </div>
            <svg class="fms-sparkle" width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4M22 5h-4"/></svg>
          </div>
        </div>
      </section>
    </div>`;
}

/* ---- Student profile and sheet sync -------------------------------------- */
let progressTimer = null;
let progressDirty = false;
let progressSaving = null;
let studentGeneration = 0;

function snapshotAnswers() {
  return {
    grade: state.grade,
    interests: [...state.interests],
    skills: [...state.skills],
    personality: { ...state.personality },
    personalityIndex: state.personalityIndex,
    currentStep: STEPS[state.step],
  };
}

function applyAnswersSnapshot(answers) {
  const a = answers && typeof answers === 'object' ? answers : {};
  state.grade = typeof a.grade === 'string' && GRADE_OPTIONS.some((g) => g.id === a.grade) ? a.grade : null;
  const interestIds = Array.isArray(a.interests) ? a.interests : [];
  state.interests = new Set(interestIds.filter((id) => INTERESTS.some((i) => i.id === id)));
  const skillIds = Array.isArray(a.skills) ? a.skills : [];
  state.skills = new Set(skillIds.filter((id) => SKILL_OPTIONS.some((sk) => sk.id === id)));
  const savedPersonality = a.personality && typeof a.personality === 'object' ? a.personality : {};
  const personality = {};
  PERSONALITY_QUESTIONS.forEach((q) => {
    const value = savedPersonality[q.id];
    if (q.options.some((o) => o.value === value)) personality[q.id] = value;
  });
  state.personality = personality;
  const idx = Number.isInteger(a.personalityIndex) ? a.personalityIndex : 0;
  state.personalityIndex = Math.max(0, Math.min(PERSONALITY_QUESTIONS.length - 1, idx));
  state.recommendations = null;
  state.careerFilter = 'all';
  state.careerSearch = '';
  shareCard = null;
  shareCardKey = '';
}

function resumeStepFor(student) {
  const a = student.answers || {};
  const hasGrade = Boolean(a.grade || student.grade);
  const hasInterests = Array.isArray(a.interests) && a.interests.length > 0;
  const hasSkills = Array.isArray(a.skills) && a.skills.length > 0;
  const current = a.currentStep;
  if (current === 'personality' && hasGrade && hasInterests && hasSkills) return 'personality';
  if (current === 'skills' && hasGrade && hasInterests) return 'skills';
  if (current === 'interests' && hasGrade) return 'interests';
  if (current === 'results' && hasGrade && hasInterests && hasSkills) return 'personality';
  return 'grade';
}

function cancelProgressSync() {
  clearTimeout(progressTimer);
  progressTimer = null;
  progressDirty = false;
  progressSaving = null;
  studentGeneration += 1;
}

function queueProgressSync(delay = 450) {
  if (!state.student || state.shared || state.student.status === 'Completed') return;
  const stepName = STEPS[state.step];
  if (['welcome', 'student', 'results', 'careers', 'guidance'].includes(stepName)) return;
  clearTimeout(progressTimer);
  progressDirty = true;
  progressTimer = setTimeout(() => {
    progressTimer = null;
    flushProgressSync();
  }, delay);
}

async function flushProgressSync() {
  clearTimeout(progressTimer);
  progressTimer = null;
  if (!state.student || state.shared) return true;
  if (progressSaving) {
    try { await progressSaving; } catch (e) { /* handled below */ }
  }
  if (!progressDirty) return true;
  if (!state.student || state.shared || state.student.status === 'Completed') return true;

  progressDirty = false;
  const student = state.student;
  const generation = studentGeneration;
  const answers = snapshotAnswers();
  if (answers.currentStep === 'results') answers.currentStep = 'personality';
  const run = apiPost(`/${encodeURIComponent(student.studentId)}/progress`, {
    accessToken: student.accessToken,
    answers,
    language: LANG,
  }).then(() => true).catch(() => false);
  progressSaving = run;
  const ok = await run;
  if (progressSaving === run) progressSaving = null;
  if (generation !== studentGeneration || state.student?.studentId !== student.studentId) return true;
  if (!ok) {
    progressDirty = true;
    return false;
  }
  if (progressDirty) return flushProgressSync();
  return true;
}

function clearSharedLink() {
  if (location.hash.startsWith('#r=')) history.replaceState(null, '', location.pathname + location.search);
}

function resetAssessmentState() {
  clearTimeout(autoAdvanceTimer);
  cancelProgressSync();
  Object.assign(state, {
    grade: null,
    interests: new Set(),
    skills: new Set(),
    personality: {},
    personalityIndex: 0,
    recommendations: null,
    careerFilter: 'all',
    careerSearch: '',
    shared: false,
    sharedInvalid: false,
    sharedUnavailable: false,
    sharedToken: null,
    student: null,
    auth: newAuthState(),
    roster: { status: 'idle', items: [] },
    resultSaveStatus: 'idle',
    resultUrl: '',
    resultToken: '',
  });
  shareCard = null;
  shareCardKey = '';
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
}

function renderStudentRoster() {
  const ready = state.roster.status === 'ready' && state.roster.items.length > 0;
  return `<details class="ss-roster" id="student-roster"${ready ? '' : ' hidden'}>
    <summary>${t('studentRosterTitle')}</summary>
    <p class="ss-roster-note">${t('studentRosterNote')}</p>
    <div class="ss-roster-list" id="student-roster-list">${ready ? renderRosterList() : ''}</div>
  </details>`;
}

function renderRosterList() {
  if (!state.roster.items.length) return `<p class="ss-empty">${t('studentRosterEmpty')}</p>`;
  return state.roster.items.map((student, index) => {
    const percent = Number(student.progress?.percent) || 0;
    return `<button type="button" class="ss-roster-item" data-roster-index="${index}">
      <span class="ss-roster-main"><strong>${escapeHtml(student.name || t('studentFallbackName'))}</strong><small>${escapeHtml(student.studentId)} · ${escapeHtml(student.phone)}</small></span>
      <span class="ss-roster-side"><span>${escapeHtml(t('studentStatus', student.status))}</span><b>${percent}%</b></span>
    </button>`;
  }).join('');
}

function bindRosterItems(container) {
  if (!container) return;
  container.querySelectorAll('[data-roster-index]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.auth.busy) return;
      const student = state.roster.items[Number(btn.dataset.rosterIndex)];
      if (!student) return;
      state.auth.phone = student.phone || '';
      state.auth.mode = 'verify';
      state.auth.error = '';
      state.auth.fieldErrors = {};
      haptic();
      render();
      $('#student-phone')?.focus();
    });
  });
}

function updateRosterDom() {
  const details = $('#student-roster');
  if (!details) return;
  const ready = state.roster.status === 'ready' && state.roster.items.length > 0;
  details.hidden = !ready;
  if (!ready) return;
  const list = $('#student-roster-list');
  if (list) {
    list.innerHTML = renderRosterList();
    bindRosterItems(list);
  }
}

function maybeLoadRoster() {
  if (state.roster.status !== 'idle') return;
  state.roster.status = 'loading';
  apiGet('').then((data) => {
    state.roster.items = Array.isArray(data.students) ? data.students : [];
    state.roster.status = 'ready';
    updateRosterDom();
  }).catch(() => {
    state.roster.items = [];
    state.roster.status = 'unavailable';
    updateRosterDom();
  });
}

function renderStudent() {
  const auth = state.auth;
  const fieldErrors = auth.fieldErrors || {};
  const busy = auth.busy;
  const registerMode = auth.mode === 'register';
  const gradeChoices = GRADE_OPTIONS.map((g) => {
    const selected = auth.grade === g.id;
    return `<button type="button" class="ss-auth-grade-btn${selected ? ' selected' : ''}" data-auth-grade="${g.id}" aria-pressed="${selected}" ${busy ? 'disabled' : ''}>
      <span aria-hidden="true">${g.icon}</span><span>${g.label}</span>${selected ? check() : ''}
    </button>`;
  }).join('');
  const phoneError = fieldErrors.phone ? `<span class="ss-field-error" id="student-phone-error">${t('studentPhoneError')}</span>` : '';
  const submitLabel = busy ? t(registerMode ? 'studentCreating' : 'studentFinding') : t(registerMode ? 'studentCreate' : 'studentFind');

  return `
    <div class="ss-step ss-step--narrow ss-student-step">
      ${stepHeader(t('step', STEPS.indexOf('student') + 1), t('studentTitle'), t('studentIntro'))}
      <form class="ss-student-form" id="student-form" novalidate>
        <div class="ss-field">
          <label for="student-phone">${t('studentPhone')}</label>
          <input id="student-phone" name="phone" type="tel" inputmode="tel" maxlength="20" autocomplete="tel-national" value="${escapeHtml(auth.phone)}" placeholder="${t('studentPhonePlaceholder')}" aria-invalid="${fieldErrors.phone ? 'true' : 'false'}"${fieldErrors.phone ? ' aria-describedby="student-phone-error"' : ''} ${busy ? 'disabled' : ''} required />
          ${phoneError}
        </div>
        ${registerMode ? `
          <div class="ss-auth-new">
            <h3 class="ss-auth-new-title">${t('studentNewTitle')}</h3>
            <p class="ss-auth-new-intro">${t('studentNewIntro')}</p>
            <fieldset class="ss-auth-grade">
              <legend>${t('studentGrade')}</legend>
              <div class="ss-auth-grade-grid">${gradeChoices}</div>
            </fieldset>
            ${fieldErrors.grade ? `<span class="ss-field-error">${t('studentCheckFields')}</span>` : ''}
          </div>` : `<p class="ss-form-note">${t('studentVerifyNote')}</p>`}
        ${auth.error ? `<p class="ss-form-error" role="alert">${t(auth.error)}</p>` : ''}
        <button type="submit" class="ss-btn ss-btn-primary ss-btn-lg ss-student-submit" ${busy ? 'disabled' : ''}>${submitLabel}${busy ? '' : icon('arrow', 18)}</button>
        ${registerMode ? `<button type="button" class="ss-auth-switch" data-auth-mode="verify" ${busy ? 'disabled' : ''}>${t('studentSwitchVerify')}</button>` : ''}
        <p class="ss-form-data-note">${t('studentDataNote')}</p>
      </form>
      ${renderStudentRoster()}
    </div>`;
}

function focusStudentField(field) {
  if (field === 'phone') $('#student-phone')?.focus();
  else if (field === 'grade') $('#app [data-auth-grade]')?.focus();
}

async function enterExistingStudent(student) {
  if (student.status === 'Completed') {
    state.student = student;
    applyAnswersSnapshot(student.answers);
    state.resultUrl = student.resultUrl || '';
    state.resultSaveStatus = 'saved';
    state.shared = false;
    state.sharedInvalid = false;
    state.sharedUnavailable = false;
    state.sharedToken = null;
    state.auth = newAuthState();
    state.step = STEPS.indexOf('results');
    render();
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    return;
  }
  await startStudentSession(student);
}

async function startStudentSession(student) {
  const accessToken = student.accessToken;
  const data = await apiPost(`/${encodeURIComponent(student.studentId)}/start`, {
    accessToken,
    language: LANG,
  });
  const started = data.student;
  state.student = { ...started, accessToken };
  applyAnswersSnapshot(started.answers);
  state.resultSaveStatus = 'idle';
  state.resultUrl = '';
  state.resultToken = '';
  state.shared = false;
  state.sharedInvalid = false;
  state.sharedUnavailable = false;
  state.sharedToken = null;
  state.auth = newAuthState();
  state.roster = { status: 'idle', items: [] };
  const next = resumeStepFor(started);
  state.step = STEPS.indexOf(next);
  studentGeneration += 1;
  render();
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}

async function submitStudentForm() {
  const auth = state.auth;
  if (auth.busy) return;
  const rawPhone = auth.phone.trim();
  const digits = rawPhone.replace(/\D/g, '');
  const national = digits.length === 12 && digits.startsWith('91')
    ? digits.slice(2)
    : digits.length === 11 && digits.startsWith('0') ? digits.slice(1) : digits;
  const errors = {};
  if (!/^[6-9]\d{9}$/.test(national)) errors.phone = true;
  if (auth.mode === 'register' && !auth.grade) errors.grade = true;
  auth.phone = rawPhone;
  if (Object.keys(errors).length) {
    auth.fieldErrors = errors;
    auth.error = '';
    render();
    focusStudentField(Object.keys(errors)[0]);
    return;
  }

  auth.fieldErrors = {};
  auth.error = '';
  auth.busy = true;
  render();
  try {
    if (auth.mode === 'verify') {
      const data = await apiPost('/verify', { phone: rawPhone });
      if (!data.found) {
        auth.busy = false;
        auth.mode = 'register';
        auth.grade = null;
        auth.error = '';
        render();
        return;
      }
      await enterExistingStudent(data.student);
      return;
    }
    const data = await apiPost('/register', {
      phone: rawPhone,
      grade: auth.grade,
      language: LANG,
    });
    await startStudentSession(data.student);
  } catch (error) {
    if (STEPS[state.step] !== 'student') return;
    auth.busy = false;
    if (error.code === 'phone_already_registered') {
      auth.mode = 'verify';
      auth.fieldErrors = {};
      auth.error = 'studentPhoneExists';
    } else {
      const fields = Array.isArray(error.fields) ? error.fields : [];
      const fieldErrors = {};
      if (fields.includes('phone')) fieldErrors.phone = true;
      if (fields.includes('grade')) fieldErrors.grade = true;
      auth.fieldErrors = fieldErrors;
      auth.error = error.code === 'invalid_request' && Object.keys(fieldErrors).length === 0
        ? 'studentCheckFields'
        : studentErrorKey(error);
    }
    render();
    const firstError = Object.keys(auth.fieldErrors)[0];
    if (firstError) focusStudentField(firstError);
  }
}

function renderGrade() {
  const rows = GRADE_OPTIONS.map((g, n) => {
    const sel = state.grade === g.id;
    return `<button type="button" class="ss-row ss-grade-card${sel ? ' selected' : ''}" data-grade="${g.id}" role="radio" aria-checked="${sel}">
      <span class="ss-row-icon">${g.icon}</span>
      <kbd class="ss-key" aria-hidden="true">${n + 1}</kbd>
      <span class="ss-row-text"><strong>${g.label}</strong><span>${g.desc}</span></span>
      <span class="ss-radio" aria-hidden="true"></span>
    </button>`;
  }).join('');

  return `
    <div class="ss-step ss-step--narrow ss-step--grade">
      ${stepHeader(t('step', STEPS.indexOf('grade') + 1), t('gradeTitle'), t('gradeDesc'))}
      <div class="ss-list ss-grade-list" role="radiogroup" aria-label="${t('gradeAria')}">${rows}</div>
    </div>
    ${navBar({ disabled: !state.grade, back: false })}`;
}

function renderInterests() {
  const groupHtml = INTEREST_GROUPS.map(({ id, icon: gIcon, label }) => {
    const items = INTERESTS.filter((i) => i.group === id);
    const picked = items.filter((i) => state.interests.has(i.id)).length;
    const cards = items.map((item) => {
      const sel = state.interests.has(item.id);
      return `<button type="button" class="ss-tile ss-interest-card${sel ? ' selected' : ''}" data-interest="${item.id}" aria-pressed="${sel}">
        <span class="ss-tile-icon">${item.icon}</span>
        <span class="ss-interest-label">${item.label}</span>
        <span class="ss-interest-desc">${item.desc}</span>
        ${check()}
      </button>`;
    }).join('');
    return `<section class="ss-interest-group">
      <h3 class="ss-group-title"><span>${gIcon}</span>${label}${picked ? `<em>${picked}</em>` : ''}</h3>
      <div class="ss-interest-grid">${cards}</div>
    </section>`;
  }).join('');

  const count = state.interests.size;
  return `
    <div class="ss-step">
      ${stepHeader(t('step', STEPS.indexOf('interests') + 1), t('interestsTitle'), t('interestsDesc', INTERESTS.length))}
      ${groupHtml}
    </div>
    ${navBar({ disabled: count < 1, status: `${t('selected', count)}${count >= 3 ? ` <span class="ss-ok">${icon('check', 14)}</span>` : ''}` })}`;
}

function renderSkills() {
  const cards = SKILL_OPTIONS.map((s) => {
    const sel = state.skills.has(s.id);
    return `<button type="button" class="ss-tile ss-skill-card${sel ? ' selected' : ''}" data-skill="${s.id}" aria-pressed="${sel}">
      <span class="ss-tile-icon">${s.icon}</span>
      <span class="ss-interest-label">${s.label}</span>
      ${check()}
    </button>`;
  }).join('');

  const count = state.skills.size;
  return `
    <div class="ss-step">
      ${stepHeader(t('step', STEPS.indexOf('skills') + 1), t('skillsTitle'), t('skillsDesc'))}
      <div class="ss-skill-grid">${cards}</div>
    </div>
    ${navBar({ disabled: count < 1, status: t('selected', count) })}`;
}

function renderPersonality() {
  const q = PERSONALITY_QUESTIONS[state.personalityIndex];
  const answered = state.personality[q.id];
  const total = PERSONALITY_QUESTIONS.length;

  const options = q.options.map((opt, n) => {
    const sel = answered === opt.value;
    return `<button type="button" class="ss-row ss-option-card${sel ? ' selected' : ''}" data-question="${q.id}" data-value="${opt.value}" role="radio" aria-checked="${sel}">
      <kbd class="ss-key" aria-hidden="true">${n + 1}</kbd>
      <span class="ss-row-text"><strong class="ss-option-label">${opt.label}</strong><span class="ss-option-sub">${opt.sub}</span></span>
      <span class="ss-radio" aria-hidden="true"></span>
    </button>`;
  }).join('');

  const isLast = state.personalityIndex >= total - 1;
  return `
    <div class="ss-step ss-step--narrow ss-step--question">
      <div class="ss-personality-dots" aria-hidden="true">${PERSONALITY_QUESTIONS.map((_, i) =>
        `<span class="ss-dot${i === state.personalityIndex ? ' active' : ''}${state.personality[PERSONALITY_QUESTIONS[i].id] ? ' done' : ''}"></span>`
      ).join('')}</div>
      ${stepHeader(t('questionKicker', state.personalityIndex + 1, total), q.question, q.hint)}
      <div class="ss-list" role="radiogroup" aria-label="${escapeHtml(q.question)}">${options}</div>
    </div>
    ${navBar({ action: 'personality-next', disabled: !answered, label: isLast ? t('seeResults') : t('next') })}`;
}

const STREAM_COLORS = { pcm: '#0F766E', pcb: '#6D5BD0', commerce: '#B86E16', arts: '#BE4B6E', vocational: '#2C6FAF' };

function renderScoreChart(sorted, shares, primaryId) {
  const topShare = Math.max(1, ...sorted.map(([id]) => shares[id] || 0));
  return sorted.map(([id]) => {
    const pct = shares[id] || 0;
    const width = Math.round((pct / topShare) * 100);
    return `<div class="ss-score-row" style="--stream:${STREAM_COLORS[id]}">
      <span class="ss-score-label">${STREAMS[id].name}${id === primaryId ? ` <span class="ss-score-best">${t('bestFit')}</span>` : ''}</span>
      <span class="ss-score-pct">${pct}%</span>
      <div class="ss-score-track" role="img" aria-label="${t('chartAria', STREAMS[id].name, pct)}"><div class="ss-score-fill" style="width:${width}%"></div></div>
    </div>`;
  }).join('');
}

function resultSaveMarkup() {
  const status = state.resultSaveStatus;
  if (status === 'saved') {
    return `<span class="ss-save-dot" aria-hidden="true">${icon('check', 14)}</span><span>${t('resultSaved')}</span>`;
  }
  if (status === 'error') {
    return `<span class="ss-save-dot ss-save-dot--error" aria-hidden="true">!</span><span>${t('resultSaveFailed')}</span><button type="button" class="ss-btn ss-btn-secondary ss-btn-sm" data-action="retry-result">${t('resultRetry')}</button>`;
  }
  return `<span class="ss-save-spinner" aria-hidden="true"></span><span>${t('resultSaving')}</span>`;
}

function updateResultSaveStatus() {
  const el = $('#result-save-status');
  if (!el || state.shared) return;
  el.className = `ss-save-status ss-save-status--${state.resultSaveStatus}`;
  el.innerHTML = resultSaveMarkup();
  const retry = el.querySelector('[data-action="retry-result"]');
  retry?.addEventListener('click', () => {
    if (state.resultSaveStatus === 'error') ensureResultSaved();
  });
}

async function ensureResultSaved() {
  if (state.shared || !state.student || !state.recommendations) return;
  if (state.resultSaveStatus === 'saving' || state.resultSaveStatus === 'saved') return;
  state.resultSaveStatus = 'saving';
  updateResultSaveStatus();
  clearTimeout(progressTimer);
  progressTimer = null;
  if (progressDirty || progressSaving) {
    try { await flushProgressSync(); } catch (e) { /* result still carries the full profile */ }
  }
  const rec = state.recommendations;
  const answers = snapshotAnswers();
  const student = state.student;
  const generation = studentGeneration;
  try {
    const data = await apiPost(`/${encodeURIComponent(student.studentId)}/result`, {
      accessToken: student.accessToken,
      answers,
      shares: rec.shares,
      primaryStreamId: rec.primary.id,
      recommendedCareers: rec.careers.slice(0, 6).map((c) => c.title),
      strengths: rec.strengths,
      language: LANG,
    });
    if (generation !== studentGeneration || state.student?.studentId !== student.studentId) return;
    state.resultToken = data.resultToken;
    state.resultUrl = data.resultUrl || '';
    state.student = { ...student, status: 'Completed', resultUrl: state.resultUrl };
    state.resultSaveStatus = 'saved';
    progressDirty = false;
  } catch (error) {
    if (generation !== studentGeneration || state.student?.studentId !== student.studentId) return;
    state.resultSaveStatus = 'error';
  }
  updateResultSaveStatus();
}

function renderResults() {
  if (!state.recommendations) state.recommendations = getRecommendations();
  const { streams, strengths, profile, sorted, shares, interestLabels, closeCall, skillsCompanion, primary } = state.recommendations;
  const after12 = state.grade === 'after-12';
  const tagList = (items, cls = 'ss-tag') => items.map((t) => `<span class="${cls}">${t}</span>`).join('');

  const streamCards = streams.map((stream, i) => `
    <article class="ss-result-stream ss-result-stream--${stream.id}">
      <div class="ss-result-stream-header">
        ${streamIcon(stream.id, '', 'ss-result-stream-icon')}
        <div>
          <span class="ss-result-rank">${i === 0 ? t('bestFit') : t('alsoFits', shares[stream.id])}</span>
          <h3>${stream.name}</h3>
          <p class="ss-stream-tagline">${stream.tagline}</p>
        </div>
      </div>
      <p class="ss-result-desc">${stream.description}</p>
      ${after12 ? '' : `<div class="ss-result-section">
        <h4>${t('subjects1112')}</h4>
        <div class="ss-tags">${tagList(stream.subjects11)}</div>
      </div>`}
      <div class="ss-result-section">
        <h4>${after12 ? t('degreeOptions') : t('degreesLeadTo')}</h4>
        <div class="ss-tags">${tagList(stream.degrees)}</div>
      </div>
      <div class="ss-result-section">
        <h4>${after12 ? t('examsPlan') : t('examsLater')}</h4>
        <div class="ss-tags">${tagList(stream.entranceExams, 'ss-tag ss-tag-exam')}</div>
      </div>
      <div class="ss-myth-fact">
        <div class="ss-myth"><strong>${t('myths')}</strong><ul>${stream.myths.map((m) => `<li>${m}</li>`).join('')}</ul></div>
        <div class="ss-fact"><strong>${t('facts')}</strong><ul>${stream.facts.map((f) => `<li>${f}</li>`).join('')}</ul></div>
      </div>
    </article>
  `).join('');

  const vocationalIds = new Set(STREAMS.vocational.careers);
  const companionPaths = state.recommendations.careers
    .filter((c) => vocationalIds.has(c.id)).slice(0, 3).map((c) => c.title).join(', ') || t('pairFallback');
  const companionCard = skillsCompanion ? `
    <div class="ss-card ss-note-card ss-companion-card">
      ${streamIcon('vocational', '', 'ss-companion-icon')}
      <div><h4>${t('pairTitle')}</h4>
      <p>${t('pairText', primary.name, companionPaths)}</p></div>
    </div>` : '';

  const closeCallNote = closeCall ? `
    <div class="ss-card ss-note-card ss-closecall-card">
      <p>${t('closeCall', primary.name, closeCall.name)}</p>
    </div>` : '';

  const heading = after12 ? t('resultsHeading12') : t('resultsHeading10');
  const listHeading = after12 ? t('recFields') : (streams.length > 1 ? t('recStreams') : t('recStream'));

  const shared = state.shared;
  const sharedBanner = shared ? `
    <div class="ss-shared-banner">
      <div><strong>${t('sharedTitle')}</strong><span>${t('sharedSub')}</span></div>
      <button type="button" class="ss-btn ss-btn-accent ss-btn-sm" data-action="restart">${t('takeQuiz')}</button>
    </div>` : '';
  const saveStatus = shared ? '' : `<div id="result-save-status" class="ss-save-status ss-save-status--${state.resultSaveStatus}" role="status" aria-live="polite">${resultSaveMarkup()}</div>`;

  return `
    <div class="ss-step ss-step--wide">
      ${sharedBanner}
      ${stepHeader(shared ? t('sharedKicker') : t('yourResults'), shared ? t('sharedHeading') : heading, shared ? '' : profile, true)}
      ${saveStatus}

      <div class="ss-result-hero ss-result-stream--${primary.id}">
        <div class="ss-result-hero-main">
          ${streamIcon(primary.id, '', 'ss-result-hero-icon')}
          <div>
            <span class="ss-result-hero-kicker">${shared ? t('bestFit') : t('yourBestFit')}</span>
            <h3>${primary.name}</h3>
            <p>${primary.tagline}</p>
          </div>
        </div>
        <div class="ss-result-hero-pct">
          <svg class="fms-ring-svg" viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r="52" fill="none" class="fms-ring-track" stroke-width="9" />
            <circle cx="60" cy="60" r="52" fill="none" class="fms-ring-progress" data-c="326.73" stroke-width="9" stroke-linecap="round" stroke-dasharray="326.73" stroke-dashoffset="0" />
          </svg>
          <div class="fms-ring-copy"><strong>${shares[primary.id]}%</strong><span>${shared ? t('ofTheirProfile') : t('ofYourProfile')}</span></div>
        </div>
      </div>

      <div class="ss-share" aria-label="${t('shareThis')}">
        <button type="button" class="ss-btn ss-btn-primary ss-share-main" data-share="native">${icon('share', 18)}${shared ? t('shareThis') : t('shareMine')}</button>
        <div class="ss-share-row">
          <button type="button" class="ss-share-chip ss-share-wa" data-share="whatsapp">${icon('chat', 18)}${t('whatsapp')}</button>
          <button type="button" class="ss-share-chip" data-share="image">${icon('download', 18)}${t('saveImage')}</button>
          <button type="button" class="ss-share-chip" data-share="link">${icon('link', 18)}${t('copyLink')}</button>
        </div>
        <p class="ss-share-note">${t('sharePrivacyNote')}</p>
      </div>

      ${closeCallNote}

      <div class="ss-results-layout">
      <aside class="ss-results-aside">
      <div class="ss-results-grid">
        <div class="ss-card ss-chart-card">
          <h4>${t('answersSplit')}</h4>
          <p class="ss-chart-note">${t('chartNote')}</p>
          ${renderScoreChart(sorted, shares, primary.id)}
        </div>
        <div class="ss-card ss-profile-card">
          <h4>${t('yourInterests')}</h4>
          <div class="ss-tags">${interestLabels.map((l) => `<span class="ss-tag ss-tag-strength">${l}</span>`).join('')}</div>
          <h4 class="ss-mt">${t('strengthsTraits')}</h4>
          <div class="ss-tags">${strengths.map((s) => `<span class="ss-tag ss-tag-trait">${s}</span>`).join('')}</div>
        </div>
      </div>
      </aside>

      <div class="ss-results-main">
        <h3 class="ss-section-heading">${listHeading}</h3>
        ${streamCards}
        ${companionCard}
      </div>
      </div>

      <p class="ss-footnote">${t('resultsFootnote')}</p>
    </div>
    ${navBar({ label: t('exploreCareers', state.recommendations.careers.length), back: false })}`;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function matchesCareer(c) {
  const matchFilter = state.careerFilter === 'all' || c.category === state.careerFilter;
  const q = state.careerSearch.trim().toLowerCase();
  if (!q) return matchFilter;
  const haystack = [c.title, englishCareerTitle(c.id), c.category, c.stream, ...(c.roles || [])].join(' ').toLowerCase();
  return matchFilter && haystack.includes(q);
}

function careerCard(career) {
  const salary = career.salary?.split('→')[0]?.trim() || '';
  return `
    <button type="button" class="ss-career-card${career.boost ? ' ss-career-boost' : ''}" data-career="${career.id}">
      <span class="ss-career-body">
        <span class="ss-career-top">
          <span class="ss-career-cat">${career.category}</span>
          ${career.boost ? `<span class="ss-badge">${t('topMatch')}</span>` : ''}
        </span>
        <span class="ss-career-title">${career.title}</span>
        <span class="ss-career-stream">${career.stream}</span>
        ${salary ? `<span class="ss-career-sal">${salary}</span>` : ''}
      </span>
      <span class="ss-career-link" aria-hidden="true">${icon('chevron', 18)}</span>
    </button>`;
}

function renderCareers() {
  if (!state.recommendations) state.recommendations = getRecommendations();
  const { careers } = state.recommendations;

  const categories = ['all', ...new Set(careers.map((c) => c.category))];
  if (!categories.includes(state.careerFilter)) state.careerFilter = 'all';
  const filterBtns = categories.map((cat) => {
    const active = state.careerFilter === cat ? ' active' : '';
    const label = cat === 'all' ? t('all') : cat;
    return `<button type="button" class="ss-filter-btn${active}" data-filter="${cat}">${label}</button>`;
  }).join('');

  const filtered = careers.filter(matchesCareer);
  const cards = filtered.map(careerCard).join('');
  const topCount = careers.filter((c) => c.boost).length;

  return `
    <div class="ss-step ss-step--wide">
      ${stepHeader(t('step', STEPS.indexOf('careers') + 1), t('careersTitle'), t('careersDesc', careers.length, topCount > 0))}
      <div class="ss-career-tools">
        <label class="ss-search-wrap">
          ${icon('search', 18)}
          <input type="search" class="ss-search" placeholder="${t('searchPh')}" aria-label="${t('searchPh')}" value="${escapeHtml(state.careerSearch)}" data-action="search" />
        </label>
        <div class="ss-filter-bar" role="tablist">${filterBtns}</div>
      </div>
      <div class="ss-career-count">${t('shown', filtered.length)}</div>
      <div class="ss-career-grid">${cards || `<p class="ss-empty">${t('noMatch')}</p>`}</div>
    </div>
    ${navBar({ label: t('nextSteps') })}
    <div id="career-modal" class="ss-modal hidden" aria-hidden="true">
      <div class="ss-modal-backdrop" data-action="close-modal"></div>
      <div class="ss-modal-content" role="dialog" aria-modal="true" aria-labelledby="career-modal-title">
        <div class="ss-modal-grabber" aria-hidden="true"></div>
        <button type="button" class="ss-modal-close" data-action="close-modal" aria-label="${t('close')}">${icon('close', 18)}</button>
        <div id="career-modal-body"></div>
      </div>
    </div>`;
}

function renderCareerModal(careerId) {
  const c = CAREERS[careerId];
  if (!c) return '';
  const list = (items) => (items || []).map((i) => `<li>${i}</li>`).join('');
  const tags = (items) => (items || []).map((i) => `<span class="ss-tag">${i}</span>`).join('');
  const section = (title, body, cls = '') => `<section class="ss-modal-section ${cls}"><h4>${title}</h4>${body}</section>`;

  const related = (c.related || []).map((id) => {
    const r = CAREERS[id];
    return r ? `<button type="button" class="ss-related-btn" data-career="${id}">${r.title}${icon('chevron', 14)}</button>` : '';
  }).join('');

  return `
    <div class="ss-modal-header">
      <span class="ss-career-cat">${c.category}</span>
      <h2 id="career-modal-title">${c.title}</h2>
      <p class="ss-modal-overview">${c.overview || ''}</p>
    </div>
    <dl class="ss-modal-facts">
      <div><dt>${t('salaryRange')}</dt><dd>${c.salary}</dd></div>
      <div><dt>${t('stream')}</dt><dd>${c.stream}</dd></div>
      <div><dt>${t('duration')}</dt><dd>${c.duration}</dd></div>
      <div><dt>${t('workEnv')}</dt><dd>${c.environment}</dd></div>
    </dl>
    ${c.dayInLife ? section(t('dayInLife'), `<p>${c.dayInLife}</p>`) : ''}
    ${section(t('keySubjects'), `<div class="ss-tags">${tags(c.subjects)}</div>`)}
    ${section(t('skillsNeeded'), `<div class="ss-tags">${tags(c.skills)}</div>`)}
    ${c.exams?.length ? section(t('entranceExams'), `<div class="ss-tags">${tags(c.exams)}</div>`) : ''}
    ${c.institutes?.length ? section(t('topInstitutes'), `<div class="ss-tags">${tags(c.institutes)}</div>`) : ''}
    <div class="ss-proscons">
      ${section(t('pros'), `<ul class="ss-pros">${list(c.pros)}</ul>`)}
      ${section(t('cons'), `<ul class="ss-cons">${list(c.cons)}</ul>`)}
    </div>
    ${section(t('futureScope'), `<p>${c.scope}</p>`)}
    ${c.certs?.length ? section(t('certifications'), `<div class="ss-tags">${tags(c.certs)}</div>`) : ''}
    ${c.trends?.length ? section(t('trends'), `<div class="ss-tags">${tags(c.trends)}</div>`) : ''}
    ${section(t('jobRoles'), `<ul class="ss-roles">${list(c.roles)}</ul>`)}
    ${related ? section(t('relatedCareers'), `<div class="ss-related">${related}</div>`) : ''}`;
}

function renderGuidance() {
  const gradeTip = state.grade === 'after-10' ? t('tip10') : state.grade === 'after-12' ? t('tip12') : t('tipExplore');

  return `
    <div class="ss-step ss-step--narrow ss-guidance">
      <div class="ss-guidance-hero">
        <span class="ss-step-kicker">${t('step', STEPS.indexOf('guidance') + 1)}</span>
        <h2 class="ss-step-title">${t('journeyTitle')}</h2>
        <blockquote>${t('journeyQuote')}</blockquote>
      </div>
      <ol class="ss-guidance-steps">
        <li><strong>${t('g1')}</strong><p>${gradeTip}</p></li>
        <li><strong>${t('g2')}</strong><p>${t('g2p')}</p></li>
        <li><strong>${t('g3')}</strong><p>${t('g3p')}</p></li>
        <li><strong>${t('g4')}</strong><p>${t('g4p')}</p></li>
      </ol>
      <p class="ss-footnote">${t('guidanceNote')}</p>
    </div>
    ${navBar({ action: 'restart', label: t('startOver'), iconName: 'restart' })}`;
}

function goTo(step) {
  state.step = step;
  if (state.student && !state.shared && step > STEPS.indexOf('student') && step < STEPS.indexOf('results')) {
    queueProgressSync();
  }
  render();
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}

function bindEvents() {
  $$('#app [data-action="next"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (STEPS[state.step] === 'personality') return;
      if (STEPS[state.step] === 'welcome') {
        state.sharedInvalid = false;
        state.sharedUnavailable = false;
        clearSharedLink();
      }
      if (STEPS[state.step] === 'skills') state.personalityIndex = 0;
      if (['grade', 'interests', 'skills'].includes(STEPS[state.step])) state.recommendations = null;
      goTo(state.step + 1);
    });
  });

  $$('#app [data-action="back"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      clearTimeout(autoAdvanceTimer);
      if (STEPS[state.step] === 'personality' && state.personalityIndex > 0) {
        state.personalityIndex--;
        render();
        queueProgressSync();
        return;
      }
      if (STEPS[state.step] === 'personality') { goTo(STEPS.indexOf('skills')); return; }
      if (STEPS[state.step] === 'results') return;
      goTo(Math.max(0, state.step - 1));
    });
  });

  $$('#app [data-action="restart"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const wasShared = state.shared;
      resetAssessmentState();
      goTo(wasShared ? STEPS.indexOf('student') : 0);
    });
  });

  $$('#app [data-action="retry-result"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.resultSaveStatus === 'error') ensureResultSaved();
    });
  });

  $$('#app [data-share]').forEach((btn) => {
    btn.addEventListener('click', () => handleShare(btn.dataset.share));
  });
  if (STEPS[state.step] === 'results') prepareShareCard();

  const studentForm = $('#student-form');
  if (studentForm) {
    const phoneInput = $('#student-phone');
    phoneInput?.addEventListener('input', (e) => {
      state.auth.phone = e.target.value;
      if (state.auth.fieldErrors.phone) {
        delete state.auth.fieldErrors.phone;
        phoneInput.setAttribute('aria-invalid', 'false');
      }
    });
    studentForm.addEventListener('submit', (e) => {
      e.preventDefault();
      submitStudentForm();
    });
    $$('#app [data-auth-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.auth.mode = btn.dataset.authMode === 'register' ? 'register' : 'verify';
        state.auth.error = '';
        state.auth.fieldErrors = {};
        render();
      });
    });
    $$('#app [data-auth-grade]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.auth.grade = btn.dataset.authGrade;
        if (state.auth.fieldErrors.grade) delete state.auth.fieldErrors.grade;
        haptic();
        render();
      });
    });
    bindRosterItems($('#student-roster-list'));
    maybeLoadRoster();
  }

  $$('#app [data-grade]').forEach((btn) => {
    btn.addEventListener('click', () => {
      haptic();
      state.grade = btn.dataset.grade;
      render();
      queueProgressSync();
    });
  });

  $$('#app [data-interest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.interest;
      state.interests.has(id) ? state.interests.delete(id) : state.interests.add(id);
      haptic();
      render();
      queueProgressSync();
    });
  });

  $$('#app [data-skill]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.skill;
      state.skills.has(id) ? state.skills.delete(id) : state.skills.add(id);
      haptic();
      render();
      queueProgressSync();
    });
  });

  // Answering a question moves on by itself after a beat (the last one waits for "See my results").
  $$('#app [data-question]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.personality[btn.dataset.question] = btn.dataset.value;
      haptic();
      render();
      queueProgressSync();
      clearTimeout(autoAdvanceTimer);
      const idx = state.personalityIndex;
      if (idx < PERSONALITY_QUESTIONS.length - 1) {
        autoAdvanceTimer = setTimeout(() => {
          if (STEPS[state.step] === 'personality' && state.personalityIndex === idx) {
            state.personalityIndex++;
            render();
            queueProgressSync();
          }
        }, 450);
      }
    });
  });

  $$('#app [data-action="personality-next"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      clearTimeout(autoAdvanceTimer);
      if (state.personalityIndex < PERSONALITY_QUESTIONS.length - 1) {
        state.personalityIndex++;
        render();
        queueProgressSync();
      } else {
        state.recommendations = null;
        showAnalyzing(() => goTo(STEPS.indexOf('results')));
      }
    });
  });

  $$('#app [data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => { state.careerFilter = btn.dataset.filter; render(); });
  });

  const searchInput = $('input[data-action="search"]');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.careerSearch = e.target.value;
      const grid = $('.ss-career-grid');
      const count = $('.ss-career-count');
      if (!state.recommendations) return;
      const filtered = state.recommendations.careers.filter(matchesCareer);
      if (grid) {
        grid.innerHTML = filtered.map(careerCard).join('') || `<p class="ss-empty">${t('noMatch')}</p>`;
        bindCareerCards(grid);
      }
      if (count) count.textContent = t('shown', filtered.length);
    });
  }

  bindCareerCards($('.ss-career-grid'));
  bindModalClose();
  if (STEPS[state.step] === 'results' && !state.shared && state.resultSaveStatus === 'idle') ensureResultSaved();
}

function bindCareerCards(root) {
  if (!root) return;
  root.querySelectorAll('[data-career]').forEach((btn) => {
    btn.addEventListener('click', () => openCareerModal(btn.dataset.career));
  });
}

let modalReturnFocus = null;
function syncScrollLock() {
  const careerOpen = $('#career-modal')?.classList.contains('hidden') === false;
  document.documentElement.classList.toggle('ss-lock', careerOpen || langPickerOpen() || menuOpen());
}

function openCareerModal(careerId) {
  const modal = $('#career-modal');
  const body = $('#career-modal-body');
  if (!modal || !body) return;
  if (modal.classList.contains('hidden')) modalReturnFocus = document.activeElement;
  body.innerHTML = renderCareerModal(careerId);
  clearTimeout(closeTimer);
  modal.classList.remove('hidden', 'closing');
  modal.setAttribute('aria-hidden', 'false');
  syncScrollLock();
  const content = modal.querySelector('.ss-modal-content');
  if (content) { content.scrollTop = 0; content.style.transform = ''; }
  bindCareerCards(body);
  setupSheetDrag(modal);
  haptic();
  modal.querySelector('.ss-modal-close')?.focus({ preventScroll: true });
}

let closeTimer = null;
function closeCareerModal() {
  const modal = $('#career-modal');
  if (!modal || modal.classList.contains('hidden') || modal.classList.contains('closing')) return;
  const finish = () => {
    modal.classList.add('hidden');
    modal.classList.remove('closing');
    const content = modal.querySelector('.ss-modal-content');
    if (content) content.style.transform = '';
    modal.setAttribute('aria-hidden', 'true');
    syncScrollLock();
    modalReturnFocus?.focus?.({ preventScroll: true });
  };
  if (prefersReducedMotion()) { finish(); return; }
  modal.classList.add('closing');
  closeTimer = setTimeout(finish, 260);
}

function bindModalClose() {
  $$('#app [data-action="close-modal"]').forEach((el) => el.addEventListener('click', closeCareerModal));
}

/* Desktop keyboard shortcuts: 1-9 pick an answer, Enter continues. */
let tabbing = false; // true while the user is moving focus with Tab, false after a mouse/touch press
function handleShortcut(e) {
  if (e.key === 'Tab') tabbing = true;
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  if (state.step === 0 || langPickerOpen()) return;
  const modal = $('#career-modal');
  if (modal && !modal.classList.contains('hidden')) return;
  const t = e.target;
  if (t?.matches?.('input, textarea, select, [contenteditable]')) return;
  if (/^[1-9]$/.test(e.key)) {
    const el = $$('#app [data-question], #app [data-grade]')[Number(e.key) - 1];
    if (el) { e.preventDefault(); el.click(); }
    return;
  }
  if (e.key === 'Enter') {
    // Enter keeps its normal meaning on buttons and links the user reached with the
    // keyboard; after a mouse click (no visible focus) it means "continue".
    if (tabbing && t?.matches?.('a, button') && !t.matches('[data-question], [data-grade], .ss-nav-next')) return;
    const next = $('#app .ss-nav-next');
    if (next && !next.disabled) { e.preventDefault(); next.click(); }
  }
}

/* ---- Language ------------------------------------------------------------
   First visit: a picker asks for English or Malayalam before anything else.
   The choice is remembered; the header button reopens the picker. The
   Malayalam content file is only downloaded when someone picks Malayalam. */
let mlLoading = null;
function loadLanguageData(lang) {
  if (lang !== 'ml' || typeof ML_CONTENT !== 'undefined') return Promise.resolve(true);
  if (!mlLoading) {
    mlLoading = new Promise((resolve) => {
      const sc = document.createElement('script');
      sc.src = 'assets/streamsphere-ml.js?v=1';
      sc.onload = () => resolve(true);
      sc.onerror = () => { mlLoading = null; resolve(false); };
      document.head.appendChild(sc);
    });
  }
  return mlLoading;
}

async function switchLanguage(lang, { remember = true } = {}) {
  const ok = await loadLanguageData(lang);
  setLanguage(ok ? lang : 'en');
  if (remember && ok) rememberLanguage(lang);
  state.recommendations = null;
  shareCard = null;
  updateLangButton();
  if (document.getElementById('app')) render();
  if (state.student && !state.shared) queueProgressSync(0);
}

function updateLangButton() {
  $$('[data-lang-code]').forEach((code) => { code.textContent = t('langCode'); });
  $('.ss-lang-btn')?.setAttribute('aria-label', `${t('langButton')} / Language`);
}

let langReturnFocus = null;
function openLanguagePicker({ firstVisit = false } = {}) {
  const sheet = $('#lang-sheet');
  if (!sheet) return;
  langReturnFocus = firstVisit ? null : document.activeElement;
  sheet.hidden = false;
  sheet.classList.toggle('ss-lang-first', firstVisit);
  sheet.classList.remove('closing');
  syncScrollLock();
  const current = sheet.querySelector(`[data-lang-choice="${LANG}"]`);
  (firstVisit ? sheet.querySelector('[data-lang-choice]') : current)?.focus({ preventScroll: true });
}

function closeLanguagePicker() {
  const sheet = $('#lang-sheet');
  if (!sheet || sheet.hidden) return;
  const finish = () => {
    sheet.hidden = true;
    sheet.classList.remove('closing');
    syncScrollLock();
    langReturnFocus?.focus?.({ preventScroll: true });
  };
  if (prefersReducedMotion()) { finish(); return; }
  sheet.classList.add('closing');
  setTimeout(finish, 220);
}

function langPickerOpen() {
  const sheet = $('#lang-sheet');
  return Boolean(sheet && !sheet.hidden);
}

function setupLanguagePicker() {
  const sheet = $('#lang-sheet');
  if (!sheet) return;
  sheet.querySelectorAll('[data-lang-choice]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      haptic();
      await switchLanguage(btn.dataset.langChoice);
      closeLanguagePicker();
    });
  });
  // Dismissing without choosing is only allowed once a language is set.
  sheet.querySelectorAll('[data-lang-close]').forEach((el) => el.addEventListener('click', () => {
    if (!sheet.classList.contains('ss-lang-first')) closeLanguagePicker();
  }));
  $$('[data-lang-open]').forEach((btn) => btn.addEventListener('click', () => openLanguagePicker()));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && langPickerOpen() && !sheet.classList.contains('ss-lang-first')) closeLanguagePicker();
  });
}

let menuReturnFocus = null;
let menuCloseTimer = null;
function menuOpen() {
  const sheet = $('#menu-sheet');
  return Boolean(sheet && !sheet.hidden);
}

function openMenu() {
  const sheet = $('#menu-sheet');
  if (!sheet || (!sheet.hidden && !sheet.classList.contains('closing'))) return;
  clearTimeout(menuCloseTimer);
  menuReturnFocus = $('.ss-menu-btn') || document.activeElement;
  sheet.hidden = false;
  sheet.classList.remove('closing');
  $('.ss-menu-btn')?.setAttribute('aria-expanded', 'true');
  syncScrollLock();
  sheet.querySelector('.ss-menu-close')?.focus({ preventScroll: true });
}

function closeMenu({ immediate = false, restoreFocus = true } = {}) {
  const sheet = $('#menu-sheet');
  if (!sheet || sheet.hidden) return;
  $('.ss-menu-btn')?.setAttribute('aria-expanded', 'false');
  clearTimeout(menuCloseTimer);
  const finish = () => {
    sheet.hidden = true;
    sheet.classList.remove('closing');
    syncScrollLock();
    if (restoreFocus) menuReturnFocus?.focus?.({ preventScroll: true });
  };
  if (immediate || prefersReducedMotion()) { finish(); return; }
  sheet.classList.add('closing');
  menuCloseTimer = setTimeout(finish, 220);
}

function setupMobileMenu() {
  const sheet = $('#menu-sheet');
  const trigger = $('.ss-menu-btn');
  if (!sheet || !trigger) return;
  trigger.addEventListener('click', () => {
    haptic();
    openMenu();
  });
  sheet.querySelectorAll('[data-menu-close]').forEach((el) => el.addEventListener('click', () => closeMenu()));
  sheet.querySelectorAll('.ss-menu-links a').forEach((link) => {
    link.addEventListener('click', () => closeMenu({ immediate: true, restoreFocus: false }));
  });
  sheet.querySelector('[data-menu-language]')?.addEventListener('click', () => {
    haptic();
    closeMenu({ immediate: true, restoreFocus: true });
    openLanguagePicker();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menuOpen()) closeMenu();
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth >= 900 && menuOpen()) closeMenu({ immediate: true, restoreFocus: false });
  });
}

async function bootStreamSphere() {
  const saved = savedLanguage();
  const ok = await loadLanguageData(saved || 'en');
  setLanguage(saved && ok ? saved : 'en');
  if (saved && ok && new URLSearchParams(location.search).get('lang')) rememberLanguage(saved);
  setupLanguagePicker();
  setupMobileMenu();
  updateLangButton();
  await initStreamSphere();
  if (!saved) openLanguagePicker({ firstVisit: true });
}

async function initStreamSphere() {
  lastPosition = null;
  // Static "Start" buttons live outside #app, so they are bound once here.
  if (!initStreamSphere.bound) {
    initStreamSphere.bound = true;
    $$('[data-start]').forEach((btn) => btn.addEventListener('click', () => {
      if (state.step === 0) {
        state.sharedInvalid = false;
        state.sharedUnavailable = false;
        clearSharedLink();
        goTo(STEPS.indexOf('student'));
      }
    }));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !langPickerOpen()) closeCareerModal(); });
    document.addEventListener('keydown', handleShortcut);
    document.addEventListener('pointerdown', () => { tabbing = false; }, true);
    setupScrollReveal();
  }

  // Opened from a shared link: tokenized sheet results load from the API; legacy links decode locally.
  if (location.hash.startsWith('#r=')) {
    const code = location.hash.slice(3);
    if (STUDENT_TOKEN_RE.test(code)) {
      state.sharedToken = code;
      const app = $('#app');
      if (app) {
        app.dataset.motion = 'forward';
        app.innerHTML = `<div class="ss-step ss-step--narrow ss-shared-loading" role="status"><p class="ss-empty">${t('sharedLoading')}</p></div>`;
      }
      try {
        const data = await apiGet(`/result?token=${encodeURIComponent(code)}`);
        applyAnswersSnapshot(data.result?.answers);
        state.shared = true;
        state.sharedInvalid = false;
        state.sharedUnavailable = false;
        state.student = null;
        state.resultSaveStatus = 'saved';
        state.resultUrl = '';
        state.resultToken = '';
        state.step = STEPS.indexOf('results');
      } catch (error) {
        state.shared = false;
        state.sharedToken = null;
        if (error.status === 404 || error.code === 'result_not_found') {
          history.replaceState(null, '', location.pathname + location.search);
          state.sharedInvalid = true;
          state.sharedUnavailable = false;
        } else {
          state.sharedInvalid = false;
          state.sharedUnavailable = true;
        }
        state.step = 0;
      }
    } else if (decodeResult(code)) {
      state.shared = true;
      state.sharedInvalid = false;
      state.sharedUnavailable = false;
      state.sharedToken = null;
      state.student = null;
      state.resultSaveStatus = 'saved';
      state.recommendations = null;
      state.step = STEPS.indexOf('results');
    } else {
      history.replaceState(null, '', location.pathname + location.search);
      state.shared = false;
      state.sharedToken = null;
      state.sharedInvalid = true;
      state.sharedUnavailable = false;
      state.recommendations = null;
      state.step = 0;
    }
  }
  if (document.getElementById('app')) render();
}

/* ---- Sharing --------------------------------------------------------------
   A result link packs the answers into the URL (#r=…) so whoever opens it sees
   the same result page. The image card is a 1080×1920 story-sized PNG. */
function encodeResult() {
  const idx = (list, ids) => ids.map((id) => list.findIndex((x) => x.id === id)).filter((n) => n >= 0).map((n) => n.toString(36)).join('-');
  const g = GRADE_OPTIONS.findIndex((o) => o.id === state.grade);
  const p = PERSONALITY_QUESTIONS.map((q) => {
    const k = q.options.findIndex((o) => o.value === state.personality[q.id]);
    return k < 0 ? 'x' : k.toString(36);
  }).join('');
  return ['1', g, idx(INTERESTS, [...state.interests]), idx(SKILL_OPTIONS, [...state.skills]), p].join('.');
}

function decodeResult(code) {
  try {
    const parts = decodeURIComponent(code).split('.');
    if (parts.length !== 5) return false;
    const [v, gs, is, ss, ps] = parts;
    if (v !== '1') return false;

    const parseIndex = (token, list) => {
      if (!/^[0-9a-z]+$/.test(token)) return -1;
      const index = parseInt(token, 36);
      if (!Number.isInteger(index) || index < 0 || index >= list.length || index.toString(36) !== token) return -1;
      return index;
    };
    const parseList = (value, list) => {
      if (!value) return null;
      const tokens = value.split('-');
      if (tokens.length > list.length) return null;
      const seen = new Set();
      const indices = [];
      for (const token of tokens) {
        const index = parseIndex(token, list);
        if (index < 0 || seen.has(index)) return null;
        seen.add(index);
        indices.push(index);
      }
      return indices;
    };

    const gradeIndex = parseIndex(gs, GRADE_OPTIONS);
    if (gradeIndex < 0) return false;
    const interestIndices = parseList(is, INTERESTS);
    if (!interestIndices) return false;
    const skillIndices = parseList(ss, SKILL_OPTIONS);
    if (!skillIndices) return false;
    if (ps.length !== PERSONALITY_QUESTIONS.length) return false;

    const personality = {};
    for (let n = 0; n < PERSONALITY_QUESTIONS.length; n++) {
      const q = PERSONALITY_QUESTIONS[n];
      const choice = parseIndex(ps[n], q.options);
      if (choice < 0) return false;
      personality[q.id] = q.options[choice].value;
    }

    Object.assign(state, {
      grade: GRADE_OPTIONS[gradeIndex].id,
      interests: new Set(interestIndices.map((index) => INTERESTS[index].id)),
      skills: new Set(skillIndices.map((index) => SKILL_OPTIONS[index].id)),
      personality,
      personalityIndex: PERSONALITY_QUESTIONS.length - 1,
    });
    return true;
  } catch (e) {
    return false;
  }
}

function tokenShareUrl(token) {
  const url = new URL(`${location.origin}${location.pathname}`);
  url.searchParams.set('lang', LANG);
  url.hash = `r=${token}`;
  return url.href;
}

function shareUrl() {
  if (state.shared) {
    return state.sharedToken ? tokenShareUrl(state.sharedToken) : tokenShareUrl(encodeResult());
  }
  if (state.resultUrl) {
    try {
      const url = new URL(state.resultUrl, location.href);
      url.searchParams.set('lang', LANG);
      return url.href;
    } catch (e) { /* fall through to the answer-encoded link */ }
  }
  return tokenShareUrl(encodeResult());
}

function shareText() {
  const { primary, shares } = state.recommendations;
  return t(state.shared ? 'shareTextShared' : 'shareTextMine', primary.name, shares[primary.id], shareUrl());
}

function toast(message) {
  document.querySelector('.ss-toast')?.remove();
  const el = document.createElement('div');
  el.className = 'ss-toast';
  el.setAttribute('role', 'status');
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.classList.add('out'), 2000);
  setTimeout(() => el.remove(), 2400);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    // Plain http on a LAN address has no clipboard API.
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapLines(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  words.forEach((w) => {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; } else line = test;
  });
  if (line) lines.push(line);
  return lines;
}

async function drawShareCard() {
  const { primary, shares, sorted } = state.recommendations;
  const W = 1080;
  const H = 1920;
  const PAD = 90;
  const INK = '#12271E';
  const PAPER = '#F4EFE3';
  const LIME = '#D6F15A';
  const MUTED = 'rgba(18, 39, 30, 0.68)';
  const isMl = LANG === 'ml';
  const DISPLAY = isMl ? '"Anek Malayalam", sans-serif' : '"Fraunces", Georgia, serif';
  const UI = isMl ? '"Anek Malayalam", sans-serif' : '"Instrument Sans", Arial, sans-serif';
  const BRAND = '"Fraunces", Georgia, serif';
  if (document.fonts?.load) {
    try {
      const loads = [
        document.fonts.load('700 42px "Fraunces"', 'FitMy'),
        document.fonts.load('italic 600 42px "Fraunces"', 'Stream'),
      ];
      if (isMl) loads.push(document.fonts.load('600 64px "Anek Malayalam"', 'മലയാളം'));
      else loads.push(
        document.fonts.load('700 48px "Fraunces"', 'Science (PCM)'),
        document.fonts.load('700 48px "Instrument Sans"', 'FitMyStream'),
      );
      await Promise.all(loads);
    } catch (e) { /* fall back */ }
  }

  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');

  // Paper ground and field-note frame.
  x.fillStyle = PAPER; x.fillRect(0, 0, W, H);
  x.strokeStyle = INK; x.lineWidth = 3; x.strokeRect(48, 48, W - 96, H - 96);

  // Header: mark, wordmark, issue number.
  const mark = await loadImage('images/streamsphere/fitmystream-mark.svg');
  if (mark) x.drawImage(mark, PAD, 82, 64, 64);
  x.fillStyle = INK; x.textBaseline = 'alphabetic'; x.textAlign = 'left';
  const brandX = PAD + 78;
  x.font = `700 42px ${BRAND}`;
  const brandFitWidth = x.measureText('FitMy').width;
  x.font = `italic 600 42px ${BRAND}`;
  const brandStreamWidth = x.measureText('Stream').width;
  x.fillStyle = LIME;
  x.fillRect(brandX + brandFitWidth - 1, 114, brandStreamWidth + 4, 14);
  x.fillStyle = INK;
  x.font = `700 42px ${BRAND}`;
  x.fillText('FitMy', brandX, 130);
  x.font = `italic 600 42px ${BRAND}`;
  x.fillText('Stream', brandX + brandFitWidth + 1, 130);
  x.textAlign = 'right'; x.font = `700 26px ${UI}`;
  x.fillText('No. 05', W - PAD, 124);
  x.textAlign = 'left';
  x.fillStyle = INK; x.fillRect(PAD, 178, W - PAD * 2, 3);

  // Kicker with highlighter stroke.
  const kicker = state.shared ? t('cardKickerShared') : t('cardKickerMine');
  x.font = `700 26px ${UI}`;
  const kw = Math.min(x.measureText(kicker).width, W - PAD * 2 - 24);
  x.fillStyle = LIME; x.fillRect(PAD - 6, 220, kw + 22, 38);
  x.fillStyle = INK; x.fillText(kicker, PAD, 250);

  // Best-fit stream name.
  let nameSize = 104;
  let nameLines = [];
  for (; nameSize >= 76; nameSize -= 4) {
    x.font = `700 ${nameSize}px ${DISPLAY}`;
    nameLines = wrapLines(x, primary.name, W - PAD * 2);
    if (nameLines.length <= 2) break;
  }
  x.fillStyle = INK;
  const nameTop = 394;
  const nameLead = nameSize * 1.02;
  nameLines.forEach((line, n) => x.fillText(line, PAD, nameTop + n * nameLead));

  // Tagline.
  const tagTop = nameTop + (nameLines.length - 1) * nameLead + nameSize * 0.55 + 54;
  x.fillStyle = MUTED; x.font = `400 37px ${UI}`;
  const tagLines = wrapLines(x, primary.tagline, W - PAD * 2).slice(0, 3);
  tagLines.forEach((line, n) => x.fillText(line, PAD, tagTop + n * 48));

  // Lime percentage stamp, centred in the gap before the split panel.
  const stampW = 430;
  const stampH = 236;
  const panelY = 1194;
  const tagBottom = tagTop + Math.max(0, tagLines.length - 1) * 48 + 10;
  const stampY = Math.min(900, Math.round((tagBottom + panelY - stampH) / 2));
  x.fillStyle = LIME; x.fillRect(PAD, stampY, stampW, stampH);
  x.strokeStyle = INK; x.lineWidth = 4; x.strokeRect(PAD, stampY, stampW, stampH);
  let pctSize = 154;
  const pct = `${shares[primary.id]}%`;
  do {
    x.font = `700 ${pctSize}px ${DISPLAY}`;
    if (x.measureText(pct).width <= stampW - 44) break;
    pctSize -= 6;
  } while (pctSize > 90);
  x.fillStyle = INK;
  x.fillText(pct, PAD + 22, stampY + 166);
  x.font = `700 24px ${UI}`;
  x.fillText(t('cardOfProfile'), PAD + 26, stampY + 210);

  // Framed stream icon and five-flow watermark.
  const icon = await loadImage(STREAM_ICONS[primary.id]);
  const frameX = 574;
  const frameY = stampY + 20;
  x.fillStyle = PAPER; x.fillRect(frameX, frameY, 178, 178);
  x.strokeStyle = INK; x.lineWidth = 4; x.strokeRect(frameX, frameY, 178, 178);
  if (icon) x.drawImage(icon, frameX + 27, frameY + 27, 124, 124);
  const flowIds = ['pcm', 'pcb', 'commerce', 'arts', 'vocational'];
  const flowY = flowIds.map((_, n) => stampY + 22 + n * 48);
  x.strokeStyle = INK; x.lineWidth = 4; x.fillStyle = INK;
  x.beginPath(); x.arc(820, stampY + 118, 7, 0, Math.PI * 2); x.fill();
  flowIds.forEach((id, n) => {
    x.strokeStyle = STREAM_COLORS[id]; x.lineWidth = 5; x.lineCap = 'round';
    x.beginPath();
    x.moveTo(828, stampY + 118);
    x.bezierCurveTo(888, stampY + 118, 914, flowY[n], 986, flowY[n]);
    x.stroke();
    x.fillStyle = STREAM_COLORS[id];
    x.beginPath(); x.arc(992, flowY[n], 6, 0, Math.PI * 2); x.fill();
  });

  // Split panel.
  const panelX = PAD;
  const panelW = W - PAD * 2;
  const panelH = 486;
  x.fillStyle = INK; rr(x, panelX, panelY, panelW, panelH, 8); x.fill();
  const inset = 34;
  x.fillStyle = LIME; x.font = `700 25px ${UI}`;
  x.fillText(t('cardSplit'), panelX + inset, panelY + 58);
  x.fillStyle = 'rgba(244, 239, 227, 0.22)'; x.fillRect(panelX + inset, panelY + 82, panelW - inset * 2, 2);

  const rows = sorted.slice(0, 5);
  const topShare = Math.max(1, ...rows.map(([id]) => shares[id] || 0));
  const barX = panelX + inset;
  const barW = panelW - inset * 2;
  rows.forEach(([id], n) => {
    const ry = panelY + 136 + n * 72;
    x.fillStyle = PAPER; x.textAlign = 'left'; x.font = `600 31px ${UI}`;
    x.fillText(STREAMS[id].name, barX, ry);
    x.textAlign = 'right'; x.font = `700 31px ${UI}`;
    x.fillText(`${shares[id] || 0}%`, panelX + panelW - inset, ry);
    x.textAlign = 'left';
    const barY = ry + 16;
    x.fillStyle = 'rgba(244, 239, 227, 0.16)'; x.fillRect(barX, barY, barW, 9);
    x.fillStyle = STREAM_COLORS[id]; x.fillRect(barX, barY, Math.max(10, barW * ((shares[id] || 0) / topShare)), 9);
  });

  // Call to action.
  x.fillStyle = 'rgba(18, 39, 30, 0.25)'; x.fillRect(PAD, 1718, W - PAD * 2, 2);
  let ctaSize = 44;
  let cta = t('cardCta');
  do {
    x.font = `700 ${ctaSize}px ${UI}`;
    if (x.measureText(cta).width <= W - PAD * 2) break;
    ctaSize -= 2;
  } while (ctaSize > 30);
  x.fillStyle = INK;
  x.fillText(cta, PAD, 1782);
  const cw = x.measureText(cta).width;
  x.fillStyle = LIME; x.fillRect(PAD, 1794, cw, 10);
  x.fillStyle = MUTED; x.font = `600 29px ${UI}`;
  x.fillText(location.host || 'fitmystream', PAD, 1846);

  return new Promise((resolve) => c.toBlob(resolve, 'image/png'));
}

/* Built ahead of time so the share sheet opens straight from the tap
   (Safari drops the tap if we make it wait for the drawing). */
let shareCard = null;
let shareCardKey = '';
function prepareShareCard() {
  if (!state.recommendations) return null;
  const key = `${shareUrl()}|${state.shared ? 1 : 0}|${LANG}`;
  if (!shareCard || shareCardKey !== key) {
    shareCardKey = key;
    shareCard = drawShareCard();
  }
  return shareCard;
}

function downloadBlob(blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `fitmystream-${state.recommendations.primary.id}-match.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

async function handleShare(kind) {
  haptic();
  if (kind === 'whatsapp') {
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText())}`, '_blank', 'noopener');
    return;
  }
  if (kind === 'link') {
    toast(await copyText(shareUrl()) ? t('linkCopied') : t('linkFailed'));
    return;
  }
  const blob = await prepareShareCard();
  if (kind === 'image') {
    if (blob) { downloadBlob(blob); toast(t('imageSaved')); }
    return;
  }
  // Native share sheet: image + text where the phone supports it.
  const title = t('shareTitle');
  const file = blob && new File([blob], `fitmystream-${state.recommendations.primary.id}-match.png`, { type: 'image/png' });
  try {
    if (file && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title, text: shareText() });
    } else if (navigator.share) {
      await navigator.share({ title, text: shareText(), url: shareUrl() });
    } else {
      if (blob) downloadBlob(blob);
      await copyText(shareUrl());
      toast(t('imageSavedLink'));
    }
  } catch (e) {
    if (e?.name !== 'AbortError') toast(t('shareUnavailable'));
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootStreamSphere);
} else {
  bootStreamSphere();
}

window.StreamSphereInit = initStreamSphere;
