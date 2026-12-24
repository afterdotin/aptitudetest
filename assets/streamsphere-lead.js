(function () {
  'use strict';

  const ENDPOINT_META = 'fms-lead-api';
  const PRIVACY_META = 'fms-lead-privacy';
  const REFERRAL_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/;
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const CONTROL_RE = /[\u0000-\u001f\u007f]/;
  const STREAM_IDS = new Set(['pcm', 'pcb', 'commerce', 'arts', 'vocational']);
  const GRADE_IDS = new Set(['after-10', 'after-12', 'exploring']);
  const FIELD_ERROR_KEYS = {
    name: 'leadNameError',
    phone: 'leadPhoneError',
    courseInterest: 'leadCourseError',
    consent: 'leadConsentError',
  };
  const SUBMIT_TIMEOUT_MS = 15000;

  const blankValues = () => ({
    name: '',
    phone: '',
    courseInterest: '',
    consent: false,
    website: '',
  });

  const state = {
    status: 'idle',
    errorKey: '',
    fieldErrors: {},
    values: blankValues(),
    requestId: null,
  };

  let context = null;
  let attempt = 0;

  function currentLanguage() {
    return typeof LANG !== 'undefined' && LANG === 'ml' ? 'ml' : 'en';
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    })[ch]);
  }

  function metaContent(name) {
    return document.querySelector(`meta[name="${name}"]`)?.getAttribute('content')?.trim() || '';
  }

  function getEndpoint() {
    return metaContent(ENDPOINT_META);
  }

  function getPrivacyUrl() {
    const configured = metaContent(PRIVACY_META);
    if (configured) return configured;
    const endpoint = getEndpoint();
    try {
      return endpoint ? new URL('/privacy', endpoint).href : '/privacy';
    } catch (error) {
      return '/privacy';
    }
  }

  function cleanName(value) {
    return String(value ?? '').trim().replace(/\s+/g, ' ');
  }

  function normalizeIndianMobile(value) {
    const compact = String(value ?? '').trim().replace(/[\s().-]/g, '');
    let local = null;
    if (/^[6-9]\d{9}$/.test(compact)) local = compact;
    else if (/^0[6-9]\d{9}$/.test(compact)) local = compact.slice(1);
    else if (/^(?:\+?91)[6-9]\d{9}$/.test(compact)) local = compact.slice(-10);
    return local ? `+91${local}` : null;
  }

  function getReferralCode() {
    try {
      const value = new URLSearchParams(location.search).get('ref')?.trim() || '';
      return REFERRAL_RE.test(value) ? value : '';
    } catch (error) {
      return '';
    }
  }

  function newRequestId() {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  function errorText(field) {
    return t(FIELD_ERROR_KEYS[field]);
  }

  function describedBy(...ids) {
    const value = ids.filter(Boolean).join(' ');
    return value ? ` aria-describedby="${value}"` : '';
  }

  function fieldError(field, id) {
    if (!state.fieldErrors[field]) return '';
    return `<p class="ss-lead-error" id="${id}">${escapeHtml(errorText(field))}</p>`;
  }

  function renderForm() {
    const submitting = state.status === 'submitting';
    const disabled = submitting ? ' disabled' : '';
    const fieldDisabled = submitting ? ' disabled' : '';
    const nameError = state.fieldErrors.name ? 'ss-lead-name-error' : '';
    const phoneError = state.fieldErrors.phone ? 'ss-lead-phone-error' : '';
    const courseError = state.fieldErrors.courseInterest ? 'ss-lead-course-error' : '';
    const consentError = state.fieldErrors.consent ? 'ss-lead-consent-error' : '';
    const submitKey = submitting ? 'leadSending' : state.status === 'error' ? 'leadRetry' : 'leadSubmit';

    return `
      <form class="ss-lead-form" id="ss-lead-form" novalidate>
        <div class="ss-lead-fields">
          <div class="ss-field">
            <label for="ss-lead-name">${t('leadName')}</label>
            <input id="ss-lead-name" name="name" type="text" autocomplete="name" maxlength="80" required
              value="${escapeHtml(state.values.name)}" placeholder="${t('leadNamePlaceholder')}"
              aria-invalid="${Boolean(nameError)}"${describedBy(nameError)}${fieldDisabled} />
            ${fieldError('name', 'ss-lead-name-error')}
          </div>
          <div class="ss-field">
            <label for="ss-lead-phone">${t('leadPhone')}</label>
            <input id="ss-lead-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="24" required
              value="${escapeHtml(state.values.phone)}" placeholder="${t('leadPhonePlaceholder')}"
              aria-invalid="${Boolean(phoneError)}"${describedBy('ss-lead-phone-hint', phoneError)}${fieldDisabled} />
            <p class="ss-lead-hint" id="ss-lead-phone-hint">${t('leadPhoneHint')}</p>
            ${fieldError('phone', 'ss-lead-phone-error')}
          </div>
          <div class="ss-field">
            <label for="ss-lead-course">${t('leadCourse')} <span class="ss-lead-optional">${t('leadOptional')}</span></label>
            <input id="ss-lead-course" name="courseInterest" type="text" autocomplete="off" maxlength="160"
              value="${escapeHtml(state.values.courseInterest)}" placeholder="${t('leadCoursePlaceholder')}"
              aria-invalid="${Boolean(courseError)}"${describedBy(courseError)}${fieldDisabled} />
            ${fieldError('courseInterest', 'ss-lead-course-error')}
          </div>
          <div class="ss-lead-hp" aria-hidden="true">
            <label for="ss-lead-website">Website</label>
            <input id="ss-lead-website" name="website" type="text" tabindex="-1" autocomplete="off" value="${escapeHtml(state.values.website)}" />
          </div>
        </div>

        <div class="ss-lead-consent-row">
          <label class="ss-lead-consent" for="ss-lead-consent">
            <input id="ss-lead-consent" name="consent" type="checkbox"${state.values.consent ? ' checked' : ''}${fieldDisabled}
              aria-invalid="${Boolean(consentError)}"${describedBy(consentError)} />
            <span>${t('leadConsent')}</span>
          </label>
          <a class="ss-lead-privacy-link" href="${escapeHtml(getPrivacyUrl())}" target="_blank" rel="noopener noreferrer">${t('leadPrivacy')}</a>
          ${fieldError('consent', 'ss-lead-consent-error')}
        </div>

        <div class="ss-lead-alert" id="ss-lead-alert" role="alert" tabindex="-1"${state.errorKey ? '' : ' hidden'}>${state.errorKey ? escapeHtml(t(state.errorKey)) : ''}</div>

        <div class="ss-lead-actions">
          <button type="submit" class="ss-btn ss-btn-primary ss-lead-submit"${disabled}>${t(submitKey)}${submitting ? '' : icon('arrow', 18)}</button>
        </div>
      </form>`;
  }

  function renderContent() {
    return `
      <section class="ss-card ss-lead-card" aria-label="${escapeHtml(t('leadTitle'))}">
        <div class="ss-lead-orb" aria-hidden="true"></div>
        ${state.status === 'success' ? '' : renderForm()}
      </section>`;
  }

  function refresh() {
    if (!context) return;
    const root = document.querySelector('[data-lead-root]');
    if (!root) return;
    root.innerHTML = renderContent();
  }

  function focusFirstInvalid() {
    document.querySelector('[data-lead-root] [aria-invalid="true"]')?.focus({ preventScroll: false });
  }

  function onFieldChange(event) {
    const field = event.target;
    const name = field?.name;
    if (!name || !['name', 'phone', 'courseInterest', 'consent', 'website'].includes(name)) return;

    if (name === 'consent') state.values.consent = Boolean(field.checked);
    else state.values[name] = field.value;

    if (state.requestId && state.status === 'error') state.requestId = null;
  }

  function syncFormValues() {
    const form = document.querySelector('#ss-lead-form');
    if (!form) return;
    const data = new FormData(form);
    state.values = {
      name: String(data.get('name') ?? ''),
      phone: String(data.get('phone') ?? ''),
      courseInterest: String(data.get('courseInterest') ?? ''),
      consent: data.get('consent') === 'on',
      website: String(data.get('website') ?? ''),
    };
  }

  function validateValues() {
    const errors = {};
    const name = cleanName(state.values.name);
    const courseInterest = state.values.courseInterest.trim();

    if (name.length < 2 || name.length > 80 || CONTROL_RE.test(state.values.name)) errors.name = true;
    if (!normalizeIndianMobile(state.values.phone)) errors.phone = true;
    if (courseInterest.length > 160 || CONTROL_RE.test(state.values.courseInterest)) errors.courseInterest = true;
    if (!state.values.consent) errors.consent = true;
    if (state.values.website) errors.website = true;

    return errors;
  }

  function buildPayload(requestId) {
    return {
      requestId,
      name: cleanName(state.values.name),
      phone: state.values.phone.trim(),
      grade: context.grade,
      language: currentLanguage(),
      primaryStreamId: context.primaryStreamId,
      streams: context.streams,
      courseInterest: state.values.courseInterest.trim(),
      referralCode: getReferralCode(),
      consent: true,
      website: state.values.website,
    };
  }

  async function submitLead() {
    if (state.status === 'submitting' || !context) return;

    syncFormValues();
    const errors = validateValues();
    state.fieldErrors = errors;

    if (Object.keys(errors).length) {
      state.errorKey = 'leadFixErrors';
      state.status = 'idle';
      refresh();
      focusFirstInvalid();
      return;
    }

    const endpoint = getEndpoint();
    if (!endpoint) {
      state.errorKey = 'leadUnavailable';
      state.status = 'error';
      refresh();
      document.querySelector('#ss-lead-alert')?.focus({ preventScroll: true });
      return;
    }

    if (!state.requestId || !UUID_RE.test(state.requestId)) state.requestId = newRequestId();
    const payload = buildPayload(state.requestId);
    const token = ++attempt;

    state.status = 'submitting';
    state.errorKey = '';
    refresh();

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), SUBMIT_TIMEOUT_MS);
    let succeeded = false;

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
        mode: 'cors',
        credentials: 'omit',
        cache: 'no-store',
        signal: controller.signal,
      });
      let data = null;
      try {
        data = await response.json();
      } catch (error) {
        data = null;
      }

      if (token !== attempt) return;

      if (response.ok && data?.ok === true) {
        state.status = 'success';
        state.errorKey = '';
        state.fieldErrors = {};
        state.requestId = null;
        succeeded = true;
      } else if (response.status === 400) {
        state.status = 'error';
        state.errorKey = 'leadInvalid';
        state.requestId = null;
      } else if (response.status === 429) {
        state.status = 'error';
        state.errorKey = 'leadRateLimited';
      } else {
        state.status = 'error';
        state.errorKey = 'leadUnavailable';
      }
    } catch (error) {
      if (token !== attempt) return;
      state.status = 'error';
      state.errorKey = 'leadUnavailable';
    } finally {
      clearTimeout(timeoutId);
    }

    if (token !== attempt) return;
    if (succeeded) {
      const done = context.onSuccess;
      state.status = 'idle';
      state.values = blankValues();
      context = null;
      if (typeof done === 'function') done();
      return;
    }
    refresh();
    document.querySelector('#ss-lead-alert')?.focus({ preventScroll: true });
  }

  function bindRoot(root) {
    if (!root || root.dataset.leadBound === '1') return;
    root.dataset.leadBound = '1';
    root.addEventListener('submit', (event) => {
      if (event.target?.id !== 'ss-lead-form') return;
      event.preventDefault();
      submitLead();
    });
    root.addEventListener('input', onFieldChange);
    root.addEventListener('change', onFieldChange);
  }

  function render(nextContext) {
    const streams = Array.isArray(nextContext?.streams)
      ? nextContext.streams
          .filter((stream) => STREAM_IDS.has(stream?.id) && Number.isInteger(stream?.share) && stream.share >= 0 && stream.share <= 100)
          .slice(0, 3)
          .map((stream) => ({ id: stream.id, share: stream.share }))
      : [];

    if (!GRADE_IDS.has(nextContext?.grade) || !STREAM_IDS.has(nextContext?.primaryStreamId) || !streams.length || !streams.some((stream) => stream.id === nextContext.primaryStreamId)) {
      context = null;
      return '';
    }

    context = {
      grade: nextContext.grade,
      primaryStreamId: nextContext.primaryStreamId,
      streams,
      onSuccess: typeof nextContext.onSuccess === 'function' ? nextContext.onSuccess : null,
    };

    return `<div class="ss-lead-root" data-lead-root>${renderContent()}</div>`;
  }

  function bind() {
    document.querySelectorAll('[data-lead-root]').forEach(bindRoot);
  }

  function reset() {
    attempt += 1;
    state.status = 'idle';
    state.errorKey = '';
    state.fieldErrors = {};
    state.values = blankValues();
    state.requestId = null;
    context = null;
  }

  window.FMSLead = { render, bind, reset };
})();
