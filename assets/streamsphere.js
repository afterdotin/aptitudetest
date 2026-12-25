/* FitMyStream – App logic (data in streamsphere-data.js) */

const STEPS = ['welcome', 'student', 'grade', 'interests', 'skills', 'personality', 'profile', 'results', 'careers', 'guidance'];
const TOTAL_STEPS = STEPS.length;
const STUDENT_TOKEN_RE = /^[A-Za-z0-9_-]{16,128}$/;
const PROFILE_STUDY_OPTIONS = {
  'after-10': [
    { id: 'class-11', label: 'Class 11' },
    { id: 'class-12', label: 'Class 12' },
    { id: 'other', label: 'Other' },
  ],
  'after-12': [
    { id: 'college', label: 'College' },
    { id: 'other', label: 'Other' },
  ],
  exploring: [
    { id: 'class-8', label: 'Class 8' },
    { id: 'class-9', label: 'Class 9' },
    { id: 'class-10', label: 'Class 10' },
    { id: 'other', label: 'Other' },
  ],
};
const PROFILE_STREAM_OPTIONS = [
  { id: 'science', label: 'Science' },
  { id: 'humanities', label: 'Humanities' },
  { id: 'commerce', label: 'Commerce' },
];

function emptyStudentProfile() {
  return { name: '', currentlyStudying: '', stream: '', futureInterestedCourse: '' };
}

function newAuthState() {
  return { phone: '', grade: null, plusTwoStream: null, mode: 'verify', busy: false, error: '', fieldErrors: {} };
}

const state = {
  step: 0,
  grade: null, plusTwoStream: null,
  interests: new Set(),
  skills: new Set(),
  personality: {},
  personalityIndex: 0,
  areaIndex: 0,
  recommendations: null,
  careerFilter: 'all',
  careerSearch: '',
  shared: false,
  sharedInvalid: false,
  sharedUnavailable: false,
  sharedToken: null,
  student: null,
  auth: newAuthState(),
  profile: emptyStudentProfile(),
  profileErrors: {},
  profileSaving: false,
  profileError: '',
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
  pcm: 'images/streamsphere/pcm.webp',
  pcb: 'images/streamsphere/pcb.webp',
  commerce: 'images/streamsphere/commerce.webp',
  arts: 'images/streamsphere/arts.webp',
  vocational: 'images/streamsphere/vocational.webp',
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
function toPercentages(scores, ids = STREAM_IDS) {
  const total = ids.reduce((a, id) => a + scores[id], 0) || 1;
  const raw = ids.map((id) => ({ id, exact: (scores[id] / total) * 100 }));
  raw.forEach((r) => { r.floor = Math.floor(r.exact); });
  let left = 100 - raw.reduce((a, r) => a + r.floor, 0);
  [...raw].sort((a, b) => (b.exact - b.floor) - (a.exact - a.floor)).forEach((r) => { if (left > 0) { r.floor += 1; left -= 1; } });
  return Object.fromEntries(raw.map((r) => [r.id, r.floor]));
}

function getRecommendations() {
  const personalityAnswers = Object.entries(state.personality).map(([questionId, value]) => ({ questionId, value }));
  const scores = calculateScores([...state.interests], [...state.skills], personalityAnswers);
  if (plusStream()) return courseRecommendations(scores, personalityAnswers);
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
  cap: '<path d="m2 9 10-5 10 5-10 5zM6 11v6q6 4 12 0v-6M22 9v7"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  down: '<path d="M12 4v16m-6-6 6 6 6-6"/>',
  layers: '<path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/>',
  case: '<rect x="2" y="7" width="20" height="14" rx="3"/><path d="M8 7V4h8v3M2 12q10 4 20 0M12 13v3"/>',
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
    skills: renderSkills, personality: renderPersonality, profile: renderProfile, results: renderResults,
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
    if (stepName !== 'personality') staggerIn(app);
    if (stepName === 'results') celebrateResults(app, mode === 'forward');
  }
  bindEvents();
}

/* ---- Signature motion ---------------------------------------------------- */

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
  const hero = app.querySelector('.match-photo');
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
  }, { rootMargin: '0px 0px -4% 0px', threshold: 0.04 });
  const isDesktop = window.matchMedia('(min-width: 768px)').matches;
  els.forEach((el) => {
    const sibs = [...el.parentElement.children];
    el.style.setProperty('--i', Math.min(sibs.indexOf(el), 6));
    el.classList.add('ss-reveal');
    const rect = el.getBoundingClientRect();
    if (isDesktop && rect.top < window.innerHeight * 1.15) {
      el.classList.add('in');
    } else {
      io.observe(el);
    }
  });
  if (isDesktop) {
    // Ensure hash-linked sections reveal immediately when jumped to.
    window.addEventListener('hashchange', () => {
      const target = location.hash ? document.querySelector(location.hash) : null;
      if (!target) return;
      target.querySelectorAll('.ss-reveal').forEach((el) => el.classList.add('in'));
      if (target.classList.contains('ss-reveal')) target.classList.add('in');
    });
  }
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
  return `
    <div class="ss-step ss-welcome">
      <section class="journey" aria-labelledby="welcome-title">
        <div class="journey-photo" aria-hidden="true">
          <img class="journey-art" srcset="images/streamsphere/sky-mobile.webp 828w, images/streamsphere/sky.webp 1122w" sizes="(max-width: 767px) 100vw, 48vw" src="images/streamsphere/sky.webp" alt="" fetchpriority="high">
          <div class="sky-type">${isMl ? 'ഇനി<br>എന്ത്?' : 'WHAT’S<br>NEXT?'}</div>
        </div>
        <div class="journey-copy fms-rise">
          ${invalidShared}
          <div class="journey-label">${icon('cap',22)}${isMl ? 'പത്താം ക്ലാസിനും പ്ലസ് ടുവിനും ശേഷം' : 'After Class 10 & 12'}</div>
          <h1 id="welcome-title">${t('heroTitle')}</h1>
          <p>${t('heroSub')}</p>
          <div class="journey-actions">
            <button type="button" data-action="next">${isMl ? 'ടെസ്റ്റ് തുടങ്ങാം' : 'Start free test'} ${icon('arrow',23)}</button>
            <a href="${howHref}">${t('howItWorks')} ${icon('down',17)}</a>
          </div>
          <div class="journey-facts">
            <span>${icon('clock',18)}${isMl ? '10 മിനിറ്റ്' : '10 min'}</span>
            <span>${icon('layers',18)}${isMl ? '5 സ്ട്രീമുകൾ' : '5 streams'}</span>
            <span>${icon('case',18)}${isMl ? '50+ കരിയറുകൾ' : '50+ careers'}</span>
          </div>
        </div>
      </section>
    </div>`;
}

