/* Evans and Enyo: motion and behaviour. No libraries. */
(() => {
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- A spring in Apple's terms: damping ratio and response (seconds) ---------- */
  function spring({ from, to, velocity = 0, damping = 1, response = 0.45, onUpdate, onDone }) {
    const k = Math.pow((2 * Math.PI) / response, 2);
    const c = (4 * Math.PI * damping) / response;
    let x = from, v = velocity, last = performance.now(), id = 0, stopped = false;
    const step = (now) => {
      if (stopped) return;
      let dt = Math.min(0.064, (now - last) / 1000); last = now;
      while (dt > 0) { const h = Math.min(dt, 1 / 240); const a = -k * (x - to) - c * v; v += a * h; x += v * h; dt -= h; }
      if (Math.abs(x - to) < 0.3 && Math.abs(v) < 2) { onUpdate(to, 0); onDone && onDone(); return; }
      onUpdate(x, v); id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return { stop() { stopped = true; cancelAnimationFrame(id); return { x, v }; } };
  }
  const project = (v, d = 0.99) => (v / 1000) * d / (1 - d);
  const rubberband = (over, dim, c = 0.55) => (over * dim * c) / (dim + c * Math.abs(over));

  /* ---------- The envelope: press, lift, fold, rise, fall away ---------- */
  const veil = document.querySelector('[data-veil]');
  let opened = false;
  const later = (ms, fn) => setTimeout(fn, ms);
  const open = () => {
    if (opened) return; opened = true;
    if (!veil) { root.classList.add('is-open'); return; }
    if (reduce) {
      veil.classList.add('s4'); root.classList.add('is-open');
      later(320, () => veil.classList.add('is-gone')); return;
    }
    veil.classList.add('is-pressed');                       // the press
    later(140, () => veil.classList.add('s1'));             // the seal lifts away
    later(420, () => veil.classList.add('s2'));             // the flap folds back
    later(1020, () => veil.classList.add('s3'));            // the card rises
    later(1640, () => { veil.classList.add('s4'); root.classList.add('is-open'); }); // the envelope falls away
    later(2700, () => veil.classList.add('is-gone'));
  };
  // Every load starts at the sealed envelope, at the top of the page.
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (veil) { scrollTo(0, 0); if (location.hash) history.replaceState(null, '', location.pathname + location.search); }
  if (!veil) { root.classList.add('is-open'); opened = true; }
  else {
    document.body.style.overflow = 'hidden';
    const release = () => { document.body.style.overflow = ''; };
    const go = () => { open(); later(1640, release); };
    veil.querySelector('[data-veil-open]').addEventListener('click', go);
    addEventListener('wheel', go, { once: true, passive: true });
    let ty = null;
    veil.addEventListener('touchstart', (e) => { ty = e.touches[0].clientY; }, { passive: true });
    veil.addEventListener('touchmove', (e) => { if (ty !== null && ty - e.touches[0].clientY > 30) go(); }, { passive: true });
    addEventListener('keydown', (e) => { if (['Enter', ' ', 'Escape', 'ArrowDown', 'PageDown'].includes(e.key) && !opened) { if (e.target === document.body) e.preventDefault(); go(); } });
  }

  /* ---------- Carousel: drag, flick, spring ---------- */
  const car = document.querySelector('[data-carousel]');
  if (car) {
    const frame = car.querySelector('.carousel__frame');
    const track = car.querySelector('[data-track]');
    const slides = [...track.children];
    const imgs = slides.map((s) => s.querySelector('img'));
    const bars = car.querySelector('[data-bars]');
    const pauseBtn = car.querySelector('[data-pause]');
    const n = slides.length, HOLD = 6000;
    let W = frame.clientWidth, x = 0, index = 0, anim = null, barAnim = null;
    const state = { seen: false, hover: false, focus: false, drag: false, held: reduce };

    const barBtns = slides.map((_, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('aria-label', `Show photograph ${i + 1}`);
      b.appendChild(document.createElement('span'));
      b.addEventListener('click', () => go(i));
      bars.appendChild(b); return b;
    });
    bars.removeAttribute('aria-hidden');

    const render = () => {
      track.style.transform = `translate3d(${x}px,0,0)`;
      for (let i = 0; i < n; i++) {
        const off = (x + i * W) / W; // -1 … 0 … 1
        if (Math.abs(off) > 1.2) continue;
        imgs[i] && (imgs[i].style.transform = `translate3d(${-off * W * 0.28}px,0,0) scale(1.08)`);
      }
    };
    /* a slow drift on the photo in view: in on one, out on the next. The last frame holds, so nothing jumps as it slides away */
    const photos = slides.map((s) => s.querySelector('.photo'));
    const drifts = [];
    const drift = (i) => {
      if (reduce || !photos[i] || !photos[i].animate) return;
      drifts[i] && drifts[i].cancel();
      const zoomIn = i % 2 === 0;
      const a = 'scale(1)', b = 'scale(1.12)';
      drifts[i] = photos[i].animate([{ transform: zoomIn ? a : b }, { transform: zoomIn ? b : a }], { duration: HOLD + 2500, easing: 'cubic-bezier(0.33, 0, 0.67, 1)', fill: 'forwards' });
    };
    const paintBars = () => barBtns.forEach((b, i) => { b.classList.toggle('is-past', i < index); b.toggleAttribute('aria-current', i === index); b.querySelector('span').style.transform = ''; });

    const settle = (to, velocity = 0, damping = 1, response = 0.5) => {
      anim && anim.stop();
      if (reduce) { x = to; render(); return; }
      anim = spring({ from: x, to, velocity, damping, response, onUpdate: (v) => { x = v; render(); }, onDone: () => { anim = null; } });
    };
    const go = (i, velocity = 0, damping = 1) => {
      const wrapped = (i + n) % n;
      const far = Math.abs(wrapped - index) > 1;
      index = wrapped;
      slides.forEach((s, k) => s.setAttribute('aria-hidden', k === index ? 'false' : 'true'));
      settle(-index * W, velocity, damping, far ? 0.7 : 0.5);
      paintBars(); drift(index); sync();
    };

    /* autoplay with a visible pause, stopped off-screen, on hover, focus, drag and reduced motion */
    const sync = () => {
      const run = state.seen && !state.hover && !state.focus && !state.drag && !state.held;
      pauseBtn.textContent = state.held ? 'Play' : 'Pause';
      pauseBtn.setAttribute('aria-pressed', state.held ? 'true' : 'false');
      barAnim && barAnim.cancel(); barAnim = null;
      /* the slow zoom rests with the slideshow: on hover, focus, drag or pause */
      const d = drifts[index];
      if (d && d.playState !== 'finished') run ? d.play() : d.pause();
      if (!run) return;
      const span = barBtns[index].querySelector('span');
      barAnim = span.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: HOLD, easing: 'linear', fill: 'forwards' });
      barAnim.onfinish = () => go(index + 1);
    };
    pauseBtn.addEventListener('click', () => { state.held = !state.held; sync(); });
    car.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { state.hover = true; sync(); } });
    car.addEventListener('pointerleave', () => { state.hover = false; sync(); });
    car.addEventListener('focusin', () => { state.focus = true; sync(); });
    car.addEventListener('focusout', () => { state.focus = false; sync(); });
    new IntersectionObserver(([e]) => { state.seen = e.isIntersecting; sync(); }, { threshold: 0.3 }).observe(car);

    car.querySelector('[data-prev]').addEventListener('click', () => go(index - 1));
    car.querySelector('[data-next]').addEventListener('click', () => go(index + 1));
    frame.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1); }
    });

    /* 1:1 drag that keeps the grab offset, hands its velocity to the spring */
    let startX = 0, startY = 0, base = 0, hist = [], decided = false, pid = null;
    frame.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      pid = e.pointerId; startX = e.clientX; startY = e.clientY; decided = false;
      if (anim) { const s = anim.stop(); x = s.x; anim = null; }
      base = x; hist = [{ x: e.clientX, t: e.timeStamp }];
    });
    frame.addEventListener('pointermove', (e) => {
      if (e.pointerId !== pid) return;
      const dx = e.clientX - startX, dy = e.clientY - startY;
      if (!decided) {
        if (Math.hypot(dx, dy) < 8) return;
        decided = true;
        if (Math.abs(dy) > Math.abs(dx)) { pid = null; settle(-index * W); return; }
        state.drag = true; sync(); frame.setPointerCapture(e.pointerId); frame.classList.add('is-dragging');
      }
      let nx = base + dx; const min = -(n - 1) * W;
      if (nx > 0) nx = rubberband(nx, W); else if (nx < min) nx = min + rubberband(nx - min, W);
      x = nx; render();
      hist.push({ x: e.clientX, t: e.timeStamp }); if (hist.length > 6) hist.shift();
    });
    const end = (e) => {
      if (e.pointerId !== pid) return; pid = null;
      if (!decided) return;
      frame.classList.remove('is-dragging');
      const a = hist[0], b = hist[hist.length - 1];
      const v = b && a && b.t > a.t ? ((b.x - a.x) / (b.t - a.t)) * 1000 : 0;
      const projected = x + project(v);
      let target = Math.round(-projected / W);
      target = clamp(target, Math.max(0, index - 1), Math.min(n - 1, index + 1));
      const flicked = Math.abs(v) > 400;
      state.drag = false;
      const moved = target !== index;
      index = target; slides.forEach((s, k) => s.setAttribute('aria-hidden', k === index ? 'false' : 'true'));
      settle(-index * W, v, flicked ? 0.82 : 1, 0.45); paintBars(); if (moved) drift(index); sync();
    };
    frame.addEventListener('pointerup', end);
    frame.addEventListener('pointercancel', end);
    frame.addEventListener('click', (e) => { if (Math.abs(x + index * W) > 4) e.preventDefault(); }, true);

    addEventListener('resize', () => { W = frame.clientWidth; x = -index * W; render(); });
    slides.forEach((s, k) => s.setAttribute('aria-hidden', k === 0 ? 'false' : 'true'));
    paintBars(); render();
    /* the first drift waits for the envelope to open, so it is seen */
    const root = document.documentElement;
    if (root.classList.contains('is-open') || !document.querySelector('[data-veil]')) drift(0);
    else new MutationObserver((_, mo) => { if (root.classList.contains('is-open')) { mo.disconnect(); setTimeout(() => { drift(index); sync(); }, 1100); } }).observe(root, { attributes: true, attributeFilter: ['class'] });
  }

  /* ---------- Photos: no right-click or long-press save menu (a deterrent; nothing shown on a screen is truly locked) ---------- */
  document.addEventListener('contextmenu', (e) => { if (e.target.closest('.photo, .countdown__photo')) e.preventDefault(); });
  document.querySelectorAll('.photo img, .countdown__photo img').forEach((img) => { img.draggable = false; });

  /* ---------- Scroll: the journey thread, the countdown parallax ---------- */
  const body = document.querySelector('[data-thread]');
  const ink = document.querySelector('[data-thread-ink]');
  const chapters = [...document.querySelectorAll('.chapter')];
  const photo = document.querySelector('[data-parallax]');
  const cdSection = document.querySelector('.countdown');
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    const vh = innerHeight;
    if (body && ink) {
      const r = body.getBoundingClientRect();
      if (r.bottom > -vh && r.top < vh * 2) {
      const p = clamp((vh * 0.6 - r.top) / r.height, 0, 1);
      ink.style.setProperty('--p', p.toFixed(4));
      chapters.forEach((c) => c.classList.toggle('is-lit', c.getBoundingClientRect().top + 16 < vh * 0.6));
      }
    }
    if (photo && cdSection && !reduce) {
      const r = cdSection.getBoundingClientRect();
      if (r.top > vh * 1.2 || r.bottom < -vh * 0.2) return; // far off screen: nothing to redraw
      // the photograph grows from a framed card to the full screen as the section arrives
      const g = 1 - clamp(r.top / vh, 0, 1);
      const k = 1 - (1 - g) * (1 - g);
      cdSection.style.setProperty('--grow-x', ((1 - k) * Math.min(80, innerWidth * 0.06)).toFixed(1) + 'px');
      cdSection.style.setProperty('--grow-y', ((1 - k) * vh * 0.08).toFixed(1) + 'px');
      cdSection.style.setProperty('--grow-r', ((1 - k) * 36).toFixed(1) + 'px');
      if (r.bottom > 0 && r.top < vh) {
        const t = (r.top + r.height / 2 - vh / 2) / (vh + r.height); // -0.5 … 0.5
        photo.style.transform = `translate3d(0,${(t * -16).toFixed(2)}%,0)`;
      }
    }
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  /* ---------- Reveal on scroll, once ---------- */
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
  document.querySelectorAll('[data-reveal]').forEach((el) => io.observe(el));

  /* ---------- Nav: mark where the guest is ---------- */
  const links = [...document.querySelectorAll('.nav__link')];
  const navIO = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    links.forEach((l) => l.classList.toggle('is-here', l.getAttribute('href') === '#' + e.target.id));
  }), { rootMargin: '-45% 0px -50% 0px' });
  ['top', 'journey', 'countdown', 'rsvp'].forEach((id) => { const s = document.getElementById(id); s && navIO.observe(s); });

  /* ---------- Countdown with rolling digits ---------- */
  const clock = document.querySelector('[data-clock]');
  if (clock) {
    const target = Date.parse(clock.dataset.target);
    const nums = {};
    clock.querySelectorAll('[data-unit]').forEach((el) => { nums[el.dataset.unit] = { el, val: '' }; el.textContent = ''; });
    const setNum = (key, str) => {
      const u = nums[key];
      if (u.val === str) return;
      const prev = u.val; u.val = str;
      while (u.el.children.length < str.length) { const d = document.createElement('span'); d.className = 'd'; d.appendChild(document.createElement('span')); u.el.prepend(d); }
      while (u.el.children.length > str.length) u.el.firstElementChild.remove();
      [...u.el.children].forEach((d, i) => {
        const ch = str[i], old = prev.padStart(str.length, ' ')[i];
        if (ch === old) return;
        const cur = d.lastElementChild;
        if (reduce || !prev) { cur.textContent = ch; return; }
        const next = document.createElement('span'); next.textContent = ch; d.appendChild(next);
        const opt = { duration: 620, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'both' };
        cur.animate([{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(-70%)', opacity: 0 }], opt).onfinish = () => cur.remove();
        next.animate([{ transform: 'translateY(70%)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], opt);
      });
    };
    const tick = () => {
      let s = Math.max(0, Math.floor((target - Date.now()) / 1000));
      const d = Math.floor(s / 86400); s -= d * 86400;
      const h = Math.floor(s / 3600); s -= h * 3600;
      const m = Math.floor(s / 60); s -= m * 60;
      setNum('days', String(d).padStart(2, '0'));
      setNum('hours', String(h).padStart(2, '0'));
      setNum('minutes', String(m).padStart(2, '0'));
      setNum('seconds', String(s).padStart(2, '0'));
      if (target - Date.now() <= 0) { document.getElementById('countdown-title').textContent = 'Married, 5 February 2027'; return; }
      setTimeout(tick, 1000 - (Date.now() % 1000));
    };
    tick();
  }

  /* ---------- Hashtag: tap to copy ---------- */
  document.querySelectorAll('[data-copy]').forEach((b) => {
    const hint = b.parentElement.querySelector('.tag__hint');
    b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(b.dataset.copy); if (hint) hint.textContent = 'Copied. See you there!'; }
      catch { if (hint) hint.textContent = 'Use ' + b.dataset.copy + ' on your posts'; }
      clearTimeout(b._t); b._t = setTimeout(() => { if (hint) hint.textContent = 'Tap to copy'; }, 2600);
    });
  });

  /* ---------- RSVP: checks, then sends only when an endpoint is set ---------- */
  document.querySelectorAll('form[data-endpoint]').forEach((form) => {
    // Replies close at the end of Sunday 10 January 2027, Accra time (GMT)
    if (form.dataset.closes && Date.now() >= Date.parse(form.dataset.closes)) {
      form.hidden = true;
      const by = document.querySelector('.rsvp__by'); if (by) by.hidden = true;
      const shut = form.parentElement.querySelector('.rsvp__closed'); if (shut) shut.hidden = false;
      return;
    }
    const help = form.querySelector('[aria-live]');
    const name = form.querySelector('#guest-name');
    const email = form.querySelector('#guest-email');
    const phone = form.querySelector('#guest-phone');
    const seg = form.querySelector('.seg');
    const btn = form.querySelector('button[type="submit"]');
    const say = (msg, err) => { help.textContent = msg; help.classList.toggle('is-error', !!err); };
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const okName = name.value.trim().length > 1;
      const okEmail = !email || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim());
      const okAtt = !!form.querySelector('input[name="attending"]:checked');
      const okPhone = !phone || phone.value.replace(/\D/g, '').length >= 9;
      name.toggleAttribute('aria-invalid', !okName);
      seg.toggleAttribute('aria-invalid', !okAtt);
      email && email.toggleAttribute('aria-invalid', !okEmail);
      phone && phone.toggleAttribute('aria-invalid', !okPhone);
      if (!okName) { name.setAttribute('aria-describedby', help.id); say('Please write your full name, as it appears on your invitation.', true); name.focus(); return; }
      if (!okAtt) { say('Please choose whether you will be there.', true); form.querySelector('#att-yes').focus(); return; }
      if (!okEmail) { email.setAttribute('aria-describedby', help.id); say('Please write a valid email address, like name@example.com.', true); email.focus(); return; }
      if (!okPhone) { phone.setAttribute('aria-describedby', help.id); say('Please write a phone number we can reach you on.', true); phone.focus(); return; }
      if (!form.dataset.endpoint) { say('Nothing was sent: this form is not connected yet.', true); return; }
      btn.setAttribute('aria-busy', 'true'); btn.disabled = true; say('Sending your reply…');
      // A plain form-encoded POST: Google Apps Script accepts it without a CORS preflight.
      fetch(form.dataset.endpoint, { method: 'POST', body: new URLSearchParams(new FormData(form)) })
        .then((r) => r.json())
        .then((res) => { if (!res || !res.ok) throw res; say(`Thank you, ${name.value.trim().split(' ')[0]}. Your reply has reached Evans and Enyo.`); form.reset(); })
        .catch(() => say('That did not go through. Please try again in a minute.', true))
        .finally(() => { btn.removeAttribute('aria-busy'); btn.disabled = false; });
    });
  });
})();
