/* FitMyStream – App logic (data in streamsphere-data.js) */

const STEPS = ['welcome', 'grade', 'interests', 'skills', 'personality', 'results', 'careers', 'guidance'];
const TOTAL_STEPS = STEPS.length;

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
};

function $(sel) { return document.querySelector(sel); }
function $$(sel) { return document.querySelectorAll(sel); }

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

  const renderers = {
    welcome: renderWelcome, grade: renderGrade, interests: renderInterests,
    skills: renderSkills, personality: renderPersonality, results: renderResults,
    careers: renderCareers, guidance: renderGuidance,
  };
  app.dataset.motion = mode;
  app.innerHTML = renderers[STEPS[state.step]]?.() || '';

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
    if (STEPS[state.step] === 'results') celebrateResults(app, mode === 'forward');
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

/* Count the best-fit percentage up and, on first arrival, a small confetti burst. */
function celebrateResults(app, burst) {
  const num = app.querySelector('.ss-result-hero-pct strong');
  const target = parseInt(num?.textContent, 10);
  if (num && target && !prefersReducedMotion()) {
    const start = performance.now();
    const dur = 1100;
    num.textContent = '0%';
    const tick = (t) => {
      const p = Math.min(1, (t - start - 250) / dur);
      if (p > 0) num.textContent = `${Math.round(target * (1 - Math.pow(1 - p, 3)))}%`;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  const hero = app.querySelector('.ss-result-hero');
  if (!burst || !hero || prefersReducedMotion()) return;
  const colors = ['#1058FA', '#60A5FA', '#ffffff', '#1f9d7a', '#7c6cf0', '#e8982e', '#e2618f'];
  const layer = document.createElement('div');
  layer.className = 'ss-confetti';
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 28; i++) {
    const s = document.createElement('span');
    const angle = (Math.PI * 2 * i) / 28 + Math.random() * 0.4;
    const dist = 90 + Math.random() * 120;
    s.style.cssText = `--x:${Math.cos(angle) * dist}px;--y:${Math.sin(angle) * dist - 40}px;--r:${Math.random() * 540 - 270}deg;--d:${Math.random() * 120}ms;background:${colors[i % colors.length]}`;
    if (i % 3 === 0) s.classList.add('round');
    layer.appendChild(s);
  }
  hero.appendChild(layer);
  setTimeout(() => layer.remove(), 1800);
  haptic([10, 40, 10]);
}

/* A short "matching" moment between the last question and the results. */
function showAnalyzing(done) {
  const app = $('#app');
  if (!app || prefersReducedMotion()) { done(); return; }
  updateProgress();
  const icons = Object.values(STREAM_ICONS);
  app.dataset.motion = 'forward';
  app.innerHTML = `
    <div class="ss-step ss-analyzing" role="status" aria-live="polite">
      <div class="ss-orbit-loader" aria-hidden="true">
        <span class="ss-orbit-core"></span>
        <span class="ss-orbit-ring"></span>
        ${icons.map((src, i) => `<img src="${src}" alt="" style="--n:${i}" />`).join('')}
      </div>
      <h2 class="ss-step-title">${t('matching')}</h2>
      <ul class="ss-analyzing-steps">
        <li>${t('weighing', state.interests.size)}</li>
        <li>${t('adding', state.skills.size)}</li>
        <li>${t('reading')}</li>
      </ul>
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
  return `
    <div class="ss-step ss-welcome">
      <section class="ss-hero">
        <span class="ss-pill"><span class="ss-pill-dot" aria-hidden="true"></span>${t('pill')}</span>
        <h1 class="ss-title">${t('heroTitle')}</h1>
        <p class="ss-subtitle">${t('heroSub')}</p>
        <div class="ss-hero-actions">
          <button type="button" class="ss-btn ss-btn-primary ss-btn-lg" data-action="next">${t('startExploring')}${icon('arrow', 18)}</button>
          <a class="ss-btn ss-btn-secondary ss-btn-lg" href="#ssg-how${LANG === 'ml' ? '-ml' : ''}">${t('howItWorks')}</a>
        </div>
        <ul class="ss-hero-facts">
          <li><strong>50+</strong><span>${t('factCareers')}</span></li>
          <li><strong>5</strong><span>${t('factStreams')}</span></li>
          <li><strong>8</strong><span>${t('factSteps')}</span></li>
        </ul>
      </section>
      <div class="ss-hero-visual">
        <img src="images/streamsphere/streamsphere-hero.webp" alt="${t('heroAlt')}" class="ss-hero-image" width="520" height="390" loading="eager" />
        <div class="ss-hero-orbit" aria-hidden="true">
          ${Object.values(STREAM_ICONS).map((src, i) => `<img src="${src}" alt="" style="--n:${i}" />`).join('')}
        </div>
        <div class="ss-hero-float">
          <div class="ss-hero-streams">
            ${Object.values(STREAM_ICONS).map((src) => `<img src="${src}" alt="" width="34" height="34" aria-hidden="true" />`).join('')}
          </div>
          <p><strong>${t('floatTitle')}</strong><span>${t('floatSub')}</span></p>
        </div>
      </div>
    </div>`;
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
      ${stepHeader(t('step', 2), t('gradeTitle'), t('gradeDesc'))}
      <div class="ss-list ss-grade-list" role="radiogroup" aria-label="${t('gradeAria')}">${rows}</div>
    </div>
    ${navBar({ disabled: !state.grade })}`;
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
      ${stepHeader(t('step', 3), t('interestsTitle'), t('interestsDesc', INTERESTS.length))}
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
      ${stepHeader(t('step', 4), t('skillsTitle'), t('skillsDesc'))}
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

const STREAM_COLORS = { pcm: '#1f9d7a', pcb: '#7c6cf0', commerce: '#e8982e', arts: '#e2618f', vocational: '#3f86e0' };

function renderScoreChart(sorted, shares) {
  const topShare = Math.max(1, ...sorted.map(([id]) => shares[id] || 0));
  return sorted.map(([id], i) => {
    const pct = shares[id] || 0;
    const width = Math.round((pct / topShare) * 100);
    return `<div class="ss-score-row">
      <span class="ss-score-label">${STREAMS[id].name}${i === 0 ? ` <span class="ss-score-best">${t('bestFit')}</span>` : ''}</span>
      <span class="ss-score-pct">${pct}%</span>
      <div class="ss-score-track" role="img" aria-label="${t('chartAria', STREAMS[id].name, pct)}"><div class="ss-score-fill" style="width:${width}%;background:${STREAM_COLORS[id]}"></div></div>
    </div>`;
  }).join('');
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

  return `
    <div class="ss-step ss-step--wide">
      ${sharedBanner}
      ${stepHeader(shared ? t('sharedKicker') : t('yourResults'), shared ? t('sharedHeading') : heading, shared ? '' : profile, true)}

      <div class="ss-result-hero ss-result-stream--${primary.id}">
        <div class="ss-result-hero-main">
          ${streamIcon(primary.id, '', 'ss-result-hero-icon')}
          <div>
            <span class="ss-result-hero-kicker">${shared ? t('bestFit') : t('yourBestFit')}</span>
            <h3>${primary.name}</h3>
            <p>${primary.tagline}</p>
          </div>
        </div>
        <div class="ss-result-hero-pct"><strong>${shares[primary.id]}%</strong><span>${shared ? t('ofTheirProfile') : t('ofYourProfile')}</span></div>
      </div>

      <div class="ss-share" aria-label="${t('shareThis')}">
        <button type="button" class="ss-btn ss-btn-primary ss-share-main" data-share="native">${icon('share', 18)}${shared ? t('shareThis') : t('shareMine')}</button>
        <div class="ss-share-row">
          <button type="button" class="ss-share-chip ss-share-wa" data-share="whatsapp">${icon('chat', 18)}${t('whatsapp')}</button>
          <button type="button" class="ss-share-chip" data-share="image">${icon('download', 18)}${t('saveImage')}</button>
          <button type="button" class="ss-share-chip" data-share="link">${icon('link', 18)}${t('copyLink')}</button>
        </div>
      </div>

      ${closeCallNote}

      <div class="ss-results-layout">
      <aside class="ss-results-aside">
      <div class="ss-results-grid">
        <div class="ss-card ss-chart-card">
          <h4>${t('answersSplit')}</h4>
          <p class="ss-chart-note">${t('chartNote')}</p>
          ${renderScoreChart(sorted, shares)}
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
    ${navBar({ label: t('exploreCareers', state.recommendations.careers.length) })}`;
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
      ${stepHeader(t('step', 7), t('careersTitle'), t('careersDesc', careers.length, topCount > 0))}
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
        <img src="images/streamsphere/streamsphere-pattern.webp" alt="" class="ss-guidance-bg" aria-hidden="true" />
        <span class="ss-step-kicker">${t('step', 8)}</span>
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
  render();
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}

function bindEvents() {
  $$('#app [data-action="next"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (STEPS[state.step] === 'personality') return;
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
        return;
      }
      if (STEPS[state.step] === 'personality') { goTo(STEPS.indexOf('skills')); return; }
      if (STEPS[state.step] === 'results') {
        state.personalityIndex = PERSONALITY_QUESTIONS.length - 1;
        state.recommendations = null;
        goTo(STEPS.indexOf('personality'));
        return;
      }
      goTo(Math.max(0, state.step - 1));
    });
  });

  $$('#app [data-action="restart"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const wasShared = state.shared;
      Object.assign(state, { grade: null, interests: new Set(), skills: new Set(), personality: {}, personalityIndex: 0, recommendations: null, careerFilter: 'all', careerSearch: '', shared: false });
      shareCard = null;
      if (location.hash) history.replaceState(null, '', location.pathname + location.search);
      goTo(wasShared ? 1 : 0);
    });
  });

  $$('#app [data-share]').forEach((btn) => {
    btn.addEventListener('click', () => handleShare(btn.dataset.share));
  });
  if (STEPS[state.step] === 'results') prepareShareCard();

  $$('#app [data-grade]').forEach((btn) => {
    btn.addEventListener('click', () => { haptic(); state.grade = btn.dataset.grade; render(); });
  });

  $$('#app [data-interest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.interest;
      state.interests.has(id) ? state.interests.delete(id) : state.interests.add(id);
      haptic();
      render();
    });
  });

  $$('#app [data-skill]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.skill;
      state.skills.has(id) ? state.skills.delete(id) : state.skills.add(id);
      haptic();
      render();
    });
  });

  // Answering a question moves on by itself after a beat (the last one waits for "See my results").
  $$('#app [data-question]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.personality[btn.dataset.question] = btn.dataset.value;
      haptic();
      render();
      clearTimeout(autoAdvanceTimer);
      const idx = state.personalityIndex;
      if (idx < PERSONALITY_QUESTIONS.length - 1) {
        autoAdvanceTimer = setTimeout(() => {
          if (STEPS[state.step] === 'personality' && state.personalityIndex === idx) {
            state.personalityIndex++;
            render();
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
}

function bindCareerCards(root) {
  if (!root) return;
  root.querySelectorAll('[data-career]').forEach((btn) => {
    btn.addEventListener('click', () => openCareerModal(btn.dataset.career));
  });
}

let modalReturnFocus = null;
function openCareerModal(careerId) {
  const modal = $('#career-modal');
  const body = $('#career-modal-body');
  if (!modal || !body) return;
  if (modal.classList.contains('hidden')) modalReturnFocus = document.activeElement;
  body.innerHTML = renderCareerModal(careerId);
  clearTimeout(closeTimer);
  modal.classList.remove('hidden', 'closing');
  modal.setAttribute('aria-hidden', 'false');
  document.documentElement.classList.add('ss-lock');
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
    document.documentElement.classList.remove('ss-lock');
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
}

function updateLangButton() {
  const code = $('.ss-lang-btn [data-lang-code]');
  if (code) code.textContent = t('langCode');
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
  document.documentElement.classList.add('ss-lock');
  const current = sheet.querySelector(`[data-lang-choice="${LANG}"]`);
  (firstVisit ? sheet.querySelector('[data-lang-choice]') : current)?.focus({ preventScroll: true });
}

function closeLanguagePicker() {
  const sheet = $('#lang-sheet');
  if (!sheet || sheet.hidden) return;
  const finish = () => {
    sheet.hidden = true;
    sheet.classList.remove('closing');
    if ($('#career-modal')?.classList.contains('hidden') !== false) document.documentElement.classList.remove('ss-lock');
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

async function bootStreamSphere() {
  const saved = savedLanguage();
  const ok = await loadLanguageData(saved || 'en');
  setLanguage(saved && ok ? saved : 'en');
  if (saved && ok && new URLSearchParams(location.search).get('lang')) rememberLanguage(saved);
  setupLanguagePicker();
  updateLangButton();
  initStreamSphere();
  if (!saved) openLanguagePicker({ firstVisit: true });
}

function initStreamSphere() {
  lastPosition = null;
  // Static "Start" buttons live outside #app, so they are bound once here.
  if (!initStreamSphere.bound) {
    initStreamSphere.bound = true;
    $$('[data-start]').forEach((btn) => btn.addEventListener('click', () => { if (state.step === 0) goTo(1); }));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !langPickerOpen()) closeCareerModal(); });
    document.addEventListener('keydown', handleShortcut);
    document.addEventListener('pointerdown', () => { tabbing = false; }, true);
    setupScrollReveal();
  }
  // Opened from a shared link: rebuild that result and show it.
  if (location.hash.startsWith('#r=') && decodeResult(location.hash.slice(3))) {
    state.shared = true;
    state.recommendations = null;
    state.step = STEPS.indexOf('results');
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
    const [v, g, i, s, p] = decodeURIComponent(code).split('.');
    if (v !== '1') return false;
    const pick = (list, str) => (str ? str.split('-') : []).map((n) => list[parseInt(n, 36)]?.id).filter(Boolean);
    const interests = pick(INTERESTS, i);
    if (!interests.length || !GRADE_OPTIONS[+g]) return false;
    const personality = {};
    PERSONALITY_QUESTIONS.forEach((q, n) => {
      const opt = q.options[parseInt(p?.[n], 36)];
      if (opt) personality[q.id] = opt.value;
    });
    Object.assign(state, {
      grade: GRADE_OPTIONS[+g].id,
      interests: new Set(interests),
      skills: new Set(pick(SKILL_OPTIONS, s)),
      personality,
      personalityIndex: PERSONALITY_QUESTIONS.length - 1,
    });
    return true;
  } catch (e) {
    return false;
  }
}

const shareUrl = () => `${location.origin}${location.pathname}${LANG === 'ml' ? '?lang=ml' : ''}#r=${encodeResult()}`;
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
  const PAD = 96;
  const F = LANG === 'ml'
    ? '"Anek Malayalam", "Noto Sans Malayalam", sans-serif'
    : '-apple-system, BlinkMacSystemFont, "SF Pro Display", Inter, "Segoe UI", Roboto, sans-serif';
  if (LANG === 'ml' && document.fonts?.load) {
    try { await Promise.all(['400', '500', '600', '700'].map((w) => document.fonts.load(`${w} 40px "Anek Malayalam"`, 'മലയാളം'))); } catch (e) { /* fall back */ }
  }
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');

  // Background: afterdot. blue gradient with soft light-blue glows.
  const bg = x.createLinearGradient(0, 0, W * 0.6, H);
  bg.addColorStop(0, '#2669FF'); bg.addColorStop(0.45, '#1058FA'); bg.addColorStop(1, '#07246B');
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  [[W - 80, 240, 560, 0.28], [60, 1380, 640, 0.16]].forEach(([cx, cy, r, a]) => {
    const glow = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    glow.addColorStop(0, `rgba(147,197,253,${a})`); glow.addColorStop(1, 'rgba(147,197,253,0)');
    x.fillStyle = glow; x.fillRect(0, 0, W, H);
  });

  // Brand: afterdot. white stacked logo on blue.
  const brandLogo = await loadImage('Afterdot-Stacked-On-Blue.svg');
  if (brandLogo) {
    x.save();
    rr(x, PAD, 192, 132, 104, 24);
    x.clip();
    x.drawImage(brandLogo, PAD, 192, 132, 104);
    x.restore();
  } else {
    x.fillStyle = '#ffffff'; x.font = `800 56px ${F}`; x.textBaseline = 'middle';
    x.fillText('afterdot.', PAD, 244);
  }

  // Kicker + stream.
  let y = 384;
  x.textBaseline = 'alphabetic';
  x.fillStyle = '#DBEAFE'; x.font = `700 38px ${F}`;
  x.fillText(state.shared ? t('cardKickerShared') : t('cardKickerMine'), PAD, y);
  y += 50;
  x.fillStyle = '#ffffff'; rr(x, PAD, y, 150, 150, 40); x.fill();
  const icon = await loadImage(STREAM_ICONS[primary.id]);
  if (icon) x.drawImage(icon, PAD + 17, y + 17, 116, 116);
  y += 150 + 116;

  let size = 112;
  x.font = `800 ${size}px ${F}`;
  if (x.measureText(primary.name).width > W - PAD * 2) { size = 92; x.font = `800 ${size}px ${F}`; }
  const nameLines = wrapLines(x, primary.name, W - PAD * 2);
  x.fillStyle = '#ffffff';
  nameLines.forEach((l, n) => x.fillText(l, PAD, y + n * size * 1.05));
  y += (nameLines.length - 1) * size * 1.05 + 70;
  x.fillStyle = 'rgba(255,255,255,0.72)'; x.font = `400 46px ${F}`;
  // Longer taglines (Malayalam) wrap onto a second line.
  const tagLines = wrapLines(x, primary.tagline, W - PAD * 2).slice(0, 2);
  tagLines.forEach((l, n) => x.fillText(l, PAD, y + n * 58));
  y += (tagLines.length - 1) * 58;

  // Big percentage.
  y += 210;
  x.fillStyle = '#ffffff'; x.font = `800 196px ${F}`;
  const pct = `${shares[primary.id]}%`;
  x.fillText(pct, PAD - 8, y);
  const pw = x.measureText(pct).width;
  x.fillStyle = 'rgba(255,255,255,0.72)'; x.font = `500 44px ${F}`;
  x.fillText(t('cardOfProfile'), PAD + pw + 24, y - 20);

  // Split across tracks.
  y += 56;
  const rows = sorted.slice(0, 5);
  const panelH = 90 + rows.length * 80;
  x.fillStyle = 'rgba(255,255,255,0.08)'; rr(x, PAD - 24, y, W - (PAD - 24) * 2, panelH, 44); x.fill();
  const ctaY = Math.max(H - 330, y + panelH + 110);
  x.fillStyle = 'rgba(255,255,255,0.6)'; x.font = `600 32px ${F}`;
  x.fillText(t('cardSplit'), PAD + 16, y + 64);
  const top = Math.max(1, ...rows.map(([id]) => shares[id] || 0));
  rows.forEach(([id], n) => {
    const ry = y + 122 + n * 80;
    x.fillStyle = '#ffffff'; x.font = `500 36px ${F}`;
    x.fillText(STREAMS[id].name, PAD + 16, ry);
    x.textAlign = 'right'; x.font = `700 36px ${F}`;
    x.fillText(`${shares[id] || 0}%`, W - PAD - 16, ry);
    x.textAlign = 'left';
    const tw = W - PAD * 2 - 32;
    x.fillStyle = 'rgba(255,255,255,0.12)'; rr(x, PAD + 16, ry + 20, tw, 14, 7); x.fill();
    x.fillStyle = STREAM_COLORS[id]; rr(x, PAD + 16, ry + 20, Math.max(14, tw * ((shares[id] || 0) / top)), 14, 7); x.fill();
  });

  // Footer call to action.
  let ctaSize = 48;
  x.font = `700 ${ctaSize}px ${F}`;
  while (x.measureText(t('cardCta')).width > W - PAD * 2 && ctaSize > 30) { ctaSize -= 2; x.font = `700 ${ctaSize}px ${F}`; }
  x.fillStyle = '#ffffff';
  x.fillText(t('cardCta'), PAD, ctaY);
  x.fillStyle = '#BFDBFE'; x.font = `600 40px ${F}`;
  x.fillText(location.host || 'afterdot.', PAD, ctaY + 56);

  return new Promise((resolve) => c.toBlob(resolve, 'image/png'));
}

/* Built ahead of time so the share sheet opens straight from the tap
   (Safari drops the tap if we make it wait for the drawing). */
let shareCard = null;
let shareCardKey = '';
function prepareShareCard() {
  if (!state.recommendations) return null;
  const key = `${encodeResult()}|${state.shared ? 1 : 0}|${LANG}`;
  if (!shareCard || shareCardKey !== key) {
    shareCardKey = key;
    shareCard = drawShareCard();
  }
  return shareCard;
}

function downloadBlob(blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `afterdot-${state.recommendations.primary.id}-match.png`;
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
  const file = blob && new File([blob], `afterdot-${state.recommendations.primary.id}-match.png`, { type: 'image/png' });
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