function setupStreamGuide() {
  const dialog = $('#stream-detail');
  const closeBtn = dialog.querySelector('[data-close-guide]');
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog || event.target.closest('[data-close-guide]')) dialog.close();
  });
  $$('.stream-tile').forEach((tile) => {
    tile.addEventListener('click', () => {
      const content = tile.nextElementSibling.content.cloneNode(true);
      const cta = document.createElement('button');
      cta.type = 'button';
      cta.className = 'stream-detail-cta';
      cta.innerHTML = `${LANG === 'ml' ? 'ടെസ്റ്റ് തുടങ്ങാം' : 'Start free test'} ${icon('arrow', 18)}`;
      cta.addEventListener('click', () => {
        dialog.close();
        $('[data-start]')?.click();
      });
      if (closeBtn) closeBtn.setAttribute('aria-label', LANG === 'ml' ? 'അടയ്ക്കുക' : 'Close');
      dialog.querySelector('article').replaceChildren(tile.querySelector('img').cloneNode(), content, cta);
      dialog.querySelector('h3').id = 'stream-heading';
      dialog.showModal();
      dialog.scrollTop = 0;
    });
  });
}

/* ---- Student profile and sheet sync -------------------------------------- */
let progressTimer = null;
let progressDirty = false;
let progressSaving = null;
let studentGeneration = 0;

