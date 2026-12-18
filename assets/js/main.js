/* Folded for Fame · South Daddy Productions · BootstrapMade Workfolio */
(() => {
  'use strict';
  const root = document.documentElement;
  const topLink = document.getElementById('scroll-top');
  function scrollState() {
    topLink.classList.toggle('active', scrollY > innerHeight && scrollY + innerHeight < document.documentElement.scrollHeight - 120);
  }
  document.addEventListener('scroll', scrollState, {passive:true});
  window.addEventListener('resize', scrollState);
  window.addEventListener('load', scrollState);
  scrollState();
  document.getElementById('copyright-year').textContent = new Date().getFullYear();

  // The second identical group moves into place as the first leaves.
  const tape = document.querySelector('.ticker-track');
  tape.append(tape.firstElementChild.cloneNode(true));
  tape.classList.add('loop');

  const reduce = matchMedia('(prefers-reduced-motion:reduce)');
  const motion = document.querySelector('.motion-control');
  const updateMotion = paused => {
    root.classList.toggle('motion-paused', paused);
    root.classList.toggle('motion-opt-in', !paused && reduce.matches);
    const label = paused ? 'Play motion' : 'Pause motion';
    motion.title = label;
    motion.setAttribute('aria-label',label);
    motion.firstElementChild.className = paused ? 'bi bi-play-fill' : 'bi bi-pause-fill';
    document.dispatchEvent(new Event('fff:motion'));
  };
  updateMotion(reduce.matches);
  motion.hidden = false;
  motion.addEventListener('click', () => updateMotion(!root.classList.contains('motion-paused')));
  reduce.addEventListener('change', () => updateMotion(reduce.matches));

  // Keep the casting form and analytics independent of each other.
  function track(name, params) {
    try {
      if (typeof window.gtag === 'function') window.gtag('event', name, params);
    } catch { /* Tracking is optional. */ }
  }
  document.addEventListener('click', e => {
    const link = e.target.closest('a[data-track]');
    if (!link) return;
    const external = link.origin !== location.origin;
    track(external ? 'outbound_channel_click' : 'casting_cta_click', {
      link_context:link.dataset.track,
      link_url:external ? link.href : link.hash
    });
  });

  const form = document.getElementById('fff-application-form');
  const success = document.getElementById('application-success');
  const error = document.getElementById('application-error');
  const submit = form.querySelector('[type="submit"]');
  const sample = form.elements.social_link;
  const first = document.getElementById('contact-step');
  const second = document.getElementById('experience-step');
  const next = document.getElementById('application-next');
  const back = document.getElementById('application-back');
  const progress = document.getElementById('step-label');
  const title = document.getElementById('form-title');
  const contact = [...first.querySelectorAll('input')];

  // Native multi-select and one-page POST remain available without JavaScript.
  const select = form.querySelector('select[name="performance_background"]');
  const chips = document.createElement('div');
  chips.className = 'chips';
  const backgrounds = [...select.options].map(option => {
    const chip = document.createElement('label');
    const box = document.createElement('input');
    const text = document.createElement('span');
    chip.className = 'chip';
    box.type = 'checkbox';
    box.name = select.name;
    box.value = option.value;
    box.checked = option.selected;
    text.textContent = option.text;
    chip.append(box, text);
    chips.append(chip);
    return box;
  });
  select.replaceWith(chips);

  function isMovementSample(input) {
    if (/^@[\p{L}\p{N}._-]+$/u.test(input) && /[\p{L}\p{N}]/u.test(input)) return true;
    if (/\s/.test(input)) return false;
    try {
      const url = new URL(/^https?:\/\//i.test(input) ? input : 'https://' + input);
      return /^https?:$/.test(url.protocol) && !url.username && !url.password &&
        /^[^.]+\..+[^.]$/.test(url.hostname) && !url.hostname.includes('..');
    } catch { return false; }
  }

  function validate() {
    const present = backgrounds.some(box => box.checked);
    backgrounds[0].setCustomValidity(present ? '' : 'Select at least one background.');
    sample.setCustomValidity(!sample.value || isMovementSample(sample.value.trim()) ? '' : 'Enter a public profile or video link, or an @handle.');
    for (const field of [form.elements.namedItem('name'), form.elements.location]) {
      field.setCustomValidity(field.value && !field.value.trim() ? 'Please enter a response.' : '');
    }
  }

  function step(number, focus = true) {
    first.hidden = number !== 1;
    second.hidden = number !== 2;
    progress.textContent = 'Step ' + number + ' of 2';
    if (focus) {
      title.focus({preventScroll:true});
      const top = form.getBoundingClientRect().top;
      const offset = document.getElementById('header').getBoundingClientRect().bottom;
      if (top < offset || top > innerHeight * .38) form.scrollIntoView({block:'start',behavior:'instant'});
    }
  }

  let state = 'ready';
  function continueApplication() {
    validate();
    for (const field of contact) {
      if (field.validity.valid) continue;
      if (first.hidden) step(1);
      field.reportValidity();
      return false;
    }
    if (!first.hidden) {
      step(2);
      return false;
    }
    return true;
  }

  next.addEventListener('click', continueApplication);
  back.addEventListener('click', () => {
    if (state === 'ready') step(1);
  });
  form.addEventListener('input', validate);
  form.addEventListener('change', validate);
  window.addEventListener('pageshow',validate);
  validate();

  form.addEventListener('submit', async event => {
    event.preventDefault();
    // Enter on step one advances the form. No partial application is sent.
    if (state !== 'ready' || !continueApplication()) return;
    if (!form.reportValidity() || form.elements._honeypot.value) return;

    state = 'sending';
    error.hidden = true;
    back.disabled = submit.disabled = true;
    submit.querySelector('span').textContent = 'Sending…';
    form.setAttribute('aria-busy','true');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    let status = 0;
    try {
      const data = new FormData(form);
      const fields = Object.fromEntries(data);
      fields.performance_background = data.getAll('performance_background').join(', ');
      fields._email = {subject:data.get('_email.subject'),from:data.get('_email.from')};
      delete fields['_email.subject'];
      delete fields['_email.from'];
      for (const key of ['name','location','email','social_link','message']) fields[key] = fields[key].trim();

      const response = await fetch(form.action, {
        method:'POST', headers:{'Content-Type':'application/json',Accept:'application/json'},
        body:JSON.stringify(fields), signal:controller.signal, redirect:'error'
      });
      status = response.status;
      if (!response.ok) throw Error('Request rejected');
      state = 'sent';
    } catch {
      // Keep entries intact. Never automatically repeat an uncertain POST.
      error.textContent = status === 429
        ? 'Too many requests. Please wait a few minutes before trying again.'
        : status >= 400 && status < 500
          ? 'Your application wasn’t accepted. Check your entries and try again.'
          : 'We couldn’t confirm delivery. Your answers are still here. Check your connection before trying again.';
      error.hidden = false;
      state = 'ready';
      back.disabled = submit.disabled = false;
      submit.querySelector('span').textContent = 'Send application';
    } finally {
      clearTimeout(timeout);
      form.removeAttribute('aria-busy');
    }
    if (state === 'ready') {
      error.focus();
      return;
    }
    form.hidden = true;
    success.hidden = false;
    success.focus();
    track('application_success', {form_name:'folded_for_fame_casting'});
  });

  form.noValidate = true;
  title.setAttribute('aria-describedby','step-label');
  next.hidden = back.hidden = progress.hidden = false;
  step(1, false);
})();
