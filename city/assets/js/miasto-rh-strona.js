/* Metropolia dowodu — objaśnienia strony: liczby z przebiegu, diagramy, wykresy kosztu i przewodnik w trybie skupienia.
   Strony: aplety/miasto-rh.html (pl), aplety/miasto-rh-en.html (en); język z <html lang>.
   Dane: window.LEAN_MIASTO (mapa, scripts/lean_miasto_rh.py), window.LEAN_MIASTO_KOSZT (koszt i przebieg,
   scripts/lean_miasto_rh_koszt.py). Mapa: window.MIASTO (assets/js/miasto-dowodu.js; fokus, lec, ustaw).
   Każda liczba na stronie pochodzi z tych danych; w HTML stoją tylko miejsca [data-k] i kontenery [data-rys]. */
(function () {
  'use strict';
  const EN = /^en/i.test(document.documentElement.lang || '');
  const tr = (pl, en) => (EN ? en : pl);
  const D = window.LEAN_MIASTO, K = window.LEAN_MIASTO_KOSZT;
  if (!D || !K) { console.warn('miasto-rh-strona: no data'); return; }
  const RUCH = !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const NB = ' ', US = EN ? ' ' : NB;

  /* ── liczby ── */
  const nf = (x, d = 0) => {
    if (!EN && window.AP) return AP.fmt(x, d);
    if (typeof x !== 'number' || !isFinite(x)) return '—';
    let t = x.toFixed(d);
    if (/^-0(\.0*)?$/.test(t)) t = t.slice(1);
    const neg = t[0] === '-';
    if (neg) t = t.slice(1);
    let [i, f] = t.split('.');
    if (i.length >= 4) i = i.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '−' : '') + i + (f ? '.' + f : '');
  };
  const proc = (x, d) => { const v = 100 * x; const dd = d !== undefined ? d : v >= 9.95 ? 0 : v >= 0.995 ? 1 : 2; return nf(v, dd) + (EN ? '%' : NB + '%'); };
  const godz = (ms, d = 2) => nf(ms / 3.6e6, d) + US + 'h';
  const sek = (ms, d = 1) => nf(ms / 1000, d) + US + 's';
  const minsek = s => { s = Math.round(s); const m = Math.floor(s / 60), r = s % 60; return m ? `${m}${US}min ${r}${US}s` : `${r}${US}s`; };
  const msTxt = ms => (ms < 1 ? nf(ms * 1000, 0) + US + 'µs' : ms < 1000 ? nf(ms, ms < 10 ? 1 : 0) + US + 'ms'
    : ms < 6e4 ? sek(ms, ms < 1e4 ? 1 : 0) : ms < 3.6e6 ? nf(ms / 6e4, 1) + US + 'min' : godz(ms));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pl3 = (n, a, b, c) => (n === 1 ? a : (n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14)) ? b : c);
  const ile = (n, pl1, pl2, pl5, en1, en2) => nf(n) + ' ' + (EN ? (n === 1 ? en1 : en2) : pl3(n, pl1, pl2, pl5));

  // 2026-12-10 → „10 grudnia 2026” / “December 10, 2026”
  function dataSlowami(d) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); if (!m) return d;
    const PL = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
    const ENM = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return EN ? `${ENM[+m[2] - 1]} ${+m[3]}, ${m[1]}` : `${+m[3]} ${PL[+m[2] - 1]} ${m[1]}`;
  }

  /* ── wielkości pochodne ── */
  const S = D.przydzialy, NN = 4 ** D.rzad, N = 2 ** D.rzad;
  const OPI = EN && D.opisy_en ? D.opisy_en : D.opisy;
  const SEKTORY = OPI.sektory, SEK = Object.fromEntries(SEKTORY.map(s => [s.k, s]));
  const udzSek = Object.fromEntries(SEKTORY.map(s => [s.k, 0]));
  for (const [k, v] of Object.entries(D.udzialyKlas || {})) { const o = D.opisy.klasy[k]; const s = o && udzSek[o.sektor] !== undefined ? o.sektor : 'inne'; udzSek[s] += v; }
  const udzWyn = (D.udzialyWyniku || [S, 0, 0]).map(v => v / S);
  const zad = Object.fromEntries(K.zadania.map(z => [z.id, z]));
  const Z0 = K.zadania.reduce((a, z) => (z.lista === 'lista.txt' ? z : a), K.zadania[0]);   // zapis wszystkich modułów
  const Z1 = K.zadania.find(z => z.lista !== 'lista.txt' && z.naraz > 4) || null;           // dogrywka
  const Z2 = K.zadania.find(z => z.naraz <= 4) || null;                                     // próba czterech modułów
  const ram = K.wezly[Z0.wezel] ? K.wezly[Z0.wezel].pamiecMB : 0;
  const cdf = D.szczegol && D.szczegol.glCdf ? D.szczegol.glCdf : null;
  const mediana = cdf ? cdf.findIndex(c => c >= 0.5) : null;
  const zgodne = K.modulyLista.length === D.moduly.length && K.modulyLista.every((m, i) => m[0] === D.moduly[i].n);
  if (!zgodne) console.warn('miasto-rh-strona: module order differs between map data and cost data');
  const W = D.w;
  const rozm = i => W[i][6] - W[i][5];
  const klasaW = i => D.klasy[W[i][2]];
  const czesc = n => n.split('.')[0];
  const krotko = n => n.split('.').slice(1).join('.') || n;
  const GH = D.wydanie.url;   // …/blob/<commit>/grh-compact/src/

  /* ── wypełnienie [data-k] ── */
  const WART = {
    czas1: godz(K.czasMs), czas1s: nf(K.czasMs / 1000, 0) + US + 's', importy: godz(K.importMs), procesy: godz(K.procesyMs),
    narzut: godz(K.procesyMs - K.czasMs - K.importMs), sredniImport: sek(K.importMs / K.moduly, 1),
    sciana: minsek(Z0.s), scianaModuly: minsek(Z0.modulyS), kopia: minsek(Z0.kopiaS), kopiaGB: Z0.kopia.replace(/G$/, US + 'GiB'),
    naraz: nf(Z0.naraz), rdzenieZad: nf(Z0.rdzenie), start: Z0.start.slice(11, 16), koniec: Z0.koniec.slice(11, 16), dzien: dataSlowami(Z0.start.slice(0, 10)),
    dogrywka: nf(K.dogrywka), dogrywkaSciana: Z1 ? minsek(Z1.s) : '—', dogrywkaNaraz: Z1 ? nf(Z1.naraz) : '—',
    proba: Z2 ? minsek(Z2.s) : '—', probaRdzenie: Z2 ? nf(Z2.rdzenie) : '—', probaModuly: nf((D.proby || []).length),
    cpuModel: K.cpu.model, gniazda: nf(K.cpu.gniazda), rdzenieGniazda: nf(K.cpu.rdzenieGniazda), rdzenie: nf(K.cpu.cpus),
    ghz: nf(K.cpu.maxMHz / 1000, 1) + US + 'GHz', l3: K.cpu.l3.replace(/ \(.*\)$/, '').replace(' ', US), numa: nf(K.cpu.numa),
    ram: nf(ram / 1024, 0) + US + 'GiB', ramMB: nf(ram) + US + 'MB', watki: nf(K.cpu.watki),
    przyspieszenie: nf(K.procesyMs / 1000 / Z0.modulyS, 1) + '×',
    najdluzszy: K.najdluzszy.n, najdluzszyCzas: msTxt(K.najdluzszy.ms),
    moduly: nf(K.moduly), wierszeWszystkie: nf(K.wierszeWszystkie), wierszeZPraca: nf(K.wierszeZPraca),
    wierszeZPracaProc: proc(K.wierszeZPraca / K.wierszeWszystkie),
    w50: nf(K.progi['50']), w80: nf(K.progi['80']), w90: nf(K.progi['90']), w99: nf(K.progi['99']),
    w50proc: proc(K.progi['50'] / K.wierszeWszystkie, 1), top10: proc(K.top10), top100: proc(K.top100),
    top1proc: proc(K.top1proc), top1procWierszy: nf(K.top1procWierszy), naGlownym: proc(K.naGlownymMs / K.czasMs),
    komorkaMs: msTxt(K.czasMs / NN), komorka: nf(S / NN, 0),
    dopProc: proc(udzSek.dop / S), budProc: proc(udzSek.bud / S), jadProc: proc(udzSek.jad / S), komProc: proc(udzSek.kom / S), inneProc: proc(udzSek.inne / S),
    zleProc: proc(udzWyn[1] + udzWyn[2]), porzuconeProc: proc(udzWyn[1]), wyjatkiProc: proc(udzWyn[2]),
    taktykiProc: proc(1 - (K.pozaTaktykami.ms + K.jadro.ms) / K.czasMs), pozaProc: proc(K.pozaTaktykami.ms / K.czasMs), jadroCzasProc: proc(K.jadro.ms / K.czasMs),
    glMediana: mediana !== null ? nf(mediana) : '—', glMax: D.szczegol ? nf(D.szczegol.maxGl) : '—',
    lean: D.lean, leanCommit: Z0.lean[2].slice(0, 7), leanPlatforma: Z0.lean[1], mathlib: K.mathlib.slice(0, 7), commit: K.commit.slice(0, 7),
    ponownie: nf(K.ponownie.length), modulyLib: nf((K.czesci.find(c => c.n === 'Lib') || {}).moduly || 0),
    modulyNew: nf((K.czesci.find(c => c.n === 'New') || {}).moduly || 0),
    libProc: proc(((K.czesci.find(c => c.n === 'Lib') || {}).ms || 0) / K.czasMs), newProc: proc(((K.czesci.find(c => c.n === 'New') || {}).ms || 0) / K.czasMs),
    wezlyPelne: nf(D.wezlyPelne), wezlyMapa: nf(W.length), polecenia: nf(D.polecWszystkie),
    // liczba z rzeczownikiem w formie, której wymaga liczba (po polsku 24 moduły, 25 modułów)
    narazMod: ile(Z0.naraz, 'moduł', 'moduły', 'modułów', 'module', 'modules'),
    rdzenieTxt: ile(K.cpu.cpus, 'rdzeń', 'rdzenie', 'rdzeni', 'core', 'cores'),
    rdzenieZadTxt: ile(Z0.rdzenie, 'przydzielony rdzeń', 'przydzielone rdzenie', 'przydzielonych rdzeni', 'core allocated', 'cores allocated'),
    numaTxt: ile(K.cpu.numa, 'węzeł NUMA', 'węzły NUMA', 'węzłów NUMA', 'NUMA node', 'NUMA nodes'),
    watkiTxt: ile(K.cpu.watki, 'wątek', 'wątki', 'wątków', 'thread', 'threads'),
    przydzTxt: ile(S, 'przydział', 'przydziały', 'przydziałów', 'allocation', 'allocations'),
    komorkiTxt: ile(NN, 'komórkę', 'komórki', 'komórek', 'cell', 'cells'),
    komorkaTxt: ile(Math.round(S / NN), 'przydział', 'przydziały', 'przydziałów', 'allocation', 'allocations'),
    w50Txt: ile(K.progi['50'], 'wiersz', 'wiersze', 'wierszy', 'line', 'lines'),
    w90Txt: ile(K.progi['90'], 'wiersz', 'wiersze', 'wierszy', 'line', 'lines'),
    ponownieTxt: ile(K.ponownie.length, 'polecenie sprawdzone', 'polecenia sprawdzone', 'poleceń sprawdzonych', 'command checked', 'commands checked'),
    polecNoun: EN ? (D.polecWszystkie === 1 ? 'command' : 'commands') : pl3(D.polecWszystkie, 'polecenie', 'polecenia', 'poleceń'),
    przydzNoun: EN ? 'memory allocations' : pl3(S, 'przydział pamięci', 'przydziały pamięci', 'przydziałów pamięci'),
  };
  document.querySelectorAll('[data-k]').forEach(e => { const v = WART[e.dataset.k]; if (v === undefined) console.warn('miasto-rh-strona: no value for', e.dataset.k); else e.textContent = v; });

  /* ── pomocnicze: SVG, podpowiedzi, mapa ── */
  const NS = 'http://www.w3.org/2000/svg';
  const svgEl = (w, h, inner, label) => `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(label)}" xmlns="${NS}">${inner}</svg>`;
  const txt = (x, y, s, cls, anchor = 'start', extra = '') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" class="${cls}" text-anchor="${anchor}"${extra}>${esc(s)}</text>`;
  function podpowiedz(host) {
    let t = host.querySelector(':scope > .ch-tip');
    if (!t) { t = document.createElement('div'); t.className = 'ch-tip'; t.hidden = true; host.appendChild(t); }
    return {
      pokaz(html, x, y) {
        t.innerHTML = html; t.hidden = false;
        const W2 = host.clientWidth, tw = t.offsetWidth, th = t.offsetHeight;
        let lx = x + 14, ly = y - th - 10;
        if (lx + tw > W2) lx = x - tw - 14;
        if (ly < 0) ly = y + 16;
        t.style.left = Math.max(0, lx) + 'px'; t.style.top = ly + 'px';
      },
      ukryj() { t.hidden = true; },
    };
  }
  const M = () => window.MIASTO;
  function doMapy(fn) {
    const md = document.getElementById('md');
    if (md) md.scrollIntoView({ behavior: RUCH ? 'smooth' : 'auto', block: 'start' });
    const m = M(); if (!m) return;
    m.ustaw({ tau: m.stan().T });
    fn(m);
  }
  function wezelWiersza(mi, lin) {
    let best = -1, bs = -1;
    for (const k of D.kroki) if (k.mod === mi && k.od.linia === lin && k.w >= 0 && rozm(k.w) > bs) { bs = rozm(k.w); best = k.w; }
    if (best >= 0) return best;
    for (const p of D.polecenia) if (p.mod === mi && p.lin <= lin && lin <= p.l1 && rozm(p.w) > bs) { bs = rozm(p.w); best = p.w; }
    return best >= 0 ? best : D.moduly[mi].w;
  }
  function pokazWezel(w, fok) { doMapy(m => { m.fokus(fok || null); m.ustaw({ wezel: w }); m.lecDoWezla(w); }); }
  const zrodlo = (mi, l0, l1) => `${GH}${D.moduly[mi].plik}#L${l0}${l1 && l1 !== l0 ? '-L' + l1 : ''}`;

  /* ── cele przewodnika na mapie ── */
  const modMax = D.moduly.reduce((b, m, i) => (rozm(m.w) > rozm(D.moduly[b].w) ? i : b), 0);
  const modNowe = D.moduly.map((m, i) => (czesc(m.n) === 'New' ? i : -1)).filter(i => i >= 0);
  const ponowne = new Set(K.ponownie.map(p => p[0] + ':' + p[1]));
  const polDekl = d => { let b = -1; D.polecenia.forEach((p, i) => { if (p.mod === d.mod && p.lin >= d.l0 && p.lin <= Math.max(d.l1, d.l0) && (b < 0 || rozm(p.w) > rozm(D.polecenia[b].w))) b = i; }); return b; };
  const dkl = K.deklTop.find(d => { const p = polDekl(d); return p >= 0 && !ponowne.has(d.mod + ':' + D.polecenia[p].lin); }) || K.deklTop[0];
  const polDk = polDekl(dkl);
  let krokDk = -1;
  const jedenWiersz = x => (x || '').replace(/\s+/g, ' ').trim();
  for (const krotki of [true, false]) {   // najpierw krok, w którego tekście „=?=” stoi blisko początku; inaczej największy z tekstem
    if (krokDk >= 0 || polDk < 0) break;
    W.forEach((r, i) => {
      if (r[11] !== polDk || klasaW(i) !== 'Meta.isDefEq' || !D.teksty[r[10]]) return;
      const x = jedenWiersz(D.teksty[r[10]]), q = x.indexOf('=?=');
      if (krotki && !(q >= 0 && q <= 100)) return;
      if (krokDk < 0 || rozm(i) > rozm(krokDk)) krokDk = i;
    });
  }
  if (krokDk < 0 && polDk >= 0) krokDk = D.polecenia[polDk].w;
  const pon0 = K.ponownie[0];
  const polKreski = pon0 ? D.polecenia.findIndex(p => p.mod === pon0[0] && p.lin === pon0[1]) : -1;

  /* ══ diagramy ══ */
  const RYS = {};

  // 1. potok: od źródła do mapy
  RYS.potok = host => {
    const etapy = [
      [tr('Źródło', 'Source'), tr('Wydanie grh-compact', 'The grh-compact edition'), `${ile(K.moduly, 'plik Leana', 'pliki Leana', 'plików Leana', 'Lean file', 'Lean files')} · ${ile(K.wierszeWszystkie, 'wiersz', 'wiersze', 'wierszy', 'line', 'lines')}<br>commit <code>${WART.commit}</code>`],
      [tr('Biblioteki', 'Libraries'), 'Lean ' + esc(D.lean) + ' + Mathlib', `${tr('gotowa budowa wydania (pliki .olean)', 'a finished build of the edition (.olean files)')}<br>Mathlib <code>${WART.mathlib}</code>`],
      [tr('Zapis', 'Recording'), tr('Program zapisujący', 'The recorder'), `<code>lean --run MiastoRH.lean</code>: ${tr('jeden proces na moduł, profiler włączony', 'one process per module, profiler on')}`],
      [tr('Klaster', 'Cluster'), tr('Jeden węzeł', 'One node'), `${WART.rdzenieTxt} · ${tr('po ' + WART.narazMod + ' naraz', WART.narazMod + ' at a time')}<br>${WART.sciana}`],
      [tr('Ślad', 'Trace'), tr('Zapis pracy', 'Record of the work'), `${ile(D.polecWszystkie, 'polecenie', 'polecenia', 'poleceń', 'command', 'commands')} · ${ile(D.wezlyPelne, 'krok', 'kroki', 'kroków', 'step', 'steps')}<br>${WART.czas1} ${tr('pracy jednego rdzenia', 'of one core’s work')}`],
      [tr('Mapa', 'Map'), tr('Ta strona', 'This page'), `${tr('krzywa Hilberta', 'Hilbert curve')} · ${ile(W.length, 'krok', 'kroki', 'kroków', 'step', 'steps')} ${tr('z tekstem', 'with text')}<br>${tr('reszta: obraz pełnego zapisu', 'the rest: the full-record image')}`],
    ];
    host.innerHTML = '<ol class="mr-potok">' + etapy.map((e, i) => `<li><span class="k">${i + 1} · ${e[0]}</span><b>${e[1]}</b><span>${e[2]}</span></li>`).join('') + '</ol>';
  };

  // 2. jak Lean sprawdza deklarację
  RYS.lean = host => {
    const blok = (k, tyt, opis, udz) => `<div class="mr-lb" style="--c:${SEK[k].kolor}"><span class="k">${esc(SEK[k].nazwa)}${udz !== null ? ' · ' + udz : ''}</span><b>${tyt}</b><span>${opis}</span></div>`;
    const prosty = (tyt, opis) => `<div class="mr-lb n"><b>${tyt}</b><span>${opis}</span></div>`;
    host.innerHTML = '<div class="mr-lean">'
      + prosty(tr('Tekst pliku', 'Source text'), tr('<code>theorem … := by …</code> w pliku <code>.lean</code>', '<code>theorem … := by …</code> in a <code>.lean</code> file'))
      + '<i class="ar" aria-hidden="true"></i>'
      + prosty(tr('Parser', 'Parser'), tr('tekst → drzewo składni; liczony z resztą polecenia (sektor „poza śladem”)', 'text → syntax tree; counted with the rest of the command (the “untraced” sector)'))
      + '<i class="ar" aria-hidden="true"></i>'
      + '<div class="mr-lpara">'
      + blok('bud', tr('Elaborator: budowa', 'Elaborator: building'), tr('polecenia, nagłówki, taktyki i wyrażenia zamienia w term dowodu; taktyka zmienia listę celów', 'turns commands, headers, tactics and expressions into a proof term; a tactic changes the list of goals'), WART.budProc)
      + '<i class="ar2" aria-hidden="true" title="⇄"></i>'
      + blok('dop', tr('Dopasowanie', 'Matching'), tr('czy dwa wyrażenia są równe po rachunku (<code>isDefEq</code>), wypełnianie dziur, szukanie instancji klas, lematy <code>simp</code>', 'are two expressions equal up to computation (<code>isDefEq</code>), filling holes, finding type class instances, <code>simp</code> lemmas'), WART.dopProc)
      + '</div>'
      + '<i class="ar" aria-hidden="true"></i>'
      + prosty(tr('Term dowodu', 'Proof term'), tr('pełne wyrażenie bez taktyk: lemat zastosowany do argumentów, λ, rekursory', 'a complete expression without tactics: lemmas applied to arguments, λ, recursors'))
      + '<i class="ar" aria-hidden="true"></i>'
      + blok('jad', tr('Jądro', 'Kernel'), tr('niezależnie sprawdza typ termu od zera; tylko jego werdykt się liczy', 'independently type-checks the term from scratch; only its verdict counts'), WART.jadProc)
      + '<i class="ar" aria-hidden="true"></i>'
      + prosty(tr('Środowisko', 'Environment'), tr('deklaracja przyjęta; zapis do pliku <code>.olean</code> dla modułów, które ją importują', 'the declaration is accepted; written to an <code>.olean</code> file for the modules that import it'))
      + '</div><p class="mr-cap">' + tr(`Udziały to części wszystkich przydziałów wydania. Kompilator (kod wykonywalny dla definicji) to ${WART.komProc}; praca, której profiler nie rozbił na kroki (parser, lintery, kroki krótsze niż próg), to ${WART.inneProc}.`,
        `Shares are parts of all allocations of the edition. The compiler (executable code for definitions) takes ${WART.komProc}; work that the profiler did not split into steps (parser, linters, steps below the threshold) takes ${WART.inneProc}.`) + '</p>';
  };

  // 3. krzywa Hilberta: ta sama praca w trzech rozdzielczościach
  function d2xy(n, d) {
    let x = 0, y = 0, t = d;
    for (let s = 1; s < n; s *= 2) {
      const rx = 1 & (t / 2), ry = 1 & (t ^ rx);
      if (ry === 0) { if (rx === 1) { x = s - 1 - x; y = s - 1 - y; } const q = x; x = y; y = q; }
      x += s * rx; y += s * ry; t = Math.floor(t / 4);
    }
    return [x, y];
  }
  RYS.hilbert = (host, maly) => {
    const rzedy = maly ? [1, 2, 3] : [1, 2, 3, 4], bok = maly ? 92 : 132, gap = maly ? 18 : 30;
    const podzial = [0.42, 0.33, 0.25], kol = ['var(--s1)', 'var(--s2)', 'var(--s3)'];
    let x0 = 0, h = '';
    for (const r of rzedy) {
      const n = 2 ** r, nn = n * n, c = bok / n;
      let gr = 0; const gran = podzial.map(p => (gr += p, Math.round(gr * nn)));
      for (let d = 0; d < nn; d++) { const [x, y] = d2xy(n, d); const m = gran.findIndex(g => d < g); h += `<rect x="${(x0 + x * c).toFixed(2)}" y="${(y * c).toFixed(2)}" width="${c.toFixed(2)}" height="${c.toFixed(2)}" fill="${kol[m]}" fill-opacity=".28"/>`; }
      let p = '';
      for (let d = 0; d < nn; d++) { const [x, y] = d2xy(n, d); p += (d ? 'L' : 'M') + (x0 + (x + 0.5) * c).toFixed(2) + ' ' + ((y + 0.5) * c).toFixed(2); }
      h += `<path d="${p}" class="d-curve" style="stroke-width:${r >= 4 ? 1.1 : 1.6}"/>`;
      const [sx, sy] = d2xy(n, 0), [ex, ey] = d2xy(n, nn - 1);
      h += `<circle cx="${(x0 + (sx + 0.5) * c).toFixed(1)}" cy="${((sy + 0.5) * c).toFixed(1)}" r="3.2" class="d-dot"/>`;
      h += `<circle cx="${(x0 + (ex + 0.5) * c).toFixed(1)}" cy="${((ey + 0.5) * c).toFixed(1)}" r="3.2" fill="none" stroke="var(--fg)" stroke-width="1.4"/>`;
      h += txt(x0 + bok / 2, bok + 18, `${n} × ${n}`, 'd-n', 'middle');
      x0 += bok + gap;
    }
    const wsz = x0 - gap;
    host.innerHTML = svgEl(wsz, bok + 26, h, tr('Krzywa Hilberta w trzech rozdzielczościach', 'The Hilbert curve at several resolutions'))
      + (maly ? '' : `<div class="ch-leg">${podzial.map((p, i) => `<span><i style="background:${kol[i]};opacity:.6"></i>${tr('moduł', 'module')} ${'ABC'[i]} · ${proc(p, 0)} ${tr('pracy', 'of the work')}</span>`).join('')}<span>● ${tr('początek', 'start')} · ○ ${tr('koniec', 'end')}</span></div>`);
  };

  // 4. zagnieżdżenie: moduł → polecenia → kroki, ulice na granicach
  RYS.zagniezdzenie = host => {
    const n = 16, nn = 256, c = 15, sek = ['bud', 'dop', 'jad', 'inne', 'kom'];
    // polecenia (bloki) i ich kroki: [długość, [[długość, sektor], …]]; liczby tylko do rysunku, nie z danych
    const pol = [[38, [[10, 'bud'], [16, 'dop'], [6, 'jad'], [6, 'inne']]], [96, [[14, 'bud'], [30, 'dop'], [12, 'bud'], [24, 'dop'], [10, 'jad'], [6, 'inne']]],
      [28, [[8, 'bud'], [12, 'dop'], [8, 'jad']]], [62, [[12, 'bud'], [22, 'dop'], [6, 'kom'], [14, 'jad'], [8, 'inne']]], [32, [[10, 'bud'], [14, 'dop'], [8, 'jad']]]];
    const P = new Int16Array(nn), Q = new Int16Array(nn), C = new Array(nn);
    let d = 0, q = 0;
    pol.forEach((p, pi) => { for (const [l, s] of p[1]) { for (let j = 0; j < l; j++) { P[d] = pi; Q[d] = q; C[d] = s; d++; } q++; } });
    const XY = []; for (let i = 0; i < nn; i++) XY.push(d2xy(n, i));
    const at = new Int16Array(nn); for (let i = 0; i < nn; i++) at[XY[i][1] * n + XY[i][0]] = i;
    let h = '';
    for (let i = 0; i < nn; i++) h += `<rect x="${XY[i][0] * c}" y="${XY[i][1] * c}" width="${c}" height="${c}" fill="${SEK[C[i]].kolor}" fill-opacity=".82"/>`;
    let ul = '', ul2 = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const a = at[y * n + x];
      if (x + 1 < n) { const b = at[y * n + x + 1]; if (P[a] !== P[b]) ul += `M${(x + 1) * c} ${y * c}v${c}`; else if (Q[a] !== Q[b]) ul2 += `M${(x + 1) * c} ${y * c}v${c}`; }
      if (y + 1 < n) { const b = at[(y + 1) * n + x]; if (P[a] !== P[b]) ul += `M${x * c} ${(y + 1) * c}h${c}`; else if (Q[a] !== Q[b]) ul2 += `M${x * c} ${(y + 1) * c}h${c}`; }
    }
    h += `<path d="${ul2}" stroke="#0d1322" stroke-width="1.2" fill="none" opacity=".75"/><path d="${ul}" stroke="#0d1322" stroke-width="3.2" fill="none"/>`;
    h += `<rect x="0" y="0" width="${n * c}" height="${n * c}" fill="none" stroke="#0d1322" stroke-width="4"/>`;
    const L = n * c + 26;
    const opis = [[tr('moduł (dzielnica)', 'module (district)'), tr('cały kwadrat: jeden plik', 'the whole square: one file'), 10],
      [tr('polecenie (kwartał)', 'command (block)'), tr('grube ulice: zwykle jedna deklaracja', 'thick streets: usually one declaration'), 70],
      [tr('krok (budynek)', 'step (building)'), tr('cienkie ulice: taktyka, wyrażenie, sprawdzenie', 'thin streets: a tactic, an expression, a check'), 130],
      [tr('kolor', 'colour'), tr('sektor pracy (jak na mapie)', 'the sector of the work (as on the map)'), 190]];
    for (const [a, b, y] of opis) { h += txt(L, y + 12, a, 'd-t'); h += txt(L, y + 29, b, 'd-s'); }
    host.innerHTML = svgEl(L + 250, n * c + 4, h, tr('Zagnieżdżenie pracy na mapie', 'How work nests on the map'))
      + `<div class="ch-leg">${sek.map(k => `<span><i style="background:${SEK[k].kolor}"></i>${esc(SEK[k].nazwa)}</span>`).join('')}</div>`;
  };

  // 5. architektura wydania: części, importy, udziały
  RYS.architektura = host => {
    const cz = Object.fromEntries(K.czesci.map(c => [c.n, c]));
    const imp = K.importyCzesci, ext = K.importyZewn.Mathlib || 0;
    const b = (n, opis, kl) => { const c = cz[n]; return `<div class="mr-ab ${kl || ''}"><b>${n}</b><span>${ile(c.moduly, 'moduł', 'moduły', 'modułów', 'module', 'modules')} · ${ile(c.wiersze, 'wiersz', 'wiersze', 'wierszy', 'line', 'lines')}</span><span>${c.ms / K.czasMs < 0.0005 ? `${msTxt(c.ms)} ${tr('sprawdzania', 'of checking')}` : `${proc(c.ms / K.czasMs)} ${tr('czasu', 'of the time')}`}</span><small>${opis}</small></div>`; };
    const st = (k, a, bb) => `<i class="mr-astr" aria-hidden="true"></i><small class="mr-aimp">${a}</small>`;
    host.innerHTML = '<div class="mr-arch">'
      + `<div class="mr-ab z"><b>Mathlib</b><span>${tr('biblioteka matematyki Leana (zewnętrzna)', 'Lean’s mathematical library (external)')}</span><small>${tr('importowana wprost przez', 'imported directly by')} ${ile(ext, 'moduł', 'moduły', 'modułów', 'module', 'modules')} ${tr('wydania; reszta dostaje ją przez nie', 'of the edition; the others get it through them')}</small></div>`
      + st('', tr('Mathlib → Lib', 'Mathlib → Lib'))
      + b('Lib', tr(`klasyczna matematyka, której dowód używa; wewnątrz Lib ${ile(imp['Lib<Lib'] || 0, 'import', 'importy', 'importów', 'import', 'imports')}`, `the classical mathematics the proof uses: ${ile(imp['Lib<Lib'] || 0, 'import', 'importy', 'importów', 'import', 'imports')} inside Lib`))
      + st('', `${ile(imp['New<Lib'] || 0, 'import', 'importy', 'importów', 'import', 'imports')} New ← Lib`)
      + b('New', tr(`nowy argument; wewnątrz New ${ile(imp['New<New'] || 0, 'import', 'importy', 'importów', 'import', 'imports')}`, `the new argument: ${ile(imp['New<New'] || 0, 'import', 'importy', 'importów', 'import', 'imports')} inside New`))
      + st('', tr('ostatni moduł New importuje Statements; Main importuje ten moduł', 'the last New module imports Statements; Main imports that module'))
      + `<div class="mr-apara">${b('Statements', tr('tezy: hipoteza Riemanna i GRH, zapisane w Leanie', 'the statements: the Riemann hypothesis and GRH, written in Lean'), 'm')}${b('Main', tr('złożenie: twierdzenia końcowe', 'assembly: the final theorems'), 'm')}</div>`
      + '</div>';
    // udziały części: moduły, wiersze, czas (100 %)
    const cz2 = ['Lib', 'New'].map(n => cz[n]);
    const reszta = (f) => K.czesci.filter(c => c.n !== 'Lib' && c.n !== 'New').reduce((a, c) => a + f(c), 0);
    const wiersz = (et, f, tot) => `<div class="mr-pas"><span class="e">${et}</span><div class="p">${cz2.map((c, i) => `<i style="width:${(100 * f(c) / tot).toFixed(2)}%;background:var(--s${i + 1})" title="${c.n}: ${proc(f(c) / tot)}"><em>${c.n} ${proc(f(c) / tot, 0)}</em></i>`).join('')}${reszta(f) ? `<i style="width:${(100 * reszta(f) / tot).toFixed(2)}%;background:var(--fg-3)"></i>` : ''}</div></div>`;
    host.innerHTML += '<div class="mr-pasy">'
      + wiersz(tr('moduły', 'modules'), c => c.moduly, K.moduly)
      + wiersz(tr('wiersze', 'lines'), c => c.wiersze, K.wierszeWszystkie)
      + wiersz(tr('czas', 'time'), c => c.ms, K.czasMs) + '</div>'
      + `<div class="ch-leg"><span><i style="background:var(--s1)"></i>Lib</span><span><i style="background:var(--s2)"></i>New</span><span><i style="background:var(--fg-3)"></i>Statements + Main</span></div>`;
  };

  // 5b. trzy próby polecenia: z profilerem, bez profilera, jak w budowie
  RYS.proby = host => {
    const P = D.polecWszystkie, R = D.ponownie || 0, B = D.wTle || 0;
    const li = (k, tyt, opis, wyn) => `<li><span class="k">${k}</span><b>${tyt}</b>${opis}<span class="w">${wyn}</span></li>`;
    host.innerHTML = '<ol class="mr-potok p3">'
      + li(tr('próba 1 · każde polecenie', 'attempt 1 · every command'), tr('z profilerem', 'with the profiler'),
        tr('jeden wątek, liczone przydziały, czas i ślad kroków', 'one thread; allocations, time and the trace of steps are recorded'),
        tr(`poleceń: ${nf(P)}; przeszło: ${nf(P - R)}`, `${nf(P)} commands; ${nf(P - R)} passed`))
      + li(tr('próba 2 · jeśli 1 zawiodła', 'attempt 2 · if 1 failed'), tr('bez profilera', 'without the profiler'),
        tr('ten sam stan, bez śladu w środku: tylko przydziały i czas; na mapie kreskowane', 'the same state, no trace inside: allocations and time only; hatched on the map'),
        tr(`poleceń: ${nf(R)}; przeszło: ${nf(R - B)}`, `${nf(R)} commands; ${nf(R - B)} passed`))
      + li(tr('próba 3 · jeśli 2 zawiodła', 'attempt 3 · if 2 failed'), tr('jak w budowie', 'as in a build'),
        tr('najpierw teza, dowód w osobnym wątku; czas zmierzony, przydziały oszacowane z czasu', 'the statement first, the proof in a separate thread; time measured, allocations estimated from it'),
        tr(`poleceń: ${nf(B)}, w ${nf(D.wTleModuly || 0)} modułach; oszacowane: ${proc((D.oszacowane || 0) / S)} przydziałów`, `${nf(B)} commands in ${nf(D.wTleModuly || 0)} modules; ${proc((D.oszacowane || 0) / S)} of the allocations estimated`))
      + '</ol>';
  };

  // 6. przebieg na klastrze: zadanie, fazy, jeden rdzeń a węzeł
  RYS.przebieg = host => {
    const tot = K.procesyMs / 1000;
    const fazy = [[tr('kopia do pamięci węzła', 'copy to node memory'), Z0.kopiaS, 'var(--fg-3)'], [tr('sprawdzenie importu', 'import check'), Z0.s - Z0.kopiaS - Z0.modulyS, 'var(--line-2)'], [tr(`moduły, ${Z0.naraz} naraz`, `modules, ${Z0.naraz} at a time`), Z0.modulyS, 'var(--s1)']];
    host.innerHTML = '<div class="mr-bieg">'
      + `<div class="r"><span class="e">${tr('jeden rdzeń, moduł po module', 'one core, module after module')}</span><div class="p"><i style="width:100%;background:var(--s2)"><em>${godz(K.procesyMs)}</em></i></div></div>`
      + `<div class="r"><span class="e">${tr(`jeden węzeł, po ${ile(Z0.naraz, 'moduł', 'moduły', 'modułów')} naraz`, `one node, ${Z0.naraz} modules at a time`)}</span><div class="p"><i style="width:${(100 * Z0.s / tot).toFixed(2)}%;background:var(--s1)"></i><em class="po">${minsek(Z0.s)}</em></div></div>`
      + '</div>'
      + `<p class="mr-cap">${tr('Ta sama oś czasu dla obu pasków. Górny: suma czasów wszystkich procesów (wczytanie importów, polecenia, zapis śladu); dolny: zadanie na węźle od startu do końca.', 'One time axis for both bars. Top: the sum of the times of all processes (loading imports, commands, writing the trace); bottom: the job on the node from start to finish.')}</p>`
      + '<div class="mr-bieg f"><div class="r"><span class="e">' + tr('zadanie', 'the job') + ` ${esc(Z0.id)}</span><div class="p">` + fazy.map(f => `<i style="width:${(100 * f[1] / Z0.s).toFixed(2)}%;background:${f[2]}" title="${esc(f[0])}: ${minsek(f[1])}"></i>`).join('') + '</div></div></div>'
      + `<div class="ch-leg">${fazy.map(f => `<span><i style="background:${f[2]}"></i>${esc(f[0])}: ${minsek(f[1])}</span>`).join('')}</div>`;
  };

  /* ══ wykresy (dataviz: jedna oś, cienkie znaki, podpowiedź, tabela) ══ */
  const WYK = {};
  function osLog(v0, v1, a, b) { const l0 = Math.log10(v0), l1 = Math.log10(v1); return v => a + (b - a) * (Math.log10(v) - l0) / (l1 - l0); }

  // koncentracja czasu w wierszach
  WYK.krzywa = host => {
    const w = Math.max(300, host.clientWidth), h = Math.min(340, Math.max(240, w * 0.5)), m = { l: 46, r: 18, t: 16, b: 44 };
    const kr = K.krzywa, nmax = K.wierszeZPraca;
    const X = osLog(1, nmax, m.l, w - m.r), Y = v => m.t + (h - m.t - m.b) * (1 - v);
    let g = '';
    for (let v = 0; v <= 1.0001; v += 0.25) { g += `<line x1="${m.l}" x2="${w - m.r}" y1="${Y(v)}" y2="${Y(v)}" class="ch-g"/>` + txt(m.l - 8, Y(v) + 4, proc(v, 0), 'ch-ax', 'end'); }
    for (const t of [1, 10, 100, 1000, 10000]) if (t <= nmax) g += `<line x1="${X(t)}" x2="${X(t)}" y1="${m.t}" y2="${h - m.b}" class="ch-g"/>` + txt(X(t), h - m.b + 16, nf(t), 'ch-ax', 'middle');
    g += txt(X(nmax), h - m.b + 16, nf(nmax), 'ch-ax', 'end');
    g += txt((m.l + w - m.r) / 2, h - 6, tr('najdroższe wiersze, od najdroższego (skala logarytmiczna)', 'most expensive lines, from the most expensive (log scale)'), 'ch-axt', 'middle');
    const pts = kr.map(([r, c]) => [X(r), Y(c)]);
    g += `<path class="ch-area" d="M${pts[0][0]} ${Y(0)}L${pts.map(p => p.join(' ')).join('L')}L${pts[pts.length - 1][0]} ${Y(0)}Z"/>`;
    g += `<path class="ch-line" d="M${pts.map(p => p.join(' ')).join('L')}"/>`;
    for (const [u, r] of [[0.5, K.progi['50']], [0.9, K.progi['90']]]) {
      const x = X(r), y = Y(u);
      g += `<circle cx="${x}" cy="${y}" r="4.5" fill="var(--s1)" stroke="var(--plot)" stroke-width="2"/>`;
      g += txt(x - 9, y - 9, `${ile(r, 'wiersz', 'wiersze', 'wierszy', 'line', 'lines')} → ${proc(u, 0)}`, 'ch-lab', 'end');
    }
    g += `<line class="ch-cross" x1="0" x2="0" y1="${m.t}" y2="${h - m.b}" visibility="hidden"/><circle class="ch-kr" r="4" fill="var(--s1)" visibility="hidden"/>`;
    g += `<rect class="ch-hit" x="${m.l}" y="${m.t}" width="${w - m.l - m.r}" height="${h - m.t - m.b}"/>`;
    host.innerHTML = svgEl(w, h, g, tr('Krzywa koncentracji czasu w wierszach', 'Concentration of time over lines'));
    const sv = host.querySelector('svg'), tip = podpowiedz(host), cr = sv.querySelector('.ch-cross'), kk = sv.querySelector('.ch-kr');
    const pokaz = ev => {
      const r = sv.getBoundingClientRect(), x = (ev.clientX - r.left) * w / r.width;
      const lv = Math.log10(1) + (Math.log10(nmax)) * (x - m.l) / (w - m.r - m.l), rv = Math.max(1, Math.min(nmax, Math.round(10 ** lv)));
      let j = kr.findIndex(p => p[0] >= rv); if (j < 0) j = kr.length - 1;
      const [ra, ca] = kr[j], px = X(ra), py = Y(ca);
      cr.setAttribute('x1', px); cr.setAttribute('x2', px); cr.setAttribute('visibility', 'visible');
      kk.setAttribute('cx', px); kk.setAttribute('cy', py); kk.setAttribute('visibility', 'visible');
      tip.pokaz(tr(`<b>${ile(ra, 'najdroższy wiersz', 'najdroższe wiersze', 'najdroższych wierszy')}</b> to ${proc(ca, 1)} czasu<small>${proc(ra / K.wierszeWszystkie, 2)} wszystkich wierszy wydania</small>`,
        `<b>The ${nf(ra)} most expensive lines</b> take ${proc(ca, 1)} of the time<small>${proc(ra / K.wierszeWszystkie, 2)} of all lines of the edition</small>`), px * r.width / w, py * r.height / h);
    };
    sv.addEventListener('pointermove', pokaz);
    sv.addEventListener('pointerleave', () => { cr.setAttribute('visibility', 'hidden'); kk.setAttribute('visibility', 'hidden'); tip.ukryj(); });
  };

  // rozkład czasu na wiersz: liczba wierszy i ich czas w koszach (dwa małe wykresy, każdy z jedną osią)
  WYK.kosze = host => {
    const ks = K.kosze, etyk = k => (k.do === null ? '≥' + msTxt(k.od) : k.od === 0 ? '<' + msTxt(k.do) : msTxt(k.od) + '–' + msTxt(k.do));
    const zakres = k => {   // dwa wiersze: liczby i jednostka
      const s = (k.do !== null ? k.do : k.od) > 100, f = v => (s ? nf(v / 1000, v < 1000 ? 1 : 0) : nf(v, 0));
      return [k.do === null ? '≥' + f(k.od) : k.od === 0 ? '<' + f(k.do) : f(k.od) + '–' + f(k.do), s ? 's' : 'ms'];
    };
    const panel = (tytul, wart, fmt, kol) => {
      const w = Math.max(260, (host.clientWidth - 24) / (host.clientWidth > 620 ? 2 : 1)), h = 240, m = { l: 10, r: 10, t: 26, b: 52 };
      const vmax = Math.max(...ks.map(wart)), bw = (w - m.l - m.r) / ks.length;
      let g = txt(m.l, 14, tytul, 'ch-axt');
      g += `<line x1="${m.l}" x2="${w - m.r}" y1="${h - m.b}" y2="${h - m.b}" class="ch-g"/>`;
      ks.forEach((k, i) => {
        const v = wart(k), bh = (h - m.t - m.b - 16) * v / vmax, x = m.l + i * bw + 5, y = h - m.b - bh;
        g += `<path d="M${x} ${h - m.b}V${y + 4}q0 -4 4 -4H${x + bw - 14}q4 0 4 4V${h - m.b}Z" fill="${kol}"><title>${esc(etyk(k))}: ${esc(fmt(k))}</title></path>`;
        g += txt(x + (bw - 10) / 2, y - 5, fmt(k), 'ch-lab2', 'middle');
        const [z1, z2] = zakres(k);
        g += txt(x + (bw - 10) / 2, h - m.b + 14, z1, 'ch-ax', 'middle') + txt(x + (bw - 10) / 2, h - m.b + 26, z2, 'ch-ax', 'middle');
      });
      g += txt((w) / 2, h - 4, tr('czas pracy przypisany do wiersza', 'work time attributed to the line'), 'ch-axt', 'middle');
      return `<div>${svgEl(w, h, g, tytul)}</div>`;
    };
    host.innerHTML = '<div class="ch-dwa">' + panel(tr('Ile wierszy', 'How many lines'), k => k.wiersze, k => nf(k.wiersze), 'var(--s1)')
      + panel(tr('Ile czasu razem', 'How much time in total'), k => k.ms, k => msTxt(k.ms), 'var(--s2)') + '</div>';
  };

  // taktyki: czas po najgłębszej taktyce
  WYK.taktyki = host => {
    const rows = K.taktyki.slice(0, 14).map(t => ({ n: t.n, ms: t.ms, kol: 'var(--s1)', kod: true }));
    const inne = K.taktyki.slice(14).reduce((a, t) => a + t.ms, 0) + K.taktykiInne.ms;
    rows.push({ n: tr('pozostałe taktyki', 'other tactics'), ms: inne, kol: 'var(--s1)', op: 0.55 });
    rows.push({ n: tr('poza taktykami', 'outside tactics'), ms: K.pozaTaktykami.ms, kol: 'var(--fg-3)' });
    rows.push({ n: tr('jądro', 'kernel'), ms: K.jadro.ms, kol: SEK.jad.kolor });
    const w = Math.max(300, host.clientWidth), lh = 24, m = { l: Math.min(150, w * 0.32), r: 110 }, h = rows.length * lh + 8;
    const vmax = Math.max(...rows.map(r => r.ms));
    let g = '';
    rows.forEach((r, i) => {
      const y = i * lh + 4, bw = Math.max(2, (w - m.l - m.r) * r.ms / vmax);
      g += txt(m.l - 8, y + 15, r.n, r.kod ? 'ch-lab d-mono' : 'ch-lab2', 'end', r.kod ? ' style="font-family:var(--f-code);font-weight:500"' : '');
      g += `<path d="M${m.l} ${y + 4}H${m.l + bw - 4}q4 0 4 4v6q0 4 -4 4H${m.l}Z" fill="${r.kol}"${r.op ? ` fill-opacity="${r.op}"` : ''}><title>${esc(r.n)}: ${esc(msTxt(r.ms))}</title></path>`;
      g += txt(m.l + bw + 7, y + 15, `${msTxt(r.ms)} · ${proc(r.ms / K.czasMs)}`, 'ch-ax');
    });
    host.innerHTML = svgEl(w, h, g, tr('Czas według taktyki', 'Time by tactic'));
  };

  // moduły: wiersze a czas
  WYK.moduly = host => {
    const L = K.modulyLista.filter(m => m[2] > 0 && m[3] > 0);
    const w = Math.max(300, host.clientWidth), h = Math.min(420, Math.max(260, w * 0.55)), m = { l: 52, r: 16, t: 14, b: 44 };
    const xs = L.map(r => r[3]), ys = L.map(r => r[2]);
    const X = osLog(Math.min(...xs) * 0.8, Math.max(...xs) * 1.2, m.l, w - m.r), Y0 = osLog(Math.min(...ys) * 0.8, Math.max(...ys) * 1.3, h - m.b, m.t);
    let g = '';
    for (const t of [10, 100, 1000]) g += `<line x1="${X(t)}" x2="${X(t)}" y1="${m.t}" y2="${h - m.b}" class="ch-g"/>` + txt(X(t), h - m.b + 16, nf(t), 'ch-ax', 'middle');
    for (const t of [10, 100, 1000, 1e4, 1e5]) { const y = Y0(t); if (y > m.t && y < h - m.b) g += `<line x1="${m.l}" x2="${w - m.r}" y1="${y}" y2="${y}" class="ch-g"/>` + txt(m.l - 6, y + 4, t < 1000 ? `${nf(t)}${US}ms` : `${nf(t / 1000)}${US}s`, 'ch-ax', 'end'); }
    g += txt((m.l + w - m.r) / 2, h - 6, tr('wiersze modułu (skala log.)', 'lines in the module (log scale)'), 'ch-axt', 'middle');
    g += txt(m.l, m.t - 2, tr('czas poleceń (log.)', 'command time (log)'), 'ch-axt');
    const kol = { Lib: 'var(--s1)', New: 'var(--s2)' };
    L.forEach((r, i) => { g += `<circle cx="${X(r[3]).toFixed(1)}" cy="${Y0(r[2]).toFixed(1)}" r="3.6" fill="${kol[r[1]] || 'var(--fg-3)'}" fill-opacity=".72" stroke="var(--plot)" stroke-width="1" data-i="${K.modulyLista.indexOf(r)}"/>`; });
    host.innerHTML = svgEl(w, h, g, tr('Moduły: wiersze i czas', 'Modules: lines and time'))
      + `<div class="ch-leg"><span><i style="background:var(--s1)"></i>Lib</span><span><i style="background:var(--s2)"></i>New</span><span>${tr('kliknięcie: moduł na mapie', 'click: the module on the map')}</span></div>`;
    const sv = host.querySelector('svg'), tip = podpowiedz(host);
    let nad = null;
    sv.addEventListener('pointermove', ev => {
      const r = sv.getBoundingClientRect(), x = (ev.clientX - r.left) * w / r.width, y = (ev.clientY - r.top) * h / r.height;
      let best = -1, bd = 14 * 14;
      L.forEach(q => { const dx = X(q[3]) - x, dy = Y0(q[2]) - y, d2 = dx * dx + dy * dy; if (d2 < bd) { bd = d2; best = K.modulyLista.indexOf(q); } });
      if (nad) nad.setAttribute('r', '3.6');
      if (best < 0) { tip.ukryj(); nad = null; sv.style.cursor = ''; return; }
      const q = K.modulyLista[best];
      nad = sv.querySelector(`circle[data-i="${best}"]`); if (nad) nad.setAttribute('r', '6');
      sv.style.cursor = 'pointer';
      tip.pokaz(`<b><code>${esc(q[0])}</code></b><small>${msTxt(q[2])} · ${ile(q[3], 'wiersz', 'wiersze', 'wierszy', 'line', 'lines')} · ${tr('import', 'imports')} ${msTxt(q[5])}</small>`, X(q[3]) * r.width / w, Y0(q[2]) * r.height / h);
      sv.dataset.nad = best;
    });
    sv.addEventListener('pointerleave', () => { tip.ukryj(); if (nad) nad.setAttribute('r', '3.6'); nad = null; delete sv.dataset.nad; });
    sv.addEventListener('click', () => { const i = sv.dataset.nad; if (i !== undefined && D.moduly[+i]) pokazWezel(D.moduly[+i].w, { moduly: [+i] }); });
  };

  // katalogi: czas
  WYK.katalogi = host => {
    const rows = K.katalogi.slice(0, 12);
    const w = Math.max(300, host.clientWidth), lh = 24, m = { l: Math.min(170, w * 0.36), r: 96 }, h = rows.length * lh + 8;
    const vmax = Math.max(...rows.map(r => r.ms));
    let g = '';
    rows.forEach((r, i) => {
      const y = i * lh + 4, bw = Math.max(2, (w - m.l - m.r) * r.ms / vmax), c = czesc(r.n) === 'New' ? 'var(--s2)' : 'var(--s1)';
      g += txt(m.l - 8, y + 15, r.n, 'ch-lab', 'end', ' style="font-family:var(--f-code);font-weight:500"');
      g += `<path d="M${m.l} ${y + 4}H${m.l + bw - 4}q4 0 4 4v6q0 4 -4 4H${m.l}Z" fill="${c}"><title>${esc(r.n)}: ${esc(msTxt(r.ms))}, ${r.moduly}</title></path>`;
      g += txt(m.l + bw + 7, y + 15, `${msTxt(r.ms)} · ${r.moduly} ${tr('mod.', 'mod.')}`, 'ch-ax');
    });
    host.innerHTML = svgEl(w, h, g, tr('Czas według katalogu', 'Time by directory'));
  };

  /* ══ tabele ══ */
  // klasa śladu słowami: sektor i nazwa klasy
  function klasaSlowami(k) {
    const s = SEK[(D.opisy.klasy[k] || {}).sektor || 'inne'] || SEK.inne;
    if (k === 'Kernel') return tr('jądro', 'the kernel');
    return `${esc(s.nazwa.toLowerCase())} <code>${esc(k)}</code>`;
  }
  RYS.najdrozsze = host => {
    const tot = K.najdrozsze[0].ms;
    host.innerHTML = '<div class="mr-przewin"><table class="mr-tab"><thead><tr><th>#</th><th>' + tr('czas', 'time') + '</th><th>' + tr('wiersz kodu (cytat z wydania)', 'line of code (quoted from the edition)') + '</th><th>' + tr('co tam robi Lean', 'what Lean does there') + '</th><th></th></tr></thead><tbody>'
      + K.najdrozsze.map((r, i) => {
        const m = D.moduly[r.mod], kod = r.tekst.trim(), kr = kod.length > 110 ? kod.slice(0, 108) + ' …' : kod;
        const pon = ponowne.has(r.mod + ':' + r.linia);
        const kl = klasaSlowami(r.klasa) + ` (${proc(r.klasaUdzial, 0)})`;
        const co = pon ? tr('polecenie sprawdzone bez profilera: tylko czas, bez śladu w środku', 'command checked without the profiler: time only, no trace inside')
          : r.taktyka && r.taktykaUdzial >= 0.5 ? tr(`taktyka <code>${esc(r.taktyka)}</code> (${proc(r.taktykaUdzial, 0)} czasu wiersza); najwięcej: ${kl}`, `tactic <code>${esc(r.taktyka)}</code> (${proc(r.taktykaUdzial, 0)} of the line’s time); mostly ${kl}`)
            : r.taktyka && r.taktykaUdzial >= 0.05 ? tr(`praca poza taktykami: najwięcej ${kl}; taktyka <code>${esc(r.taktyka)}</code> to ${proc(r.taktykaUdzial, 0)}`, `work outside tactics: mostly ${kl}; tactic <code>${esc(r.taktyka)}</code> takes ${proc(r.taktykaUdzial, 0)}`)
              : tr(`praca poza taktykami: najwięcej ${kl}`, `work outside tactics: mostly ${kl}`);
        return `<tr><td class="l">${i + 1}</td><td class="l">${msTxt(r.ms)}<span class="bar" style="width:${(100 * r.ms / tot).toFixed(1)}%"></span></td>`
          + `<td class="k" title="${esc(kod)}">${esc(kr)}<small><a href="${zrodlo(r.mod, r.linia)}" target="_blank" rel="noopener">${esc(m.n)}:${r.linia}</a>${r.dekl ? ' · ' + esc(r.dekl) : ''}</small></td>`
          + `<td>${co}</td><td><button type="button" class="mr-pokaz" data-mod="${r.mod}" data-lin="${r.linia}">${tr('pokaż', 'show')}</button></td></tr>`;
      }).join('') + '</tbody></table></div>';
    host.addEventListener('click', e => { const b = e.target.closest('.mr-pokaz'); if (b) pokazWezel(wezelWiersza(+b.dataset.mod, +b.dataset.lin)); });
  };
  RYS.deklaracje = host => {
    const tot = K.deklTop[0].ms;
    host.innerHTML = '<div class="mr-przewin"><table class="mr-tab"><thead><tr><th>#</th><th>' + tr('czas', 'time') + '</th><th>' + tr('deklaracja', 'declaration') + '</th><th>' + tr('wiersze', 'lines') + '</th><th></th></tr></thead><tbody>'
      + K.deklTop.slice(0, 12).map((d, i) => {
        const p = polDekl(d), pon = p >= 0 && ponowne.has(d.mod + ':' + D.polecenia[p].lin);
        return `<tr><td class="l">${i + 1}</td><td class="l">${msTxt(d.ms)}<span class="bar" style="width:${(100 * d.ms / tot).toFixed(1)}%"></span></td>`
          + `<td class="k">${esc(d.n)}<small>${esc(d.rodzaj)} · ${esc(D.moduly[d.mod].n)}${pon ? ' · ' + tr('bez śladu w środku', 'no trace inside') : ''}</small></td>`
          + `<td class="l"><a href="${zrodlo(d.mod, d.l0, d.l1)}" target="_blank" rel="noopener">${d.l0}–${d.l1}</a></td>`
          + `<td>${p >= 0 ? `<button type="button" class="mr-pokaz" data-p="${p}">${tr('pokaż', 'show')}</button>` : ''}</td></tr>`;
      }).join('') + '</tbody></table></div>';
    host.addEventListener('click', e => { const b = e.target.closest('.mr-pokaz'); if (b) { const p = +b.dataset.p; pokazWezel(D.polecenia[p].w, { polecenia: [p] }); } });
  };

  // anatomia: prawdziwy krok z danych
  RYS.anatomia = host => {
    const krotki = (i) => { const x = jedenWiersz(D.teksty[W[i][10]]); return klasaW(i) === 'Meta.isDefEq' && x.includes('=?=') && x.length <= 120 && !x.includes('…'); };
    let i = -1;
    for (const wDekl of [true, false]) {   // najpierw w najdroższej deklaracji, potem w całym wydaniu
      if (i >= 0) break;
      W.forEach((r, q) => { if ((!wDekl || r[11] === polDk) && D.teksty[r[10]] && krotki(q) && (i < 0 || rozm(q) > rozm(i))) i = q; });
    }
    if (i < 0) i = krokDk;
    const polA = W[i][11], dklA = polA >= 0 ? (D.polecenia[polA].nazwa || '') : '';
    const k = klasaW(i), s = SEK[(D.opisy.klasy[k] || {}).sektor || 'inne'] || SEK.inne, op = OPI.klasy[k] || {};
    const t0 = jedenWiersz(D.teksty[W[i][10]]), t = t0.length > 160 ? t0.slice(0, 158) + ' …' : t0;
    const wyn = W[i][4] === 1 ? '✅️' : W[i][4] === 2 ? '❌️' : '';
    const m = D.moduly[W[i][13]];
    host.querySelectorAll('[data-an]').forEach(e => {
      const v = { klasa: `[${k}]`, tekst: t.replace(/^\s*(✅️|❌️|💥️)\s*/, ''), wynik: wyn, sektor: s.nazwa, ludzku: op.ludzku || '', koszt: `${nf(rozm(i))} ${tr('przydz.', 'alloc.')} · ${msTxt(W[i][8] - W[i][7])}`,
        modul: m ? m.n : '', kolor: s.kolor, dekl: dklA || dkl.n, dzielnica: krotko(D.moduly[modMax].n), dzielnicaUdzial: `${proc(rozm(D.moduly[modMax].w) / S)} ${tr('pracy', 'of the work')}`,
        poziom: `${tr('poziom', 'level')} ${mediana !== null ? nf(mediana) : '—'} · ${tr('krok poniżej progu tekstu', 'step below the text threshold')}` }[e.dataset.an];
      if (e.dataset.an === 'kolor') e.style.setProperty('--c', v); else e.textContent = v;
    });
    const por = host.querySelector('[data-an-porzucona]');   // zdanie o porzuconej próbie, tylko gdy porównanie zawiodło
    if (por) { por.hidden = W[i][4] !== 2; por.textContent = tr(`Porównanie zawiodło (❌️) po ${msTxt(W[i][8] - W[i][7])}: ta praca to porzucona próba, a elaborator poszedł dalej bez niej.`,
      `The comparison failed (❌️) after ${msTxt(W[i][8] - W[i][7])}: this work is an abandoned attempt, and the elaborator went on without it.`); }
    const b = host.querySelector('.mr-pokaz'); if (b) b.addEventListener('click', () => pokazWezel(i, polA >= 0 ? { polecenia: [polA] } : null));
  };

  /* ── cytaty poleceń zadania i opcji budowy (z plików skryptów i lakefile.toml, przez dane kosztu) ── */
  document.querySelectorAll('[data-kod]').forEach(e => {
    const par = [`PAR=${Z0.naraz} ${tr('w zadaniu głównym', 'in the main job')}`].concat(Z1 ? [`PAR=${Z1.naraz} LISTA=${Z1.lista} ${tr('w drugim', 'in the second')}`] : []).join('; ');
    if (e.dataset.kod === 'polecenia') e.textContent = [`# miasto-rh.sbatch: ${tr('środowisko i moduły równolegle', 'environment, then the modules in parallel')}`, K.polecenieEnv,
      `# ${par}`, K.polecenieXargs,
      `# miasto-rh-modul.sh: ${tr('jeden moduł', 'one module')}`, K.polecenieLean].join('\n');
    if (e.dataset.kod === 'lake') e.textContent = ['# lakefile.toml (grh-compact)', K.lakeArgs, '[leanOptions]', ...K.lakeOpcje].join('\n');
  });

  /* ── rysowanie i odświeżanie przy zmianie szerokości ── */
  const narysowane = new Map();
  function rysujWszystko() {
    document.querySelectorAll('[data-rys]').forEach(host => {
      const f = RYS[host.dataset.rys] || WYK[host.dataset.rys];
      if (!f) { console.warn('miasto-rh-strona: unknown figure', host.dataset.rys); return; }
      const w = host.clientWidth;
      if (narysowane.get(host) === w && !WYK[host.dataset.rys]) return;
      if (narysowane.has(host) && !WYK[host.dataset.rys]) return;
      narysowane.set(host, w);
      try { f(host); } catch (e) { console.error('miasto-rh-strona:', host.dataset.rys, e); }
    });
  }
  rysujWszystko();
  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { document.querySelectorAll('[data-rys]').forEach(host => { if (WYK[host.dataset.rys] && narysowane.get(host) !== host.clientWidth) { narysowane.set(host, host.clientWidth); WYK[host.dataset.rys](host); } }); }, 160); });

  /* ══ przewodnik: tryb skupienia ══ */
  const T = () => M().stan().T;
  const fit = (m, ms = 900) => m.lec(N / 2, N / 2, 1, ms);
  const KR = [
    { cel: '#mr-hero', k: tr('Witaj', 'Welcome'), t: tr('Miasto dowodu', 'The city of a proof'),
      p: tr(`Każdy piksel mapy poniżej to kawałek pracy, jaką wykonał Lean, sprawdzając wydanie grh-compact: skondensowaną wersję ogłoszonego dowodu hipotezy Riemanna w Leanie. Ten przewodnik w ${'{n}'} krokach pokazuje, jak ją czytać. Strzałki ← → albo przyciski; Esc kończy.`,
        `Every pixel of the map below is a small piece of the work Lean did while checking grh-compact, the condensed Lean edition of the announced proof of the Riemann hypothesis. This tour shows how to read it in ${'{n}'} steps. Use ← → or the buttons; Esc ends the tour.`) },
    { cel: '#mr-status', k: tr('Najpierw status', 'Status first'), t: tr('Ogłoszony, sprawdzony, niezrecenzowany', 'Announced, machine-checked, not refereed'),
      p: tr('Dowód jest ogłoszony i sprawdzony przez maszyny, ale nie przeszedł recenzji. Mapa pokazuje pracę sprawdzania, a nie treść matematyczną ani ocenę dowodu.', 'The proof is announced and checked by machines, but it has not been refereed. The map shows the work of checking, not the mathematics and not a verdict on the proof.') },
    { cel: '#md-mapa', k: tr('Całość', 'The whole'), t: tr('Kwadrat to cała praca', 'The square is all the work'),
      p: tr(`Lean liczy pracę w przydziałach pamięci (to jego „heartbeats”). Sprawdzenie wydania to ${WART.czas1} pracy jednego rdzenia nad poleceniami. Kwadrat ma ${WART.komorkiTxt}; jedna komórka to średnio ${WART.komorkaTxt}, około ${WART.komorkaMs}.`,
        `Lean counts work in memory allocations (its “heartbeats”). Checking the edition took ${WART.czas1} of one core’s work on the commands. The square has ${nf(NN)} cells; one cell is on average ${WART.komorka} allocations, about ${WART.komorkaMs}.`),
      mapa: m => { m.ustaw({ tryb: 'sektory', tau: T() }); m.fokus(null); fit(m); } },
    { cel: '#md-mapa', k: tr('Układ', 'Layout'), t: tr('Kolejność pracy na krzywej Hilberta', 'Work in order, along a Hilbert curve'), fig: 'hilbert',
      p: tr('Praca stoi w kolejności, w jakiej się odbyła, wzdłuż krzywej Hilberta, która wypełnia kwadrat. Sąsiednie chwile pracy to sąsiednie komórki, więc każdy kawałek pracy staje się zwartą plamą.', 'Work is laid out in the order it happened, along a Hilbert curve that fills the square. Neighbouring moments of work are neighbouring cells, so every piece of work becomes a compact patch.'),
      mapa: m => { m.fokus(null); fit(m); } },
    { cel: '#md-mapa', k: tr('Dzielnice', 'Districts'), t: tr('Dzielnica to moduł', 'A district is a module'),
      p: tr(`Moduł to jeden plik wydania. Podświetlony, <code>${esc(D.moduly[modMax].n)}</code>, kosztował najwięcej: ${proc(rozm(D.moduly[modMax].w) / S)} całej pracy. Moduły stoją w kolejności importów: każdy po wszystkich, które importuje.`,
        `A module is one file of the edition. The highlighted one, <code>${esc(D.moduly[modMax].n)}</code>, cost the most: ${proc(rozm(D.moduly[modMax].w) / S)} of all the work. Modules stand in import order: each comes after everything it imports.`),
      mapa: m => { m.fokus({ moduly: [modMax] }); m.lecDoWezla(D.moduly[modMax].w); } },
    { cel: '#md-mapa', k: tr('Części', 'Parts'), t: tr('Lib i New', 'Lib and New'),
      p: tr(`Wydanie ma dwie duże części. Lib (${ile((K.czesci.find(c => c.n === 'Lib') || {}).moduly || 0, 'moduł', 'moduły', 'modułów')}) zbiera klasyczną matematykę, której dowód używa. New (${ile((K.czesci.find(c => c.n === 'New') || {}).moduly || 0, 'moduł', 'moduły', 'modułów')}, podświetlone) to nowy argument; to ${WART.newProc} czasu. Statements i Main, po jednym module, zapisują tezy i składają wynik.`,
        `The edition has two large parts. Lib (${WART.modulyLib} modules) collects the classical mathematics the proof uses. New (${WART.modulyNew} modules, highlighted) is the new argument; it takes ${WART.newProc} of the time. Statements and Main, one module each, state the theorems and assemble the result.`),
      mapa: m => { m.fokus({ moduly: modNowe }); fit(m); } },
    { cel: '#md-mapa', k: tr('Kwartały', 'Blocks'), t: tr('Kwartał to polecenie', 'A block is a command'),
      p: tr(`W dzielnicy kwartał to jedno polecenie pliku, zwykle jedna deklaracja: definicja albo twierdzenie z dowodem. Podświetlone: <code>${esc(dkl.n)}</code>, jedna z najdroższych deklaracji wydania, ${msTxt(dkl.ms)}.`,
        `Inside a district, a block is one command of the file, usually one declaration: a definition, or a theorem with its proof. Highlighted: <code>${esc(dkl.n)}</code>, one of the most expensive declarations of the edition, ${msTxt(dkl.ms)}.`),
      mapa: m => { if (polDk >= 0) { m.fokus({ polecenia: [polDk] }); m.lecDoWezla(D.polecenia[polDk].w); } } },
    { cel: '#md-mapa', k: tr('Budynki', 'Buildings'), t: tr('Budynek to krok', 'A building is a step'), fig: 'karta',
      p: tr('Bliżej kwartały dzielą się na budynki: kroki Leana, czyli taktyki, wyrażenia i praca, którą wywołują. Na kartach stoi zapis Leana, np. <code>[Meta.isDefEq] ✅️ a =?= b</code>: sprawdzenie, czy dwa wyrażenia są równe, i jego wynik.',
        'Closer up, blocks split into buildings: Lean’s steps, that is tactics, expressions and the work they trigger. The cards show Lean’s own trace, e.g. <code>[Meta.isDefEq] ✅️ a =?= b</code>: a check whether two expressions are equal, and its result.'),
      mapa: m => { if (polDk >= 0) m.fokus({ polecenia: [polDk] }); m.ustaw({ wezel: krokDk }); m.lecDoWezla(krokDk); } },
    { cel: '.md-bok', k: tr('Inspektor', 'Inspector'), t: tr('Kliknij, a Lean wyjaśni krok', 'Click, and the step is explained'),
      p: tr('Kliknięcie w mapę otwiera krok w inspektorze. Zakładka „Lean” pokazuje ślad, klasę pracy, funkcję w źródłach Leana i koszt; „Po ludzku” mówi to samo dla niespecjalistów.', 'A click on the map opens the step in the inspector. The “Lean” tab shows the trace, the class of work, the function in Lean’s source and the cost; “In plain words” says the same for non-specialists.'),
      mapa: m => { m.ustaw({ wezel: krokDk, zakladka: 'lean' }); } },
    { cel: '#md-mapa', k: tr('Kolory', 'Colours'), t: tr('Dopasowanie: największy sektor', 'Matching: the largest sector'),
      p: tr(`Kolor to sektor pracy. Niebieskie <b>dopasowanie</b>: czy dwa wyrażenia są tym samym po rachunku, wypełnianie dziur, szukanie instancji klas; to ${WART.dopProc} pracy. Pomarańczowa <b>budowa</b>, czyli taktyki i wyrażenia zamieniane w term dowodu, to ${WART.budProc}.`,
        `Colour is the sector of the work. Blue <b>matching</b>: are two expressions the same up to computation, filling holes, finding type class instances; it is ${WART.dopProc} of the work. Orange <b>building</b>, tactics and expressions turned into a proof term, is ${WART.budProc}.`),
      mapa: m => { m.ustaw({ tryb: 'sektory' }); m.fokus({ sektor: 'dop' }); fit(m); } },
    { cel: '#md-mapa', k: tr('Jądro', 'Kernel'), t: tr('Niezależna kontrola', 'The independent check'),
      p: tr(`Morski kolor to jądro: osobny program, który sprawdza każdy gotowy term dowodu od zera i nie ufa niczemu innemu. Tylko jego werdykt się liczy, a kosztuje ${WART.jadProc} pracy.`, `Teal is the kernel: a separate checker that re-checks every finished proof term from scratch and trusts nothing else. Only its verdict counts, and it costs ${WART.jadProc} of the work.`),
      mapa: m => { m.fokus({ sektor: 'jad' }); } },
    { cel: '#md-mapa', k: tr('Wynik', 'Result'), t: tr('Porzucone próby', 'Abandoned attempts'),
      p: tr(`W trybie Wynik czerwień to praca w porzuconych próbach: porównanie, które się nie udało, gałąź wyszukiwania, która prowadziła donikąd. Lean próbuje, cofa się i próbuje znowu; takie próby to ${WART.porzuconeProc} całej pracy.`, `In Result mode, red is work inside abandoned attempts: a comparison that failed, a search branch that led nowhere. Lean tries, backtracks and tries again; such attempts are ${WART.porzuconeProc} of all the work.`),
      mapa: m => { m.ustaw({ tryb: 'wynik' }); m.fokus({ wynik: 1 }); } },
    { cel: '#md-mapa', k: tr('Kreskowanie', 'Hatching'), t: tr('Polecenia bez śladu w środku', 'Commands without a trace inside'),
      p: tr(`Kreskowane ${pl3(K.ponownie.length, 'jest', 'są', 'jest')} ${ile(K.ponownie.length, 'polecenie', 'polecenia', 'poleceń')}, które Lean sprawdził drugi raz bez profilera: przydziały profilera przepchnęły wyszukiwanie przez limit Leana. Ich czas i przydziały są zmierzone, ale nie wiadomo, co działo się w środku.`, `Hatched are ${WART.ponownie} commands that Lean checked a second time without the profiler, because the profiler’s own allocations pushed a search over Lean’s limit. Their time and allocations are measured, but what happened inside is unknown.`),
      mapa: m => { m.ustaw({ tryb: 'sektory' }); m.fokus(polKreski >= 0 ? { polecenia: [polKreski] } : null); if (polKreski >= 0) m.lecDoWezla(D.polecenia[polKreski].w); } },
    { cel: '#md-mapa', k: tr('Głębokość', 'Depth'), t: tr('Jak głęboko sięga praca', 'How deep the work goes'),
      p: tr(`Tryb Głębokość koloruje komórkę według tego, jak głęboko zagnieżdżony jest krok: od poleceń na wierzchu do wywołań ${D.szczegol ? ile(D.szczegol.maxGl, 'poziom', 'poziomy', 'poziomów') : '—'} w głąb. Połowa pracy dzieje się na głębokości do ${WART.glMediana}.`, `Depth mode colours each cell by how deeply its step is nested: from commands at the top down to calls ${WART.glMax} levels deep. Half of the work happens at depth ${WART.glMediana} or less.`),
      mapa: m => { m.ustaw({ tryb: 'glebokosc' }); m.fokus(null); fit(m); } },
    { cel: '#md-os', k: tr('Czas', 'Time'), t: tr('Oś czasu odtwarza sprawdzanie', 'The time axis replays the check'),
      p: tr('Oś czasu odtwarza sprawdzanie tak, jakby jeden rdzeń robił wszystko, moduł po module. Krzywe pokazują, ile modułów i deklaracji jest już sprawdzonych. Przeciągnij, żeby przewinąć; „Buduj” odtwarza.', 'The time axis replays the check as if one core did everything, module after module. Its curves show how many modules and declarations are done. Drag to scrub; “Build” plays it.'),
      mapa: m => { m.ustaw({ tryb: 'sektory', tau: 0.42 * T() }); m.fokus(null); fit(m, 300); } },
    { cel: '.md-kod', k: tr('Panel modułu', 'Module panel'), t: tr('Deklaracje i ich koszt', 'Declarations and their cost'),
      p: tr('Pod mapą: deklaracje bieżącego modułu z kosztem i linkiem do pliku źródłowego na GitHubie przy przypiętym commicie. Kliknięcie wiersza pokazuje deklarację na mapie; Shift z kliknięciem ją przypina.', 'Below the map: the declarations of the current module with their cost, and a link to the source file on GitHub at the pinned commit. Click a row to find the declaration on the map; Shift-click pins it.'),
      mapa: m => { m.ustaw({ tau: T() }); if (polDk >= 0) m.ustaw({ wezel: D.polecenia[polDk].w }); } },
    { cel: '.md-leg', k: tr('Legenda', 'Legend'), t: tr('Kolory i ich udziały', 'Colours and their shares'),
      p: tr('Legenda objaśnia kolory bieżącego trybu i ich udziały w pracy. Najechanie na wiersz izoluje go na mapie; kliknięcie zostawia izolację.', 'The legend explains the colours of the current mode and their shares of the work. Hover a row to isolate it on the map; click to keep it.'),
      mapa: m => { m.ustaw({ tryb: 'sektory' }); m.fokus(null); fit(m); } },
    { cel: '#koszt', k: tr('Koszt', 'Cost'), t: tr('Ile to trwało i na czym', 'How long, and on what machine'),
      p: tr(`${WART.czas1} pracy jednego rdzenia nad poleceniami i ${WART.importy} wczytywania importów. Zapis biegł na jednym węźle klastra obliczeniowego (${WART.gniazda} × ${esc(K.cpu.model)}, ${WART.rdzenieTxt}) przez ${WART.sciana}, po ${WART.narazMod} naraz.`,
        `${WART.czas1} of one core’s work on the commands, plus ${WART.importy} loading imports. The recording ran on one node of a computing cluster (${WART.gniazda} × ${esc(K.cpu.model)}, ${WART.rdzenie} cores) in ${WART.sciana}, ${WART.naraz} modules at a time.`) },
    { cel: '#mr-najdrozsze', k: tr('Wiersz po wierszu', 'Line by line'), t: tr('Gdzie idzie czas', 'Where the time goes'),
      p: tr(`Połowa czasu przypada na ${WART.w50} z ${WART.wierszeWszystkie} wierszy. Tabela wymienia najdroższe wiersze; „pokaż” przenosi mapę na miejsce.`, `Half of the time goes to ${WART.w50} of the ${WART.wierszeWszystkie} lines. The table lists the most expensive lines; “show” flies the map there.`) },
    { cel: '#md', k: tr('Dalej samodzielnie', 'On your own'), t: tr('Zwiedzaj', 'Explore'),
      p: tr('Kółko albo + i − przybliżają, przeciąganie przesuwa, kliknięcie objaśnia krok, Shift z przeciąganiem pyta o obszar. Przewodnik można uruchomić od nowa w każdej chwili.', 'Wheel or + and − zoom, dragging pans, a click explains a step, Shift-drag asks about an area. You can restart the tour at any time.'),
      mapa: m => { m.fokus(null); m.ustaw({ tryb: 'sektory', tau: T() }); fit(m); } },
  ];
  const nKr = KR.length;
  KR[0].p = KR[0].p.replace('{n}', nKr);

  let akt = -1, startBtn = null;
  const spot = document.createElement('div'); spot.className = 'tr-spot'; spot.hidden = true;
  const card = document.createElement('div'); card.className = 'tr-card'; card.hidden = true;
  card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'false'); card.setAttribute('aria-labelledby', 'tr-tytul');
  document.body.append(spot, card);
  const cur = { x: 0, y: 0, w: 0, h: 0, cx: 0, cy: 0, init: false };

  function celEl(k) { return document.querySelector(k.cel); }
  function tourRender() {
    const k = KR[akt];
    card.innerHTML = `<button type="button" class="tr-x" aria-label="${tr('Zamknij przewodnik', 'Close the tour')}">×</button>`
      + `<span class="tr-k">${akt + 1} / ${nKr} · ${esc(k.k)}</span><h3 id="tr-tytul">${esc(k.t)}</h3>`
      + (k.fig ? `<div class="tr-fig" data-tfig="${k.fig}"></div>` : '') + `<p>${k.p}</p>`
      + `<div class="tr-nav"><div class="tr-dots" aria-hidden="true">${KR.map((_, i) => `<i class="${i === akt ? 'on' : i < akt ? 'past' : ''}"></i>`).join('')}</div><span class="sp"></span>`
      + `<button type="button" data-tr="-1"${akt === 0 ? ' disabled' : ''}>${tr('← Wstecz', '← Back')}</button>`
      + `<button type="button" class="go" data-tr="1">${akt === nKr - 1 ? tr('Koniec', 'Finish') : tr('Dalej →', 'Next →')}</button></div>`;
    const f = card.querySelector('[data-tfig]');
    if (f && f.dataset.tfig === 'hilbert') RYS.hilbert(f, true);
    if (f && f.dataset.tfig === 'karta') {
      const i = krokDk, kl = klasaW(i), s = SEK[(D.opisy.klasy[kl] || {}).sektor || 'inne'] || SEK.inne;
      const x = jedenWiersz(D.teksty[W[i][10]]);
      f.innerHTML = `<div class="an-card" style="--c:${s.kolor}"><div class="h">[${esc(kl)}] ${esc(x.length > 150 ? x.slice(0, 148) + ' …' : x)}</div><div class="o">${esc(s.nazwa)}</div><div class="m">${nf(rozm(i))} ${tr('przydz.', 'alloc.')} · ${msTxt(W[i][8] - W[i][7])}</div></div>`;
    }
  }
  function tourIdz(i) {
    if (i < 0 || i >= nKr) { tourKoniec(); return; }
    akt = i;
    const k = KR[akt], el = celEl(k);
    if (k.mapa && M()) { try { k.mapa(M()); } catch (e) { console.error('tour step', akt, e); } }
    if (el) el.scrollIntoView({ behavior: RUCH ? 'smooth' : 'auto', block: el.getBoundingClientRect().height > innerHeight * 0.8 ? 'start' : 'center' });
    tourRender();
    const nb = card.querySelector('[data-tr="1"]'); if (nb) nb.focus({ preventScroll: true });
  }
  function tourStart(e) {
    const juz = akt >= 0;
    if (e && e.currentTarget) startBtn = e.currentTarget;
    spot.hidden = false; card.hidden = false;
    if (!juz) { cur.init = false; document.addEventListener('keydown', klawisz, true); }
    tourIdz(0);
    if (!juz) requestAnimationFrame(petla);
  }
  function tourKoniec() {
    if (akt < 0) return;
    akt = -1; spot.hidden = true; card.hidden = true;
    document.removeEventListener('keydown', klawisz, true);
    const m = M(); if (m) { m.fokus(null); m.ustaw({ tryb: 'sektory' }); }
    if (startBtn) startBtn.focus({ preventScroll: true });
  }
  function klawisz(e) {
    if (akt < 0) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); e.stopPropagation(); tourIdz(akt + 1); }
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); e.stopPropagation(); if (akt > 0) tourIdz(akt - 1); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); tourKoniec(); }
  }
  card.addEventListener('click', e => {
    if (e.target.closest('.tr-x')) { tourKoniec(); return; }
    const b = e.target.closest('[data-tr]'); if (b) tourIdz(akt + (+b.dataset.tr));
  });
  function petla() {
    if (akt < 0) return;
    const el = celEl(KR[akt]);
    if (el) {
      const r = el.getBoundingClientRect(), vw = innerWidth, vh = innerHeight, pad = 8;
      const x = Math.max(4, r.left - pad), y = Math.max(4, r.top - pad), x2 = Math.min(vw - 4, r.right + pad), y2 = Math.min(vh - 4, r.bottom + pad);
      const tw = Math.max(0, x2 - x), th = Math.max(0, y2 - y);
      const cw = card.offsetWidth, ch = card.offsetHeight, g = 16;
      let cx, cy;
      if (vw < 640) { cx = 12; cy = vh - ch - 12; }
      else if (vw - x2 >= cw + g * 2) { cx = x2 + g; cy = y + th / 2 - ch / 2; }
      else if (x >= cw + g * 2) { cx = x - cw - g; cy = y + th / 2 - ch / 2; }
      else if (vh - y2 >= ch + g * 2) { cx = x + tw / 2 - cw / 2; cy = y2 + g; }
      else if (y >= ch + g * 2) { cx = x + tw / 2 - cw / 2; cy = y - ch - g; }
      else { cx = x2 - cw - g; cy = y2 - ch - g; }   // w środku celu, w prawym dolnym rogu: tam układ ma najmniej tekstu
      cx = Math.max(10, Math.min(vw - cw - 10, cx)); cy = Math.max(10, Math.min(vh - ch - 10, cy));
      const a = !cur.init || !RUCH ? 1 : 0.24;
      cur.x += (x - cur.x) * a; cur.y += (y - cur.y) * a; cur.w += (tw - cur.w) * a; cur.h += (th - cur.h) * a;
      cur.cx += (cx - cur.cx) * a; cur.cy += (cy - cur.cy) * a; cur.init = true;
      spot.style.left = cur.x + 'px'; spot.style.top = cur.y + 'px'; spot.style.width = cur.w + 'px'; spot.style.height = cur.h + 'px';
      card.style.left = cur.cx + 'px'; card.style.top = cur.cy + 'px';
    }
    requestAnimationFrame(petla);
  }
  document.querySelectorAll('[data-przewodnik]').forEach(b => b.addEventListener('click', tourStart));
  if (new URLSearchParams(location.search).get('przewodnik') === '1' || new URLSearchParams(location.search).get('tour') === '1') setTimeout(() => tourStart(), 400);
  window.MIASTO_PRZEWODNIK = { start: tourStart, idz: i => (akt < 0 ? (tourStart(), tourIdz(i)) : tourIdz(i)), koniec: tourKoniec, kroki: nKr, akt: () => akt };
})();