function snapshotAnswers() {
  return {
    grade: state.grade,
    ...(plusStream() ? {plusTwoStream:state.plusTwoStream} : {}),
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
  state.plusTwoStream = state.grade === 'after-12' && Object.hasOwn(PLUS_STREAMS,a.plusTwoStream) ? a.plusTwoStream : null;
  state.areaIndex = startingArea();
  const interestIds = Array.isArray(a.interests) ? a.interests : [];
  state.interests = new Set(interestIds.filter((id) => INTERESTS.some((i) => i.id === id)));
  const skillIds = Array.isArray(a.skills) ? a.skills : [];
  state.skills = new Set(skillIds.filter((id) => SKILL_OPTIONS.some((sk) => sk.id === id)));
  const savedPersonality = a.personality && typeof a.personality === 'object' ? a.personality : {};
  const personality = {};
  const questions = assessmentQuestions();
  questions.forEach((q) => {
    const value = savedPersonality[q.id];
    if (q.options.some((o) => o.value === value)) personality[q.id] = value;
  });
  state.personality = personality;
  const idx = Number.isInteger(a.personalityIndex) ? a.personalityIndex : 0;
  const gap = questions.findIndex(q => !personality[q.id]);
  state.personalityIndex = Math.max(0, Math.min(gap < 0 ? questions.length - 1 : gap, idx));
  state.recommendations = null;
  state.careerFilter = 'all';
  state.careerSearch = '';
  shareCard = null;
  shareCardKey = '';
}

function applyStudentProfile(student) {
  const s = student && typeof student === 'object' ? student : {};
  state.profile = {
    name: typeof s.name === 'string' ? s.name : '',
    currentlyStudying: typeof s.currentlyStudying === 'string' ? s.currentlyStudying : '',
    stream: typeof s.stream === 'string' ? s.stream : '',
    futureInterestedCourse: typeof s.futureInterestedCourse === 'string' ? s.futureInterestedCourse : '',
  };
  state.profileErrors = {};
  state.profileSaving = false;
  state.profileError = '';
}

function cleanProfileText(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ');
}

function localProfileIssues(profile, grade) {
  const issues = [];
  const name = cleanProfileText(profile.name);
  if (name.length < 2 || name.length > 80 || /[\u0000-\u001f\u007f]/.test(name)) issues.push('name');
  const allowedStudy = PROFILE_STUDY_OPTIONS[grade] || [];
  if (!allowedStudy.some((option) => option.id === profile.currentlyStudying)) issues.push('currentlyStudying');
  if (!PROFILE_STREAM_OPTIONS.some((option) => option.id === profile.stream)) issues.push('stream');
  const course = cleanProfileText(profile.futureInterestedCourse);
  if (course.length < 2 || course.length > 120 || /[\u0000-\u001f\u007f]/.test(course)) issues.push('futureInterestedCourse');
  return issues;
}

function resumeStepFor(student) {
  const a = student.answers || {};
  if (state.grade === 'after-12' && !plusStream()) return 'grade';
  const hasGrade = Boolean(state.grade);
  const hasInterests = Array.isArray(a.interests) && a.interests.length > 0;
  const hasSkills = Array.isArray(a.skills) && a.skills.length > 0;
  const current = a.currentStep;
  if (current === 'profile' && hasGrade && hasInterests && hasSkills) {
    return student.profileComplete ? 'results' : 'profile';
  }
  if (current === 'personality' && hasGrade && hasInterests && hasSkills) return 'personality';
  if (current === 'skills' && hasGrade && hasInterests) return 'skills';
  if (current === 'interests' && hasGrade) return 'interests';
  if (current === 'results' && hasGrade && hasInterests && hasSkills) {
    if (!student.profileComplete) return 'profile';
    return student.status === 'Completed' ? 'results' : 'personality';
  }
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
  cancelProgressSync();
  Object.assign(state, {
    grade: null, plusTwoStream: null,
    interests: new Set(),
    skills: new Set(),
    personality: {},
    personalityIndex: 0,
    areaIndex: 0,
    recommendations: null,
    careerFilter: 'all',
    careerSearch: '',
    shared: false,
    sharedInvalid: false,
    sharedUnavailable: false,
    sharedToken: null,
    student: null,
    auth: newAuthState(),
    profile: emptyStudentProfile(),
    profileErrors: {},
    profileSaving: false,
    profileError: '',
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
  const phoneError = fieldErrors.phone ? `<span class="ss-field-error" id="student-phone-error">${t('studentPhoneError')}</span>` : '';

  return `
    <div class="ss-step ss-step--narrow ss-student-step">
      <button class="profile-back" type="button" data-action="back" ${busy ? 'disabled' : ''}>${icon('back',16)}${t('back')}</button>
      <img class="campus-photo" src="images/streamsphere/paths/campus.webp" alt="">
      ${stepHeader(t('step', STEPS.indexOf('student') + 1), t('studentTitle'), t('studentIntro'))}
      <form class="ss-student-form" id="student-form" novalidate>
        <div class="ss-field">
          <label for="student-phone">${t('studentPhone')}</label>
          <input id="student-phone" name="phone" type="tel" inputmode="tel" maxlength="20" autocomplete="tel-national" value="${escapeHtml(auth.phone)}" placeholder="${t('studentPhonePlaceholder')}" aria-invalid="${fieldErrors.phone ? 'true' : 'false'}"${fieldErrors.phone ? ' aria-describedby="student-phone-error"' : ''} ${busy ? 'disabled' : ''} required />
          ${phoneError}
        </div>
        <p class="ss-form-note">${t('studentVerifyNote')}</p>
        ${auth.error ? `<p class="ss-form-error" role="alert">${t(auth.error)}</p>` : ''}
        <button type="submit" class="ss-btn ss-btn-primary ss-btn-lg ss-student-submit" ${busy ? 'disabled' : ''}>${busy ? t('studentFinding') : t('studentFind')}${busy ? '' : icon('arrow', 18)}</button>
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
  if (student.status === 'Completed' && student.profileComplete) {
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
    window.scrollTo({ top: 0, behavior: 'instant' });
    return;
  }
  await startStudentSession(student);
}

async function startStudentSession(student) {
  const accessToken = student.accessToken;
  const registering = state.auth.mode === 'register';
  const chosenGrade = state.grade;
  const chosenStream = state.grade === 'after-12' ? state.plusTwoStream : null;
  const data = await apiPost(`/${encodeURIComponent(student.studentId)}/start`, {
    accessToken,
    language: LANG,
  });
  const started = data.student;
  state.student = { ...started, accessToken };
  applyAnswersSnapshot({
    ...started.answers,
    grade: registering ? chosenGrade : (started.answers?.grade || started.grade || student.grade),
  });
  applyStudentProfile(started);
  if (registering) {
    state.grade = chosenGrade;
    if (chosenGrade === 'after-12' && chosenStream) {
      state.plusTwoStream = chosenStream;
      state.areaIndex = startingArea();
    } else {
      setPlusStream(null);
    }
  }
  state.resultSaveStatus = 'idle';
  state.resultUrl = '';
  state.resultToken = '';
  state.shared = false;
  state.sharedInvalid = false;
  state.sharedUnavailable = false;
  state.sharedToken = null;
  state.auth = newAuthState();
  state.roster = { status: 'idle', items: [] };
  const next = registering ? 'interests' : resumeStepFor(started);
  state.step = STEPS.indexOf(next);
  studentGeneration += 1;
  if (registering) queueProgressSync(0);
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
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
    const data = await apiPost('/verify', { phone: rawPhone });
    if (!data.found) {
      auth.busy = false;
      auth.mode = 'register';
      auth.grade = null;
      auth.plusTwoStream = null;
      auth.error = '';
      state.grade = null;
      setPlusStream(null);
      state.step = STEPS.indexOf('grade');
      render();
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    await enterExistingStudent(data.student);
  } catch (error) {
    if (STEPS[state.step] !== 'student') return;
    auth.busy = false;
    const fields = Array.isArray(error.fields) ? error.fields : [];
    const fieldErrors = {};
    if (fields.includes('phone')) fieldErrors.phone = true;
    auth.fieldErrors = fieldErrors;
    auth.error = error.code === 'invalid_request' && Object.keys(fieldErrors).length === 0
      ? 'studentCheckFields'
      : studentErrorKey(error);
    render();
    const firstError = Object.keys(auth.fieldErrors)[0];
    if (firstError) focusStudentField(firstError);
  }
}

async function registerPendingStudent() {
  const auth = state.auth;
  if (auth.busy || auth.mode !== 'register') return;
  if (!state.grade) return;
  if (state.grade === 'after-12' && !plusStream()) {
    $('[data-plus-stream]')?.focus();
    return;
  }
  auth.grade = state.grade;
  auth.plusTwoStream = state.grade === 'after-12' ? state.plusTwoStream : null;
  auth.error = '';
  auth.fieldErrors = {};
  auth.busy = true;
  render();
  try {
    const data = await apiPost('/register', {
      phone: auth.phone,
      grade: state.grade,
      language: LANG,
    });
    await startStudentSession(data.student);
  } catch (error) {
    if (STEPS[state.step] !== 'grade') return;
    auth.busy = false;
    if (error.code === 'phone_already_registered') {
      auth.mode = 'verify';
      auth.error = 'studentPhoneExists';
      auth.grade = null;
      auth.plusTwoStream = null;
      state.grade = null;
      setPlusStream(null);
      state.step = STEPS.indexOf('student');
      render();
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    auth.error = error.code === 'invalid_request' ? 'studentCheckFields' : studentErrorKey(error);
    render();
  }
}

function renderGrade() {
  const auth = state.auth;
  const registering = auth.mode === 'register';
  const busy = registering && auth.busy;
  const submittingLabel = busy ? t('studentCreating') : t('continue');
  if (state.grade === 'after-12') {
    return `<div class="ss-step ss-step--narrow plus-stage">
      ${streamPicker(state.plusTwoStream, busy)}
      ${registering && auth.error ? `<p class="ss-form-error" role="alert">${t(auth.error)}</p>` : ''}
    </div>${navBar({disabled:!plusStream() || busy, label: submittingLabel, back: registering && !busy})}`;
  }
  const rows = GRADE_OPTIONS.map((g, n) => {
    const sel = state.grade === g.id;
    return `<button type="button" class="ss-row ss-grade-card${sel ? ' selected' : ''}" data-grade="${g.id}" role="radio" aria-checked="${sel}" ${busy ? 'disabled' : ''}>
      <img class="grade-photo" src="images/streamsphere/questions/${['learning-style','future-vision','people'][n]}.webp" alt="">
      <kbd class="ss-key" aria-hidden="true">${n + 1}</kbd>
      <span class="ss-row-text"><strong>${g.label}</strong><span>${g.desc}</span></span>
      <span class="ss-radio" aria-hidden="true"></span>
    </button>`;
  }).join('');

  return `
    <div class="ss-step ss-step--narrow ss-step--grade">
      ${stepHeader(t('step', STEPS.indexOf('grade') + 1), t('gradeTitle'), t('gradeDesc'))}
      <div class="ss-list ss-grade-list" role="radiogroup" aria-label="${t('gradeAria')}">${rows}</div>
      ${registering && auth.error ? `<p class="ss-form-error" role="alert">${t(auth.error)}</p>` : ''}
    </div>
    ${navBar({ disabled: !state.grade || busy, label: submittingLabel, back: registering && !busy })}`;
}

function renderInterests() {
  const pictures = {
    Academic:'questions/learning-style', Creative:'paths/arts', Practical:'paths/vocational',
    Technology:'paths/pcm', People:'questions/people', Business:'paths/commerce', Nature:'questions/impact',
  };
  const groupHtml = INTEREST_GROUPS.map(({ id, label }) => {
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
    return `<section class="ss-interest-group swipe-card" data-slide>
      <h3 class="ss-group-title"><img src="images/streamsphere/${pictures[id]}.webp" alt="" draggable="false">${label}${picked ? `<em>${picked}</em>` : ''}</h3>
      <div class="ss-interest-grid">${cards}</div>
    </section>`;
  }).join('');

  const count = state.interests.size;
  return `
    <div class="ss-step">
      ${stepHeader(t('step', STEPS.indexOf('interests') + 1), t('interestsTitle'), t('interestsDesc', INTERESTS.length))}
      <div id="areas" data-deck>
        ${deckControls(INTEREST_GROUPS.length)}
        <div aria-live="polite">${groupHtml}</div>
      </div>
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

// The same gesture works with a finger, a pen or a mouse. Leave vertical
// scrolling to the browser and only capture deliberate horizontal drags.
function bindSwipe(card, move) {
  let start;
  let dragging = false;
  let suppressClick = false;
  card.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    suppressClick = false;
    start = {x:e.clientX, y:e.clientY, id:e.pointerId};
  });
  card.addEventListener('pointermove', e => {
    if (!start || start.id !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (!dragging) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 9) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.3) { start = null; return; }
      dragging = true;
      card.setPointerCapture(e.pointerId);
      card.classList.add('dragging');
    }
    if (!prefersReducedMotion()) {
      const distance = Math.sign(dx) * Math.min(130, Math.abs(dx) * .75);
      card.style.transform = `translateX(${distance}px) rotate(${distance / 36}deg)`;
    }
  });
  function end(e) {
    if (e.type === 'lostpointercapture' && e.target !== card) return;
    if (start?.id !== e.pointerId) return;
    const dx = e.clientX - start.x;
    start = null;
    if (!dragging) return;
    dragging = false;
    suppressClick = true;
    card.classList.remove('dragging');
    card.style.transform = '';
    if (e.type === 'pointerup' && Math.abs(dx) > Math.min(60,card.clientWidth * .15)) {
      move(dx < 0 ? 1 : -1);
    }
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) card.addEventListener(type,end);
  card.addEventListener('click', e => {
    if (suppressClick && e.detail) { e.preventDefault(); e.stopPropagation(); }
    suppressClick = false;
  }, true);
}

