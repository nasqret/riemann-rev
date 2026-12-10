/* AP — wspólna powłoka apletów wykładu „Jak udowodniono hipotezę Riemanna?” (strony w site/aplety/).
   Wczytywać w <head> bez defer: motyw (jasny/ciemny) jest ustawiany przed pierwszym rysowaniem.

   AP.fmt(x, digits = 0)  → napis: przecinek dziesiętny, minus U+2212, część całkowita o co najmniej 5 cyfrach grupowana
                            po 3 wąską twardą spacją U+202F (jak liczby w talii); NaN i ±∞ → „—”.
   AP.canvas(el, draw)    → { redraw, schedule, canvas }: canvas HiDPI wypełniający kontener el (np. .ap-fig); draw(ctx, w, h)
                            dostaje kontekst w pikselach CSS; wołane od razu, przy zmianie rozmiaru i motywu oraz po wczytaniu
                            krojów strony (opisy osi na canvasie są w kroju strony, nie w zastępczym).
   AP.css(name)           → wartość własności CSS (np. AP.css('--acc')) w bieżącym motywie.
   AP.typeset(el)         → Promise: MathJax składa wzory w el (element, lista albo selektor; czeka na MathJax, jeśli strona
                            go wczytuje; bez MathJaksa rozwiązuje się od razu). Wzór razem z przylegającym znakiem
                            przestankowym albo słowem związanym twardą spacją nie rozdziela się przy łamaniu wiersza
                            (opakowanie .ap-tx przed składem, .ap-nw po nim); do czasu wczytania MathJaksa surowy TeX
                            w .ap-tx jest ukryty (klasa ap-mjwait na <html>).
   AP.glue(el)            → to samo wiązanie dla wzorów złożonych poza AP (np. własnym wywołaniem MathJax.typesetPromise).
   AP.tex(el, html)       → wstawia HTML ze wzorami \( … \) i składa je MathJaksem: od razu, gdy MathJax już działa;
                            wcześniej element jest ukryty (klasa ap-wait), aż wzory zostaną złożone. Ten sam HTML → nic nie robi.
   AP.texNum(x, d)        → liczba jak AP.fmt, ale do wnętrza wzoru TeX-a: przecinek {,}, odstęp \, i zwykły minus.
   AP.labels(fig)         → { def(klucz, html, klasy), put(klucz, x, y, ax, ay), size(klucz), start(), end(), ready }:
                            podpisy nad canvasem składane MathJaksem (wzory, nie tekst canvasu). W każdym rysowaniu: start(),
                            put(…) dla widocznych (ax, ay ∈ [0, 1]: punkt zaczepienia, 0 = lewo/góra), end(). def można wołać
                            przy każdym rysowaniu (ten sam HTML nie jest składany ponownie); klasy: tick, txt, strong.
                            ready: funkcja wołana, gdy podpis złoży się dopiero po wczytaniu MathJaksa (np. can.schedule).
   AP.sieroty(root)       → polska typografia jak w talii (deck.js): jednoliterowe a, i, o, u, w, z i inicjały wiązane
                            twardą spacją z następnym słowem; fragmenty \( … \) i \[ … \] nietknięte; CODE, PRE, SVG pomijane.
   AP.bind(input, fn)     → woła fn(wartość) przy każdym zdarzeniu input i raz na starcie (range/number → liczba,
                            checkbox → true/false, reszta → napis). Jeśli fn zwróci napis, a na stronie jest
                            <output for="id-pola">, napis trafia do niego.
   Rysowanie (wspólne dla apletów):
   AP.lin(d0, d1, r0, r1), AP.log(d0, d1, r0, r1)   → funkcje skali (z polem .inv: odwrotność)
   AP.ticks(a, b, n = 5)                             → „ładne” podziałki liniowe w [a, b] (pole .dec: miejsca po przecinku)
   AP.logTicks(a, b)                                 → potęgi 10 w [a, b]
   AP.axes(ctx, o)                                   → osie, siatka i opisy; o = { x, y (skale), xt, yt (podziałki),
                                                        fx, fy (formatowanie opisów), l, r, t, b (marginesy), xl, yl (podpisy osi),
                                                        lab (AP.labels) }; opis zawierający \( … \) trafia do lab jako wzór,
                                                        zwykła liczba zostaje tekstem canvasu (minus U+2212, krój --f-label)
   AP.tip(fig)                                       → { show(x, y, html), hide() }: dymek w kontenerze .ap-fig; wzory \( … \)
                                                        w html składa MathJax
   AP.onTheme(fn)                                    → fn() po zmianie motywu
   Po DOMContentLoaded: przycisk .ap-theme przełącza motyw (zapamiętany jak na stronie wykładu: localStorage
   „ulam2026-theme”), a AP.sieroty obrabia main.ap i footer.ap-foot.                                                  */
