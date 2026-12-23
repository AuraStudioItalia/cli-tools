// Script comune a tutte le pagine: menu laterale, barra superiore,
// comparsa dei contenuti, copia negli appunti e piano scelto.
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  root.classList.add('js');

  function safe(fn) {
    try { fn(); } catch (e) { /* una funzione rotta non deve bloccare le altre */ }
  }

  // --- Menu laterale (navigation drawer) ---
  function initDrawer() {
    var drawer = document.getElementById('drawer');
    var openBtn = document.getElementById('menu-open');
    var closeBtn = document.getElementById('menu-close');
    if (!drawer || !openBtn || typeof drawer.showModal !== 'function') return;

    function setExpanded(v) { openBtn.setAttribute('aria-expanded', v ? 'true' : 'false'); }

    openBtn.addEventListener('click', function () {
      drawer.showModal();
      document.body.classList.add('has-drawer');
      setExpanded(true);
    });
    if (closeBtn) closeBtn.addEventListener('click', function () { drawer.close(); });

    // Clic sullo sfondo scuro: chiude il menu.
    drawer.addEventListener('click', function (e) {
      if (e.target === drawer) {
        var r = drawer.getBoundingClientRect();
        var inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        if (!inside) drawer.close();
      }
    });
    // Un link scelto chiude il menu (utile per le ancore nella stessa pagina).
    drawer.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('a')) drawer.close();
    });
    drawer.addEventListener('close', function () {
      document.body.classList.remove('has-drawer');
      setExpanded(false);
      openBtn.focus();
    });
    // Se lo schermo si allarga il menu non serve più.
    window.matchMedia('(min-width: 1101px)').addEventListener('change', function (e) {
      if (e.matches && drawer.open) drawer.close();
    });
  }

  // --- Ombra della barra superiore quando si scorre ---
  function initTopBar() {
    var bar = document.getElementById('top-bar');
    if (!bar) return;
    var pending = false;
    function update() {
      pending = false;
      bar.classList.toggle('is-scrolled', window.scrollY > 8);
    }
    window.addEventListener('scroll', function () {
      if (pending) return;
      pending = true;
      window.requestAnimationFrame(update);
    }, { passive: true });
    update();
  }

  // --- Comparsa dei contenuti allo scroll ---
  function initReveal() {
    var items = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
    if (!items.length) return;
    if (reduceMotion.matches || typeof window.IntersectionObserver !== 'function') {
      items.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' });
    // Elementi fratelli compaiono uno dopo l'altro (effetto "a cascata").
    items.forEach(function (el) {
      var siblings = Array.prototype.filter.call(el.parentNode.children, function (c) { return c.classList.contains('reveal'); });
      var index = siblings.indexOf(el);
      if (index > 0) el.style.setProperty('--stagger', String(Math.min(index, 6)));
      io.observe(el);
    });
  }

  // --- Copia negli appunti: <button data-copy="testo" data-status="id-messaggio"> ---
  function initCopy() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-copy]'), function (btn) {
      var label = btn.querySelector('.btn-label');
      var ic = btn.querySelector('.icon');
      var original = label ? label.textContent : '';
      var status = document.getElementById(btn.getAttribute('data-status'));
      var timer = 0;

      function feedback(ok) {
        if (label) label.textContent = ok ? 'Copiato' : 'Copia non riuscita';
        if (ic) ic.textContent = ok ? 'check' : 'error';
        if (status) status.textContent = ok ? 'Comando copiato negli appunti.' : 'Non è stato possibile copiare: seleziona il testo e copialo a mano.';
        window.clearTimeout(timer);
        timer = window.setTimeout(function () {
          if (label) label.textContent = original;
          if (ic) ic.textContent = 'content_copy';
        }, 2500);
      }

      btn.addEventListener('click', function () {
        var text = btn.getAttribute('data-copy');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { feedback(true); }, function () { feedback(false); });
        } else {
          feedback(false);
        }
      });
    });
  }

  // --- Ricorda il piano scelto, così il modulo d'ordine si apre già compilato ---
  function initPlanChoice() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-piano]'), function (link) {
      link.addEventListener('click', function () {
        try { sessionStorage.setItem('aura-piano', link.getAttribute('data-piano')); } catch (e) { /* storage non disponibile */ }
      });
    });
  }


  // --- Ripple Material: l'onda parte dal punto toccato ---
  function initRipple() {
    var targets = '.btn, .icon-btn, .card-link, .nav-bar-link, .drawer-link, .tab';
    document.addEventListener('pointerdown', function (e) {
      if (reduceMotion.matches || e.button > 0) return;
      var el = e.target.closest && e.target.closest(targets);
      if (!el) return;
      var r = el.getBoundingClientRect();
      var size = Math.max(r.width, r.height) * 2.2;
      var wave = document.createElement('span');
      wave.className = 'ripple';
      wave.setAttribute('aria-hidden', 'true');
      wave.style.width = wave.style.height = size + 'px';
      wave.style.left = (e.clientX - r.left - size / 2) + 'px';
      wave.style.top = (e.clientY - r.top - size / 2) + 'px';
      el.appendChild(wave);
      function done() { wave.classList.add('is-leaving'); window.setTimeout(function () { wave.remove(); }, 400); }
      el.addEventListener('pointerup', done, { once: true });
      el.addEventListener('pointerleave', done, { once: true });
      window.setTimeout(done, 1200);
    });
  }

  // --- Luce che segue il puntatore sulle card ---
  function initSpotlight() {
    if (reduceMotion.matches || !window.matchMedia('(hover: hover)').matches) return;
    document.addEventListener('pointermove', function (e) {
      var card = e.target.closest && e.target.closest('.card');
      if (!card) return;
      var r = card.getBoundingClientRect();
      card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      card.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
  }

  // --- Contatori animati: <span data-count="100"> ---
  function initCounters() {
    var items = Array.prototype.slice.call(document.querySelectorAll('[data-count]'));
    if (!items.length || reduceMotion.matches || typeof window.IntersectionObserver !== 'function') return;
    function run(el) {
      var target = parseInt(el.getAttribute('data-count'), 10);
      var plain = el.hasAttribute('data-plain');
      var from = plain ? Math.max(0, target - 30) : 0;
      var start = null;
      var duration = 1400;
      function frame(t) {
        if (start === null) start = t;
        var p = Math.min(1, (t - start) / duration);
        var eased = 1 - Math.pow(1 - p, 4);
        el.textContent = String(Math.round(from + (target - from) * eased));
        if (p < 1) window.requestAnimationFrame(frame);
      }
      window.requestAnimationFrame(frame);
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { run(entry.target); io.unobserve(entry.target); }
      });
    }, { threshold: 0.6 });
    items.forEach(function (el) {
      var target = parseInt(el.getAttribute('data-count'), 10);
      el.textContent = String(el.hasAttribute('data-plain') ? Math.max(0, target - 30) : 0);
      io.observe(el);
    });
  }

  // --- Schede accessibili generiche: <div data-tabs> con role="tab"/"tabpanel" ---
  function initTabs() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-tabs]'), function (box) {
      var tabs = Array.prototype.slice.call(box.querySelectorAll('[role="tab"]'));
      function select(tab, focus) {
        tabs.forEach(function (t) {
          var on = t === tab;
          t.setAttribute('aria-selected', on ? 'true' : 'false');
          t.tabIndex = on ? 0 : -1;
          var panel = document.getElementById(t.getAttribute('aria-controls'));
          if (!panel) return;
          panel.hidden = !on;
          if (on) {
            panel.classList.remove('is-entering');
            void panel.offsetWidth;
            panel.classList.add('is-entering');
          }
        });
        if (focus) tab.focus();
      }
      tabs.forEach(function (t, i) {
        t.addEventListener('click', function () { select(t, false); });
        t.addEventListener('keydown', function (e) {
          var next = null;
          if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
          if (e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
          if (e.key === 'Home') next = tabs[0];
          if (e.key === 'End') next = tabs[tabs.length - 1];
          if (next) { e.preventDefault(); select(next, true); }
        });
      });
    });
  }

  safe(initDrawer);
  safe(initTopBar);
  safe(initReveal);
  safe(initCopy);
  safe(initPlanChoice);
  safe(initRipple);
  safe(initSpotlight);
  safe(initCounters);
  safe(initTabs);
}());