function deckControls(count) {
  return `<div class="deck-controls">
    <button type="button" data-move="-1" aria-label="${t('back')}">${icon('back')}</button>
    <div class="deck-dots">${Array.from({length:count}, (_,i) =>
      `<button type="button" data-page="${i}" aria-label="${t('stepOf',i+1,count)}"></button>`).join('')}</div>
    <button type="button" data-move="1" aria-label="${t('next')}">${icon('chevron')}</button>
  </div>`;
}

function bindDeck(deck) {
  const cards = [...deck.querySelectorAll('[data-slide]')];
  const dots = [...deck.querySelectorAll('[data-page]')];
  const summary = $('.match-summary>p');
  const profile = summary?.textContent;
  let index = deck.id === 'areas' ? state.areaIndex : 0;
  const show = (next, animate = true) => {
    if (!cards[next] || (animate && next === index)) return;
    cards[index].hidden = true;
    const active = cards[next];
    active.hidden = false;
    if (summary) {
      summary.textContent = next === 0 && profile ? profile : (state.recommendations.catalog || STREAMS)[active.dataset.stream].description;
    }
    if (animate && deck.id === 'areas' && deck.getBoundingClientRect().top < 60) {
      deck.scrollIntoView({block:'start',behavior:prefersReducedMotion() ? 'instant' : 'smooth'});
    }
    dots.forEach((dot,i) => dot.setAttribute('aria-pressed', String(i === next)));
    deck.querySelector('[data-move="-1"]').disabled = next === 0;
    deck.querySelector('[data-move="1"]').disabled = next === cards.length - 1;
    if (animate) {
      haptic();
      if (!prefersReducedMotion()) active.animate([
        {opacity:.3,transform:`translateX(${next > index ? 65 : -65}px) scale(.96)`},
        {opacity:1,transform:'none'}
      ], {duration:320,easing:'cubic-bezier(.2,.8,.25,1)'});
    }
    index = next;
    if (deck.id === 'areas') state.areaIndex = next;
  };
  const move = delta => show(index + delta);
  cards.forEach(card => bindSwipe(card,move));
  dots.forEach((dot,i) => dot.addEventListener('click', () => show(i)));
  deck.querySelectorAll('[data-move]').forEach(btn => btn.addEventListener('click', () => move(Number(btn.dataset.move))));
  deck.addEventListener('keydown', e => {
    if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    move(e.key === 'ArrowRight' ? 1 : -1);
    dots[index].focus({preventScroll:true});
  });
  show(index,false);
}

function turnQuestion(delta) {
  const questions = assessmentQuestions();
  const index = state.personalityIndex;
  if (delta < 0 && index === 0) return;
  if (delta > 0 && !state.personality[questions[index].id]) {
    toast(LANG === 'ml' ? 'ഒരു ഉത്തരം തിരഞ്ഞെടുക്കൂ' : 'Choose an answer first');
    return;
  }
  haptic();
  if (index + delta === questions.length) {
    state.recommendations = null;
    goTo(STEPS.indexOf('profile'));
    return;
  }
  state.personalityIndex += delta;
  render();
  queueProgressSync();
  window.scrollTo({top:0,behavior:'instant'});
  $('.question-face h2')?.focus({preventScroll:true});
}