(function () {
  'use strict';
  const root = document.documentElement;
  const KEY = 'ulam2026-theme';
  const NB = ' ';
  const themeFns = [];

  /* ── motyw ── */
  const sys = () => (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) { /* tryb prywatny */ }
  root.setAttribute('data-theme', saved || sys());
  const fireTheme = () => themeFns.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onSys = () => { if (!saved) { root.setAttribute('data-theme', sys()); syncBtn(); fireTheme(); } };
    if (mq.addEventListener) mq.addEventListener('change', onSys);
  }
  function syncBtn() {
    const b = document.querySelector('.ap-theme');
    if (!b) return;
    const dark = root.getAttribute('data-theme') === 'dark';
    b.setAttribute('aria-pressed', String(dark));
    const s = b.querySelector('span');
    if (s) s.textContent = /^en/i.test(root.lang || '') ? (dark ? 'Light theme' : 'Dark theme') : (dark ? 'Motyw jasny' : 'Motyw ciemny');
  }

  /* ── liczby ── */
  function fmt(x, digits = 0) {
    if (typeof x !== 'number' || !isFinite(x)) return '—';
    let s = x.toFixed(digits);
    if (/^-0(\.0*)?$/.test(s)) s = s.slice(1);
    const neg = s[0] === '-';
    if (neg) s = s.slice(1);
    let [i, f] = s.split('.');
    if (i.length >= 5) i = i.replace(/\B(?=(\d{3})+(?!\d))/g, NB);
    return (neg ? '−' : '') + i + (f ? ',' + f : '');
  }

  /* ── kolory ── */
  const css = name => getComputedStyle(root).getPropertyValue(name).trim();

  /* ── krój strony dla tekstu canvasu: canvas nie czeka na fonty, więc po ich wczytaniu rysujemy jeszcze raz ── */
  let fontsP = null;
  const fontsReady = () => {
    if (!fontsP) fontsP = (document.fonts && document.fonts.load)
      ? Promise.all([document.fonts.load(`12px ${css('--f-label') || 'monospace'}`), document.fonts.load(`600 12.5px ${css('--f-text') || 'sans-serif'}`)]).catch(() => {})
      : Promise.resolve();
    return fontsP;
  };

  /* ── canvas HiDPI ── */
  function canvas(el, draw) {
    const c = document.createElement('canvas');
    el.appendChild(c);
    const ctx = c.getContext('2d');
    let w = 0, h = 0, raf = 0;
    const redraw = () => {
      const r = el.getBoundingClientRect();
      w = Math.max(1, Math.round(r.width)); h = Math.max(1, Math.round(r.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
        c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      draw(ctx, w, h);
    };
    const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(redraw); };
    if (window.ResizeObserver) new ResizeObserver(schedule).observe(el);
    else window.addEventListener('resize', schedule);
    themeFns.push(redraw);
    redraw();
    fontsReady().then(schedule);
    return { redraw, schedule, canvas: c, ctx, size: () => ({ w, h }) };
  }

  /* ── MathJax ── */
  const HAS_TEX = /\\\(|\\\[/;
  /* Wzór i przylegające do niego znaki w jednym wierszu. Przeglądarka może złamać wiersz przed obrazkiem SVG wzoru
     i za nim nawet obok „;” albo twardej spacji (CSS Text 3, § 5.1: atomic inline), więc „; to górna granica” albo
     samotne „w” trafiały na brzeg wiersza. wrapTex(r): każdy wzór \( … \) w r razem z przylegającymi znakami
     („w ”, „(”, „)”, „.”, „;”, „-elementowy”) trafia do <span class="ap-tx">; złożony nie łamie się wewnątrz (CSS),
     a surowy TeX jest ukryty, dopóki MathJax się nie wczyta (klasa ap-mjwait na <html>). glue(r): to samo dla wzorów
     już złożonych (np. przez inny skrypt), opakowanie <span class="ap-nw">. */
  const BRK = /[ \t\n\r\f]/;                     // zwykłe odstępy; U+00A0 i U+202F nie są miejscem złamania
  const TEX_SPLIT = /(\\\(.*?\\\)|\\\[.*?\\\])/s;
  const NO_WRAP = 'code, pre, script, style, svg, textarea, mjx-container, .ap-tx, .ap-nw';
  const head = s => { let j = 0; while (j < s.length && !BRK.test(s[j])) j++; return j; };
  const tail = s => { let i = s.length; while (i > 0 && !BRK.test(s[i - 1])) i--; return i; };
  function wrapTex(r) {
    if (!r || !r.nodeType) return;
    const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT), nodes = [];
    while (w.nextNode()) if (HAS_TEX.test(w.currentNode.nodeValue)) nodes.push(w.currentNode);
    nodes.forEach(n => {
      if (!n.parentElement || n.parentElement.closest(NO_WRAP)) return;
      const parts = n.nodeValue.split(TEX_SPLIT);
      if (parts.length < 3) return;
      const out = [];
      let cur = parts[0];
      for (let k = 1; k < parts.length; k += 2) {
        const disp = parts[k].startsWith('\\['), nxt = parts[k + 1] || '';
        const i = disp ? cur.length : tail(cur), j = disp ? 0 : head(nxt);
        if (i) out.push(document.createTextNode(cur.slice(0, i)));
        const s = document.createElement('span');
        s.className = 'ap-tx';
        s.textContent = cur.slice(i) + parts[k] + nxt.slice(0, j);
        out.push(s);
        cur = nxt.slice(j);
      }
      if (cur) out.push(document.createTextNode(cur));
      n.replaceWith(...out);
    });
  }
  function glue(r) {
    if (!r || !r.querySelectorAll) return;
    r.querySelectorAll('mjx-container:not([display="true"])').forEach(m => {
      if (!m.parentNode || m.parentElement.closest('.ap-tx, .ap-nw, .ap-lab')) return;
      const prev = m.previousSibling, next = m.nextSibling;
      const i = prev && prev.nodeType === 3 ? tail(prev.nodeValue) : -1;
      const j = next && next.nodeType === 3 ? head(next.nodeValue) : 0;
      if ((i < 0 || i === prev.nodeValue.length) && !j) return;
      const s = document.createElement('span');
      s.className = 'ap-nw';
      m.parentNode.insertBefore(s, m);
      if (i >= 0 && i < prev.nodeValue.length) { s.appendChild(document.createTextNode(prev.nodeValue.slice(i))); prev.nodeValue = prev.nodeValue.slice(0, i); }
      s.appendChild(m);
      if (j) { s.appendChild(document.createTextNode(next.nodeValue.slice(0, j))); next.nodeValue = next.nodeValue.slice(j); }
    });
  }
  root.classList.add('ap-mjwait');               // surowy TeX ukryty, dopóki MathJax nie złoży strony (albo się nie wczyta)
  let mjOk = false, mjWait = null;
  function mathjax() {                           // Promise<boolean>: MathJax wczytany i po pierwszym składzie strony
    if (!mjWait) mjWait = new Promise(resolve => {
      const t0 = Date.now();
      let tag = null, done = false;
      const fin = ok => { if (!done) { done = true; resolve(ok); } };
      (function wait() {
        if (done) return;
        const MJ = window.MathJax;
        if (!tag && (tag = document.querySelector('script[src*="mathjax"]'))) tag.addEventListener('error', () => fin(false));
        if (MJ && MJ.typesetPromise && MJ.startup && MJ.startup.promise) {
          MJ.startup.promise.then(() => { mjOk = true; fin(true); }, err => { console.error(err); fin(false); });
        } else if (document.readyState !== 'loading' && !tag) fin(false);
        else if (Date.now() - t0 > 20000) fin(false);
        else setTimeout(wait, 40);
      })();
    }).then(ok => { if (ok) glue(document.body); root.classList.remove('ap-mjwait'); return ok; });
    return mjWait;
  }
  const els = el => Array.isArray(el) ? el.filter(Boolean) : typeof el === 'string' ? [...document.querySelectorAll(el)] : el ? [el] : [];
  function render(list) {                        // MathJax działa: skład od razu (tex-svg-full ma wszystkie rozszerzenia TeX-a)
    const MJ = window.MathJax;
    const fin = () => list.forEach(e => { glue(e); if (e.classList) e.classList.remove('ap-wait'); });
    try { MJ.typeset(list); }
    catch (e) { return MJ.typesetPromise(list).then(fin, err => console.error(err)); }
    fin();
    return Promise.resolve();
  }
  function forget(list) { if (mjOk && list.length) { try { window.MathJax.typesetClear(list); } catch (e) { /* nic do zapomnienia */ } } }
  function typeset(el) {
    const list = els(el);
    if (!list.length) return Promise.resolve();
    list.forEach(wrapTex);
    return mathjax().then(ok => {
      if (!ok) { list.forEach(e => e.classList && e.classList.remove('ap-wait')); return; }
      forget(list);
      return render(list);
    });
  }
  function tex(el, html, done) {
    if (!el || el.__apTex === html) return;
    el.__apTex = html;
    forget([el]);                                // MathJax zapomina stare wzory, zanim znikną z drzewa
    el.innerHTML = html;
    sieroty(el);
    if (!HAS_TEX.test(html)) { el.classList.remove('ap-wait'); return; }
    wrapTex(el);
    if (mjOk) { render([el]); return; }
    el.classList.add('ap-wait');
    typeset(el).then(() => { if (done) done(); });
  }
  const texNum = (x, d = 0) => fmt(x, d).replace(',', '{,}').replace(/−/g, '-').replace(/ /g, '\\,');

  /* ── podpisy wykresów: wzory MathJaksa nad canvasem ── */
  function labels(fig) {
    const layer = document.createElement('div');
    layer.className = 'ap-labs';
    layer.setAttribute('aria-hidden', 'true');
    fig.appendChild(layer);
    const map = new Map();
    let used = new Set();
    const api = {
      ready: null,
      def(key, html, cls = '') {
        let d = map.get(key);
        if (!d) { d = document.createElement('span'); d.className = 'ap-lab'; layer.appendChild(d); map.set(key, d); }
        if (d.__apCls !== cls) {
          (d.__apCls || '').split(' ').filter(Boolean).forEach(c => d.classList.remove(c));
          cls.split(' ').filter(Boolean).forEach(c => d.classList.add(c));
          d.__apCls = cls;
        }
        tex(d, html, () => { if (api.ready) api.ready(); });
        return api;
      },
      put(key, x, y, ax = 0, ay = 0) {
        const d = map.get(key);
        if (!d || !isFinite(x) || !isFinite(y)) return api;
        d.style.left = x.toFixed(1) + 'px'; d.style.top = y.toFixed(1) + 'px';
        d.style.transform = `translate(${-100 * ax}%, ${-100 * ay}%)`;
        used.add(key);
        return api;
      },
      size(key) { const d = map.get(key); return d ? [d.offsetWidth, d.offsetHeight] : [0, 0]; },
      start() { used = new Set(); return api; },
      end() { map.forEach((d, k) => d.classList.toggle('on', used.has(k))); return api; }
    };
    return api;
  }

  /* ── polska typografia (jak sieroty w deck.js) ── */
  const SKIP_TAG = /^(SCRIPT|STYLE|CODE|PRE|TEXTAREA|SVG|ASIDE)$/i;
  function sieroty(r) {
    if (!r) return;
    const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        for (let e = n.parentElement; e && e !== r; e = e.parentElement) if (SKIP_TAG.test(e.tagName)) return NodeFilter.FILTER_REJECT;
        if (n.parentElement && SKIP_TAG.test(n.parentElement.tagName)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const nodes = [];
    while (w.nextNode()) nodes.push(w.currentNode);
    nodes.forEach(n => {
      const t = n.nodeValue;
      if (!/(^|\s)[aiouwzAIOUWZ]\s|\p{Lu}\p{Ll}?\.\s/u.test(t)) return;
      n.nodeValue = t.split(/(\\\(.*?\\\)|\\\[.*?\\\])/s)
        .map((part, i) => i % 2 ? part : part.replace(/(?<=^|[\s(„])([aiouwzAIOUWZ])\s+(?=\S|$)/g, '$1 ')
          .replace(/(?<=(?:^|[\s(„;,\-])\p{Lu}\p{Ll}?\.)\s+(?=\S|$)/gu, ' '))
        .join('');
    });
  }

  /* ── kontrolki ── */
  function valueOf(inp) {
    if (inp.type === 'checkbox') return inp.checked;
    if (inp.type === 'range' || inp.type === 'number') return Number(inp.value);
    return inp.value;
  }
  function bind(inp, fn) {
    const out = inp.id ? document.querySelector(`output[for~="${inp.id}"]`) : null;
    const run = () => { const r = fn(valueOf(inp)); if (out && typeof r === 'string') out.textContent = r; };
    inp.addEventListener('input', run);
    if (inp.tagName === 'SELECT' || inp.type === 'checkbox') inp.addEventListener('change', run);
    run();
  }

  /* ── skale i osie ── */
  function lin(d0, d1, r0, r1) {
    const f = v => r0 + (v - d0) * (r1 - r0) / (d1 - d0);
    f.inv = p => d0 + (p - r0) * (d1 - d0) / (r1 - r0);
    return f;
  }
  function log(d0, d1, r0, r1) {
    const a = Math.log(d0), b = Math.log(d1);
    const f = v => r0 + (Math.log(v) - a) * (r1 - r0) / (b - a);
    f.inv = p => Math.exp(a + (p - r0) * (b - a) / (r1 - r0));
    return f;
  }
  function ticks(a, b, n = 5) {
    if (!(b > a)) return [a];
    const raw = (b - a) / Math.max(1, n), p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
    const step = (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p;
    const out = [];
    for (let v = Math.ceil(a / step - 1e-9) * step; v <= b + step * 1e-9; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : +v.toPrecision(12));
    out.dec = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));   // tyle miejsc po przecinku potrzebują opisy
    return out;
  }
  function logTicks(a, b) {
    const out = [];
    for (let e = Math.ceil(Math.log10(a) - 1e-9); e <= Math.floor(Math.log10(b) + 1e-9); e++) out.push(Math.pow(10, e));
    return out;
  }
  function axes(ctx, o) {
    const W = o.w, H = o.h, l = o.l ?? 56, r = o.r ?? 14, t = o.t ?? 14, b = o.b ?? 40;
    const grid = css('--line'), ink = css('--fg-3'), ink2 = css('--fg-2');
    ctx.save();
    ctx.lineWidth = 1;
    ctx.font = `12px ${css('--f-label') || 'monospace'}`;
    ctx.fillStyle = ink;
    ctx.strokeStyle = grid;
    const L = o.lab, isTex = s => L && HAS_TEX.test(s);
    (o.xt || []).forEach(v => {
      const X = Math.round(o.x(v)) + .5;
      if (X < l - 1 || X > W - r + 1) return;
      ctx.beginPath(); ctx.moveTo(X, t); ctx.lineTo(X, H - b); ctx.stroke();
      const s = (o.fx || (v => fmt(v, (o.xt && o.xt.dec) || 0)))(v);
      const inside = (x, half) => Math.min(Math.max(x, half + 2), W - half - 2);   // opis skrajnej podziałki nie wychodzi za brzeg
      if (isTex(s)) { const k = 'ax:' + s; L.def(k, s, 'tick'); L.put(k, inside(X, L.size(k)[0] / 2), H - b + 5, .5, 0); return; }
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText(s, inside(X, ctx.measureText(s).width / 2), H - b + 7);
    });
    (o.yt || []).forEach(v => {
      const Y = Math.round(o.y(v)) + .5;
      if (Y < t - 1 || Y > H - b + 1) return;
      ctx.beginPath(); ctx.moveTo(l, Y); ctx.lineTo(W - r, Y); ctx.stroke();
      const s = (o.fy || (v => fmt(v, (o.yt && o.yt.dec) || 0)))(v);
      if (isTex(s)) { L.def('ay:' + s, s, 'tick').put('ay:' + s, l - 6, Math.min(Math.max(Y, 9), H - 9), 1, .5); return; }
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText(s, l - 7, Math.min(Math.max(Y, 8), H - 8));
    });
    ctx.strokeStyle = css('--line-2');
    ctx.beginPath(); ctx.moveTo(l + .5, t); ctx.lineTo(l + .5, H - b + .5); ctx.lineTo(W - r, H - b + .5); ctx.stroke();
    ctx.fillStyle = ink2;
    ctx.font = `12.5px ${css('--f-text') || 'sans-serif'}`;
    if (o.xl) {
      if (isTex(o.xl)) L.def('axl', o.xl).put('axl', W - r, H - b - 5, 1, 1);
      else { ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillText(o.xl, W - r, H - b - 6); }
    }
    if (o.yl) {
      if (isTex(o.yl)) L.def('ayl', o.yl).put('ayl', l + 8, t + 2, 0, 0);
      else { ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(o.yl, l + 8, t + 2); }
    }
    ctx.restore();
  }
  function tip(fig) {
    const d = document.createElement('div');
    d.className = 'ap-tip';
    d.setAttribute('role', 'status');
    fig.appendChild(d);
    return {
      show(x, y, html) {
        tex(d, html);
        const fw = fig.clientWidth, tw = d.offsetWidth;
        const cx = Math.min(Math.max(x, tw / 2 + 4), fw - tw / 2 - 4);
        d.style.left = cx + 'px'; d.style.top = Math.max(y, d.offsetHeight + 16) + 'px';
        d.classList.add('on');
      },
      hide() { d.classList.remove('on'); }
    };
  }

  window.AP = { fmt, canvas, css, typeset, tex, texNum, labels, sieroty, glue, bind, lin, log, ticks, logTicks, axes, tip,
    onTheme: fn => themeFns.push(fn) };

  document.addEventListener('DOMContentLoaded', () => {
    const b = document.querySelector('.ap-theme');
    if (b) {
      syncBtn();
      b.addEventListener('click', () => {
        const t = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', t);
        saved = t;
        try { localStorage.setItem(KEY, t); } catch (e) { /* tryb prywatny */ }
        syncBtn(); fireTheme();
      });
    }
    ['main.ap', 'footer.ap-foot'].forEach(s => { const r = document.querySelector(s); sieroty(r); wrapTex(r); });
    mathjax();
  });
})();
