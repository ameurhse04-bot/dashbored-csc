/**
 * DOM overlay: cinematic typography, glassmorphism login card, gate and controls.
 * Pure DOM — no framework. All classes are prefixed `scl-` to avoid collisions
 * with the host application's stylesheet.
 */

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ICONS = {
  user: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2c-4.4 0-8 2.3-8 5.2V21h16v-1.8c0-2.9-3.6-5.2-8-5.2Z"/></svg>',
  lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 9V7a5 5 0 0 0-10 0v2H5v12h14V9h-2Zm-8 0V7a3 3 0 0 1 6 0v2H9Zm3 4.5a1.5 1.5 0 0 1 .75 2.8V18h-1.5v-1.7A1.5 1.5 0 0 1 12 13.5Z"/></svg>',
  eye: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5C6.5 5 2.7 9.2 1.5 12c1.2 2.8 5 7 10.5 7s9.3-4.2 10.5-7C21.3 9.2 17.5 5 12 5Zm0 11.2A4.2 4.2 0 1 1 12 7.8a4.2 4.2 0 0 1 0 8.4Zm0-6.4a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4Z"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.3 2 2 3.3l3.2 3.2C3.4 7.9 2.1 9.9 1.5 12c1.2 2.8 5 7 10.5 7 1.9 0 3.6-.5 5-1.3l3.7 3.7 1.3-1.3L3.3 2ZM12 16.2A4.2 4.2 0 0 1 7.8 12c0-.7.2-1.4.5-2l1.6 1.6a2.2 2.2 0 0 0 2.5 2.5l1.6 1.6c-.6.3-1.3.5-2 .5ZM12 5c-1.3 0-2.5.2-3.6.6l2 2A4.2 4.2 0 0 1 16.2 12l-.1.8 3.5 3.5c1.3-1.2 2.3-2.7 2.9-4.3C21.3 9.2 17.5 5 12 5Z"/></svg>',
  shield: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 4 5v6c0 5 3.4 9.6 8 11 4.6-1.4 8-6 8-11V5l-8-3Zm-1.2 14.2-3.5-3.5 1.4-1.4 2.1 2.1 4.6-4.6 1.4 1.4-6 6Z"/></svg>',
  soundOn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4ZM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6Z"/></svg>',
  soundOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Zm12.6 3 2.7-2.7-1.4-1.4-2.7 2.7-2.7-2.7-1.4 1.4 2.7 2.7-2.7 2.7 1.4 1.4 2.7-2.7 2.7 2.7 1.4-1.4-2.7-2.7Z"/></svg>',
  skip: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5v14l9-7-9-7Zm10 0v14h2V5h-2Z"/></svg>',
  replay: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7Z"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.2 5.3 11.8 6.7l4.3 4.3H4v2h12.1l-4.3 4.3 1.4 1.4L20 12l-6.8-6.7Z"/></svg>',
};

function defaultPoste() {
  const h = new Date().getHours();
  return h >= 7 && h < 19 ? 'Poste Jour' : 'Poste Nuit';
}

function builtInForm(L, opts) {
  const n = opts.fieldNames;
  return `
    <form class="scl-form" novalidate autocomplete="on">
      <label class="scl-field">
        <span class="scl-field__icon">${ICONS.user}</span>
        <input class="scl-field__input" type="text" name="${esc(n.username)}" autocomplete="username" placeholder=" " required spellcheck="false" autocapitalize="none" />
        <span class="scl-field__label">${esc(L.username)}</span>
        <span class="scl-field__line"></span>
      </label>
      <label class="scl-field">
        <span class="scl-field__icon">${ICONS.lock}</span>
        <input class="scl-field__input" type="password" name="${esc(n.password)}" autocomplete="current-password" placeholder=" " required />
        <span class="scl-field__label">${esc(L.password)}</span>
        <button type="button" class="scl-field__toggle" aria-label="${esc(L.showPassword)}" aria-pressed="false">${ICONS.eye}</button>
        <span class="scl-field__line"></span>
      </label>
      <fieldset class="scl-poste">
        <legend class="scl-poste__legend">Poste de travail</legend>
        <label class="scl-poste__opt"><input type="radio" name="poste" value="Poste Jour" ${defaultPoste()==='Poste Jour'?'checked':''} /><span>☀ Poste Jour</span></label>
        <label class="scl-poste__opt"><input type="radio" name="poste" value="Poste Nuit" ${defaultPoste()==='Poste Nuit'?'checked':''} /><span>☾ Poste Nuit</span></label>
      </fieldset>
      <div class="scl-form__row">
        <label class="scl-check">
          <input type="checkbox" name="${esc(n.remember)}" />
          <span class="scl-check__box" aria-hidden="true"></span>
          <span>${esc(L.remember)}</span>
        </label>
        ${opts.forgotHref ? `<a class="scl-link" href="${esc(opts.forgotHref)}">${esc(L.forgot)}</a>` : ''}
      </div>
      <p class="scl-status" role="status" aria-live="polite"></p>
      <button class="scl-submit" type="submit">
        <span class="scl-submit__label">${esc(L.submit)}</span>
        <span class="scl-submit__icon">${ICONS.arrow}</span>
        <span class="scl-submit__shine" aria-hidden="true"></span>
      </button>
    </form>`;
}