function renderPersonality() {
  const questions = assessmentQuestions();
  const index = state.personalityIndex;
  const q = questions[index];
  const answered = state.personality[q.id];
  const total = questions.length;
  const options = q.options.map((opt, n) => {
    const sel = answered === opt.value;
    return `<button type="button" class="ss-row ss-option-card${sel ? ' selected' : ''}" data-question="${q.id}" data-value="${opt.value}" role="radio" aria-checked="${sel}">
      <kbd class="ss-key" aria-hidden="true">${n + 1}</kbd>
      <span class="ss-row-text"><strong class="ss-option-label">${opt.label}</strong>${opt.sub ? `<span class="ss-option-sub">${opt.sub}</span>` : ''}</span>
      <span class="ss-radio" aria-hidden="true"></span>
    </button>`;
  }).join('');
  const hint = LANG === 'ml' ? 'തിരഞ്ഞെടുത്ത ശേഷം സ്വൈപ്പ് ചെയ്യാം' : 'Pick one, then swipe left';
  return `
    <div class="ss-step question-deck">
      <div class="question-progress">
        ${questions.map((item,i) => `<i class="${i === index ? 'current' : state.personality[item.id] ? 'complete' : ''}"></i>`).join('')}
      </div>
      <article class="question-face swipe-card">
        <div class="question-picture">
          <img src="images/streamsphere/questions/${q.image || q.id}.webp" alt="" draggable="false">
          <span class="photo-badge">${t('questionKicker',index+1,total)}</span>
          <h2 tabindex="-1">${q.question}</h2>
        </div>
        <p class="question-hint">${q.hint}</p>
        <div class="ss-list" role="radiogroup" aria-label="${escapeHtml(q.question)}">${options}</div>
      </article>
      <p class="swipe-tip">${icon('back',16)} ${hint}</p>
    </div>
    ${navBar({ action:'personality-next', disabled:!answered, label:index === total-1 ? t('profileNext') : t('next') })}`;
}

function renderProfile() {
  const profile = state.profile || emptyStudentProfile();
  const errors = state.profileErrors || {};
  const busy = state.profileSaving;
  const allowedStudy = PROFILE_STUDY_OPTIONS[state.grade] || [];
  const choice = (field, option) => {
    const selected = profile[field] === option.id;
    return `<button type="button" class="ss-auth-grade-btn${selected ? ' selected' : ''}" data-profile-choice="${field}" data-value="${escapeHtml(option.id)}" aria-pressed="${selected}" ${busy ? 'disabled' : ''}>
      <span>${escapeHtml(option.label)}</span>${selected ? check() : ''}
    </button>`;
  };
  const studyOptions = allowedStudy.map((option) => choice('currentlyStudying', option)).join('');
  const streamOptions = PROFILE_STREAM_OPTIONS.map((option) => choice('stream', option)).join('');
  const fieldError = (field, key) => {
    if (!errors[field]) return '';
    const id = field === 'futureInterestedCourse' ? 'profile-course-error' : `profile-${field}-error`;
    return `<span class="ss-field-error" id="${id}">${t(key)}</span>`;
  };
  const canGoBack = state.student?.status !== 'Completed';
  return `
    <div class="ss-step ss-step--narrow ss-student-step">
      ${canGoBack ? `<button class="profile-back" type="button" data-action="back" ${busy ? 'disabled' : ''}>${icon('back', 16)}${t('back')}</button>` : ''}
      <img class="campus-photo" src="images/streamsphere/paths/campus.webp" alt="">
      ${stepHeader(t('step', STEPS.indexOf('profile') + 1), t('profileTitle'), t('profileIntro'))}
      <form class="ss-student-form" id="profile-form" novalidate>
        <div class="ss-field">
          <label for="profile-name">${t('profileName')}</label>
          <input id="profile-name" name="name" type="text" maxlength="80" autocomplete="name" value="${escapeHtml(profile.name)}" placeholder="${t('profileNamePlaceholder')}" aria-invalid="${errors.name ? 'true' : 'false'}"${errors.name ? ' aria-describedby="profile-name-error"' : ''} ${busy ? 'disabled' : ''} required />
          ${fieldError('name', 'profileNameError')}
        </div>
        <fieldset class="ss-auth-grade">
          <legend>${t('profileStudying')}</legend>
          <div class="ss-auth-grade-grid">${studyOptions}</div>
          ${fieldError('currentlyStudying', 'profileStudyingError')}
        </fieldset>
        <fieldset class="ss-auth-grade">
          <legend>${t('profileStream')}</legend>
          <div class="ss-auth-grade-grid">${streamOptions}</div>
          ${fieldError('stream', 'profileStreamError')}
        </fieldset>
        <div class="ss-field">
          <label for="profile-course">${t('profileCourse')}</label>
          <input id="profile-course" name="futureInterestedCourse" type="text" maxlength="120" autocomplete="off" value="${escapeHtml(profile.futureInterestedCourse)}" placeholder="${t('profileCoursePlaceholder')}" aria-invalid="${errors.futureInterestedCourse ? 'true' : 'false'}"${errors.futureInterestedCourse ? ' aria-describedby="profile-course-error"' : ''} ${busy ? 'disabled' : ''} required />
          ${fieldError('futureInterestedCourse', 'profileCourseError')}
        </div>
        ${state.profileError ? `<p class="ss-form-error" role="alert">${t(state.profileError)}</p>` : ''}
        <button type="submit" class="ss-btn ss-btn-primary ss-btn-lg ss-student-submit" ${busy ? 'disabled' : ''}>${busy ? t('profileSaving') : t('seeResults')}${busy ? '' : icon('arrow', 18)}</button>
        <p class="ss-form-data-note">${t('profileNote')}</p>
      </form>
    </div>`;
}

async function submitStudentProfile() {
  if (state.profileSaving) return;
  const issues = localProfileIssues(state.profile, state.grade);
  if (issues.length) {
    state.profileErrors = Object.fromEntries(issues.map((field) => [field, true]));
    state.profileError = '';
    render();
    const first = issues[0];
    const target = first === 'name' ? '#profile-name'
      : first === 'futureInterestedCourse' ? '#profile-course'
      : `[data-profile-choice="${first}"]`;
    $(target)?.focus({ preventScroll: true });
    return;
  }
  const student = state.student;
  if (!student) return;
  const profile = {
    name: cleanProfileText(state.profile.name),
    currentlyStudying: state.profile.currentlyStudying,
    stream: state.profile.stream,
    futureInterestedCourse: cleanProfileText(state.profile.futureInterestedCourse),
  };
  state.profile = profile;
  state.profileErrors = {};
  state.profileError = '';
  state.profileSaving = true;
  render();
  clearTimeout(progressTimer);
  progressTimer = null;
  progressDirty = false;
  if (progressSaving) {
    try { await progressSaving; } catch (e) { /* the profile save below is authoritative */ }
  }
  if (state.student?.studentId !== student.studentId) return;
  const wasCompleted = student.status === 'Completed';
  try {
    const data = await apiPost(`/${encodeURIComponent(student.studentId)}/progress`, {
      accessToken: student.accessToken,
      answers: snapshotAnswers(),
      language: LANG,
      profile,
    });
    if (state.student?.studentId !== student.studentId) return;
    state.profileSaving = false;
    state.student = {
      ...student,
      ...profile,
      profileComplete: data.profileComplete !== false,
      resultUrl: data.resultUrl || student.resultUrl || '',
    };
    state.resultUrl = state.student.resultUrl || '';
    if (wasCompleted) {
      state.recommendations = null;
      state.resultToken = '';
      state.resultSaveStatus = state.resultUrl ? 'saved' : 'idle';
      goTo(STEPS.indexOf('results'));
      return;
    }
    showAnalyzing(() => goTo(STEPS.indexOf('results')));
  } catch (error) {
    if (state.student?.studentId !== student.studentId) return;
    state.profileSaving = false;
    state.profileError = error?.message === 'invalid_request' ? 'profileCheckFields' : 'profileSaveError';
    render();
  }
}

function resultDeck({primary,sorted,shares,catalog = STREAMS},shared) {
  // Keep the academic recommendation first even when skills have a larger share.
  const ids = [primary.id, ...sorted.map(([id]) => id).filter(id => id !== primary.id)];
  const slides = ids.map((id,i) => {
    const stream = catalog[id];
    const badge = i === 0 ? (shared ? t('bestFit') : t('yourBestFit')) : t('stepOf',i+1,ids.length);
    return `<article class="match-photo swipe-card" data-stream="${id}" data-slide ${i ? 'hidden' : ''}>
      <img src="images/streamsphere/paths/${stream.field || id}.webp" alt="" draggable="false">
      <span class="photo-badge">${icon('cap',18)}${badge}</span>
      <div class="ss-result-hero-pct">
        <svg class="fms-ring-svg" viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="52" fill="none" class="fms-ring-track" stroke-width="8"/>
          <circle cx="60" cy="60" r="52" fill="none" class="fms-ring-progress" data-c="326.73" stroke-width="8" stroke-linecap="round" stroke-dasharray="326.73" stroke-dashoffset="${326.73*(1-shares[id]/100)}"/>
        </svg>
        <div class="fms-ring-copy"><strong>${shares[id]}%</strong><span>${shared ? t('ofTheirProfile') : t('ofYourProfile')}</span></div>
      </div>
      <div class="match-name">
        <h3>${stream.name}</h3>
        <p>${stream.tagline}</p>
        <div>${stream.degrees.slice(0,3).map(d => `<span>${d}</span>`).join('')}</div>
      </div>
    </article>`;
  }).join('');
  return `<section class="match-deck" data-deck aria-label="${t('answersSplit')}">
    <div aria-live="polite">${slides}</div>${deckControls(ids.length)}
  </section>`;
}

const STREAM_COLORS = { pcm: '#0F766E', pcb: '#6D5BD0', commerce: '#B86E16', arts: '#BE4B6E', vocational: '#2C6FAF' };