export function createUI(container, opts) {
  const L = opts.labels;
  const root = document.createElement('div');
  root.className = 'scl-root';
  root.setAttribute('data-phase', 'loading');
  root.setAttribute('data-gate', String(Boolean(opts.gate)));
  const divisionChars = [...L.division].map((c) => `<span class="scl-char">${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join('');
  const identityChars = [...L.identity].map((c) => `<span class="scl-char">${esc(c)}</span>`).join('');

  root.innerHTML = `
    <h1 class="scl-sr-only">${esc(L.srTitle)}</h1>
    <div class="scl-stage" aria-hidden="true"></div>
    <div class="scl-letterbox scl-letterbox--top" aria-hidden="true"></div>
    <div class="scl-letterbox scl-letterbox--bottom" aria-hidden="true"></div>

    <div class="scl-brand">
      <p class="scl-slogan" lang="ar" dir="rtl">${esc(L.slogan)}</p>
      <div class="scl-identity">
        <span class="scl-identity__rule"></span>
        <span class="scl-identity__name">${identityChars}</span>
        <span class="scl-identity__rule"></span>
      </div>
      <p class="scl-division">${divisionChars}</p>
    </div>

    <section class="scl-card" aria-labelledby="scl-card-title">
      <span class="scl-card__edge" aria-hidden="true"></span>
      <header class="scl-card__head">
        <p class="scl-eyebrow">${ICONS.shield}<span>${esc(L.cardEyebrow)}</span></p>
        <h2 id="scl-card-title" class="scl-card__title">${esc(L.cardTitle)}</h2>
        <p class="scl-card__subtitle">${esc(L.cardSubtitle)}</p>
      </header>
      <div class="scl-card__slot">${opts.existingForm ? '' : builtInForm(L, opts)}</div>
      <footer class="scl-card__foot">
        <span class="scl-badge"><span class="scl-badge__dot"></span>${esc(L.secure)}</span>
        <span>${esc(L.footer)}</span>
      </footer>
    </section>

    <div class="scl-controls">
      <button type="button" class="scl-btn scl-btn--sound" aria-pressed="false" aria-label="${esc(L.soundOff)}" title="${esc(L.soundOff)}">${ICONS.soundOff}</button>
      <button type="button" class="scl-btn scl-btn--text scl-btn--skip">${ICONS.skip}<span>${esc(L.skip)}</span></button>
      <button type="button" class="scl-btn scl-btn--text scl-btn--replay">${ICONS.replay}<span>${esc(L.replay)}</span></button>
    </div>
    <div class="scl-progress" aria-hidden="true"><span></span></div>

    <div class="scl-gate" role="dialog" aria-modal="true" aria-label="${esc(L.gateKicker)}">
      <div class="scl-gate__inner">
        <p class="scl-gate__kicker">${esc(L.gateKicker)}</p>
        <button type="button" class="scl-gate__enter" disabled>
          <span class="scl-gate__ring"></span>
          <span class="scl-gate__ring scl-gate__ring--2"></span>
          <span class="scl-gate__label">${esc(L.gateEnter)}</span>
        </button>
        <p class="scl-gate__hint">${ICONS.soundOn}<span class="scl-gate__hint-text">${esc(L.loading)}</span></p>
        <div class="scl-gate__links">
          <button type="button" class="scl-link scl-gate__muted" disabled>${esc(L.gateMuted)}</button>
          <span aria-hidden="true">·</span>
          <button type="button" class="scl-link scl-gate__skip">${esc(L.gateSkip)}</button>
        </div>
      </div>
    </div>
    <div class="scl-flash" aria-hidden="true"></div>
  `;
  container.appendChild(root);

  const $ = (sel) => root.querySelector(sel);
  const el = {
    root,
    stage: $('.scl-stage'),
    brand: $('.scl-brand'),
    slogan: $('.scl-slogan'),
    identity: $('.scl-identity'),
    identityRules: root.querySelectorAll('.scl-identity__rule'),
    identityChars: root.querySelectorAll('.scl-identity__name .scl-char'),
    divisionChars: root.querySelectorAll('.scl-division .scl-char'),
    card: $('.scl-card'),
    cardItems: root.querySelectorAll('.scl-card__head > *, .scl-card__slot > *, .scl-card__foot'),
    slot: $('.scl-card__slot'),
    form: $('.scl-form'),
    status: $('.scl-status'),
    submit: $('.scl-submit'),
    controls: $('.scl-controls'),
    sound: $('.scl-btn--sound'),
    skip: $('.scl-btn--skip'),
    replay: $('.scl-btn--replay'),
    progress: $('.scl-progress span'),
    progressWrap: $('.scl-progress'),
    letterTop: $('.scl-letterbox--top'),
    letterBottom: $('.scl-letterbox--bottom'),
    gate: $('.scl-gate'),
    gateEnter: $('.scl-gate__enter'),
    gateMuted: $('.scl-gate__muted'),
    gateSkip: $('.scl-gate__skip'),
    gateHint: $('.scl-gate__hint-text'),
    flash: $('.scl-flash'),
  };

  // ----- Adopt the host's existing form (moved, so its listeners survive) -----
  let adopted = null;
  if (opts.existingForm instanceof HTMLElement) {
    const f = opts.existingForm;
    adopted = { node: f, parent: f.parentNode, next: f.nextSibling };
    f.classList.add('scl-adopted');
    el.slot.appendChild(f);
    el.cardItems = root.querySelectorAll('.scl-card__head > *, .scl-card__slot > *, .scl-card__foot');
  }

  // ----- Password visibility -----
  const toggle = root.querySelector('.scl-field__toggle');
  if (toggle) {
    toggle.addEventListener('click', () => {
      const input = toggle.parentElement.querySelector('input');
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      toggle.innerHTML = show ? ICONS.eyeOff : ICONS.eye;
      toggle.setAttribute('aria-pressed', String(show));
      toggle.setAttribute('aria-label', show ? L.hidePassword : L.showPassword);
    });
  }

  return {
    el,
    icons: ICONS,
    setPhase(p) { root.setAttribute('data-phase', p); },
    setGateReady() {
      el.gateEnter.disabled = false;
      el.gateMuted.disabled = false;
      el.gateHint.textContent = L.gateHint;
      root.setAttribute('data-phase', 'gate');
    },
    setAnchor(x, y) {
      root.style.setProperty('--scl-anchor-x', `${x.toFixed(1)}px`);
      root.style.setProperty('--scl-anchor-y', `${y.toFixed(1)}px`);
    },
    setSound(on) {
      el.sound.innerHTML = on ? ICONS.soundOn : ICONS.soundOff;
      el.sound.setAttribute('aria-pressed', String(on));
      el.sound.setAttribute('aria-label', on ? L.soundOn : L.soundOff);
      el.sound.title = on ? L.soundOn : L.soundOff;
    },
    getCredentials() {
      if (!el.form) return null;
      const fd = new FormData(el.form);
      const n = opts.fieldNames;
      return {
        username: String(fd.get(n.username) ?? '').trim(),
        password: String(fd.get(n.password) ?? ''),
        remember: fd.get(n.remember) === 'on',
        poste: fd.get('poste') === 'Poste Nuit' ? 'Poste Nuit' : 'Poste Jour',
      };
    },
    setStatus(type, message) {
      if (!el.status) return;
      el.status.textContent = message || '';
      el.status.setAttribute('data-type', type || '');
    },
    setBusy(busy) {
      if (!el.submit) return;
      el.submit.disabled = busy;
      el.submit.classList.toggle('is-busy', busy);
      el.submit.querySelector('.scl-submit__label').textContent = busy ? L.submitting : L.submit;
    },
    focusFirst() {
      const input = el.slot.querySelector('input:not([type=hidden]):not([type=checkbox])');
      if (input && !window.matchMedia('(pointer: coarse)').matches) input.focus({ preventScroll: true });
    },
    dispose() {
      if (adopted) {
        adopted.node.classList.remove('scl-adopted');
        if (adopted.parent) adopted.parent.insertBefore(adopted.node, adopted.next);
      }
      root.remove();
    },
  };
}