function renderScoreChart(sorted, shares, primaryId) {
  const catalog = state.recommendations.catalog || STREAMS;
  const topShare = Math.max(1, ...sorted.map(([id]) => shares[id] || 0));
  return sorted.map(([id]) => {
    const pct = shares[id] || 0;
    const width = Math.round((pct / topShare) * 100);
    return `<div class="ss-score-row" style="--stream:${STREAM_COLORS[catalog[id].field || id]}">
      <span class="ss-score-label">${catalog[id].name}${id === primaryId ? ` <span class="ss-score-best">${t('bestFit')}</span>` : ''}</span>
      <span class="ss-score-pct">${pct}%</span>
      <div class="ss-score-track" role="img" aria-label="${t('chartAria', catalog[id].name, pct)}"><div class="ss-score-fill" style="width:${width}%"></div></div>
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
      shares: rec.fieldShares || rec.shares,
      primaryStreamId: rec.primary.field || rec.primary.id,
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

  const streamCards = plusStream() ? courseDetails(streams) : streams.map((stream, i) => `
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

  const heading = plusStream() ? localized([`Courses after ${localized(plusStream().name)}`,`${localized(plusStream().name)} കഴിഞ്ഞുള്ള കോഴ്സുകൾ`])
    : after12 ? t('resultsHeading12') : t('resultsHeading10');
  const listHeading = after12 ? t('recFields') : (streams.length > 1 ? t('recStreams') : t('recStream'));

  const shared = state.shared;
  const sharedBanner = shared ? `
    <div class="ss-shared-banner">
      <div><strong>${t('sharedTitle')}</strong><span>${t('sharedSub')}</span></div>
      <button type="button" class="ss-btn ss-btn-accent ss-btn-sm" data-action="restart">${t('takeQuiz')}</button>
    </div>` : '';
  const saveStatus = shared ? '' : `<div id="result-save-status" class="ss-save-status ss-save-status--${state.resultSaveStatus}" role="status" aria-live="polite">${resultSaveMarkup()}</div>`;

  return `
    <div class="ss-step ss-step--wide results-page">
      ${sharedBanner}
      <div class="result-overview">
        ${stepHeader(shared ? t('sharedKicker') : t('yourResults'), shared && !plusStream() ? t('sharedHeading') : heading, '', true)}
        ${resultDeck(state.recommendations,shared)}
        <div class="match-summary">
          <p aria-live="polite">${shared ? '' : profile}</p>
          ${plusStream() ? `<small class="course-note">${localized(['Check each college’s required subjects and entrance exams before applying.', 'അപേക്ഷിക്കുന്നതിന് മുമ്പ് കോളേജ് ആവശ്യപ്പെടുന്ന വിഷയങ്ങളും പ്രവേശന പരീക്ഷകളും പരിശോധിക്കൂ.'])}</small>` : ''}
          ${saveStatus}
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
          <p class="ss-chart-note">${plusStream() ? localized(['This split compares five study options using your interests, strengths and answers. It does not predict admission.', 'താൽപര്യങ്ങൾ, കഴിവുകൾ, ഉത്തരങ്ങൾ എന്നിവ അടിസ്ഥാനമാക്കി അഞ്ച് പഠനവഴികൾ താരതമ്യം ചെയ്യുന്നു. ഇത് പ്രവേശന സാധ്യതയല്ല.']) : t('chartNote')}</p>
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
    return `<button type="button" class="ss-filter-btn${active}" aria-pressed="${Boolean(active)}" data-filter="${cat}">${label}</button>`;
  }).join('');

  const filtered = careers.filter(matchesCareer);
  const cards = filtered.map(careerCard).join('');
  const topCount = careers.filter((c) => c.boost).length;

  return `
    <div class="ss-step ss-step--wide">
      ${stepHeader(plusStream() ? localized(plusStream().name) : t('step', STEPS.indexOf('careers') + 1), t('careersTitle'), plusStream() ? localized([
        `Explore ${careers.length} careers, starting with ${state.recommendations.primary.name}. Tap a career for courses, exams and salary details.`,
        `${state.recommendations.primary.name} മുതൽ ${careers.length} കരിയറുകൾ കാണാം. വിശദാംശങ്ങൾക്കായി ടാപ്പ് ചെയ്യൂ.`
      ]) : t('careersDesc', careers.length, topCount > 0))}
      <div class="ss-career-tools">
        <label class="ss-search-wrap">
          ${icon('search', 18)}
          <input type="search" class="ss-search" placeholder="${t('searchPh')}" aria-label="${t('searchPh')}" value="${escapeHtml(state.careerSearch)}" data-action="search" />
        </label>
        <div class="ss-filter-bar">${filterBtns}</div>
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
      <img class="career-image" alt="" src="images/streamsphere/paths/${STREAM_IDS.find(id => STREAMS[id].careers.includes(careerId)) || 'campus'}.webp">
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
  if (plusStream() && !state.recommendations) state.recommendations = getRecommendations();
  const topCourse = state.recommendations?.primary.degrees[0];
  const gradeTip = plusStream() ? localized([
    `Compare two colleges offering ${topCourse}. Check their subject requirements against your Plus Two subjects and note application deadlines.`,
    `${topCourse} ഉള്ള രണ്ട് കോളേജുകൾ താരതമ്യം ചെയ്യൂ. നിങ്ങളുടെ പ്ലസ് ടു വിഷയങ്ങൾ പ്രവേശനത്തിന് മതിയാകുമോയെന്ന് പരിശോധിച്ച് അവസാന തീയതികൾ കുറിക്കൂ.`
  ]) : state.grade === 'after-10' ? t('tip10') : state.grade === 'after-12' ? t('tip12') : t('tipExplore');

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
  window.scrollTo({ top: 0, behavior: 'instant' });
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
      if (STEPS[state.step] === 'grade' && state.auth.mode === 'register') {
        registerPendingStudent();
        return;
      }
      if (STEPS[state.step] === 'grade' && state.grade === 'after-12' && !plusStream()) return;
      if (STEPS[state.step] === 'skills') state.personalityIndex = 0;
      if (['grade', 'interests', 'skills'].includes(STEPS[state.step])) state.recommendations = null;
      goTo(state.step + 1);
    });
  });

  $$('#app [data-action="back"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (STEPS[state.step] === 'grade' && state.auth.mode === 'register') {
        if (state.grade === 'after-12') {
          state.grade = null;
          setPlusStream(null);
          state.auth.error = '';
          render();
          window.scrollTo({top:0,behavior:'instant'});
          return;
        }
        state.auth.mode = 'verify';
        state.auth.error = '';
        state.auth.fieldErrors = {};
        state.grade = null;
        setPlusStream(null);
        goTo(STEPS.indexOf('student'));
        return;
      }
      if (STEPS[state.step] === 'grade' && state.grade === 'after-12') {
        state.grade = null;
        setPlusStream(null);
        queueProgressSync();
        render();
        window.scrollTo({top:0,behavior:'instant'});
        return;
      }
      if (STEPS[state.step] === 'personality' && state.personalityIndex > 0) return turnQuestion(-1);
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
        state.auth.plusTwoStream = null;
        if (state.auth.fieldErrors.grade) delete state.auth.fieldErrors.grade;
        haptic();
        render();
        $('.plus-picker')?.scrollIntoView({block:'start',behavior:prefersReducedMotion() ? 'instant' : 'smooth'});
      });
    });
    bindRosterItems($('#student-roster-list'));
    maybeLoadRoster();
  }

  const profileForm = $('#profile-form');
  if (profileForm) {
    const clearProfileError = (field, input) => {
      if (state.profileErrors?.[field]) {
        delete state.profileErrors[field];
        if (input) {
          input.setAttribute('aria-invalid', 'false');
          input.removeAttribute('aria-describedby');
        }
        const errorId = field === 'futureInterestedCourse' ? 'profile-course-error' : `profile-${field}-error`;
        const errorEl = $(`#${errorId}`);
        if (errorEl) errorEl.remove();
      }
      if (state.profileError) {
        state.profileError = '';
        profileForm.querySelector('.ss-form-error')?.remove();
      }
    };
    const nameInput = $('#profile-name');
    nameInput?.addEventListener('input', (e) => {
      state.profile.name = e.target.value;
      clearProfileError('name', nameInput);
    });
    const courseInput = $('#profile-course');
    courseInput?.addEventListener('input', (e) => {
      state.profile.futureInterestedCourse = e.target.value;
      clearProfileError('futureInterestedCourse', courseInput);
    });
    $$('#app [data-profile-choice]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const field = btn.dataset.profileChoice;
        state.profile[field] = btn.dataset.value;
        clearProfileError(field);
        haptic();
        render();
        $(`[data-profile-choice="${field}"][data-value="${btn.dataset.value}"]`)?.focus({ preventScroll: true });
      });
    });
    profileForm.addEventListener('submit', (e) => {
      e.preventDefault();
      submitStudentProfile();
    });
  }

  $$('#app [data-plus-stream]').forEach(btn => btn.addEventListener('click', () => {
    const id = btn.dataset.plusStream;
    state.auth.error = '';
    setPlusStream(id);
    if (state.student && !state.shared) queueProgressSync();
    haptic();
    render();
    if (tabbing) $(`[data-plus-stream="${id}"]`)?.focus({preventScroll:true});
  }));

  $$('#app [data-grade]').forEach((btn) => {
    btn.addEventListener('click', () => {
      haptic();
      state.auth.error = '';
      state.grade = btn.dataset.grade;
      if (state.grade !== 'after-12') setPlusStream(null);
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

  $$('#app [data-deck]').forEach(bindDeck);
  const question = $('.question-face');
  if (question) {
    bindSwipe(question, turnQuestion);
    const next = $('[data-action="personality-next"]');
    next.addEventListener('click', () => turnQuestion(1));
    const choices = question.querySelectorAll('[data-question]');
    choices.forEach(btn => btn.addEventListener('click', () => {
      state.personality[btn.dataset.question] = btn.dataset.value;
      choices.forEach(option => {
        option.classList.toggle('selected',option === btn);
        option.setAttribute('aria-checked',String(option === btn));
      });
      next.disabled = false;
      haptic();
      queueProgressSync();
    }));
    const upcoming = assessmentQuestions()[state.personalityIndex + 1];
    if (upcoming) new Image().src = `images/streamsphere/questions/${upcoming.image || upcoming.id}.webp`;
  }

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
  if ($('.question-face') && ['ArrowLeft','ArrowRight'].includes(e.key)) {
    e.preventDefault();
    turnQuestion(e.key === 'ArrowRight' ? 1 : -1);
    return;
  }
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
   Default to English until a language is chosen.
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
function openLanguagePicker() {
  const sheet = $('#lang-sheet');
  if (!sheet) return;
  langReturnFocus = document.activeElement;
  sheet.hidden = false;
  sheet.classList.remove('closing');
  syncScrollLock();
  const current = sheet.querySelector(`[data-lang-choice="${LANG}"]`);
  current?.focus({ preventScroll: true });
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
  sheet.querySelectorAll('[data-lang-close]').forEach((el) => el.addEventListener('click', () => {
    closeLanguagePicker();
  }));
  $$('[data-lang-open]').forEach((btn) => btn.addEventListener('click', () => openLanguagePicker()));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && langPickerOpen()) closeLanguagePicker();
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
  setupStreamGuide();
  const tabs = [...$$('.fms-dock-link')];
  function updateTabs() {
    if (state.step !== 0) return;
    const current = tabs.filter(tab => $(tab.hash)?.getBoundingClientRect().top <= innerHeight * .42).pop() || tabs[0];
    tabs.forEach(tab => {
      if (tab === current) tab.setAttribute('aria-current', 'location');
      else tab.removeAttribute('aria-current');
    });
    $('.fms-tool-header').classList.toggle('scrolled', scrollY > 40);
  }
  window.addEventListener('scroll', updateTabs, { passive:true });
  window.addEventListener('resize', updateTabs);
  updateTabs();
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
  const p = assessmentQuestions().map((q) => {
    const k = q.options.findIndex((o) => o.value === state.personality[q.id]);
    return k < 0 ? 'x' : k.toString(36);
  }).join('');
  return [plusStream() ? '2-' + state.plusTwoStream : '1', g, idx(INTERESTS, [...state.interests]), idx(SKILL_OPTIONS, [...state.skills]), p].join('.');
}

function decodeResult(code) {
  try {
    const parts = decodeURIComponent(code).split('.');
    if (parts.length !== 5) return false;
    const [v, gs, is, ss, ps] = parts;
    const streamId = v.startsWith('2-') ? v.slice(2) : null;
    if (v !== '1' && !Object.hasOwn(PLUS_STREAMS,streamId)) return false;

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
    if (streamId && GRADE_OPTIONS[gradeIndex].id !== 'after-12') return false;
    const questions = assessmentQuestions(streamId);
    if (ps.length !== questions.length) return false;

    const personality = {};
    for (let n = 0; n < questions.length; n++) {
      const q = questions[n];
      const choice = parseIndex(ps[n], q.options);
      if (choice < 0) return false;
      personality[q.id] = q.options[choice].value;
    }

    Object.assign(state, {
      grade: GRADE_OPTIONS[gradeIndex].id, plusTwoStream:streamId,
      interests: new Set(interestIndices.map((index) => INTERESTS[index].id)),
      skills: new Set(skillIndices.map((index) => SKILL_OPTIONS[index].id)),
      personality,
      personalityIndex: questions.length - 1,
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
  if (plusStream()) return `FitMyStream · ${primary.name} · ${primary.degrees.join(' / ')}
${shareUrl()}`;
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
  const { primary, shares, sorted, catalog = STREAMS } = state.recommendations;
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
  const icon = await loadImage(STREAM_ICONS[primary.field || primary.id]);
  const frameX = 574;
  const frameY = stampY + 20;
  x.fillStyle = PAPER; x.fillRect(frameX, frameY, 178, 178);
  x.strokeStyle = INK; x.lineWidth = 4; x.strokeRect(frameX, frameY, 178, 178);
  if (icon) x.drawImage(icon, frameX + 27, frameY + 27, 124, 124);
  const flowIds = STREAM_IDS;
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
    x.fillText(catalog[id].name, barX, ry);
    x.textAlign = 'right'; x.font = `700 31px ${UI}`;
    x.fillText(`${shares[id] || 0}%`, panelX + panelW - inset, ry);
    x.textAlign = 'left';
    const barY = ry + 16;
    x.fillStyle = 'rgba(244, 239, 227, 0.16)'; x.fillRect(barX, barY, barW, 9);
    x.fillStyle = STREAM_COLORS[catalog[id].field || id]; x.fillRect(barX, barY, Math.max(10, barW * ((shares[id] || 0) / topShare)), 9);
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
