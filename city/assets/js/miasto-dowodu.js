/* Miasto dowodu — makieta do wykładu „Jak udowodniono hipotezę Riemanna?” (site/aplety/miasto-dowodu.html).

   Dane: window.LEAN_MIASTO (scripts/lean_miasto.py): dwa przebiegi profilera Leana na lean/miasto/Euklides.lean,
   połączone węzeł po węźle; w[i] = [rodzic, głębokość, klasa, rodzaj składni, wynik, a0, a1, t0, t1, krok, tekst,
   polecenie, interpolowany]; a0..a1 to przedział w przestrzeni przydziałów (kolejność pracy), t0..t1 w ms.

   Mapa: przestrzeń przydziałów ułożona wzdłuż krzywej Hilberta rzędu 10 (1024 × 1024 komórek). Komórka należy do
   najgłębszego węzła, który ją przydzielił (OWN). Czas zbudowania komórki daje monotoniczne odwzorowanie adres → czas
   złożone z granic wszystkich węzłów (BA, BT). Przybliżenie: piksele → budynki i ulice (granice między właścicielami)
   → karty z zapisem Leana w największych kwadratach własnych komórek węzła (bloki krzywej Hilberta).          */
(function () {
  'use strict';
  const D = window.LEAN_MIASTO;
  const EN = /^en/i.test(document.documentElement.lang || '');
  const tr = (pl, en) => (EN ? en : pl);
  const root = document.getElementById('md');
  if (!D || !root || !window.AP) return;

  /* ───────────────────────── narzędzia ───────────────────────── */
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const NSP = ' ';
  const PS = EN ? '' : NSP, US = EN ? ' ' : NSP;   // przed % i między liczbą a jednostką
  const MIES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const nf = (x, d = 0) => {
    if (!EN) return AP.fmt(x, d);
    if (typeof x !== 'number' || !isFinite(x)) return '—';
    let t = x.toFixed(d);
    if (/^-0(\.0*)?$/.test(t)) t = t.slice(1);
    const neg = t[0] === '-';
    if (neg) t = t.slice(1);
    let [i, f] = t.split('.');
    if (i.length >= 4) i = i.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + i + (f ? '.' + f : '');
  };
  const proc = x => { const v = 100 * x; if (v <= 0) return '0' + PS + '%'; if (v < 0.0005) return '<' + PS + nf(0.001, 3) + PS + '%'; return (v >= 9.95 ? nf(v, 0) : v >= 0.995 ? nf(v, 1) : v >= 0.0995 ? nf(v, 2) : nf(v, 3)) + PS + '%'; };
  const czas = x => (x <= 0 ? '0' + US + 'ms'
    : x >= 3.6e6 ? nf(x / 3.6e6, x >= 3.6e7 ? 0 : 1) + US + 'h'
    : x >= 6e4 ? nf(x / 6e4, x >= 6e5 ? 0 : 1) + US + 'min'
    : x >= 1e4 ? nf(x / 1e3, x >= 1e5 ? 0 : 1) + US + 's'
    : x >= 1 ? (x >= 10 ? nf(x, 1) : nf(x, 2)) + US + 'ms' : (x * 1000 >= 10 ? nf(x * 1000, 0) : nf(x * 1000, 1)) + US + 'µs');
  const pierwsza = s => { const w = String(s).split('\n'), t = w[0], dalej = w.length > 1 && w.slice(1).some(x => x.trim());
    return (t.length > 96 ? t.slice(0, 95) + '…' : t) + (dalej ? ' ⋯' : ''); };
  const pl = (n, a, b, c) => { const d = n % 10, s = n % 100; return n === 1 ? a : d >= 2 && d <= 4 && (s < 12 || s > 14) ? b : c; };
  const pn = (n, a, b) => (n === 1 ? a : b);   // angielska liczba mnoga
  const URLP = new URLSearchParams(location.search);
  const RUCH = !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ───────────────────────── dane węzłów ───────────────────────── */
  const S = D.przydzialy, T = D.czasMs;
  const WIELKI = !!D.moduly;              // cały dowód (wiele modułów) zamiast jednego pliku
  const MODY = D.moduly || [];
  const KLN = D.klasy, TGN = D.tagi, TXT = D.teksty, OP = EN && D.opisy_en ? D.opisy_en : D.opisy, KROKI = D.kroki;
  const KL_EN = { 'moduł': 'module', 'polecenie': 'command', 'przerwa': 'gap' };
  const KLP = k => (EN ? KL_EN[k] || k : k);   // nazwa klasy do wyświetlenia (klucze danych zostają)
  const SEK = OP.sektory, SEK_IDX = Object.fromEntries(SEK.map((s, i) => [s.k, i]));
  const NW = D.w.length;
  const PAR = new Int32Array(NW), GL = new Uint8Array(NW), KL = new Uint16Array(NW), TG = new Uint16Array(NW), WY = new Uint8Array(NW);
  const A0 = new Float64Array(NW), A1 = new Float64Array(NW), T0 = new Float64Array(NW), T1 = new Float64Array(NW);
  const KR = new Int32Array(NW), TX = new Int32Array(NW), PO = new Int32Array(NW), IP = new Uint8Array(NW);
  D.w.forEach((r, i) => {
    PAR[i] = r[0]; GL[i] = r[1]; KL[i] = r[2]; TG[i] = r[3]; WY[i] = r[4]; A0[i] = r[5]; A1[i] = r[6];
    T0[i] = r[7]; T1[i] = r[8]; KR[i] = r[9]; TX[i] = r[10]; PO[i] = r[11]; IP[i] = r[12];
  });
  const MO = new Int32Array(NW).fill(-1);
  if (WIELKI) D.w.forEach((r, i) => { MO[i] = r[13]; });
  const KIDS = Array.from({ length: NW }, () => []);
  for (let i = 0; i < NW; i++) if (PAR[i] >= 0) KIDS[PAR[i]].push(i);
  const ORDER = new Int32Array(NW), POS = new Int32Array(NW), SUBEND = new Int32Array(NW);
  {
    let n = 0; const st = [];
    for (let i = NW - 1; i >= 0; i--) if (PAR[i] < 0) st.push(i);
    while (st.length) { const i = st.pop(); POS[i] = n; ORDER[n++] = i; const ks = KIDS[i]; for (let j = ks.length - 1; j >= 0; j--) st.push(ks[j]); }
    const size = new Int32Array(NW).fill(1);
    for (let p = NW - 1; p >= 0; p--) { const i = ORDER[p]; if (PAR[i] >= 0) size[PAR[i]] += size[i]; }
    for (let i = 0; i < NW; i++) SUBEND[i] = POS[i] + size[i];
  }
  const SELF = new Float64Array(NW);
  for (let i = 0; i < NW; i++) { let s = A1[i] - A0[i]; for (const k of KIDS[i]) s -= A1[k] - A0[k]; SELF[i] = Math.max(0, s); }
  const KL_SEK = KLN.map(k => (OP.klasy[k] ? SEK_IDX[OP.klasy[k].sektor] : SEK_IDX.inne));
  const SEKN = new Uint8Array(NW); for (let i = 0; i < NW; i++) SEKN[i] = KL_SEK[KL[i]];
  const ZLE = new Uint8Array(NW);   // 1: porażka w węźle lub przodku, 2: wyjątek
  for (let p = 0; p < NW; p++) { const i = ORDER[p], q = PAR[i]; ZLE[i] = q >= 0 && ZLE[q] ? ZLE[q] : WY[i] === 2 ? 1 : WY[i] === 3 ? 2 : 0; }
  let MAXGL = 0; for (let i = 0; i < NW; i++) MAXGL = Math.max(MAXGL, GL[i]);   // oś głębokości w panelu: zachowane węzły
  /* skala barw głębokości. Cały dowód: według udziału w mapie (rozkład głębokości komórek pełnego zapisu, D.szczegol.glCdf):
     każda ćwiartka paska barwi ćwiartkę komórek, bo połowa pracy leży kilkanaście poziomów pod poleceniem, a najgłębsze
     zejścia sięgają kilkuset. Jeden plik: liniowo do najgłębszego węzła. */
  const GL_CDF = WIELKI && D.szczegol && D.szczegol.glCdf ? D.szczegol.glCdf : null;
  const MAXGL_K = GL_CDF ? Math.max(MAXGL, GL_CDF.length - 1) : MAXGL;
  const glPoz = g => { if (!GL_CDF) return g / MAXGL; const j = Math.min(g, GL_CDF.length - 1); return ((j > 0 ? GL_CDF[j - 1] : 0) + GL_CDF[j]) / 2; };
  const glKw = p => { let j = 0; while (j < GL_CDF.length - 1 && GL_CDF[j] < p) j++; return j; };   // głębokość kwantyla p
  const GRUP = new Set(['Lean.Parser.Tactic.tacticSeq', 'Lean.Parser.Tactic.tacticSeq1Indented', 'Lean.Parser.Term.byTactic', 'Lean.cdot', 'Lean.cdotTk', 'null', 'by']);
  const KROK_W = new Int32Array(NW).fill(-1);
  KROKI.forEach(k => { if (k.w >= 0) KROK_W[k.w] = k.id; });

  /* wiersze pliku */
  const SRC = WIELKI ? [] : D.zrodlo.replace(/\n+$/, '').split('\n');
  const glowna = l => {
    let x = l;
    if (x >= 1 && x <= SRC.length && /^\s*\/--/.test(SRC[x - 1])) { while (x <= SRC.length && !/-\/\s*$/.test(SRC[x - 1])) x++; x++; }
    return x >= 1 && x <= SRC.length ? x : -1;
  };
  const POL = D.polecenia, POL_LIN = POL.map(p => (WIELKI ? p.lin : glowna(p.lin)));
  const LIN = new Int32Array(NW).fill(-1);
  for (let i = 0; i < NW; i++) {
    if (KR[i] >= 0) LIN[i] = KROKI[KR[i]].od.linia;
    else if (KLN[KL[i]] !== 'przerwa' && PO[i] >= 0) LIN[i] = POL_LIN[PO[i]];
  }
  const LCOST = new Float64Array(SRC.length + 2);
  if (!WIELKI) for (let i = 0; i < NW; i++) if (LIN[i] >= 1) LCOST[LIN[i]] += SELF[i];
  const DEKL = D.deklaracje || [];
  const deklDla = l => DEKL.find(x => x.od <= l && l <= x.do) || null;
  const nieformalnie = l => {
    if (l < 1) return null;
    const d = deklDla(l);
    for (let x = l; x >= (d ? d.od : l); x--) if (OP.nieformalnie[x]) return { l: x, t: OP.nieformalnie[x] };
    return null;
  };

  /* ───────────────────────── krzywa Hilberta ───────────────────────── */
  const ORD = D.rzad || 10, N = 1 << ORD, NN = N * N, KC = NN / S;
  const PX = new Uint32Array(NN), DX = new Uint32Array(NN);
  for (let d = 0; d < NN; d++) {
    let x = 0, y = 0, t = d;
    for (let s = 1; s < N; s <<= 1) {
      const rx = (t >> 1) & 1, ry = (t ^ rx) & 1;
      if (ry === 0) { if (rx === 1) { x = s - 1 - x; y = s - 1 - y; } const q = x; x = y; y = q; }
      x += s * rx; y += s * ry; t >>= 2;
    }
    PX[d] = y * N + x; DX[y * N + x] = d;
  }
  const C0 = new Int32Array(NW), C1 = new Int32Array(NW);
  for (let i = 0; i < NW; i++) { C0[i] = Math.min(NN, Math.round(A0[i] * KC)); C1[i] = Math.min(NN, Math.round(A1[i] * KC)); }
  const OWN = new Int32Array(NN).fill(-1);
  {
    const kol = Array.from(ORDER).sort((a, b) => GL[a] - GL[b]);
    for (const i of kol) if (C1[i] > C0[i]) OWN.fill(i, C0[i], C1[i]);
  }
  /* bloki: przedział [c0, c1) krzywej = suma wyrównanych kwadratów 2^k × 2^k */
  function bloki(c0, c1, cb) {
    let d = c0;
    while (d < c1) {
      let k = 0;
      while (k < ORD) { const s = 1 << (2 * k + 2); if (d % s !== 0 || d + s > c1) break; k++; }
      cb(d, k); d += 1 << (2 * k);
    }
  }
  const blokXY = (d, k) => { const p = PX[d], s = 1 << k; return [(p % N) & ~(s - 1), ((p / N) | 0) & ~(s - 1), s]; };
  const OBd = new Int32Array(NW * 3).fill(-1), OBk = new Int8Array(NW * 3).fill(-1);   // trzy największe bloki własnych komórek
  const WBd = new Int32Array(NW).fill(-1), WBk = new Int8Array(NW).fill(-1);            // największy blok całego przedziału
  for (let i = 0; i < NW; i++) {
    const b = [];
    const dodaj = (d, k) => {
      if (b.length < 3) { b.push([k, d]); b.sort((p, q) => q[0] - p[0]); } else if (k > b[2][0]) { b[2] = [k, d]; b.sort((p, q) => q[0] - p[0]); }
    };
    let s = C0[i];
    for (const c of KIDS[i]) { if (C0[c] > s) bloki(s, C0[c], dodaj); s = Math.max(s, C1[c]); }
    if (C1[i] > s) bloki(s, C1[i], dodaj);
    b.forEach(([k, d], j) => { OBk[i * 3 + j] = k; OBd[i * 3 + j] = d; });
    let wk = -1, wd = -1;
    bloki(C0[i], C1[i], (d, k) => { if (k > wk) { wk = k; wd = d; } });
    WBk[i] = wk; WBd[i] = wd;
  }

  /* miejsca na podpis dzielnicy: największe bloki polecenia (do dwóch rozmiarów w dół) */
  const KAND = POL.map(() => []);
  {
    const kand = new Map([...MODY.map(m => [m.w, []]), ...POL.map(p => [p.w, []])]);
    for (const [w, l] of kand) {
      if (WBk[w] < 0) continue;
      bloki(C0[w], C1[w], (d, k) => { if (k >= WBk[w] - 1) l.push([d, k]); });
      l.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
      l.length = Math.min(l.length, 10);
    }
    KAND.length = 0;
    for (let i = 0; i < NW; i++) KAND[i] = kand.get(i) || [];
  }

  /* ───────────────────────── czas ↔ adres ───────────────────────── */
  let NB = 0; const BA = new Float64Array(2 * NW + 2), BT = new Float64Array(2 * NW + 2);
  {
    const bp = [[0, 0], [S, T]];
    for (let i = 0; i < NW; i++) bp.push([A0[i], T0[i]], [A1[i], T1[i]]);
    bp.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    let tm = 0;
    for (const [a, t] of bp) {
      tm = Math.max(tm, t);
      if (NB && a === BA[NB - 1]) { BT[NB - 1] = tm; continue; }
      BA[NB] = a; BT[NB] = tm; NB++;
    }
  }
  function tAt(a) {
    if (a <= BA[0]) return BT[0];
    if (a >= BA[NB - 1]) return BT[NB - 1];
    let lo = 0, hi = NB - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (BA[m] <= a) lo = m; else hi = m; }
    return BT[lo] + (a - BA[lo]) / (BA[hi] - BA[lo]) * (BT[hi] - BT[lo]);
  }
  function aAt(t) {
    if (t <= BT[0]) return BA[0];
    if (t >= BT[NB - 1]) return S;
    let lo = 0, hi = NB - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (BT[m] <= t) lo = m; else hi = m; }
    return BA[lo] + (t - BT[lo]) / (BT[hi] - BT[lo]) * (BA[hi] - BA[lo]);
  }
  let TC = null;
  function czasyKomorek() {
    if (TC) return TC;
    TC = new Float32Array(NN); let j = 0;
    for (let d = 0; d < NN; d++) {
      const a = (d + 0.5) / KC;
      while (j < NB - 2 && BA[j + 1] <= a) j++;
      const f = clamp((a - BA[j]) / ((BA[j + 1] - BA[j]) || 1), 0, 1);
      TC[d] = BT[j] + f * (BT[j + 1] - BT[j]);
    }
    return TC;
  }
  const BY_T1 = Int32Array.from(ORDER).sort((a, b) => T1[a] - T1[b]);
  const BYDEPTH = Array.from({ length: MAXGL + 1 }, () => []);
  for (let i = 0; i < NW; i++) BYDEPTH[GL[i]].push(i);
  BYDEPTH.forEach(l => l.sort((a, b) => T0[a] - T0[b]));

  /* ───────────────────────── kolory ───────────────────────── */
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (c, d, f) => [c[0] + (d[0] - c[0]) * f, c[1] + (d[1] - c[1]) * f, c[2] + (d[2] - c[2]) * f];
  const pack = c => ((255 << 24) | ((c[2] & 255) << 16) | ((c[1] & 255) << 8) | (c[0] & 255)) >>> 0;
  const css = (c, a = 1) => (a >= 1 ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`);
  const WHITE = [255, 255, 255], SURF = hex('#0d1322'), LAND = hex('#19233a');
  const shade = (c, f) => (f >= 0 ? mix(c, WHITE, f) : mix(c, SURF, -f));
  const jit = i => { let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296 * 2 - 1; };
  const SEK_RGB = SEK.map(s => hex(s.kolor));
  const ZLE_RGB = hex('#dc3c3d'), WYJ_RGB = hex('#f18a59'), OK_RGB = hex('#8b95aa'), ZLOTO = hex('#d28e05'), CIEMNY = hex('#283044');
  const RAMPA = ['#1757ac', '#2370cd', '#338ced', '#6aabf1', '#9dc8f7', '#cce3fd'].map(hex);
  const rampa = f => { f = clamp(f, 0, 1) * (RAMPA.length - 1); const j = Math.min(RAMPA.length - 2, Math.floor(f)); return mix(RAMPA[j], RAMPA[j + 1], f - j); };
  const RAMPA_P = new Uint32Array(256), RAMPA_PD = new Uint32Array(256);
  for (let j = 0; j < 256; j++) { const c = rampa(j / 255); RAMPA_P[j] = pack(c); RAMPA_PD[j] = pack(mix(c, SURF, 0.8)); }
  const CLS_SELF = new Float64Array(KLN.length);
  for (let i = 0; i < NW; i++) CLS_SELF[KL[i]] += SELF[i];
  if (D.udzialyKlas) KLN.forEach((k, j) => { CLS_SELF[j] = D.udzialyKlas[k] || 0; });
  const SEK_SELF = new Float64Array(SEK.length);
  for (let j = 0; j < KLN.length; j++) SEK_SELF[KL_SEK[j]] += CLS_SELF[j];
  const OFFS = [0, 0.26, -0.2, 0.42, -0.3, 0.14, 0.56, -0.12, 0.34, 0.66, 0.06, -0.24, 0.48, 0.2];
  const CLS_RGB = KLN.map(() => null);
  SEK.forEach((s, si) => {
    KLN.map((k, j) => j).filter(j => KL_SEK[j] === si).sort((a, b) => CLS_SELF[b] - CLS_SELF[a])
      .forEach((j, r) => { CLS_RGB[j] = shade(SEK_RGB[si], OFFS[r % OFFS.length]); });
  });

  /* ───────────────────────── stan ───────────────────────── */
  let tryb = 'sektory', tau = 0, gra = false, tempo = 1, zbud = 0;
  const BAZA_MS = D.bazaMs || 45000;       // tempo 1×: cały plik w 45 s (dowód w całości: wg danych)
  const ZW_MIN = WIELKI ? 0.00005 : 0.0004; // najmocniejsze spowolnienie przy przybliżeniu
  let wybrany = -1, obszar = null, najechany = -1, wierszNad = -1;
  const PINY = new Set();
  let izo = null, izoStala = null;
  const NAZWY = D.nazwy;
  let nazwa = NAZWY.find(x => x.n === 'Classical.choice') ? 'Classical.choice' : (NAZWY[0] || {}).n;
  const NAZWA_ON = new Uint8Array(NW), DIM = new Uint8Array(NW), DIMPIN = new Uint8Array(NW);
  /* cały dowód: obraz szczegółu (D.szczegol, PNG): pełny zapis komórka po komórce, także kroki, które przycięcie oddało
     rodzicowi. Dla komórki d: klasa (SZK, 255: brak), wynik i głębokość (SZG: wynik + 4 · głębokość), numer kroku mod 256
     (SZH: granice między krokami). Bez obrazu (np. plik otwarty z dysku) mapa rysuje zachowane węzły, jak dotąd. */
  let SZK = null, SZG = null, SZH = null, SZ_PAL = null, SZ_PAL_D = null, SZ_PAL_K = null;
  // SZG: głębokość; SZH: 64 · wynik (0 udany, 1 porzucona próba, 2 wyjątek, 3 bez śladu) + numer kroku mod 64
  // wynik 3 w obrazie: polecenie elaborowane ponownie bez profilera (zmierzone, bez śladu w środku), na mapie kreskowane
  const NC = new Uint32Array(NW), NRGB = new Float32Array(NW * 3); const NCS = new Array(NW);
  let widok = 'teraz', zakladka = 'lean';

  function oznaczNazwe() {
    NAZWA_ON.fill(0);
    const x = NAZWY.find(q => q.n === nazwa);
    if (x) for (const i of x.w) for (let p = POS[i]; p < SUBEND[i]; p++) NAZWA_ON[ORDER[p]] = 1;
  }
  function izoNie(sek, kl, zle) {
    if (!izo) return false;
    return (izo.typ === 'sektor' && sek !== izo.v) || (izo.typ === 'klasa' && kl !== izo.v) || (izo.typ === 'wynik' && zle !== izo.v);
  }
  let FOKM = null;   // przewodnik (MIASTO.fokus): moduły, które zostają jasne; null = wszystkie
  function przyciemnionePin(i) {
    if (FOKM && !(MO[i] >= 0 && FOKM[MO[i]])) return true;
    if (PINY.size || (WIELKI ? wierszNad >= 0 : wierszNad > 0)) { const l = WIELKI ? PO[i] : LIN[i]; if (!(PINY.has(l) || l === wierszNad)) return true; }
    return false;
  }
  function przyciemnione(i) { return izoNie(SEKN[i], KL[i], ZLE[i]) || przyciemnionePin(i); }
  function kolorWezla(i) {
    const j = jit(i);
    switch (tryb) {
      case 'wynik': return ZLE[i] === 1 ? shade(ZLE_RGB, j * 0.08) : ZLE[i] === 2 ? shade(WYJ_RGB, j * 0.08) : shade(OK_RGB, j * 0.06);
      case 'nazwa': return NAZWA_ON[i] ? shade(ZLOTO, j * 0.1) : shade(CIEMNY, j * 0.05);
      case 'glebokosc': return shade(rampa(glPoz(GL[i])), j * 0.04);
      case 'czas': return rampa(T0[i] / T);
      default: return shade(CLS_RGB[KL[i]], j * 0.07);
    }
  }
  function przeliczKolory() {
    if (tryb === 'nazwa') oznaczNazwe();
    if (tryb === 'czas') czasyKomorek();
    paletaSzczegolu();
    for (let i = 0; i < NW; i++) {
      let c = kolorWezla(i);
      DIM[i] = przyciemnione(i) ? 1 : 0;
      DIMPIN[i] = przyciemnionePin(i) ? 1 : 0;
      if (DIM[i]) c = mix(c, SURF, 0.8);
      NC[i] = pack(c); NCS[i] = css(c); NRGB[3 * i] = c[0]; NRGB[3 * i + 1] = c[1]; NRGB[3 * i + 2] = c[2];
    }
  }

  /* kolory kroków z obrazu szczegółu w bieżącym trybie: [klucz · 256 + numer kroku mod 256], zwykłe i przyciemnione;
     klucz to klasa (Sektory), wynik (Wynik) albo głębokość (Głębokość); inne tryby barwią komórkę po zachowanym węźle;
     indeks palety: klucz · 64 + numer kroku mod 64 */
  function paletaSzczegolu() {
    SZ_PAL = SZ_PAL_D = SZ_PAL_K = null;
    if (!SZK || !(tryb === 'sektory' || tryb === 'wynik' || tryb === 'glebokosc')) return;
    const ile = tryb === 'sektory' ? KLN.length : tryb === 'wynik' ? 3 : MAXGL_K + 1;
    SZ_PAL = new Uint32Array(ile * 64); SZ_PAL_D = new Uint32Array(ile * 64); SZ_PAL_K = new Uint32Array(ile * 64);
    for (let k = 0; k < ile; k++) for (let h = 0; h < 64; h++) {
      const j = jit(h * 131 + k);
      const c = tryb === 'sektory' ? shade(CLS_RGB[k], j * 0.07)
        : tryb === 'wynik' ? (k === 1 ? shade(ZLE_RGB, j * 0.08) : k === 2 ? shade(WYJ_RGB, j * 0.08) : shade(OK_RGB, j * 0.06))
        : shade(rampa(glPoz(k)), j * 0.04);
      SZ_PAL[k * 64 + h] = pack(c); SZ_PAL_D[k * 64 + h] = pack(mix(c, SURF, 0.8)); SZ_PAL_K[k * 64 + h] = pack(shade(c, 0.16));
    }
  }

  /* ───────────────────────── obraz mapy ───────────────────────── */
  const mapa = document.createElement('canvas'); mapa.width = mapa.height = N;
  const mctx = mapa.getContext('2d');
  const obraz = mctx.createImageData(N, N), U32 = new Uint32Array(obraz.data.buffer);
  const LAND_P = pack(LAND);
  let brud = null;   // prostokąt do putImageData
  function kolorKomorki(d) {
    const o = OWN[d];
    if (o < 0) return LAND_P;
    if (tryb === 'czas') { const j = Math.min(255, (TC[d] / T * 255) | 0); return DIM[o] ? RAMPA_PD[j] : RAMPA_P[j]; }
    if (SZ_PAL) {
      const k = SZK[d];
      if (k !== 255) {
        const hb = SZH[d], bez = hb >> 6 === 3, zl = bez ? 0 : hb >> 6, klucz = tryb === 'sektory' ? k : tryb === 'wynik' ? zl : SZG[d];
        const ix = klucz * 64 + (hb & 63);
        if (DIMPIN[o] || izoNie(KL_SEK[k], k, zl)) return SZ_PAL_D[ix];
        if (bez) { const p = PX[d]; if ((((p % N) + ((p / N) | 0)) & 7) < 3) return SZ_PAL_K[ix]; }
        return SZ_PAL[ix];
      }
    }
    return NC[o];
  }
  const PUSTE_P = WIELKI ? 0 : LAND_P;   // cały dowód: niezbudowana komórka przezroczysta, pod spodem plan
  const plan = WIELKI ? document.createElement('canvas') : null;
  let pctx = null, pobraz = null, PU32 = null, planBrud = true;
  if (WIELKI) { plan.width = plan.height = N; pctx = plan.getContext('2d'); pobraz = pctx.createImageData(N, N); PU32 = new Uint32Array(pobraz.data.buffer); }
  function malujPlan() {
    for (let d = 0; d < NN; d++) PU32[PX[d]] = kolorKomorki(d);
    pctx.putImageData(pobraz, 0, 0); planBrud = false;
  }
  const planAlfa = () => (WIELKI && zbud < NN ? clamp((z / zFit - 1.5) / 4.5, 0, 1) * 0.2 : 0);
  function malujZakres(d0, d1, wl) {
    let x0 = N, y0 = N, x1 = -1, y1 = -1;
    for (let d = d0; d < d1; d++) {
      const p = PX[d]; U32[p] = wl ? kolorKomorki(d) : PUSTE_P;
      const x = p % N, y = (p / N) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x1 >= 0) brud = brud ? [Math.min(brud[0], x0), Math.min(brud[1], y0), Math.max(brud[2], x1), Math.max(brud[3], y1)] : [x0, y0, x1, y1];
  }
  function malujWszystko() {
    if (tryb === 'czas') czasyKomorek();
    for (let d = 0; d < NN; d++) U32[PX[d]] = d < zbud ? kolorKomorki(d) : PUSTE_P;
    brud = [0, 0, N - 1, N - 1]; brudno = true; osBrud = true; planBrud = true;
  }
  /* cały dowód: granice dzielnic (modułów) jako osobna warstwa w trzech rozdzielczościach (N, N/2, N/4), żeby z daleka
     było widać moduły; piksel warstwy jest granicą, gdy któraś z jego komórek styka się z komórką innego modułu
     zbudowaną wcześniej (każda granica raz, po stronie komórki zbudowanej później) */
  const GR_KOL = ((0xd8 << 24) | (20 << 16) | (11 << 8) | 6) >>> 0;   // rgba(6, 11, 20, 0.85)
  const MODC = WIELKI ? new Uint16Array(NN) : null;
  if (WIELKI) for (let d = 0; d < NN; d++) { const o = OWN[d]; MODC[PX[d]] = o >= 0 && MO[o] >= 0 ? MO[o] + 1 : 0; }
  const GR = WIELKI ? [0, 1, 2].map(L => {
    const n = N >> L, cv = document.createElement('canvas'); cv.width = cv.height = n;
    const cx = cv.getContext('2d'), im = cx.createImageData(n, n);
    return { L, n, cv, cx, im, u: new Uint32Array(im.data.buffer), brud: null };
  }) : [];
  function grZaznacz(p) {
    const x = p % N, y = (p / N) | 0;
    for (const g of GR) {
      const gx = x >> g.L, gy = y >> g.L, q = gy * g.n + gx;
      if (g.u[q] === GR_KOL) continue;
      g.u[q] = GR_KOL;
      g.brud = g.brud ? [Math.min(g.brud[0], gx), Math.min(g.brud[1], gy), Math.max(g.brud[2], gx), Math.max(g.brud[3], gy)] : [gx, gy, gx, gy];
    }
  }
  function grKomorki(d0, d1) {
    for (let d = d0; d < d1; d++) {
      const p = PX[d], m = MODC[p], x = p % N;
      if ((x > 0 && DX[p - 1] < d && MODC[p - 1] !== m) || (x < N - 1 && DX[p + 1] < d && MODC[p + 1] !== m)
        || (p >= N && DX[p - N] < d && MODC[p - N] !== m) || (p + N < NN && DX[p + N] < d && MODC[p + N] !== m)) grZaznacz(p);
    }
  }
  function grOdNowa(nz) {
    for (const g of GR) { g.u.fill(0); g.brud = [0, 0, g.n - 1, g.n - 1]; }
    grKomorki(0, nz);
  }
  function ustawZbud(nz) {
    nz = clamp(nz, 0, NN);
    if (nz > zbud) malujZakres(zbud, nz, true); else if (nz < zbud) malujZakres(nz, zbud, false);
    if (WIELKI) { if (nz > zbud) grKomorki(zbud, nz); else if (nz < zbud) grOdNowa(nz); }
    zbud = nz;
  }

  /* ───────────────────────── płótno mapy i widok ───────────────────────── */
  const mapaEl = $('md-mapa'), plotno = $('md-plotno'), ctx = plotno.getContext('2d');
  let vw = 0, vh = 0, dpr = 1, z = 1, ox = 0, oy = 0, zFit = 1, brudno = true, lot = null;
  const Z_MAX = 220;
  function dopasuj() { zFit = Math.min(vw, vh) / N * 0.96; z = zFit; ox = (N - vw / z) / 2; oy = (N - vh / z) / 2; brudno = true; }
  function ograniczWidok() { const w = vw / z, h = vh / z; ox = clamp(ox, -w * 0.8, N - w * 0.2); oy = clamp(oy, -h * 0.8, N - h * 0.2); }
  function przybliz(sx, sy, f) {
    const mx = sx / z + ox, my = sy / z + oy;
    z = clamp(z * f, zFit * 0.7, Z_MAX); ox = mx - sx / z; oy = my - sy / z; ograniczWidok(); brudno = true; lot = null;
  }
  const ease = f => (f < 0.5 ? 4 * f * f * f : 1 - Math.pow(-2 * f + 2, 3) / 2);
  function lec(cx, cy, z2, ms = 650) {
    z2 = clamp(z2, zFit * 0.7, Z_MAX);
    if (!RUCH) { z = z2; ox = cx - vw / 2 / z; oy = cy - vh / 2 / z; ograniczWidok(); brudno = true; return; }
    lot = { t0: performance.now(), ms, z0: z, z1: z2, x0: ox + vw / 2 / z, y0: oy + vh / 2 / z, x1: cx, y1: cy };
  }
  function ramkaWezla(i) {
    let x0 = N, y0 = N, x1 = 0, y1 = 0;
    bloki(C0[i], C1[i], (d, k) => { const [bx, by, s] = blokXY(d, k); x0 = Math.min(x0, bx); y0 = Math.min(y0, by); x1 = Math.max(x1, bx + s); y1 = Math.max(y1, by + s); });
    return x1 > x0 ? [x0, y0, x1, y1] : null;
  }
  function lecDoWezla(i) {
    const r = ramkaWezla(i); if (!r) return;
    const w = Math.max(r[2] - r[0], 1), h = Math.max(r[3] - r[1], 1);
    lec((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, Math.min(vw / w, vh / h) * 0.8);
  }
  function rozmiar() {
    const r = mapaEl.getBoundingClientRect();
    const nw = Math.max(1, Math.round(r.width)), nh = Math.max(1, Math.round(r.height));
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const bylo = vw;
    plotno.width = Math.round(nw * dpr); plotno.height = Math.round(nh * dpr);
    if (bylo) { const cx = ox + vw / 2 / z, cy = oy + vh / 2 / z; vw = nw; vh = nh; const zf = Math.min(vw, vh) / N * 0.96; z = z / zFit * zf; zFit = zf; ox = cx - vw / 2 / z; oy = cy - vh / 2 / z; }
    else { vw = nw; vh = nh; dopasuj(); }
    brudno = true;
  }

  /* ───────────────────────── kontury węzłów ───────────────────────── */
  const kontury = new Map();
  function kontur(i) {
    const c0 = C0[i], c1 = Math.min(C1[i], Math.max(zbud, c0)), klucz = i + ':' + c1;
    let o = kontury.get(klucz);
    if (o) return o;
    const seg = [];
    const wewn = (x, y) => { if (x < 0 || y < 0 || x >= N || y >= N) return false; const d = DX[y * N + x]; return d >= c0 && d < c1; };
    const biegi = (od, n, test, emit) => {
      let r = -1;
      for (let t = 0; t < n; t++) { if (test(od + t)) { if (r < 0) r = od + t; } else if (r >= 0) { emit(r, od + t); r = -1; } }
      if (r >= 0) emit(r, od + n);
    };
    bloki(c0, c1, (d, k) => {
      const [bx, by, s] = blokXY(d, k);
      biegi(bx, s, x => !wewn(x, by - 1), (a, b) => seg.push(a, by, b, by));
      biegi(bx, s, x => !wewn(x, by + s), (a, b) => seg.push(a, by + s, b, by + s));
      biegi(by, s, y => !wewn(bx - 1, y), (a, b) => seg.push(bx, a, bx, b));
      biegi(by, s, y => !wewn(bx + s, y), (a, b) => seg.push(bx + s, a, bx + s, b));
    });
    o = new Float32Array(seg);
    kontury.set(klucz, o);
    if (kontury.size > 96) kontury.delete(kontury.keys().next().value);
    return o;
  }
  function rysujKontur(c, i, styl, lw, kreska) {
    if (i < 0 || C1[i] <= C0[i] || zbud <= C0[i]) return;
    const s = kontur(i);
    c.beginPath();
    for (let j = 0; j < s.length; j += 4) { c.moveTo((s[j] - ox) * z, (s[j + 1] - oy) * z); c.lineTo((s[j + 2] - ox) * z, (s[j + 3] - oy) * z); }
    c.setLineDash(kreska || []); c.strokeStyle = styl; c.lineWidth = lw; c.stroke(); c.setLineDash([]);
  }

  /* ───────────────────────── karty z tekstem ───────────────────────── */
  const MONO = '"JuliaMono", "JetBrains Mono", ui-monospace, monospace';
  const SANS = '"Inter", -apple-system, "Segoe UI", system-ui, sans-serif';
  let ZNAK = 0.6;
  const STATUS = ['', '✓', '✗', '!'];
  const LEAN_ST = ['', '✅️', '❌️', '💥️'];
  const linieKarty = new Map();
  function tresc(i) {
    let o = linieKarty.get(i);
    if (o) return o;
    o = [];
    const k = KLN[KL[i]];
    o.push(['h', `[${KLP(k)}] ${STATUS[WY[i]]}`.trim()]);
    for (const l of TXT[TX[i]].split('\n')) if (l.trim()) o.push(['t', l]);
    const st = KROK_W[i];
    if (st >= 0) {
      const kr = KROKI[st];
      if (Array.isArray(kr.przed)) {
        for (const g of kr.przed.slice(0, 2)) {
          for (const h of g.hipotezy.slice(-3)) o.push(['g', `${h.nazwy.join(' ')} : ${h.typ}`]);
          o.push(['G', `⊢ ${g.teza}`]);
        }
        o.push(['m', `${tr('cele', 'goals')}: ${kr.przed.length} → ${kr.po.length}`]);
      } else {
        if (kr.teza) o.push(['G', `⊢ ${kr.teza}`]);
        o.push(['m', `${tr('cele', 'goals')}: ${kr.cele[0]} → ${kr.cele[1]} · ${tr('wiersz', 'line')} ${kr.od.linia}`]);
      }
    }
    const ks = KIDS[i].slice().sort((a, b) => (A1[b] - A0[b]) - (A1[a] - A0[a])).slice(0, 10).sort((a, b) => a - b);
    for (const c of ks) o.push(['c', `▸ [${KLP(KLN[KL[c]])}] ${STATUS[WY[c]]} ${pierwsza(TXT[TX[c]])}`]);
    o.push(['m', `${nf(A1[i] - A0[i])} ${tr('przydz.', 'alloc.')} · ${czas(T1[i] - T0[i])}`]);
    const op = OP.klasy[k];
    if (op) o.push(['o', op.ludzku]);
    linieKarty.set(i, o);
    return o;
  }
  const zawiniete = new Map();
  function zawinLinie(k, t, kol) {   // jedna linia logiczna karty zawinięta do kol znaków (nagłówek i dzieci: ucięte)
    const rz = [];
    let s = t;
    while (s.length > kol) {
      if (k === 'c' || k === 'h') { s = s.slice(0, Math.max(1, kol - 1)) + '…'; break; }
      let cut = s.lastIndexOf(' ', kol);
      if (cut < kol * 0.5) cut = kol;
      rz.push(s.slice(0, cut)); s = s.slice(cut).replace(/^ /, '');
    }
    if (s.length) rz.push(s);
    return rz;
  }
  function zawin(i, kol) {          // wiersze logiczne karty, każdy zawinięty do szerokości kol
    const klucz = i * 512 + kol;
    let w = zawiniete.get(klucz);
    if (w) return w;
    w = [];
    for (const [k, t] of tresc(i)) w.push([k, zawinLinie(k, t, kol)]);
    if (zawiniete.size > 5000) zawiniete.clear();
    zawiniete.set(klucz, w);
    return w;
  }
  /* geometria karty w kwadracie o boku sp (px); co się w nim mieści, zaczynając od wiersza logicznego od */
  function geom(sp) {
    const ul = z >= 4 ? clamp(z * 0.12, 1, 4) : 0, w = sp - 2 * ul;
    const fs = clamp(sp / 17, 2.5, sp > 560 ? 15 : 13), pad = Math.max(2, fs * 0.55), lh = fs * 1.3;
    const kol = clamp(Math.floor((w - 2 * pad - fs * 0.3) / (fs * ZNAK)), 1, 511);
    return { ul, w, fs, pad, lh, kol, wierszy: Math.max(1, Math.floor((w - 2 * pad) / lh)) };
  }
  function rozloz(i, g, od) {
    const lin = zawin(i, g.kol), out = [];
    let j = od, wolne = g.wierszy;
    while (j < lin.length && wolne > 0) {
      const [k, rz] = lin[j];
      if (rz.length <= wolne) { for (const r of rz) out.push([k, r]); wolne -= rz.length; j++; }
      else { if (!out.length) { for (const r of rz.slice(0, wolne)) out.push([k, r]); j++; } break; }
    }
    return { out, dalej: j };
  }
  const KOL_TXT = { h: '#e8ecf4', t: '#c9d1e0', g: '#9aa4b8', G: '#f0c66a', c: '#93a0b8', m: '#7f8aa0', o: '#a7b1c4' };
  function karta(c, i, X, Y, sp, g, rows, odkryte, kolor = null, ciemna = null) {
    const x = X + g.ul, y = Y + g.ul, w = g.w, fs = g.fs;
    const hk = WIELKI ? Math.min(w, 2 * g.pad + rows.length * g.lh) : w;   // cały dowód: karta tak wysoka jak tekst
    const a = clamp((sp - 44) / 36, 0, 1);
    c.globalAlpha = a;
    const baza = kolor || [NRGB[3 * i], NRGB[3 * i + 1], NRGB[3 * i + 2]];
    c.fillStyle = css(mix(baza, [9, 13, 24], (ciemna === null ? DIM[i] : ciemna) ? 0.9 : 0.78));
    c.fillRect(x, y, w, hk);
    c.fillStyle = css(baza);
    c.fillRect(x, y, Math.max(2, fs * 0.3), hk);
    const pad = g.pad, lh = g.lh, cw = fs * ZNAK;
    const ile = rows.length, odWiersza = 0;
    let znaki = 0; for (let r = 0; r < ile; r++) znaki += rows[r][1].length;
    let limit = odkryte >= 1 ? Infinity : Math.floor(znaki * odkryte);
    const tx = x + pad + fs * 0.3;
    let ty = y + pad, kx = tx, ky = ty;
    if (fs < 5.5) {
      for (let r = 0; r < ile && limit > 0; r++) {
        const [k, t] = rows[odWiersza + r]; const n = Math.min(t.length, limit); limit -= n;
        c.fillStyle = KOL_TXT[k]; c.globalAlpha = a * 0.5;
        c.fillRect(tx, ty + fs * 0.3, n * cw, Math.max(0.6, fs * 0.45)); ty += lh;
      }
    } else {
      c.textBaseline = 'top';
      for (let r = 0; r < ile && limit > 0; r++) {
        const [k, t] = rows[odWiersza + r]; const n = Math.min(t.length, limit); limit -= n;
        kx = tx + n * cw; ky = ty;
        c.font = `${k === 'h' ? 600 : 400} ${fs}px ${MONO}`;
        c.fillStyle = KOL_TXT[k];
        if (k === 'h') {
          const m = /^(\[[^\]]*\])\s*(.*)$/.exec(t.slice(0, n));
          if (m) {
            c.fillText(m[1], tx, ty);
            if (m[2]) { c.fillStyle = WY[i] === 1 ? '#53c556' : WY[i] === 2 ? '#ff7a6e' : '#f18a59'; c.fillText(m[2], tx + (m[1].length + 1) * cw, ty); }
          } else c.fillText(t.slice(0, n), tx, ty);
        } else c.fillText(t.slice(0, n), tx, ty);
        ty += lh;
      }
      if (odkryte < 1 && gra) { c.fillStyle = '#9ad0ff'; c.fillRect(kx + 1, ky + fs * 0.05, Math.max(1.2, fs * 0.14), fs); }
    }
    c.globalAlpha = 1;
    return hk;
  }
  function rysujKarty(c) {
    if (z < 1.2) return;
    const x0 = ox, y0 = oy, x1 = ox + vw / z, y1 = oy + vh / z;
    const byly = WIELKI ? new Map() : null, zaj = WIELKI ? [] : null;   // cały dowód: karty narysowane w tej klatce (środki)
    for (let i = 0; i < NW; i++) {
      const k0 = OBk[i * 3];
      if (k0 < 0 || (1 << k0) * z < 44) continue;
      let od = 0;
      for (let j = 0; j < 3; j++) {
        const k = OBk[i * 3 + j]; if (k < 0) break;
        const sp = (1 << k) * z; if (sp < 44) break;
        const d = OBd[i * 3 + j], g = geom(sp);
        if (SZK && g.fs < 5.5) break;   // cały dowód ze szczegółem: tekst nieczytelny, więc widać komórki kroków
        const r = rozloz(i, g, od);
        if (!r.out.length) break;
        od = r.dalej;
        if (d >= zbud) continue;
        const [bx, by, s] = blokXY(d, k);
        if (bx + s >= x0 && by + s >= y0 && bx <= x1 && by <= y1) {
          const hk = karta(c, i, (bx - ox) * z, (by - oy) * z, sp, g, r.out, Math.min(1, (zbud - d) / (s * s)));
          if (byly) {
            const X = (bx - ox) * z + g.ul, Y = (by - oy) * z + g.ul;
            (byly.get(i) || byly.set(i, []).get(i)).push([X + g.w / 2, Y + hk / 2]); zaj.push([X, Y, g.w, hk]);
          }
        }
      }
    }
    if (WIELKI) kartyWidoku(c, byly, zaj);
  }
  /* cały dowód: karty tam, gdzie patrzy widz. Jednolity blok krzywej (komórki jednego kroku, jego własna praca) dostaje
     kartę: zachowany krok swój tekst, gdy jego najbliższa karta jest daleko (jak nazwa powtarzana wzdłuż długiej ulicy);
     krok poniżej progu tekstu (z obrazu szczegółu, głębszy niż właściciel komórki) swoją klasę, jej opis, poziom i wynik.
     Bloki od ok. 110 do 560 px, największe jednolite, bez nakładania się na inne karty. */
  function kartyWidoku(c, byly, zaj) {
    if (z < 4) return;
    const x0 = Math.max(0, Math.floor(ox)), y0 = Math.max(0, Math.floor(oy));
    const x1 = Math.min(N, Math.ceil(ox + vw / z)), y1 = Math.min(N, Math.ceil(oy + vh / z));
    let kmin = 0; while ((1 << kmin) * z < 110) kmin++;
    let kmax = kmin; while (kmax < ORD && (1 << (kmax + 1)) * z <= 560) kmax++;
    if (kmin > ORD) return;
    const klucze = new Set();
    const jednolity = (d0, n) => {
      const o = OWN[d0];
      if (SZK) { const a = SZK[d0], b = SZH[d0], g = SZG[d0]; for (let d = d0 + 1; d < d0 + n; d++) if (OWN[d] !== o || SZK[d] !== a || SZH[d] !== b || SZG[d] !== g) return false; }
      else for (let d = d0 + 1; d < d0 + n; d++) if (OWN[d] !== o) return false;
      return true;
    };
    const kolizja = (X, Y, W, H) => zaj.some(([a, b, w, h]) => X < a + w && a < X + W && Y < b + h && b < Y + H);
    const DALEKO = 0.3 * Math.hypot(vw, vh);
    const blisko = (o, cx, cy) => (byly.get(o) || []).some(([a, b]) => Math.hypot(a - cx, b - cy) < DALEKO);
    const blok = (bx, by, k) => {
      const s = 1 << k;
      if (bx + s <= x0 || by + s <= y0 || bx >= x1 || by >= y1) return;
      const n = s * s, d0 = Math.floor(DX[by * N + bx] / n) * n;
      const dalej = () => { if (k > kmin) { const h = s >> 1; blok(bx, by, k - 1); blok(bx + h, by, k - 1); blok(bx, by + h, k - 1); blok(bx + h, by + h, k - 1); } };
      if (d0 + n > zbud || !jednolity(d0, n)) { dalej(); return; }
      const o = OWN[d0];
      if (o < 0) return;
      const wlasny = !SZK || SZG[d0] === GL[o];
      const klucz = wlasny ? 'w' + o : 'p' + o + ':' + SZK[d0] + ':' + SZH[d0] + ':' + SZG[d0];
      const sp = s * z, g = geom(sp), X = (bx - ox) * z, Y = (by - oy) * z;
      if (klucze.has(klucz) || (wlasny && blisko(o, X + sp / 2, Y + sp / 2))) return;
      let rows, kolor = null, ciemna = null;
      if (wlasny) rows = rozloz(o, g, 0).out;
      else {
        const k2 = SZK[d0], zl = SZH[d0] >> 6, op = OP.klasy[KLN[k2]];
        const lin = [['h', `[${KLP(KLN[k2])}]`], ['o', SEK[KL_SEK[k2]].nazwa + (op ? ': ' + op.ludzku : '')],
          ['m', `${tr('poziom', 'level')} ${SZG[d0]}` + (zl === 1 ? tr(' · w porzuconej próbie', ' · in an abandoned attempt') : zl === 2 ? tr(' · w wyjątku', ' · in an exception') : zl === 3 ? tr(' · bez śladu w środku', ' · no trace inside') : '')],
          ['m', tr('krok poniżej progu tekstu: z pełnego zapisu klasa, wynik i granice', 'step below the text threshold: class, result and boundaries from the full record')]];
        rows = [];
        for (const [kk, t] of lin) for (const r of zawinLinie(kk, t, g.kol)) if (rows.length < g.wierszy) rows.push([kk, r]);
        kolor = CLS_RGB[k2]; ciemna = DIMPIN[o] || izoNie(KL_SEK[k2], k2, zl === 3 ? 0 : zl) ? 1 : 0;
      }
      if (!rows.length) return;
      const hk = Math.min(g.w, 2 * g.pad + rows.length * g.lh);
      if (kolizja(X + g.ul, Y + g.ul, g.w, hk)) { dalej(); return; }
      if (!wlasny) klucze.add(klucz);
      karta(c, o, X, Y, sp, g, rows, 1, kolor, ciemna);
      zaj.push([X + g.ul, Y + g.ul, g.w, hk]);
      if (wlasny) (byly.get(o) || byly.set(o, []).get(o)).push([X + g.ul + g.w / 2, Y + g.ul + hk / 2]);
    };
    const S0 = 1 << kmax;
    for (let by = Math.floor(y0 / S0) * S0; by < y1; by += S0) for (let bx = Math.floor(x0 / S0) * S0; bx < x1; bx += S0) blok(bx, by, kmax);
  }
  /* siatka komórek przy dużym przybliżeniu: jedna komórka ≈ S / NN przydziałów */
  function rysujSiatke(c) {
    if (z < 14) return;
    const x0 = Math.max(0, Math.floor(ox)), y0 = Math.max(0, Math.floor(oy));
    const x1 = Math.min(N, Math.ceil(ox + vw / z)), y1 = Math.min(N, Math.ceil(oy + vh / z));
    const s = new Path2D();
    for (let x = x0; x <= x1; x++) { const X = Math.round((x - ox) * z) + 0.5; s.moveTo(X, (y0 - oy) * z); s.lineTo(X, (y1 - oy) * z); }
    for (let y = y0; y <= y1; y++) { const Y = Math.round((y - oy) * z) + 0.5; s.moveTo((x0 - ox) * z, Y); s.lineTo((x1 - ox) * z, Y); }
    c.strokeStyle = `rgba(5,8,16,${clamp((z - 14) / 40, 0, 1) * 0.1 + 0.08})`; c.lineWidth = 1; c.stroke(s);
  }

  /* ───────────────────────── ulice ───────────────────────── */
  function rysujUlice(c) {
    if (z < 4) return;
    const x0 = Math.max(0, Math.floor(ox)), y0 = Math.max(0, Math.floor(oy));
    const x1 = Math.min(N - 1, Math.ceil(ox + vw / z)), y1 = Math.min(N - 1, Math.ceil(oy + vh / z));
    const lw = clamp(z * 0.12, 1, 4);
    const sciezka = new Path2D();
    const zb = zbud;
    const granica = SZH
      ? (da, db) => { const a = da < zb, b = db < zb; return (a || b) && (!(a && b) || OWN[da] !== OWN[db] || SZH[da] !== SZH[db]); }
      : (da, db) => { const a = da < zb, b = db < zb; return (a || b) && (!(a && b) || OWN[da] !== OWN[db]); };
    for (let x = x0; x < x1; x++) {
      const X = (x + 1 - ox) * z; let r = -1;
      for (let y = y0; y <= y1; y++) {
        const e = granica(DX[y * N + x], DX[y * N + x + 1]);
        if (e) { if (r < 0) r = y; } else if (r >= 0) { sciezka.moveTo(X, (r - oy) * z); sciezka.lineTo(X, (y - oy) * z); r = -1; }
      }
      if (r >= 0) { sciezka.moveTo(X, (r - oy) * z); sciezka.lineTo(X, (y1 + 1 - oy) * z); }
    }
    for (let y = y0; y < y1; y++) {
      const Y = (y + 1 - oy) * z; let r = -1;
      for (let x = x0; x <= x1; x++) {
        const e = granica(DX[y * N + x], DX[(y + 1) * N + x]);
        if (e) { if (r < 0) r = x; } else if (r >= 0) { sciezka.moveTo((r - ox) * z, Y); sciezka.lineTo((x - ox) * z, Y); r = -1; }
      }
      if (r >= 0) { sciezka.moveTo((r - ox) * z, Y); sciezka.lineTo((x1 + 1 - ox) * z, Y); }
    }
    if (z >= 7) {
      c.save(); c.translate(lw, lw); c.strokeStyle = 'rgba(255,255,255,.10)'; c.lineWidth = Math.max(1, lw * 0.5); c.stroke(sciezka); c.restore();
      c.save(); c.translate(-lw * 0.6, -lw * 0.6); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = Math.max(1, lw * 0.5); c.stroke(sciezka); c.restore();
    }
    c.strokeStyle = 'rgba(9,13,24,.92)'; c.lineWidth = lw; c.stroke(sciezka);
  }

  /* ───────────────────────── podpisy dzielnic i kwartałów ───────────────────────── */
  const KROKI_TAKT = KROKI.filter(k => k.w >= 0 && !GRUP.has(k.rodzaj));
  function pigulka(c, tekst, x, y, fs, waga, zajete, tlo, pod, kroj = SANS) {
    c.font = `${waga} ${fs}px ${kroj}`;
    const w1 = c.measureText(tekst).width;
    let w2 = 0;
    if (pod) { c.font = `400 ${fs * 0.78}px ${SANS}`; w2 = c.measureText(pod).width; }
    const w = Math.max(w1, w2) + fs * 1.1, h = fs * (pod ? 2.35 : 1.5);
    const r = [x - w / 2, y - h / 2, w, h];
    for (const q of zajete) if (r[0] < q[0] + q[2] && q[0] < r[0] + r[2] && r[1] < q[1] + q[3] && q[1] < r[1] + r[3]) return false;
    zajete.push(r);
    c.fillStyle = tlo; c.beginPath(); c.roundRect(r[0], r[1], w, h, h / (pod ? 3.2 : 2)); c.fill();
    c.strokeStyle = 'rgba(196,210,255,.22)'; c.lineWidth = 1; c.stroke();
    c.fillStyle = '#eef2f8'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `${waga} ${fs}px ${kroj}`; c.fillText(tekst, x, pod ? y - fs * 0.48 : y + fs * 0.04);
    if (pod) { c.fillStyle = '#aab3c5'; c.font = `400 ${fs * 0.78}px ${SANS}`; c.fillText(pod, x, y + fs * 0.62); }
    c.textAlign = 'left';
    return true;
  }
  function rysujPodpisy(c) {
    const zajete = [];
    if (okruchyEl.childElementCount) zajete.push([0, 0, okruchyEl.offsetWidth + 12, okruchyEl.offsetHeight + 12]);
    zajete.push([0, vh - pod.offsetHeight - 14, pod.offsetWidth + 16, pod.offsetHeight + 14]);
    if (miniWidac()) { mini.hidden = false; zajete.push([vw - mini.offsetWidth - 16, vh - mini.offsetHeight - 16, mini.offsetWidth + 16, mini.offsetHeight + 16]); }
    if (WIELKI) { podpisyWielkie(c, zajete); return; }
    POL.forEach(p => {
      const i = p.w, kand = KAND[i];
      if (!kand.length) return;
      const rola = OP.deklaracje[p.nazwa];
      const krotko = rola ? rola.split(':')[0] : '';
      const podpis = `${krotko ? krotko + ' · ' : ''}${proc((A1[i] - A0[i]) / S)} ${tr('pracy', 'of the work')}`;
      for (const pod2 of [podpis, null]) {
        for (const [d, k] of kand) {
          const [bx, by, s] = blokXY(d, k); const sp = s * z;
          if (sp < 54 || sp > 2600 || d >= zbud) continue;
          const cx = (bx + s / 2 - ox) * z, cy = (by + s / 2 - oy) * z;
          if (cx < 0 || cy < 0 || cx > vw || cy > vh) continue;
          if (pigulka(c, p.nazwa, clamp(cx, 70, vw - 70), clamp(cy, 24, vh - 24), clamp(sp / 11, 11, 19), 650, zajete, 'rgba(8,12,22,.8)', pod2)) return;
        }
      }
    });
    if (z < zFit * 1.6) return;
    for (const k of KROKI_TAKT) {
      const i = k.w; if (WBk[i] < 0 || WBd[i] >= zbud) continue;
      const [bx, by, s] = blokXY(WBd[i], WBk[i]); const sp = s * z;
      if (sp < 64 || sp > 760) continue;
      const X = (bx - ox) * z, Y = (by - oy) * z;
      if (X > vw || Y > vh || X + sp < 0 || Y + sp < 0) continue;
      let t = pierwsza(k.tekst); if (t.length > 30) t = t.slice(0, 29) + '…';
      const fs = 11.5;
      c.font = `600 ${fs}px ${MONO}`;
      const w = c.measureText(t).width + 12;
      pigulka(c, t, X + Math.min(w, sp) / 2 + 4, Y + fs * 0.9 + 4, fs, 600, zajete, 'rgba(20,14,8,.82)', null, MONO);
    }
  }

  /* cały dowód: dzielnice to moduły, kwartały to deklaracje, w środku taktyki */
  const krotko = (n, ile = 2) => { const cz = String(n).split('.'); return cz.length > ile ? cz.slice(-ile).join('.') : String(n); };
  const MODY_PORZ = MODY.map((m, j) => j).sort((a, b) => (A1[MODY[b].w] - A0[MODY[b].w]) - (A1[MODY[a].w] - A0[MODY[a].w]));
  const POL_PORZ = POL.map((p, j) => j).sort((a, b) => (A1[POL[b].w] - A0[POL[b].w]) - (A1[POL[a].w] - A0[POL[a].w]));
  function podpis(c, i, tekst, pod2s, fsMin, fsMax, tlo, zajete, kroj, spMin = 60) {
    for (const pod2 of pod2s) {
      for (const [d, k] of KAND[i]) {
        const [bx, by, s] = blokXY(d, k); const sp = s * z;
        if (sp < spMin || sp > 2600 || d >= zbud) continue;
        const cx = (bx + s / 2 - ox) * z, cy = (by + s / 2 - oy) * z;
        if (cx < 0 || cy < 0 || cx > vw || cy > vh) continue;
        if (pigulka(c, tekst, clamp(cx, 70, vw - 70), clamp(cy, 24, vh - 24), clamp(sp / 11, fsMin, fsMax), 650, zajete, tlo, pod2, kroj)) return true;
      }
    }
    return false;
  }
  function podpisyWielkie(c, zajete) {
    const x0 = ox, y0 = oy, x1 = ox + vw / z, y1 = oy + vh / z;
    const widac = (i, spMin = 60) => { if (WBk[i] < 0 || C0[i] >= zbud) return false; const [bx, by, s] = blokXY(WBd[i], WBk[i]); return bx + s >= x0 && by + s >= y0 && bx <= x1 && by <= y1 && s * z >= spMin; };
    let ile = 0;
    const spMod = 34;   // podpis dzielnicy już przy bloku 34 px, choć pigułka jest większa niż blok (z daleka dzielnice są małe)
    for (const j of MODY_PORZ) {
      const m = MODY[j], i = m.w;
      if (!widac(i, spMod)) continue;
      if (podpis(c, i, krotko(m.n), [`${proc((A1[i] - A0[i]) / S)} ${tr('pracy', 'of the work')}`, null], 10.5, 18, 'rgba(8,12,22,.82)', zajete, SANS, spMod) && ++ile > 60) break;
    }
    if (z < zFit * 2.2) return;
    ile = 0;
    for (const j of POL_PORZ) {
      const p = POL[j], i = p.w;
      if (!widac(i)) continue;
      if (podpis(c, i, krotko(p.nazwa, 1), [p.rodzaj ? `${p.rodzaj} · ${proc((A1[i] - A0[i]) / S)}` : null, null], 9.5, 15, 'rgba(18,24,44,.84)', zajete, MONO) && ++ile > 40) break;
    }
    if (z < zFit * 10) return;
    for (const k of KROKI_TAKT) {
      const i = k.w; if (WBk[i] < 0 || WBd[i] >= zbud) continue;
      const [bx, by, s] = blokXY(WBd[i], WBk[i]); const sp = s * z;
      if (sp < 64 || sp > 760) continue;
      const X = (bx - ox) * z, Y = (by - oy) * z;
      if (X > vw || Y > vh || X + sp < 0 || Y + sp < 0) continue;
      let t = pierwsza(k.tekst); if (t.length > 30) t = t.slice(0, 29) + '…';
      const fs = 11.5;
      c.font = `600 ${fs}px ${MONO}`;
      const w = c.measureText(t).width + 12;
      pigulka(c, t, X + Math.min(w, sp) / 2 + 4, Y + fs * 0.9 + 4, fs, 600, zajete, 'rgba(20,14,8,.82)', null, MONO);
    }
  }

  /* ───────────────────────── samochód, ślad, błyski ───────────────────────── */
  const srodek = d => { const p = PX[d]; return [((p % N) + 0.5 - ox) * z, (((p / N) | 0) + 0.5 - oy) * z]; };
  function rysujAuto(c) {
    if (tau <= 0 || tau >= T || zbud <= 0) return;
    const dN = zbud - 1;
    const wstecz = tempo * zwS * T / BAZA_MS * 900;
    const dP = Math.max(0, Math.floor(aAt(Math.max(0, tau - wstecz)) * KC));
    /* ślad idzie po krzywej: środki kolejnych wyrównanych bloków 4^k sąsiadują ze sobą, więc linia nie skacze */
    let k = 0; while (k < ORD && (dN - dP) / (1 << (2 * k)) > 240) k++;
    const krok = 1 << (2 * k), b0 = Math.floor(dP / krok), b1 = Math.floor(dN / krok), n = b1 - b0 + 1;
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'round';
    if (n > 1) {
      const pts = new Float32Array(n * 2);
      for (let j = 0; j < n; j++) {
        const [bx, by, s] = blokXY((b0 + j) * krok, k);
        pts[2 * j] = (bx + s / 2 - ox) * z; pts[2 * j + 1] = (by + s / 2 - oy) * z;
      }
      const [lx, ly] = srodek(dN); pts[2 * n - 2] = lx; pts[2 * n - 1] = ly;
      const CH = 8, m = n - 1;
      for (let q = 0; q < CH; q++) {
        const a = Math.floor(m * q / CH), b = Math.floor(m * (q + 1) / CH); if (b <= a) continue;
        c.beginPath(); c.moveTo(pts[2 * a], pts[2 * a + 1]);
        for (let j = a + 1; j <= b; j++) c.lineTo(pts[2 * j], pts[2 * j + 1]);
        const f = (q + 1) / CH;
        c.strokeStyle = `rgba(120,190,255,${(0.08 + 0.62 * f * f).toFixed(3)})`;
        c.lineWidth = clamp(z * 0.7, 2.2, 7) * (0.45 + 0.55 * f); c.stroke();
      }
    }
    const [hx, hy] = srodek(dN), R = clamp(z * 2.4, 8, 28);
    const g = c.createRadialGradient(hx, hy, 0, hx, hy, R);
    g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.22, 'rgba(170,220,255,.8)'); g.addColorStop(1, 'rgba(80,150,255,0)');
    c.fillStyle = g; c.beginPath(); c.arc(hx, hy, R, 0, 2 * Math.PI); c.fill();
    c.restore();
  }
  let bly = [], wskT1 = 0;
  function zbierzBlyski(teraz) {
    if (!RUCH) return;
    let ile = 0;
    while (wskT1 < NW && T1[BY_T1[wskT1]] <= tau) {
      const i = BY_T1[wskT1++];
      if (WBk[i] < 0 || ile > 16) continue;
      const s = 1 << WBk[i], sp = s * z;
      if (sp < 22 && !(WY[i] === 2 && sp >= 10)) continue;
      const [bx, by] = blokXY(WBd[i], WBk[i]);
      const cx = (bx + s / 2 - ox) * z, cy = (by + s / 2 - oy) * z;
      if (cx < -20 || cy < -20 || cx > vw + 20 || cy > vh + 20) continue;
      bly.push({ i, t0: teraz, ok: WY[i] !== 2 && WY[i] !== 3, r0: clamp(sp * 0.18, 5, 40) });
      ile++;
    }
    if (bly.length > 40) bly = bly.slice(-40);
  }
  function rysujBlyski(c, teraz) {
    if (!bly.length) return;
    c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
    bly = bly.filter(b => teraz - b.t0 < 800);
    for (const b of bly) {
      const f = (teraz - b.t0) / 800, i = b.i;
      const s = 1 << WBk[i], [bx, by] = blokXY(WBd[i], WBk[i]);
      const cx = (bx + s / 2 - ox) * z, cy = (by + s / 2 - oy) * z, al = Math.pow(1 - f, 1.6);
      c.strokeStyle = b.ok ? `rgba(83,197,86,${al})` : `rgba(255,122,110,${al})`; c.lineWidth = 2;
      c.beginPath(); c.arc(cx, cy, b.r0 + f * 22, 0, 2 * Math.PI); c.stroke();
      c.fillStyle = b.ok ? `rgba(160,240,160,${al})` : `rgba(255,150,140,${al})`;
      c.font = `700 ${clamp(b.r0 * 0.9, 10, 20)}px ${SANS}`; c.fillText(b.ok ? '✓' : '✗', cx, cy);
    }
    c.restore();
  }

  /* ───────────────────────── rysowanie mapy ───────────────────────── */
  const pod = $('md-pod');
  function rysuj(teraz) {
    brudno = false;
    if (brud) { mctx.putImageData(obraz, 0, 0, brud[0], brud[1], brud[2] - brud[0] + 1, brud[3] - brud[1] + 1); brud = null; }
    const c = ctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = '#0d1322'; c.fillRect(0, 0, vw, vh);
    c.strokeStyle = 'rgba(196,210,255,.14)'; c.lineWidth = 1; c.strokeRect((0 - ox) * z - 0.5, (0 - oy) * z - 0.5, N * z + 1, N * z + 1);
    const sx0 = Math.max(0, ox), sy0 = Math.max(0, oy), sx1 = Math.min(N, ox + vw / z), sy1 = Math.min(N, oy + vh / z);
    if (sx1 > sx0 && sy1 > sy0) {
      c.imageSmoothingEnabled = z < 1;
      if (WIELKI) {
        c.fillStyle = css(LAND); c.fillRect((sx0 - ox) * z, (sy0 - oy) * z, (sx1 - sx0) * z, (sy1 - sy0) * z);
        const pa = planAlfa();
        if (pa > 0.004) {
          if (planBrud) malujPlan();
          c.globalAlpha = pa; c.drawImage(plan, sx0, sy0, sx1 - sx0, sy1 - sy0, (sx0 - ox) * z, (sy0 - oy) * z, (sx1 - sx0) * z, (sy1 - sy0) * z); c.globalAlpha = 1;
        }
      }
      c.drawImage(mapa, sx0, sy0, sx1 - sx0, sy1 - sy0, (sx0 - ox) * z, (sy0 - oy) * z, (sx1 - sx0) * z, (sy1 - sy0) * z);
      if (WIELKI && z < 4) {
        const g = z >= 1 ? GR[0] : z >= 0.5 ? GR[1] : GR[2], f = 1 << g.L;
        if (g.brud) { const b = g.brud; g.cx.putImageData(g.im, 0, 0, b[0], b[1], b[2] - b[0] + 1, b[3] - b[1] + 1); g.brud = null; }
        c.imageSmoothingEnabled = false; c.globalAlpha = clamp((4 - z) / 2, 0, 1);
        c.drawImage(g.cv, sx0 / f, sy0 / f, (sx1 - sx0) / f, (sy1 - sy0) / f, (sx0 - ox) * z, (sy0 - oy) * z, (sx1 - sx0) * z, (sy1 - sy0) * z);
        c.globalAlpha = 1;
      }
    }
    rysujSiatke(c);
    rysujUlice(c);
    rysujKarty(c);
    rysujPodpisy(c);
    if (tau > 0 && tau < T && zbud > 0) {
      const f = OWN[zbud - 1];
      if (f >= 0) {
        const lan = lancuch(f);
        rysujKontur(c, lan[0], 'rgba(255,255,255,.28)', 2);
        const tk = lan.slice().reverse().find(q => KROK_W[q] >= 0 && !GRUP.has(KROKI[KROK_W[q]].rodzaj));
        if (tk !== undefined && tk !== lan[0]) rysujKontur(c, tk, 'rgba(154,208,255,.75)', 1.6);
        if (f !== lan[0] && (A1[f] - A0[f]) * KC * z * z > 30) rysujKontur(c, f, 'rgba(255,255,255,.85)', 1.2);
      }
    }
    if (najechany >= 0 && najechany !== wybrany) rysujKontur(c, najechany, 'rgba(255,255,255,.75)', 1.2, [4, 3]);
    if (wybrany >= 0) rysujKontur(c, wybrany, '#e8b84f', 2.2);
    rysujAuto(c);
    rysujBlyski(c, teraz);
    if (obszar) {
      const [a, b, e, f] = obszar.prost;
      c.fillStyle = 'rgba(154,208,255,.08)'; c.fillRect((a - ox) * z, (b - oy) * z, (e - a) * z, (f - b) * z);
      c.setLineDash([6, 4]); c.strokeStyle = '#9ad0ff'; c.lineWidth = 1.5; c.strokeRect((a - ox) * z, (b - oy) * z, (e - a) * z, (f - b) * z); c.setLineDash([]);
    }
    rysujMini();
    okruchy();
    const kom = z;
    const opisSkali = kom < 1
      ? (EN ? `1 pixel ≈ ${nf(1 / (kom * kom) / KC, 1)} allocations · Hilbert curve` : `1 piksel ≈ ${nf(1 / (kom * kom) / KC, 1)} przydziału · krzywa Hilberta`)
      : tr(`komórka ${nf(kom, kom < 10 ? 1 : 0)} px ≈ ${nf(1 / KC, 2)} przydziału`, `cell ${nf(kom, kom < 10 ? 1 : 0)} px ≈ ${nf(1 / KC, 2)} allocations`) + (kom >= 4 ? tr(' · ulice = granice kroków', ' · streets = step boundaries') : '') + (kom >= 2.6 ? tr(' · tekst: zapis Leana', ' · text: Lean record') : '');
    if (opisSkali !== pod.textContent) pod.textContent = opisSkali;
  }

  /* minimapa */
  const mini = $('md-mini'), miniC = $('md-mini-plotno'), miniX = miniC.getContext('2d');
  function miniWidac() { return z > zFit * 1.8; }
  function rysujMini() {
    const widac = miniWidac();
    mini.hidden = !widac;
    if (!widac) return;
    const W = miniC.width;
    miniX.imageSmoothingEnabled = true;
    miniX.fillStyle = WIELKI ? css(LAND) : '#0d1322'; miniX.fillRect(0, 0, W, W);   // cały dowód: niezbudowane komórki są przezroczyste
    miniX.drawImage(mapa, 0, 0, N, N, 0, 0, W, W);
    const f = W / N;
    miniX.strokeStyle = '#ffffff'; miniX.lineWidth = 2;
    miniX.strokeRect(ox * f, oy * f, vw / z * f, vh / z * f);
  }
  mini.addEventListener('click', e => {
    const r = mini.getBoundingClientRect();
    lec((e.clientX - r.left) / r.width * N, (e.clientY - r.top) / r.height * N, z, 400);
  });

  /* łańcuch przodków (od korzenia) */
  function lancuch(i) { const o = []; for (let q = i; q >= 0; q = PAR[q]) o.push(q); return o.reverse(); }

  /* okruchy: gdzie jest środek widoku */
  const okruchyEl = $('md-okruchy');
  let okruchyDla = -2;
  function okruchy() {
    let w = -1;
    if (z >= zFit * 2.2) {
      const cx = Math.floor(ox + vw / 2 / z), cy = Math.floor(oy + vh / 2 / z);
      if (cx >= 0 && cy >= 0 && cx < N && cy < N) { const d = DX[cy * N + cx]; if (d < zbud) w = OWN[d]; }
    }
    if (w === okruchyDla) return;
    okruchyDla = w;
    if (w < 0) { okruchyEl.innerHTML = ''; return; }
    let lan = lancuch(w).filter((q, j, a) => j === 0 || j === a.length - 1 || !(KLN[KL[q]] === 'Elab.step' && GRUP.has(TGN[TG[q]])));
    const pokaz = lan.length > 7 ? [lan[0], lan[1], -1, ...lan.slice(-4)] : lan;
    okruchyEl.innerHTML = pokaz.map(q => q < 0 ? '<button type="button" disabled>…</button>'
      : `<button type="button" data-w="${q}" title="${esc(KLP(KLN[KL[q]]) + ': ' + pierwsza(TXT[TX[q]]))}">${esc(etykieta(q))}</button>`).join('');
  }
  okruchyEl.addEventListener('click', e => { const b = e.target.closest('button[data-w]'); if (b) { wybierz(+b.dataset.w); lecDoWezla(+b.dataset.w); } });
  function etykieta(q) {
    const k = KLN[KL[q]];
    if (k === 'moduł') return MODY[MO[q]] ? MODY[MO[q]].n : tr('moduł', 'module');
    if (k === 'polecenie') return POL[PO[q]] ? krotko(POL[PO[q]].nazwa, 2) : tr('polecenie', 'command');
    if (k === 'Elab.command' && WIELKI) return 'Elab.command';
    if (k === 'Elab.command') return POL[PO[q]] ? POL[PO[q]].nazwa : tr('polecenie', 'command');
    if (KROK_W[q] >= 0) { const t = pierwsza(KROKI[KROK_W[q]].tekst); return t.length > 26 ? t.slice(0, 25) + '…' : t; }
    return k;
  }

  /* ───────────────────────── czas i odtwarzanie ───────────────────────── */
  const zegar = $('md-zegar'), grajB = $('md-graj');
  let ostatniUi = 0;
  function ustawTau(t, skok) {
    const bylo = tau;
    tau = clamp(t, 0, T);
    ustawZbud(tau >= T ? NN : Math.floor(aAt(tau) * KC));
    if (tau < bylo || skok) { let lo = 0, hi = NW; while (lo < hi) { const m = (lo + hi) >> 1; if (T1[BY_T1[m]] <= tau) lo = m + 1; else hi = m; } wskT1 = lo; bly = []; }
    brudno = true; osBrud2 = true;
  }
  function graj() {
    if (tau >= T) ustawTau(0, true);
    gra = true; odznacz(); aktualizujPrzycisk();
  }
  function pauza() { gra = false; aktualizujPrzycisk(); uiTeraz(true); }
  function aktualizujPrzycisk() {
    grajB.innerHTML = gra
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4.5h4.2v15H6zM13.8 4.5H18v15h-4.2z" fill="currentColor"/></svg><span>' + tr('Pauza', 'Pause') + '</span>'
      : `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15L19.5 12z" fill="currentColor"/></svg><span>${tau >= T ? tr('Od nowa', 'Restart') : tau > 0 ? tr('Dalej', 'Continue') : tr('Buduj', 'Build')}</span>`;
    grajB.setAttribute('aria-label', gra ? tr('Pauza', 'Pause') : tr('Odtwarzaj', 'Play'));
  }
  function aktualizujZegar() {
    const wolno = gra && zwS < 0.9 ? ` · <span title="${tr('Przy przybliżeniu czas zwalnia, żeby było widać pracę', 'When zoomed in, time slows down so that the work stays visible')}">${tr('zwolnione', 'slowed down')} ${nf(1 / zwS, 0)}×</span>` : '';
    zegar.innerHTML = `<b>${czas(tau)}</b> ${tr('z', 'of')} ${czas(T)} · ${proc(tau >= T ? 1 : aAt(tau) / S)} ${tr('przydziałów', 'of allocations')}${wolno}`;
  }
  grajB.addEventListener('click', () => (gra ? pauza() : graj()));
  $('md-odnowa').addEventListener('click', () => { ustawTau(0, true); graj(); });
  $('md-tempo').addEventListener('change', e => { tempo = +e.target.value || 1; });

  /* ───────────────────────── pętla ───────────────────────── */
  let ostatnio = performance.now();
  function klatka(teraz) {
    const dt = Math.min(64, teraz - ostatnio); ostatnio = teraz;
    if (lot) {
      const f = clamp((teraz - lot.t0) / lot.ms, 0, 1), e = ease(f);
      z = Math.exp(Math.log(lot.z0) + (Math.log(lot.z1) - Math.log(lot.z0)) * e);
      const cx = lot.x0 + (lot.x1 - lot.x0) * e, cy = lot.y0 + (lot.y1 - lot.y0) * e;
      ox = cx - vw / 2 / z; oy = cy - vh / 2 / z; ograniczWidok(); brudno = true;
      if (f >= 1) lot = null;
    }
    if (gra) {
      /* czas zwalnia tam, gdzie się patrzy: przy przybliżeniu, gdy praca toczy się na ekranie (albo kamera za nią jedzie),
         widoczny obszar zapełnia się w około 12 s zamiast w ułamku sekundy */
      let zw = 1;
      if (z > zFit * 1.5 && zbud > 0 && zbud < NN) {
        const q = PX[zbud - 1], sx = ((q % N) + 0.5 - ox) * z, sy = (((q / N) | 0) + 0.5 - oy) * z;
        const naEkranie = sx > -vw * 0.1 && sx < vw * 1.1 && sy > -vh * 0.1 && sy < vh * 1.1;
        if (naEkranie || sledzEl.checked) zw = clamp((vw / z) * (vh / z) / 12 / (NN / (BAZA_MS / 1000)), ZW_MIN, 1);
      }
      zwS += (zw - zwS) * (1 - Math.pow(0.8, dt / 16.7));
      if (Math.abs(zwS - zw) < 1e-4) zwS = zw;
      ustawTau(tau + dt * tempo * zwS * T / BAZA_MS);
      if (sledzEl.checked && !ciag && !lot && z > zFit * 1.5 && zbud > 0 && zbud < NN) {
        /* kamera za budową: gdy miejsce pracy wychodzi poza środkowe 60 % widoku, widok płynnie do niego dojeżdża */
        const p = PX[zbud - 1], kx = (p % N) + 0.5, ky = ((p / N) | 0) + 0.5;
        const sx = (kx - ox) * z, sy = (ky - oy) * z;
        if (sx < vw * 0.2 || sx > vw * 0.8 || sy < vh * 0.2 || sy > vh * 0.8) sledzCel = true;
        if (sledzCel) {
          const f = 1 - Math.pow(0.9, dt / 16.7);
          ox += (kx - vw / 2 / z - ox) * f; oy += (ky - vh / 2 / z - oy) * f; ograniczWidok(); brudno = true;
          if (Math.abs(sx - vw / 2) < 6 && Math.abs(sy - vh / 2) < 6) sledzCel = false;
        }
      }
      zbierzBlyski(teraz);
      if (tau >= T) { gra = false; aktualizujPrzycisk(); uiTeraz(true); }
    }
    if (brudno || gra || bly.length) rysuj(teraz);
    if (osBrud || osBrud2 || gra) rysujOs();
    if (teraz - ostatniUi > 120 && (gra || zegarBrud)) { ostatniUi = teraz; zegarBrud = false; aktualizujZegar(); uiTeraz(false); kodBiezacy(); }
    requestAnimationFrame(klatka);
  }
  let zegarBrud = true, sledzCel = false, zwS = 1;
  const sledzEl = $('md-sledz');

  /* ───────────────────────── wskazywanie na mapie ───────────────────────── */
  const dymek = $('md-dymek'), wskazowka = $('md-wskazowka');
  let ciag = null, aktywna = false, wznow = false;
  const doc = e => { const r = plotno.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function wezelPod(sx, sy) {
    const x = Math.floor(sx / z + ox), y = Math.floor(sy / z + oy);
    if (x < 0 || y < 0 || x >= N || y >= N) return -1;
    const d = DX[y * N + x];
    return d < zbud ? OWN[d] : -1;
  }
  function szczegolPod(sx, sy, i) {
    if (!SZK || i < 0) return '';
    const x = Math.floor(sx / z + ox), y = Math.floor(sy / z + oy);
    if (x < 0 || y < 0 || x >= N || y >= N) return '';
    const d = DX[y * N + x], k = SZK[d], zl = SZH[d] >> 6;
    if (k === 255) return '';
    if (zl === 3) return '<div class="md-dym-sz">' + tr('Polecenie elaborowane drugi raz bez profilera (pod profilerem przekroczyło limit): ', 'Command elaborated a second time without the profiler (it exceeded the limit under the profiler): ')
      + '<small>' + tr('czas i przydziały zmierzone, ale śladu w środku nie ma, stąd kreskowanie.', 'time and allocations measured, but there is no trace inside, hence the hatching.') + '</small></div>';
    if (SZG[d] <= GL[i]) return '';   // własna praca zachowanego kroku
    const wyn = zl === 1 ? ' · <span class="md-st-no">' + tr('w porzuconej próbie', 'in an abandoned attempt') + '</span>' : zl === 2 ? ' · <span class="md-st-wy">' + tr('w wyjątku', 'in an exception') + '</span>' : '';
    return `<div class="md-dym-sz">${tr('W tym miejscu', 'Here')}: <b>[${esc(KLP(KLN[k]))}]</b> · ${esc(SEK[KL_SEK[k]].nazwa)}${wyn} · ${tr('poziom', 'level')} ${SZG[d]}<br>`
      + `<small>${tr('krok poniżej progu tekstu, wewnątrz powyższego (z pełnego zapisu: klasa, wynik, poziom i granice)', 'step below the text threshold, inside the one above (from the full record: class, result, level and boundaries)')}</small></div>`;
  }
  function pokazDymek(sx, sy, i) {
    if (i < 0) { dymek.hidden = true; return; }
    const k = KLN[KL[i]], op = OP.klasy[k];
    const st = WY[i] === 1 ? '<span class="md-st-ok">✓</span>' : WY[i] === 2 ? '<span class="md-st-no">' + tr('✗ nie pasuje', '✗ no match') + '</span>' : WY[i] === 3 ? '<span class="md-st-wy">' + tr('! wyjątek', '! exception') + '</span>' : '';
    const l = LIN[i];
    dymek.innerHTML = `<b>[${esc(KLP(k))}]</b> ${st} · ${esc(SEK[SEKN[i]].nazwa)}<code>${esc(TXT[TX[i]].split('\n').slice(0, 4).join('\n'))}</code>`
      + `<div>${nf(A1[i] - A0[i])} ${tr('przydz.', 'alloc.')} (${proc((A1[i] - A0[i]) / S)}) · ${czas(T1[i] - T0[i])}${l > 0 ? tr(' · wiersz ', ' · line ') + l : ''}</div>`
      + (op ? `<div>${esc(op.ludzku)}</div>` : '') + szczegolPod(sx, sy, i);
    dymek.hidden = false;
    const r = mapaEl.getBoundingClientRect(), w = dymek.offsetWidth, h = dymek.offsetHeight;
    let x = sx + 16, y = sy + 16;
    if (x + w > r.width - 8) x = sx - w - 12;
    if (y + h > r.height - 8) y = sy - h - 12;
    dymek.style.transform = `translate(${Math.max(4, x)}px, ${Math.max(4, y)}px)`;
  }
  mapaEl.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    aktywna = true;
    if (e.pointerType === 'touch') { dotyki.set(e.pointerId, doc(e)); if (dotyki.size === 2) { const [p, q] = [...dotyki.values()]; szczypanie = { d: Math.hypot(p[0] - q[0], p[1] - q[1]), z }; } }
    const [sx, sy] = doc(e);
    ciag = { sx, sy, ox, oy, shift: e.shiftKey, ruch: false, id: e.pointerId, typ: e.pointerType };
    if (e.pointerType !== 'touch') mapaEl.setPointerCapture(e.pointerId);
  });
  const dotyki = new Map(); let szczypanie = null;
  mapaEl.addEventListener('pointermove', e => {
    const [sx, sy] = doc(e);
    if (e.pointerType === 'touch' && dotyki.has(e.pointerId)) {
      dotyki.set(e.pointerId, [sx, sy]);
      if (dotyki.size === 2 && szczypanie) {
        const [p, q] = [...dotyki.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
        przybliz((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (szczypanie.z * d / szczypanie.d) / z);
        if (ciag) ciag.ruch = true;
        return;
      }
    }
    if (ciag && ciag.id === e.pointerId) {
      const dx = sx - ciag.sx, dy = sy - ciag.sy;
      if (!ciag.ruch && Math.hypot(dx, dy) > 4) ciag.ruch = true;
      if (ciag.ruch) {
        if (ciag.shift) {
          const a = [ciag.sx / z + ox, ciag.sy / z + oy], b = [sx / z + ox, sy / z + oy];
          obszar = { prost: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])], tymczas: true };
          brudno = true;
        } else if (ciag.typ !== 'touch') {
          ox = ciag.ox - dx / z; oy = ciag.oy - dy / z; ograniczWidok(); brudno = true; lot = null;
          if (gra && sledzEl.checked) { sledzEl.checked = false; sledzCel = false; }
          mapaEl.classList.add('ciagnie');
        }
        dymek.hidden = true;
        return;
      }
    }
    const i = wezelPod(sx, sy);
    if (i !== najechany) { najechany = i; brudno = true; }
    pokazDymek(sx, sy, i);
  });
  function koniecCiagu(e) {
    if (e.pointerType === 'touch') { dotyki.delete(e.pointerId); if (dotyki.size < 2) szczypanie = null; }
    if (!ciag || ciag.id !== e.pointerId) return;
    const c = ciag; ciag = null; mapaEl.classList.remove('ciagnie');
    if (e.type === 'pointercancel') return;
    if (c.shift && c.ruch && obszar) { obszar.tymczas = false; pokazObszar(); return; }
    if (!c.ruch) {
      const [sx, sy] = doc(e);
      const i = wezelPod(sx, sy);
      if (i >= 0) { if (gra) pauza(); wybierz(i); } else odznacz();
    }
  }
  mapaEl.addEventListener('pointerup', koniecCiagu);
  mapaEl.addEventListener('pointercancel', koniecCiagu);
  mapaEl.addEventListener('pointerleave', () => {
    najechany = -1; dymek.hidden = true; brudno = true;
    if (wznow) { wznow = false; graj(); }
  });
  mapaEl.addEventListener('pointerenter', () => { if ($('md-stopuj').checked && gra) { wznow = true; gra = false; aktualizujPrzycisk(); } });
  mapaEl.addEventListener('dblclick', e => { const [sx, sy] = doc(e); const i = wezelPod(sx, sy); if (i >= 0) lecDoWezla(i); else przybliz(sx, sy, 2); });
  let wskTimer = 0;
  mapaEl.addEventListener('wheel', e => {
    if (!(aktywna || e.ctrlKey || e.metaKey)) {
      wskazowka.classList.add('widac'); clearTimeout(wskTimer); wskTimer = setTimeout(() => wskazowka.classList.remove('widac'), 1400);
      return;
    }
    e.preventDefault();
    const [sx, sy] = doc(e);
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    przybliz(sx, sy, Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0018)));
  }, { passive: false });
  document.addEventListener('pointerdown', e => { if (!mapaEl.contains(e.target)) aktywna = false; });
  mapaEl.addEventListener('keydown', e => {
    const k = e.key;
    if (k === ' ') { e.preventDefault(); gra ? pauza() : graj(); }
    else if (k === '+' || k === '=') przybliz(vw / 2, vh / 2, 1.5);
    else if (k === '-' || k === '_') przybliz(vw / 2, vh / 2, 1 / 1.5);
    else if (k === '0') lec(N / 2, N / 2, zFit);
    else if (k === 'Escape') { odznacz(); obszar = null; brudno = true; }
    else if (k.startsWith('Arrow')) {
      e.preventDefault();
      const st = 60 / z;
      if (k === 'ArrowLeft') ox -= st; if (k === 'ArrowRight') ox += st; if (k === 'ArrowUp') oy -= st; if (k === 'ArrowDown') oy += st;
      ograniczWidok(); brudno = true;
    } else return;
  });
  $('md-przybliz').addEventListener('click', () => lec(ox + vw / 2 / z, oy + vh / 2 / z, z * 2, 380));
  $('md-oddal').addEventListener('click', () => lec(ox + vw / 2 / z, oy + vh / 2 / z, z / 2, 380));
  $('md-calosc').addEventListener('click', () => lec(N / 2, N / 2, zFit));

  /* ───────────────────────── inspektor ───────────────────────── */
  const insp = $('md-insp'), tytul = $('md-bok-tytul'), wroc = $('md-wroc');
  const tabL = $('md-tab-lean'), tabH = $('md-tab-ludzku');
  function ustawZakladke(z2) {
    zakladka = z2; tabL.setAttribute('aria-selected', z2 === 'lean'); tabH.setAttribute('aria-selected', z2 === 'ludzku');
    renderInsp();
  }
  tabL.addEventListener('click', () => ustawZakladke('lean'));
  tabH.addEventListener('click', () => ustawZakladke('ludzku'));
  wroc.addEventListener('click', () => odznacz());
  insp.addEventListener('click', e => {
    const b = e.target.closest('[data-w]');
    if (b) { const i = +b.dataset.w; wybierz(i); lecDoWezla(i); return; }
    const l = e.target.closest('[data-l]');
    if (l) { przypnij(+l.dataset.l); return; }
    const m = e.target.closest('[data-mod]');
    if (m) { const i = MODY[+m.dataset.mod].w; wybierz(i); lecDoWezla(i); }
  });
  function wybierz(i) {
    if (gra) { gra = false; aktualizujPrzycisk(); }
    wybrany = i; obszar = null; widok = 'wezel'; brudno = true; osBrud2 = true;
    renderInsp(); kodZaznacz();
  }
  function odznacz() {
    if (wybrany < 0 && !obszar && widok === 'teraz') return;
    wybrany = -1; obszar = null; widok = 'teraz'; brudno = true; osBrud2 = true;
    renderInsp(); kodZaznacz();
  }
  function renderInsp() {
    wroc.hidden = widok === 'teraz';
    if (widok === 'wezel' && wybrany >= 0) { tytul.textContent = tr('Krok', 'Step'); insp.innerHTML = zakladka === 'lean' ? leanWezla(wybrany) : ludzkuWezla(wybrany); }
    else if (widok === 'obszar' && obszar && obszar.st) { tytul.textContent = tr('Obszar', 'Area'); insp.innerHTML = zakladka === 'lean' ? leanObszaru(obszar.st) : ludzkuObszaru(obszar.st); }
    else { widok = 'teraz'; tytul.textContent = tau >= T ? tr('Gotowe', 'Done') : tr('Teraz', 'Now'); insp.innerHTML = zakladka === 'lean' ? leanTeraz() : ludzkuTeraz(); }
    AP.sieroty(insp);
  }
  let ostatnieTeraz = '';
  function uiTeraz(wymus) {
    if (widok !== 'teraz') return;
    const f = tau > 0 && tau < T && zbud > 0 ? OWN[zbud - 1] : -1;
    const klucz = `${zakladka}|${f}|${tau >= T}|${tau <= 0}`;
    if (!wymus && klucz === ostatnieTeraz) { const z2 = insp.querySelector('[data-tau]'); if (z2) z2.textContent = czas(tau); return; }
    ostatnieTeraz = klucz;
    renderInsp();
  }
  const kwadrat = i => `<i style="background:${NCS[i]}"></i>`;
  const lnSt = i => `<span class="${['d', 'ok', 'no', 'wy'][WY[i]]}">${LEAN_ST[WY[i]]}</span>`;
  function celHtml(g) {
    const h = g.hipotezy.map(x => `<span class="h">${esc(x.nazwy.join(' '))} : ${esc(x.typ)}</span>`).join('\n');
    return `<pre class="md-cel">${g.tag ? `<span class="h">case ${esc(g.tag)}</span>\n` : ''}${h}${h ? '\n' : ''}<span class="t">⊢ ${esc(g.teza)}</span></pre>`;
  }
  function cele(lista, puste) { return lista.length ? lista.slice(0, 4).map(celHtml).join('') + (lista.length > 4 ? `<p>${tr('… i', '… and')} ${lista.length - 4} ${tr('więcej', 'more')}</p>` : '') : `<p>${puste}</p>`; }
  function sladLean(i, ileDzieci) {
    const k = KLN[KL[i]];
    let s = `<span class="c">[${esc(KLP(k))}]</span> ${lnSt(i)} ${esc(TXT[TX[i]])}`;
    const ks = KIDS[i];
    for (const c of ks.slice(0, ileDzieci)) {
      s += `\n  <span class="md-lnk" data-w="${c}"><span class="c">[${esc(KLP(KLN[KL[c]]))}]</span></span> ${lnSt(c)} ${esc(pierwsza(TXT[TX[c]]))}${KIDS[c].length ? ' <span class="d">▶</span>' : ''}`;
    }
    if (ks.length > ileDzieci) { const r = ks.length - ileDzieci; s += EN ? `\n  <span class="d">… ${r} more ${pn(r, 'step', 'steps')}</span>` : `\n  <span class="d">… jeszcze ${r} ${pl(r, 'krok', 'kroki', 'kroków')}</span>`; }
    return `<pre class="md-tr">${s}</pre>`;
  }
  /* łańcuch przodków z połączonymi powtórzeniami (taktyka i jej rozwinięcie mają ten sam zapis) */
  function zwiniety(i, opis) {
    const lan = [];
    for (const q of lancuch(i)) {
      const o = lan[lan.length - 1];
      if (o && KL[o.q] === KL[q] && opis(o.q) === opis(q)) { o.q = q; o.n++; } else lan.push({ q, n: 1 });
    }
    return lan;
  }
  const wpis = (o, opis) => `<li data-w="${o.q}">${kwadrat(o.q)}<code>${esc(opis(o.q))}</code><span>${esc(KLP(KLN[KL[o.q]]))}${o.n > 1 ? ' ×' + o.n : ''}</span></li>`;
  function sciezka(i) {
    return `<ul class="md-stos">${zwiniety(i, etykieta).map(o => wpis(o, etykieta)).join('')}</ul>`;
  }
  function opisKroku(kr) {
    const t = OP.taktyki[kr.rodzaj];
    return t ? t : null;
  }
  function leanWezla(i) {
    const k = KLN[KL[i]], op = OP.klasy[k] || {}, kr = KROK_W[i] >= 0 ? KROKI[KROK_W[i]] : null;
    const tag = TGN[TG[i]];
    let h = `<h3>${tr('Ślad Leana', 'Lean trace')}</h3>${sladLean(i, 40)}`;
    h += '<dl class="md-dl">';
    h += `<dt>${tr('Klasa', 'Class')}</dt><dd><code>${esc(KLP(k))}</code> · ${esc(SEK[SEKN[i]].nazwa)}</dd>`;
    if (op.funkcja && op.funkcja !== '—') h += `<dt>${tr('Funkcja', 'Function')}</dt><dd><code>${esc(op.funkcja)}</code>${op.miejsce ? `<br><code>${esc(op.miejsce)}</code>` : ''}</dd>`;
    if (op.lean) h += `<dt>${tr('Co robi Lean', 'What Lean does')}</dt><dd>${esc(op.lean)}</dd>`;
    if (k === 'Elab.step' && tag) {
      const term = TXT[TX[i]].startsWith('expected type:');
      h += `<dt>${tr('Składnia', 'Syntax')}</dt><dd><code>${esc(tag)}</code>${term ? tr(' · wyrażenie', ' · expression') + (OP.wyrazenia[tag] ? ': ' + esc(OP.wyrazenia[tag]) : '') : tr(' · taktyka', ' · tactic')}</dd>`;
    }
    h += `<dt>${tr('Przydziały', 'Allocations')}</dt><dd><b>${nf(A1[i] - A0[i])}</b> (${proc((A1[i] - A0[i]) / S)} ${WIELKI ? tr('dowodu', 'of the proof') : tr('pliku', 'of the file')}), ${tr('własne', 'own')} ${nf(SELF[i])}</dd>`;
    h += `<dt>${tr('Czas', 'Time')}</dt><dd><b>${czas(T1[i] - T0[i])}</b>, ${tr('od', 'from')} ${czas(T0[i])} ${IP[i] ? (WIELKI ? tr('(w obrębie polecenia rozłożony proporcjonalnie do przydziałów; polecenie zmierzone)', '(spread within the command in proportion to allocations; the command itself was measured)') : tr('(rozłożony z kroku wyżej: w przebiegu z czasem ten krok nie zostawił śladu)', '(spread from the step above: in the timed run this step left no trace)')) : tr('(zmierzony)', '(measured)')}</dd>`;
    h += `<dt>${tr('Głębokość', 'Depth')}</dt><dd>${GL[i]} · ${tr('kroków w środku', 'steps inside')}: ${SUBEND[i] - POS[i] - 1}</dd>`;
    if (WIELKI && MO[i] >= 0) h += `<dt>${tr('Moduł', 'Module')}</dt><dd>${linkModulu(MO[i], LIN[i])}</dd>`;
    else if (LIN[i] > 0) h += `<dt>${tr('Wiersz', 'Line')}</dt><dd><button type="button" class="md-lnk" data-l="${LIN[i]}">${LIN[i]}</button>: <code>${esc(SRC[LIN[i] - 1].trim())}</code></dd>`;
    h += '</dl>';
    if (kr && !Array.isArray(kr.przed)) {
      const t = opisKroku(kr);
      h += `<h3>${tr('Taktyka · wiersz', 'Tactic · line')} ${kr.od.linia}</h3><p><code>${esc(kr.tekst)}</code>${t ? ' — ' + esc(t.lean) : ''}</p>`;
      if (kr.teza) h += `<h3>${tr('Cel przed krokiem', 'Goal before the step')}</h3><pre class="md-cel"><span class="t">⊢ ${esc(kr.teza)}</span></pre>`;
      h += `<dl class="md-dl"><dt>${tr('Cele', 'Goals')}</dt><dd>${kr.cele[0]} → <b>${kr.cele[1]}</b></dd></dl>`;
    } else if (kr) {
      const t = opisKroku(kr);
      h += `<h3>${tr('Taktyka · wiersz', 'Tactic · line')} ${kr.od.linia}</h3><p><code>${esc(kr.tekst)}</code>${t ? ' — ' + esc(t.lean) : ''}</p>`;
      h += `<h3>${tr('Cele przed', 'Goals before')}</h3>${cele(kr.przed, tr('brak celów', 'no goals'))}`;
      h += `<h3>${tr('Cele po', 'Goals after')}</h3>${cele(kr.po, tr('Brak celów: ta część dowodu jest zamknięta.', 'No goals: this part of the proof is closed.'))}`;
      h += `<dl class="md-dl"><dt>${tr('Metazmienne', 'Metavariables')}</dt><dd>${kr.mv[0]} (${tr('przypisane', 'assigned')} ${kr.mv[1]}) → ${kr.mv[2]} (${tr('przypisane', 'assigned')} ${kr.mv[3]})</dd>`;
      h += `<dt>${tr('Term dowodu', 'Proof term')}</dt><dd>${kr.term[0]} → <b>${kr.term[2]}</b> ${tr('różnych podtermów; dziury', 'distinct subterms; holes')} ${kr.term[1]} → ${kr.term[3]}</dd>`;
      if (kr.stale.length) h += `<dt>${tr('Stałe w termie', 'Constants in the term')}</dt><dd>${kr.stale.slice(0, 24).map(s => `<code>${esc(s)}</code>${(D.stale[s] || []).length ? '<sup>A</sup>' : ''}`).join(', ')}${kr.stale.length > 24 ? ' …' : ''}<br><small>${tr('A: stała zależy od aksjomatów', 'A: the constant depends on axioms')}</small></dd>`;
      h += '</dl>';
    }
    h += `<h3>${tr('Droga od polecenia', 'Path from the command')}</h3>${sciezka(i)}`;
    return h;
  }
  function wynikPoLudzku(i) {
    const k = KLN[KL[i]], w = WY[i];
    const rodz = k.startsWith('Meta.isDefEq') || k === 'Meta.isLevelDefEq' ? 'dop' : k.startsWith('Meta.synthInstance') ? 'inst' : k === 'Kernel' || k === 'addDecl' ? 'jad' : k === 'Elab.step' ? 'krok' : '';
    if (w === 2) {
      const r = { dop: tr('Nie pasuje: wyrażenia nie są równe. Lean wycofuje przypisania z tej próby i szuka innej drogi.', 'No match: the expressions are not equal. Lean undoes the assignments of this attempt and looks for another route.'),
        inst: tr('Ta droga nie dała instancji; Lean próbuje następnej kandydatki.', 'This route gave no instance; Lean tries the next candidate.') }[rodz] || tr('Nieudane; Lean wycofuje tę próbę.', 'Failed; Lean undoes this attempt.');
      return `<span class="md-st-no">✗</span> ${r} ${tr(`Praca w środku (${nf(A1[i] - A0[i])} przydziałów) idzie na marne, ale to zwykłe: elaborator często próbuje kilku dróg.`, `The work inside (${nf(A1[i] - A0[i])} allocations) is wasted, but this is routine: the elaborator often tries several routes.`)}`;
    }
    if (w === 3) return '<span class="md-st-wy">!</span> ' + tr('Zakończone wyjątkiem, który przechwycił krok wyżej (tak Lean sygnalizuje, że ta droga utknęła).', 'Ended with an exception that the step above caught (this is how Lean signals that this route got stuck).');
    if (ZLE[i]) return `<span class="md-st-ok">✓</span> ${tr('Udane, ale w środku próby, która jako całość się nie powiodła, więc i ta praca została porzucona.', 'Succeeded, but inside an attempt that failed as a whole, so this work was abandoned too.')}`;
    return '<span class="md-st-ok">✓</span> ' + ({ dop: tr('Pasuje: obie strony są równe definicyjnie (dziury, jeśli były, zostały wypełnione).', 'Match: both sides are definitionally equal (holes, if there were any, have been filled).'),
      inst: tr('Instancja znaleziona.', 'Instance found.'), jad: tr('Jądro przyjęło deklarację.', 'The kernel accepted the declaration.'), krok: tr('Krok wykonany.', 'Step performed.') }[rodz] || tr('Udane.', 'Succeeded.'));
  }
  function linkModulu(m, l) {
    const M = MODY[m]; if (!M) return '';
    const url = D.wydanie.url + M.plik + (l > 0 ? '#L' + l : '');
    return `<button type="button" class="md-lnk" data-mod="${m}">${esc(M.n)}</button>${l > 0 ? tr(', wiersz ', ', line ') + l : ''} · <a href="${esc(url)}" target="_blank" rel="noopener">${tr('źródło', 'source')}</a>`;
  }
  function gdzieWDowodzie(i) {
    if (WIELKI) {
      const m = MO[i], p = PO[i] >= 0 ? POL[PO[i]] : null;
      if (m < 0) return '<p>' + tr('Poza modułami.', 'Outside the modules.') + '</p>';
      return `<p>${linkModulu(m, LIN[i])}</p>` + (p && p.rodzaj ? `<p>${tr('Deklaracja', 'Declaration')} <code>${esc(p.nazwa)}</code> (${esc(p.rodzaj)})</p>` : '');
    }
    const l = LIN[i];
    if (l < 1) return '<p>' + tr('Poza dowodem: praca między poleceniami.', 'Outside the proof: work between commands.') + '</p>';
    const d = deklDla(l), nfo = nieformalnie(l);
    const rola = d ? OP.deklaracje[d.nazwa] : '';
    return `<p>${tr('Wiersz', 'Line')} <button type="button" class="md-lnk" data-l="${l}">${l}</button>${rola ? ` · <b>${esc(rola)}</b>` : ''}</p>`
      + (nfo ? `<p class="md-nf">${esc(nfo.t)}</p>` : '');
  }
  function ludzkuWezla(i) {
    const k = KLN[KL[i]], op = OP.klasy[k] || {}, p = PAR[i];
    const kr = KR[i] >= 0 ? KROKI[KR[i]] : null, wlasny = KR[i] >= 0 && KROK_W[i] === KR[i];
    let h = `<h3>${tr('Co', 'What')}</h3><p>${esc(op.ludzku || k)}</p>`;
    h += `<h3>${tr('Po co', 'Why')}</h3><p>`;
    if (kr) {
      const t = opisKroku(kr);
      h += wlasny ? `${tr('To jest krok dowodu', 'This is the proof step')} <code>${esc(pierwsza(kr.tekst))}</code>` : `${tr('Część kroku', 'Part of the step')} <code>${esc(pierwsza(kr.tekst))}</code>`;
      h += t ? `: ${esc(t.ludzku)} ` : '. ';
    }
    if (p >= 0) h += `${tr('Zlecił to krok wyżej', 'Requested by the step above')}, <button type="button" class="md-lnk" data-w="${p}">[${esc(KLP(KLN[KL[p]]))}]</button> <code>${esc(pierwsza(TXT[TX[p]]).slice(0, 80))}</code>: ${esc((OP.klasy[KLN[KL[p]]] || {}).ludzku || '')}`;
    else h += WIELKI ? tr('To cały moduł: jeden plik dowodu, sprawdzany po swoich importach.', 'This is a whole module: one file of the proof, checked after its imports.') : tr('To krok najwyższego poziomu: jedno polecenie pliku albo praca między poleceniami.', 'This is a top-level step: one command of the file or work between commands.');
    h += '</p>';
    h += `<h3>${tr('Wynik', 'Result')}</h3><p>${wynikPoLudzku(i)}</p>`;
    h += `<h3>${tr('Gdzie w dowodzie', 'Where in the proof')}</h3>${gdzieWDowodzie(i)}`;
    const ile = (A1[i] - A0[i]) / S;
    h += `<h3>${tr('Ile to kosztowało', 'What it cost')}</h3><p>${proc(ile)} ${tr('całej pracy nad', 'of all the work on')} ${WIELKI ? tr('dowodem', 'the proof') : tr('plikiem', 'the file')} (${nf(A1[i] - A0[i])} ${tr('przydziałów', 'allocations')}), ${czas(T1[i] - T0[i])}.`
      + (KIDS[i].length ? (EN ? ` Inside: ${SUBEND[i] - POS[i] - 1} smaller ${pn(SUBEND[i] - POS[i] - 1, 'step', 'steps')}; most work: ${najwiekszeDzieci(i)}.` : ` W środku ${SUBEND[i] - POS[i] - 1} ${pl(SUBEND[i] - POS[i] - 1, 'mniejszy krok', 'mniejsze kroki', 'mniejszych kroków')}; najwięcej pracy: ${najwiekszeDzieci(i)}.`) : '') + '</p>';
    return h;
  }
  function najwiekszeDzieci(i) {
    const m = new Map();
    for (let p = POS[i] + 1; p < SUBEND[i]; p++) { const q = ORDER[p]; m.set(KL[q], (m.get(KL[q]) || 0) + SELF[q]); }
    const tot = A1[i] - A0[i] || 1;
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `<code>${esc(KLP(KLN[k]))}</code> ${proc(v / tot)}`).join(', ');
  }
  function aktywny() { return tau > 0 && tau < T && zbud > 0 ? OWN[zbud - 1] : -1; }
  function leanTeraz() {
    const f = aktywny();
    if (tau <= 0) return tr(`<p>Miasto jest puste: Lean jeszcze nie zaczął. <b>Buduj</b> uruchamia zapis pracy nad ${WIELKI ? 'dowodem' : 'plikiem'}; tempo 1× to ${WIELKI ? 'cały dowód' : 'cały plik'} w ${nf(BAZA_MS / 1000)} s.</p>`, `<p>The city is empty: Lean has not started yet. <b>Build</b> starts a replay of the work on the ${WIELKI ? 'proof' : 'file'}; speed 1× is the ${WIELKI ? 'whole proof' : 'whole file'} in ${nf(BAZA_MS / 1000)} s.</p>`) + podsumowanie();
    if (f < 0 && WIELKI) return tr(`<p>Gotowe: <b>${nf(MODY.length)}</b> modułów, <b>${nf(S)}</b> przydziałów, ${czas(T)} pracy jednego rdzenia. ${esc(werdykt())}</p>`, `<p>Done: <b>${nf(MODY.length)}</b> ${pn(MODY.length, 'module', 'modules')}, <b>${nf(S)}</b> allocations, ${czas(T)} of single-core work. ${esc(werdykt())}</p>`) + podsumowanie();
    if (f < 0) return `<p>${tr(`Gotowe: <b>${nf(S)}</b> przydziałów w ${czas(T)}. Jądro przyjęło każdą deklarację.`, `Done: <b>${nf(S)}</b> allocations in ${czas(T)}. The kernel accepted every declaration.`)}</p><pre class="md-tr">${esc((D.komunikaty[0] || {}).tekst || '')}</pre>` + podsumowanie();
    const opis = q => (KLN[KL[q]] === 'Elab.command' ? etykieta(q) : pierwsza(TXT[TX[q]]));
    const lan = zwiniety(f, opis);
    const pok = lan.length > 10 ? [...lan.slice(0, 3), null, ...lan.slice(-6)] : lan;
    const ukryte = lan.length - 9;
    let h = `<p>${tr('Czas', 'Time')} <b data-tau>${czas(tau)}</b> · ${tr('zbudowano', 'built')} ${proc(aAt(tau) / S)} ${tr('przydziałów', 'of allocations')}</p>`;
    h += `<h3>${tr('Stos wywołań', 'Call stack')}</h3><ul class="md-stos">` + pok.map(o => !o ? `<li><span>… ${ukryte} ${tr(pl(ukryte, 'poziom', 'poziomy', 'poziomów'), pn(ukryte, 'level', 'levels'))} …</span></li>`
      : wpis(o, opis)).join('') + '</ul>';
    const kr = KR[f] >= 0 ? KROKI[KR[f]] : null;
    if (kr && !Array.isArray(kr.przed)) {
      h += `<h3>${tr('Taktyka · wiersz', 'Tactic · line')} ${kr.od.linia}</h3><p><code>${esc(kr.tekst)}</code></p>`;
      if (kr.teza) h += `<h3>${tr('Cel przed krokiem', 'Goal before the step')}</h3><pre class="md-cel"><span class="t">⊢ ${esc(kr.teza)}</span></pre>`;
    } else if (kr) {
      h += `<h3>${tr('Taktyka · wiersz', 'Tactic · line')} ${kr.od.linia}</h3><p><code>${esc(kr.tekst)}</code></p><h3>${tr('Cel przed krokiem', 'Goal before the step')}</h3>${cele(kr.przed, 'brak celów')}`;
      h += `<p>${tr(`Term dowodu przed krokiem: ${kr.term[0]} podtermów, dziury: ${kr.term[1]}.`, `Proof term before the step: ${kr.term[0]} subterms, holes: ${kr.term[1]}.`)}</p>`;
    }
    if (WIELKI && MO[f] >= 0) h += `<h3>${tr('Gdzie', 'Where')}</h3><p>${linkModulu(MO[f], LIN[f])}</p>`;
    return h;
  }
  function ludzkuTeraz() {
    const f = aktywny();
    if (tau <= 0 && WIELKI) return tr(`<p>Za chwilę Lean sprawdzi ${nf(MODY.length)} modułów dowodu, każdy po modułach, które importuje. Moduł to dzielnica; deklaracja (lemat, definicja) to kwartał; w budynkach toczy się praca elaboratora: taktyki, dopasowywanie wyrażeń, szukanie instancji, sprawdzanie przez jądro.</p>`, `<p>In a moment Lean will check ${nf(MODY.length)} ${pn(MODY.length, 'module', 'modules')} of the proof, each after the modules it imports. A module is a district; a declaration (lemma, definition) is a block; inside the buildings the elaborator works: tactics, matching of expressions, instance search, checking by the kernel.</p>`) + podsumowanie();
    if (tau <= 0) return tr('<p>Za chwilę Lean przeczyta plik polecenie po poleceniu. Każde polecenie to dzielnica miasta; każda taktyka to kwartał; w budynkach toczy się drobna praca: dopasowywanie wyrażeń, szukanie instancji, sprawdzanie przez jądro.</p>', '<p>In a moment Lean will read the file command by command. Each command is a district of the city; each tactic is a block; inside the buildings small work goes on: matching of expressions, instance search, checking by the kernel.</p>') + podsumowanie();
    if (f < 0) return tr(`<p>${WIELKI ? 'Wszystkie moduły sprawdzone' : 'Plik sprawdzony'}. Najwięcej pracy poszło na <b>dopasowanie</b> (${proc(SEK_SELF[SEK_IDX.dop] / S)}) i <b>jądro</b> (${proc(SEK_SELF[SEK_IDX.jad] / S)}); same taktyki i wyrażenia, czyli <b>budowa</b>, to ${proc(SEK_SELF[SEK_IDX.bud] / S)}. Porzucone próby to ${proc(udzialZle(1) + udzialZle(2))}.</p>`, `<p>${WIELKI ? 'All modules checked' : 'File checked'}. Most of the work went into <b>matching</b> (${proc(SEK_SELF[SEK_IDX.dop] / S)}) and the <b>kernel</b> (${proc(SEK_SELF[SEK_IDX.jad] / S)}); the tactics and expressions themselves, that is <b>building</b>, are ${proc(SEK_SELF[SEK_IDX.bud] / S)}. Abandoned attempts are ${proc(udzialZle(1) + udzialZle(2))}.</p>`) + podsumowanie();
    const lan = lancuch(f), l = LIN[f], d = !WIELKI && l > 0 ? deklDla(l) : null, nfo = WIELKI ? null : nieformalnie(l);
    let h = `<h3>${tr('Co się dzieje', 'What is happening')}</h3>`;
    if (WIELKI) {
      const p = PO[f] >= 0 ? POL[PO[f]] : null;
      h += `<p>${tr('Moduł', 'Module')} ${linkModulu(MO[f], l)}.</p>` + (p ? `<p>${tr('Lean sprawdza', 'Lean is checking')} <b><code>${esc(p.nazwa)}</code></b>${p.rodzaj ? ' (' + esc(p.rodzaj) + ')' : ''}.</p>` : '');
    } else
    h += d ? `<p>${tr('Lean sprawdza', 'Lean is checking')} <b>${esc(OP.deklaracje[d.nazwa] || d.nazwa)}</b>, ${tr('wiersz', 'line')} ${l}.</p>` : '<p>' + tr('Lean jest między poleceniami.', 'Lean is between commands.') + '</p>';
    if (nfo) h += `<p class="md-nf">${esc(nfo.t)}</p>`;
    const kr = KR[f] >= 0 ? KROKI[KR[f]] : null;
    if (kr && opisKroku(kr)) h += `<p>${tr('Krok', 'Step')} <code>${esc(pierwsza(kr.tekst))}</code>: ${esc(opisKroku(kr).ludzku)}</p>`;
    h += `<p>${tr('Na dnie stosu (głębokość', 'At the bottom of the stack (depth')} ${GL[f]}): <b>[${esc(KLP(KLN[KL[f]]))}]</b> — ${esc((OP.klasy[KLN[KL[f]]] || {}).ludzku || '')}</p>`;
    const sek = lan.map(q => SEKN[q]);
    h += `<p>${tr('Po drodze w dół', 'On the way down')}: ${[...new Set(sek)].map(s => esc(SEK[s].nazwa.toLowerCase())).join(' → ')}.</p>`;
    return h;
  }
  function udzialZle(v) {
    if (D.udzialyWyniku) return D.udzialyWyniku[v] / S;
    let s = 0; for (let i = 0; i < NW; i++) if (ZLE[i] === v) s += SELF[i]; return s / S;
  }
  function podsumowanie() {
    let h = `<h3>${tr('Sektory', 'Sectors')}</h3><div class="md-pas">` + SEK.map((s, j) => `<i style="width:${(100 * SEK_SELF[j] / S).toFixed(2)}%;background:${s.kolor}" title="${esc(s.nazwa)}"></i>`).join('') + '</div>';
    h += '<ul>' + SEK.map((s, j) => `<li><b>${esc(s.nazwa)}</b> ${proc(SEK_SELF[j] / S)}: ${esc(s.opis)}</li>`).join('') + '</ul>';
    return h;
  }

  /* ───────────────────────── obszar (Shift + przeciąganie) ───────────────────────── */
  function statystykaObszaru(pr) {
    const x0 = clamp(Math.floor(pr[0]), 0, N), y0 = clamp(Math.floor(pr[1]), 0, N), x1 = clamp(Math.ceil(pr[2]), 0, N), y1 = clamp(Math.ceil(pr[3]), 0, N);
    const ile = new Map(); let n = 0, tmin = Infinity, tmax = -Infinity;
    const sek = new Float64Array(SEK.length), kl = new Map(), lin = new Map(), zle = [0, 0, 0];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const d = DX[y * N + x]; if (d >= zbud) continue;
      const o = OWN[d]; if (o < 0) continue;
      ile.set(o, (ile.get(o) || 0) + 1); n++;
      if (SZK && SZK[d] !== 255) { const k = SZK[d], zl = SZH[d] >> 6; sek[KL_SEK[k]]++; kl.set(k, (kl.get(k) || 0) + 1); zle[zl === 3 ? 0 : zl]++; }
    }
    for (const [o, c] of ile) {
      if (!SZK) { sek[SEKN[o]] += c; kl.set(KL[o], (kl.get(KL[o]) || 0) + c); zle[ZLE[o]] += c; }
      const gdzie = WIELKI ? PO[o] : LIN[o];
      if (gdzie >= (WIELKI ? 0 : 1)) lin.set(gdzie, (lin.get(gdzie) || 0) + c);
      tmin = Math.min(tmin, T0[o]); tmax = Math.max(tmax, T1[o]);
    }
    const wezly = [...ile.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
    return { n, sek, kl: [...kl.entries()].sort((a, b) => b[1] - a[1]), lin: [...lin.entries()].sort((a, b) => b[1] - a[1]), zle, wezly, tmin, tmax, komorek: (x1 - x0) * (y1 - y0) };
  }
  function pokazObszar() {
    obszar.st = statystykaObszaru(obszar.prost);
    if (!obszar.st.n) { obszar = null; brudno = true; return; }
    if (gra) pauza();
    wybrany = -1; widok = 'obszar'; brudno = true; renderInsp();
  }
  function leanObszaru(st) {
    const n = st.n, prz = n / KC;
    let h = tr(`<p>Zaznaczone: <b>${nf(n)}</b> zbudowanych komórek ≈ <b>${nf(prz)}</b> przydziałów (${proc(prz / S)} ${WIELKI ? 'dowodu' : 'pliku'}), praca z czasu ${czas(st.tmin)}–${czas(st.tmax)}.</p>`, `<p>Selected: <b>${nf(n)}</b> built cells ≈ <b>${nf(prz)}</b> allocations (${proc(prz / S)} ${WIELKI ? 'of the proof' : 'of the file'}), work from time ${czas(st.tmin)}–${czas(st.tmax)}.</p>`);
    h += '<div class="md-pas">' + SEK.map((s, j) => st.sek[j] ? `<i style="width:${(100 * st.sek[j] / n).toFixed(2)}%;background:${s.kolor}"></i>` : '').join('') + '</div>';
    h += `<h3>${tr('Klasy śladu', 'Trace classes')}</h3><table class="md-tab"><tbody>` + st.kl.slice(0, 7).map(([k, c]) => {
      const op = OP.klasy[KLN[k]] || {};
      return `<tr><td><code>${esc(KLP(KLN[k]))}</code>${op.funkcja && op.funkcja !== '—' ? `<br><small><code>${esc(op.funkcja)}</code></small>` : ''}</td><td class="l">${proc(c / n)}</td></tr>`;
    }).join('') + '</tbody></table>';
    h += `<h3>${tr('Największe kroki', 'Largest steps')}</h3><ul class="md-stos">` + st.wezly.map(([o, c]) => `<li data-w="${o}">${kwadrat(o)}<code>${esc(pierwsza(TXT[TX[o]]))}</code><span>${esc(KLP(KLN[KL[o]]))} · ${proc(c / n)}</span></li>`).join('') + '</ul>';
    return h;
  }
  function ludzkuObszaru(st) {
    const n = st.n;
    const top = Array.from(st.sek, (v, j) => [j, v]).sort((a, b) => b[1] - a[1])[0][0];
    let h = `<h3>${tr('Co się tu dzieje', 'What is happening here')}</h3>`;
    h += `<p>${tr('Przeważa', 'Predominantly')} <b>${esc(SEK[top].nazwa.toLowerCase())}</b> (${proc(st.sek[top] / n)}): ${esc(SEK[top].opis)}</p>`;
    const k0 = st.kl[0];
    if (k0) h += `<p>${tr('Najczęstsza praca', 'Most frequent work')}: <b>${esc(KLP(KLN[k0[0]]))}</b> — ${esc((OP.klasy[KLN[k0[0]]] || {}).ludzku || '')}</p>`;
    if (st.zle[1] + st.zle[2]) h += `<p>${tr('Porzucone próby', 'Abandoned attempts')}: ${proc((st.zle[1] + st.zle[2]) / n)} ${tr('tego obszaru', 'of this area')}.</p>`;
    h += `<h3>${tr('Gdzie w dowodzie', 'Where in the proof')}</h3>`;
    if (WIELKI) {
      h += st.lin.slice(0, 5).map(([q, c]) => { const pp = POL[q]; return `<p><button type="button" class="md-lnk" data-w="${pp.w}">${esc(krotko(pp.nazwa, 2))}</button> (${proc(c / n)})<br><small>${esc(MODY[pp.mod].n)}</small></p>`; }).join('');
      if (!st.lin.length) h += '<p>' + tr('Praca modułów poza zachowanymi deklaracjami.', 'Module work outside the retained declarations.') + '</p>';
      return h;
    }
    h += st.lin.slice(0, 4).map(([l, c]) => { const nfo = nieformalnie(l), d = deklDla(l); return `<p>${tr('Wiersz', 'Line')} <button type="button" class="md-lnk" data-l="${l}">${l}</button> (${proc(c / n)})${d ? ' · ' + esc(OP.deklaracje[d.nazwa] || d.nazwa) : ''}</p>${nfo ? `<p class="md-nf">${esc(nfo.t)}</p>` : ''}`; }).join('');
    if (!st.lin.length) h += '<p>' + tr('Praca poza dowodem (między poleceniami).', 'Work outside the proof (between commands).') + '</p>';
    return h;
  }

  /* ───────────────────────── kod i dowód nieformalny ───────────────────────── */
  const wierszeEl = $('md-wiersze');
  const KW = new Set(['def', 'theorem', 'with', 'at', 'fun', 'match', 'using', 'only', 'by', '#print', 'axioms']);
  const TAK = new Set(['induction', 'decide', 'simp', 'exact', 'omega', 'by_cases', 'have', 'subst', 'obtain', 'refine']);
  const NM = new Set(Object.keys(OP.deklaracje));
  function koloruj(line) {
    if (/^\s*(\/--|--)/.test(line)) return `<span class="t-cm">${esc(line)}</span>`;
    return line.split(/(\s+|[()[\]⟨⟩,;:|·])/).map(t => {
      if (!t) return '';
      if (KW.has(t)) return `<span class="t-kw">${esc(t)}</span>`;
      if (TAK.has(t)) return `<span class="t-tac">${esc(t)}</span>`;
      if (NM.has(t)) return `<span class="t-nm">${esc(t)}</span>`;
      return esc(t);
    }).join('');
  }
  let LMAX = 0; for (let l = 1; l <= SRC.length; l++) LMAX = Math.max(LMAX, LCOST[l]);
  if (!WIELKI) wierszeEl.innerHTML = SRC.map((line, j) => {
    const l = j + 1, c = LCOST[l];
    return `<div class="md-w" data-l="${l}"><span class="nr">${l}</span><span class="bar" title="${c ? proc(c / S) + ' ' + tr('przydziałów', 'allocations') : ''}"><i style="width:${(100 * c / (LMAX || 1)).toFixed(1)}%"></i></span>`
      + `<code>${koloruj(line) || ' '}</code><span class="nf">${OP.nieformalnie[l] ? esc(OP.nieformalnie[l]) : ''}</span></div>`;
  }).join('');
  AP.sieroty(wierszeEl);
  const rzedy = [...wierszeEl.querySelectorAll('.md-w')];
  function przypnij(l) {
    if (PINY.has(l)) PINY.delete(l); else PINY.add(l);
    rzedy.forEach(r => r.classList.toggle('pin', PINY.has(+r.dataset.l)));
    odswiezKolory();
  }
  let nadKodem = false;
  if (!WIELKI) {
    wierszeEl.addEventListener('click', e => { const r = e.target.closest('.md-w'); if (r) przypnij(+r.dataset.l); });
    wierszeEl.addEventListener('pointerover', e => { const r = e.target.closest('.md-w'); const l = r ? +r.dataset.l : -1; if (l !== wierszNad && LCOST[l] > 0) { wierszNad = l; zaplanujKolory(); } });
  }
  wierszeEl.addEventListener('pointerleave', () => { nadKodem = false; if (WIELKI ? wierszNad >= 0 : wierszNad > 0) { wierszNad = -1; zaplanujKolory(); } });
  wierszeEl.addEventListener('pointerenter', () => { nadKodem = true; });
  let biezacy = -1;
  function kodBiezacy() {
    if (WIELKI) { modulBiezacy(); return; }
    const f = aktywny(), l = f >= 0 ? LIN[f] : -1;
    if (l === biezacy) return;
    if (biezacy > 0 && rzedy[biezacy - 1]) rzedy[biezacy - 1].classList.remove('cur');
    biezacy = l;
    if (l > 0 && rzedy[l - 1]) {
      const r = rzedy[l - 1]; r.classList.add('cur');
      if (!nadKodem) {
        const top = r.offsetTop - wierszeEl.offsetTop, h = wierszeEl.clientHeight;
        if (top < wierszeEl.scrollTop + 20 || top > wierszeEl.scrollTop + h - 40) wierszeEl.scrollTop = Math.max(0, top - h / 3);
      }
    }
  }
  function kodZaznacz() {
    if (WIELKI) { modulZaznacz(); return; }
    const l = wybrany >= 0 ? LIN[wybrany] : -1;
    rzedy.forEach(r => r.classList.toggle('sel', +r.dataset.l === l));
  }
  /* cały dowód: panel modułu (deklaracje z kosztem) zamiast jednego pliku */
  let panelMod = -1, biezacyP = -1;
  const kodTytul = $('md-kod-tytul'), kodPod = $('md-kod-pod');
  function panelModulu(m) {
    if (m === panelMod || m < 0) return;
    panelMod = m; biezacyP = -1;
    const M = MODY[m], w = M.w, tot = Math.max(1, A1[w] - A0[w]);
    const max = Math.max(1, ...M.dekl.map(d => d[3]));
    if (kodTytul) kodTytul.textContent = M.n;
    if (kodPod) kodPod.innerHTML = `${M.dekl.length} ${tr(pl(M.dekl.length, 'deklaracja', 'deklaracje', 'deklaracji'), pn(M.dekl.length, 'declaration', 'declarations'))} · ${nf(M.wiersze)} ${tr('wierszy', 'lines')} · ${proc(tot / S)} ${tr('pracy', 'of the work')} · ${czas(T1[w] - T0[w])} · <a href="${esc(D.wydanie.url + M.plik)}" target="_blank" rel="noopener">${tr('źródło', 'source')}</a>`;
    wierszeEl.innerHTML = M.dekl.map(d => `<div class="md-w md-dk${PINY.has(d[5]) ? ' pin' : ''}" data-p="${d[5]}" data-ln="${d[0]}"><span class="nr">${d[0]}</span>`
      + `<span class="bar" title="${proc(d[3] / S)} ${tr('przydziałów dowodu', 'of the proof’s allocations')}"><i style="width:${(100 * d[3] / max).toFixed(1)}%"></i></span>`
      + `<code>${esc(d[1])}</code><span class="nf">${esc(d[2])} · ${proc(d[3] / tot)} ${tr('modułu', 'of the module')} · ${czas(d[4])}</span></div>`).join('')
      || '<p class="md-pusto">' + tr('Moduł bez deklaracji (same importy i ustawienia).', 'Module without declarations (only imports and settings).') + '</p>';
  }
  function wierszP(p) { return p >= 0 ? wierszeEl.querySelector(`.md-dk[data-p="${p}"]`) : null; }
  const MOD_KONIEC = (() => { const j = MODY.findIndex(m => m.n === 'Main'); return j >= 0 ? j : MODY.length - 1; })();
  function modulBiezacy() {
    if (wybrany >= 0) return;
    const f = aktywny();
    if (f < 0) { if (tau >= T && MOD_KONIEC >= 0) panelModulu(MOD_KONIEC); return; }
    panelModulu(MO[f]);
    const p = PO[f];
    if (p === biezacyP) return;
    const stary = wierszP(biezacyP); if (stary) stary.classList.remove('cur');
    biezacyP = p;
    const r = wierszP(p);
    if (r) {
      r.classList.add('cur');
      if (!nadKodem) { const top = r.offsetTop - wierszeEl.offsetTop, h = wierszeEl.clientHeight; if (top < wierszeEl.scrollTop + 20 || top > wierszeEl.scrollTop + h - 40) wierszeEl.scrollTop = Math.max(0, top - h / 3); }
    }
  }
  function modulZaznacz() {
    if (wybrany < 0) return;
    panelModulu(MO[wybrany]);
    wierszeEl.querySelectorAll('.md-dk.sel').forEach(r => r.classList.remove('sel'));
    const r = wierszP(PO[wybrany]); if (r) r.classList.add('sel');
  }
  if (WIELKI) {
    wierszeEl.addEventListener('click', e => {
      const r = e.target.closest('.md-dk'); if (!r) return;
      const p = +r.dataset.p;
      if (e.shiftKey && p >= 0) { if (PINY.has(p)) PINY.delete(p); else PINY.add(p); r.classList.toggle('pin', PINY.has(p)); odswiezKolory(); return; }
      const i = p >= 0 ? POL[p].w : MODY[panelMod].w; wybierz(i); lecDoWezla(i);
    });
    wierszeEl.addEventListener('pointerover', e => { const r = e.target.closest('.md-dk'); const p = r ? +r.dataset.p : -1; if (p !== wierszNad) { wierszNad = p; zaplanujKolory(); } });
  }
  let planKolory = false;
  function zaplanujKolory() { if (planKolory) return; planKolory = true; requestAnimationFrame(() => { planKolory = false; odswiezKolory(); }); }
  function odswiezKolory() { przeliczKolory(); malujWszystko(); osStat = null; }

  /* ───────────────────────── legenda ───────────────────────── */
  const legEl = $('md-leg'), legPod = $('md-leg-pod');
  const CZESCI = { Lib: tr('biblioteka klasycznych wyników', 'library of classical results'), New: tr('nowy kod dowodu', 'new proof code'), Main: tr('twierdzenia końcowe', 'final theorems'), Statements: tr('tezy końcowe', 'final statements') };
  const AKS = {
    'propext': tr('Ekstensjonalność zdań: zdania równoważne są równe.', 'Propositional extensionality: equivalent propositions are equal.'),
    'Classical.choice': tr('Aksjomat wyboru (w wersji dla typów); z niego Lean wyprowadza prawo wyłączonego środka, czyli logikę klasyczną.', 'The axiom of choice (in its form for types); from it Lean derives the law of the excluded middle, that is classical logic.'),
    'Quot.sound': tr('Ilorazy: elementy w relacji mają równe klasy. Z niego wynika ekstensjonalność funkcji (funext).', 'Quotients: related elements have equal classes. From it follows function extensionality (funext).'),
  };
  /* cały dowód: wiersz legendy dla kreskowania (polecenia elaborowane drugi raz bez profilera), w trybach z obrazem szczegółu */
  function legKreski() {
    return `<div class="md-r"><i style="background:repeating-linear-gradient(135deg, #8b95aa 0 3px, #5d6576 3px 5px)"></i><div><b>${tr('kreskowane', 'hatched')}</b>`
      + `<small>${tr('Polecenie sprawdzone drugi raz bez profilera: przydziały i czas zmierzone, kroków w środku nie ma.', 'Command checked a second time without the profiler: allocations and time measured, no steps inside.')}</small></div>`
      + `<span>${proc((D.szczegol.ponownieWl || 0) / S)}</span></div>`;
  }
  function legenda() {
    let h = '';
    if (tryb === 'sektory') {
      legPod.textContent = tr('udział w przydziałach', 'share of allocations');
      SEK.forEach((s, j) => {
        h += `<div class="md-r${izoStala && izoStala.typ === 'sektor' && izoStala.v === j ? ' on' : ''}" data-izo="sektor:${j}"><i style="background:${s.kolor}"></i><div><b>${esc(s.nazwa)}</b><small>${esc(s.opis)}</small></div><span>${proc(SEK_SELF[j] / S)}</span></div>`;
        KLN.map((k, q) => q).filter(q => KL_SEK[q] === j && CLS_SELF[q] / S >= 0.004).sort((a, b) => CLS_SELF[b] - CLS_SELF[a]).slice(0, 5).forEach(q => {
          h += `<div class="md-r sub${izoStala && izoStala.typ === 'klasa' && izoStala.v === q ? ' on' : ''}" data-izo="klasa:${q}"><i style="background:${css(CLS_RGB[q])}"></i><div><b>${esc(KLP(KLN[q]))}</b></div><span>${proc(CLS_SELF[q] / S)}</span></div>`;
        });
      });
      if (WIELKI && D.szczegol) h += legKreski();
    } else if (tryb === 'wynik') {
      legPod.textContent = tr('udział w przydziałach', 'share of allocations');
      const ok = 1 - udzialZle(1) - udzialZle(2);
      h += `<div class="md-r" data-izo="wynik:0"><i style="background:${css(OK_RGB)}"></i><div><b>${tr('✓ udane', '✓ succeeded')}</b><small>${tr('Kroki, których wynik został w dowodzie.', 'Steps whose result stayed in the proof.')}</small></div><span>${proc(ok)}</span></div>`;
      h += `<div class="md-r" data-izo="wynik:1"><i style="background:${css(ZLE_RGB)}"></i><div><b>${tr('✗ porzucone próby', '✗ abandoned attempts')}</b><small>${tr('Porównanie zwróciło „nie pasuje” (❌️); wszystko w środku takiej próby też idzie na marne.', 'The comparison returned “no match” (❌️); everything inside such an attempt is wasted too.')}</small></div><span>${proc(udzialZle(1))}</span></div>`;
      h += `<div class="md-r" data-izo="wynik:2"><i style="background:${css(WYJ_RGB)}"></i><div><b>${tr('! wyjątki', '! exceptions')}</b><small>${tr('Krok zakończony wyjątkiem (💥️), który przechwycił krok wyżej.', 'A step that ended with an exception (💥️) caught by the step above.')}</small></div><span>${proc(udzialZle(2))}</span></div>`;
      h += '<p>' + tr('Elaborator nie zgaduje raz: próbuje kolejnych dróg (rozwinąć definicję czy nie, która instancja), a nieudane wycofuje.', 'The elaborator does not guess once: it tries one route after another (unfold a definition or not, which instance) and undoes the failed ones.') + '</p>';
      if (WIELKI && D.szczegol) h += legKreski();
    } else if (tryb === 'nazwa') {
      legPod.textContent = tr('kliknij nazwę', 'click a name');
      const grupy = [['aksjomat', tr('Aksjomaty', 'Axioms')], ['taktyka', tr('Taktyki', 'Tactics')], ['deklaracja', tr('Definicje i lematy z pliku', 'Definitions and lemmas from the file')], ['stała', tr('Lematy z biblioteki Leana', 'Lemmas from the Lean library')]];
      for (const [g, tyt] of grupy) {
        const xs = NAZWY.filter(x => x.grupa === g);
        if (!xs.length) continue;
        h += `<h3>${tyt}</h3><div class="md-chips">` + xs.map(x => `<button type="button" class="md-chip" data-nazwa="${esc(x.n)}" aria-pressed="${x.n === nazwa}">${esc(x.n)} <small>${proc(x.udzial)}</small></button>`).join('') + '</div>';
      }
      const x = NAZWY.find(q => q.n === nazwa);
      if (x) {
        h += `<h3>${esc(x.n)} · ${proc(x.udzial)} ${tr('pracy', 'of the work')}</h3>`;
        if (x.grupa === 'aksjomat') h += `<p>${esc(AKS[x.n] || '')}</p><p>${tr(`Podświetlone: najgłębsze kroki taktyk, których term zależy od tego aksjomatu (wiersze ${x.kroki.join(', ')}), z całą pracą w środku.`, `Highlighted: the deepest tactic steps whose term depends on this axiom (lines ${x.kroki.join(', ')}), with all the work inside.`)}</p>`;
        else if (x.grupa === 'taktyka') { const t = OP.taktyki[x.rodzaj]; h += `<p>${t ? esc(t.ludzku) : ''}</p><p>${tr('Podświetlone: wszystkie wykonania tej taktyki z całą pracą w środku.', 'Highlighted: all executions of this tactic, with all the work inside.')}</p>`; }
        else h += `<p>${x.grupa === 'deklaracja' ? esc(OP.deklaracje[x.n] || '') + '. ' : tr('Lemat z biblioteki standardowej Leana. ', 'A lemma from the standard library of Lean. ')}${tr('Podświetlone: kroki, w których zapisie pada ta nazwa (bez całych poleceń i bloków), z pracą w środku.', 'Highlighted: steps whose record contains this name (without whole commands and blocks), with the work inside.')}</p>`;
      }
    } else if (tryb === 'czas') {
      legPod.textContent = tr('kiedy przydzielono', 'when allocated');
      h += `<div class="md-rampa" style="background:linear-gradient(90deg, ${RAMPA.map(css).join(',')})"></div><div class="md-rampa-op"><span>0 ms</span><span>${czas(T)}</span></div>`;
      h += '<p>' + tr('Kolor komórki: chwila, w której ją przydzielono (przebieg z czasem; w obrębie kroku czas rozłożony proporcjonalnie do przydziałów). Krzywa Hilberta zachowuje kolejność, więc kolor płynie przez miasto jak fala.', 'Colour of a cell: the moment at which it was allocated (the timed run; within a step the time is spread in proportion to allocations). The Hilbert curve preserves order, so the colour flows through the city like a wave.') + '</p>';
    } else {
      legPod.textContent = tr('zagnieżdżenie', 'nesting');
      h += `<div class="md-rampa" style="background:linear-gradient(90deg, ${RAMPA.map(css).join(',')})"></div><div class="md-rampa-op">`
        + (GL_CDF ? [0, 0.25, 0.5, 0.75].map(q => `<span>${glKw(q)}</span>`).join('') + `<span>${MAXGL_K}</span>` : `<span>0</span><span>${MAXGL}</span>`) + '</div>';
      h += '<p>' + tr('Kolor: na ilu poziomach wywołań leży krok. Jasne miejsca to głębokie zejścia: dopasowanie, które wywołuje dopasowanie, które wywołuje rozwinięcie definicji…', 'Colour: at how many levels of calls a step lies. Bright places are deep descents: a match that calls a match that calls an unfolding of a definition…')
        + (GL_CDF ? tr(` Skala według udziału w mapie: każda ćwiartka paska barwi ćwiartkę komórek. Połowa pracy leży nie głębiej niż ${glKw(0.5)} poziomów, najgłębsze zejście ma ${MAXGL_K}.`, ` The scale follows the share of the map: each quarter of the bar colours a quarter of the cells. Half of the work lies no deeper than ${glKw(0.5)} levels; the deepest descent has ${MAXGL_K}.`) : '') + '</p>'
        + (WIELKI && D.szczegol ? legKreski() : '');
    }
    if (WIELKI) {
      const czesci = new Map();
      MODY.forEach(m => { const c = m.n.split('.')[0], w = m.w; const o = czesci.get(c) || [0, 0, 0]; o[0] += A1[w] - A0[w]; o[1] += T1[w] - T0[w]; o[2]++; czesci.set(c, o); });
      h += `<h3>${tr('Części dowodu', 'Parts of the proof')}</h3><table class="md-tab"><thead><tr><th>${tr('część', 'part')}</th><th class="l">${tr('moduły', 'modules')}</th><th class="l">${tr('przydziały', 'allocations')}</th><th class="l">${tr('czas', 'time')}</th></tr></thead><tbody>`
        + [...czesci.entries()].sort((a, b) => b[1][0] - a[1][0]).map(([c, o]) => `<tr><td><code>${esc(c)}</code>${CZESCI[c] ? `<br><small>${esc(CZESCI[c])}</small>` : ''}</td><td class="l">${nf(o[2])}</td><td class="l">${proc(o[0] / S)}</td><td class="l">${czas(o[1])}</td></tr>`).join('')
        + '</tbody></table>';
      h += `<h3>${tr('Najwięcej pracy', 'Most work')}</h3><table class="md-tab"><thead><tr><th>${tr('moduł', 'module')}</th><th class="l">${tr('przydziały', 'allocations')}</th><th class="l">${tr('czas', 'time')}</th></tr></thead><tbody>`
        + MODY_PORZ.slice(0, 16).map(j => { const m = MODY[j], w = m.w; return `<tr data-w="${w}" data-lec="1"><td><code>${esc(m.n)}</code><br><small>${m.dekl.length} ${tr(pl(m.dekl.length, 'deklaracja', 'deklaracje', 'deklaracji'), pn(m.dekl.length, 'declaration', 'declarations'))} · ${nf(m.wiersze)} ${tr('wierszy', 'lines')}</small></td><td class="l">${proc((A1[w] - A0[w]) / S)}</td><td class="l">${czas(T1[w] - T0[w])}</td></tr>`; }).join('')
        + '</tbody></table>';
      legEl.innerHTML = h; AP.sieroty(legEl); return;
    }
    h += `<h3>${tr('Polecenia pliku', 'Commands of the file')}</h3><table class="md-tab"><thead><tr><th>${tr('polecenie', 'command')}</th><th class="l">${tr('przydziały', 'allocations')}</th><th class="l">${tr('czas', 'time')}</th></tr></thead><tbody>`
      + POL.filter(p => A1[p.w] - A0[p.w] > S * 0.001).map(p => `<tr data-w="${p.w}" data-lec="1"><td><code>${esc(p.nazwa)}</code>${OP.deklaracje[p.nazwa] ? `<br><small>${esc(OP.deklaracje[p.nazwa])}</small>` : ''}</td><td class="l">${proc((A1[p.w] - A0[p.w]) / S)}</td><td class="l">${czas(T1[p.w] - T0[p.w])}</td></tr>`).join('')
      + '</tbody></table>';
    legEl.innerHTML = h;
    AP.sieroty(legEl);
  }
  legEl.addEventListener('pointerover', e => {
    const r = e.target.closest('[data-izo]');
    const v = r ? r.dataset.izo.split(':') : null;
    const nowe = v ? { typ: v[0], v: +v[1] } : izoStala;
    if (JSON.stringify(nowe) !== JSON.stringify(izo)) { izo = nowe; zaplanujKolory(); }
  });
  legEl.addEventListener('pointerleave', () => { if (JSON.stringify(izo) !== JSON.stringify(izoStala)) { izo = izoStala; zaplanujKolory(); } });
  legEl.addEventListener('click', e => {
    const r = e.target.closest('[data-izo]');
    if (r) { const v = r.dataset.izo.split(':'); const n = { typ: v[0], v: +v[1] }; izoStala = JSON.stringify(n) === JSON.stringify(izoStala) ? null : n; izo = izoStala; odswiezKolory(); legenda(); return; }
    const c = e.target.closest('[data-nazwa]');
    if (c) { nazwa = c.dataset.nazwa; odswiezKolory(); legenda(); return; }
    const w = e.target.closest('[data-w]');
    if (w) { wybierz(+w.dataset.w); lecDoWezla(+w.dataset.w); }
  });
  const trybyEl = $('md-tryby');
  function ustawTryb(t) {
    tryb = t; izo = izoStala = null;
    trybyEl.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tryb === t));
    odswiezKolory(); legenda(); renderInsp();
  }
  trybyEl.addEventListener('click', e => { const b = e.target.closest('button[data-tryb]'); if (b) ustawTryb(b.dataset.tryb); });

  /* ───────────────────────── oś czasu ───────────────────────── */
  const osEl = $('md-os'), osC = $('md-os-plotno'), osX = osC.getContext('2d'), osDymek = $('md-os-dymek');
  let ow = 0, oh = 0, osBrud = true, osBrud2 = true, osStat = null, osNad = null, przewija = null;
  const SER_TERM = [], SER_CELE = [];
  KROKI.forEach(k => {
    if (!k.t || !Array.isArray(k.przed)) return;   // cały dowód: kroki w lekkim zapisie, wykresy modułów zamiast termu
    SER_TERM.push([k.t[0], k.term[0], k.pol], [k.t[1], k.term[2], k.pol]);
    if (!GRUP.has(k.rodzaj)) SER_CELE.push([k.t[0], k.przed.length, k.pol], [k.t[1], k.po.length, k.pol]);
  });
  SER_TERM.sort((a, b) => a[0] - b[0]); SER_CELE.sort((a, b) => a[0] - b[0]);
  const POL_T = POL.map(p => [T0[p.w], T1[p.w]]);
  /* koniec każdej deklaracji w czasie (także tych pod progiem przycięcia; zmierzony koniec polecenia) */
  const DEKL_KONCE = [];
  MODY.forEach(m => { for (const d of m.dekl) DEKL_KONCE.push(d[6]); });
  DEKL_KONCE.sort((a, b) => a - b);
  function wartosc(ser, t) {
    let lo = 0, hi = ser.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (ser[m][0] <= t) lo = m + 1; else hi = m; }
    if (!lo) return null;
    const e = ser[lo - 1], w = POL_T[e[2]];
    return w && t <= w[1] ? e[1] : null;
  }
  const MAX_TERM = Math.max(1, ...SER_TERM.map(e => e[1])), MAX_CELE = Math.max(1, ...SER_CELE.map(e => e[1]));
  function osUklad() {
    const L = 14, R = 14, f0 = 36, dol = 20;
    const ch = oh < 290 ? 22 : 28, gap = 21;
    const fh = Math.max(40, oh - f0 - dol - 3 * (ch + gap) + 6), rh = fh / (MAXGL + 1);
    const c1 = f0 + fh + gap, c2 = c1 + ch + gap, c3 = c2 + ch + gap;
    return { L, R, rh, f0, fh, ch, c1, c2, c3, x: t => L + t / T * (ow - L - R), t: x => clamp((x - L) / (ow - L - R), 0, 1) * T };
  }
  function osRozmiar() {
    const r = osEl.getBoundingClientRect();
    ow = Math.max(1, Math.round(r.width)); oh = Math.max(1, Math.round(r.height));
    const p = Math.min(2, window.devicePixelRatio || 1);
    osC.width = Math.round(ow * p); osC.height = Math.round(oh * p); osStat = null; osBrud = true;
  }
  function osStatyczne() {
    const p = Math.min(2, window.devicePixelRatio || 1);
    const cv = document.createElement('canvas'); cv.width = osC.width; cv.height = osC.height;
    const c = cv.getContext('2d'); c.setTransform(p, 0, 0, p, 0, 0);
    const U = osUklad();
    c.fillStyle = '#0d1322'; c.fillRect(0, 0, ow, oh);
    c.font = `500 10.5px ${SANS}`; c.fillStyle = '#8b95a9'; c.textBaseline = 'alphabetic';
    c.fillText(WIELKI ? tr('Stos wywołań: w poprzek czas jednego rdzenia, w dół głębokość (pasek = krok śladu)', 'Call stack: time of a single core across, depth down (bar = trace step)') : tr('Stos wywołań: w poprzek czas, w dół głębokość (pasek = krok śladu)', 'Call stack: time across, depth down (bar = trace step)'), U.L, 14);
    (WIELKI ? MODY.map(m => ({ w: m.w, nazwa: krotko(m.n) })) : POL).forEach(pp => {
      const x = U.x(T0[pp.w]); if (A1[pp.w] - A0[pp.w] < S * 0.004) return;
      c.fillStyle = 'rgba(196,210,255,.14)'; c.fillRect(x, U.f0 - 12, 1, U.fh + 12);
      const w2 = U.x(T1[pp.w]) - x;
      c.font = `600 10px ${MONO}`;
      const zn = Math.max(1, c.measureText('M').width);
      if (w2 > 4 * zn + 8) c.fillText(pp.nazwa.length * zn > w2 - 8 ? pp.nazwa.slice(0, Math.max(3, Math.floor((w2 - 8) / zn) - 1)) + '…' : pp.nazwa, x + 4, U.f0 - 4);
    });
    for (let i = 0; i < NW; i++) {
      const x0 = U.x(T0[i]), x1 = U.x(T1[i]);
      if (x1 - x0 < 0.3) continue;
      c.fillStyle = tryb === 'czas' ? css(rampa(T0[i] / T)) : NCS[i];
      c.fillRect(x0, U.f0 + GL[i] * U.rh, Math.max(0.6, x1 - x0), U.rh - 0.35);
    }
    const wykres = (y0, tyt, rys) => {
      c.font = `500 10.5px ${SANS}`; c.fillStyle = '#8b95a9'; c.fillText(tyt, U.L, y0 - 6);
      c.strokeStyle = 'rgba(196,210,255,.18)'; c.lineWidth = 1; c.beginPath(); c.moveTo(U.L, y0 + U.ch + 0.5); c.lineTo(ow - U.R, y0 + U.ch + 0.5); c.stroke();
      rys(y0);
    };
    wykres(U.c1, tr(`Przydziały narastająco (do ${nf(S)})`, `Allocations, cumulative (up to ${nf(S)})`), y0 => {
      c.beginPath(); c.moveTo(U.L, y0 + U.ch);
      const n = Math.max(80, Math.floor((ow - U.L - U.R) / 2));
      for (let j = 0; j <= n; j++) { const t = T * j / n; c.lineTo(U.x(t), y0 + U.ch - aAt(t) / S * U.ch); }
      c.lineTo(ow - U.R, y0 + U.ch); c.closePath(); c.fillStyle = 'rgba(106,171,241,.28)'; c.fill();
      c.beginPath();
      for (let j = 0; j <= n; j++) { const t = T * j / n, y = y0 + U.ch - aAt(t) / S * U.ch; if (j) c.lineTo(U.x(t), y); else c.moveTo(U.x(t), y); }
      c.strokeStyle = '#6aabf1'; c.lineWidth = 1.5; c.stroke();
    });
    const schodki = (ser, max, y0, kolor) => {
      c.beginPath(); let pol = -1, yPrev = 0;
      for (const [t, v, pp] of ser) {
        const x = U.x(t), y = y0 + U.ch - v / max * U.ch;
        if (pp !== pol) { if (pol >= 0) c.lineTo(U.x(POL_T[pol][1]), yPrev); c.moveTo(x, y); pol = pp; }
        else { c.lineTo(x, yPrev); c.lineTo(x, y); }
        yPrev = y;
      }
      if (pol >= 0) c.lineTo(U.x(POL_T[pol][1]), yPrev);
      c.strokeStyle = kolor; c.lineWidth = 1.5; c.stroke();
    };
    const narastajaco = (konce, y0, kolor) => {
      c.beginPath(); c.moveTo(U.L, y0 + U.ch);
      konce.forEach((t, j) => { const x = U.x(t); c.lineTo(x, y0 + U.ch - j / konce.length * U.ch); c.lineTo(x, y0 + U.ch - (j + 1) / konce.length * U.ch); });
      c.lineTo(ow - U.R, y0); c.strokeStyle = kolor; c.lineWidth = 1.5; c.stroke();
    };
    if (WIELKI) {
      wykres(U.c2, tr(`Sprawdzone moduły (narastająco, z ${nf(MODY.length)})`, `Modules checked (cumulative, of ${nf(MODY.length)})`), y0 => narastajaco(MODY.map(m => T1[m.w]).sort((a, b) => a - b), y0, '#e76624'));
      wykres(U.c3, tr(`Sprawdzone deklaracje (narastająco, z ${nf(DEKL_KONCE.length)})`, `Declarations checked (cumulative, of ${nf(DEKL_KONCE.length)})`), y0 => narastajaco(DEKL_KONCE, y0, '#c3cada'));
    } else {
      wykres(U.c2, tr(`Rozmiar termu dowodu (różne podtermy, do ${nf(MAX_TERM)})`, `Size of the proof term (distinct subterms, up to ${nf(MAX_TERM)})`), y0 => schodki(SER_TERM, MAX_TERM, y0, '#e76624'));
      wykres(U.c3, tr(`Otwarte cele (do ${MAX_CELE})`, `Open goals (up to ${MAX_CELE})`), y0 => schodki(SER_CELE, MAX_CELE, y0, '#c3cada'));
    }
    const tk = AP.ticks(0, T, ow < 500 ? 4 : 8);
    c.fillStyle = '#8b95a9'; c.font = `400 10px ${MONO}`; c.textAlign = 'center';
    for (const t of tk) { const x = U.x(t); c.fillRect(x, oh - 15, 1, 3); c.fillText(T >= 1e4 ? czas(t) : nf(t, tk.dec || 0) + ' ms', clamp(x, U.L + 14, ow - U.R - 14), oh - 3); }
    c.textAlign = 'left';
    osStat = cv;
  }
  function rysujOs() {
    osBrud = false; osBrud2 = false;
    if (!ow) return;
    if (!osStat) osStatyczne();
    const p = Math.min(2, window.devicePixelRatio || 1), c = osX, U = osUklad();
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(osStat, 0, 0); c.setTransform(p, 0, 0, p, 0, 0);
    const xt = U.x(tau);
    if (tau < T) { c.fillStyle = 'rgba(13,19,34,.62)'; c.fillRect(xt, U.f0 - 2, ow - U.R - xt + 1, oh - U.f0 - 14); }
    if (wybrany >= 0) {
      const a = U.x(T0[wybrany]), b = Math.max(a + 2, U.x(T1[wybrany]));
      c.fillStyle = 'rgba(232,184,79,.16)'; c.fillRect(a, U.f0 - 2, b - a, oh - U.f0 - 14);
      c.strokeStyle = '#e8b84f'; c.lineWidth = 1.5; c.strokeRect(a, U.f0 + GL[wybrany] * U.rh - 1, b - a, U.rh + 2);
    }
    c.fillStyle = '#9ad0ff'; c.fillRect(xt - 0.75, U.f0 - 4, 1.5, oh - U.f0 - 12);
    c.beginPath(); c.moveTo(xt - 5, U.f0 - 9); c.lineTo(xt + 5, U.f0 - 9); c.lineTo(xt, U.f0 - 3); c.closePath(); c.fill();
    if (osNad) { c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(osNad.x - 0.5, U.f0 - 2, 1, oh - U.f0 - 14); }
    osC.setAttribute('aria-valuenow', Math.round(100 * tau / T));
    osC.setAttribute('aria-valuetext', czas(tau));
  }
  function osWezel(x, y) {
    const U = osUklad(), row = Math.floor((y - U.f0) / U.rh);
    if (row < 0 || row > MAXGL) return -1;
    const t = U.t(x), l = BYDEPTH[row];
    let lo = 0, hi = l.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (T0[l[m]] <= t) lo = m + 1; else hi = m; }
    for (let j = lo - 1; j >= Math.max(0, lo - 6); j--) if (T1[l[j]] >= t) return l[j];
    return -1;
  }
  const osPoz = e => { const r = osC.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  osC.addEventListener('pointerdown', e => {
    const [x, y] = osPoz(e); osC.setPointerCapture(e.pointerId);
    przewija = { x, y, ruch: false };
    if (gra) pauza();
  });
  osC.addEventListener('pointermove', e => {
    const [x, y] = osPoz(e), U = osUklad(), t = U.t(x);
    if (przewija) {
      if (Math.abs(x - przewija.x) > 3) przewija.ruch = true;
      if (przewija.ruch) { ustawTau(t, true); zegarBrud = true; }
    }
    osNad = { x: U.x(t) };
    const i = osWezel(x, y), te = wartosc(SER_TERM, t), ce = wartosc(SER_CELE, t);
    osDymek.innerHTML = `<b>${czas(t)}</b> · ${tr('zbudowano', 'built')} ${proc(aAt(t) / S)}`
      + (te !== null ? tr(`<br>term: ${nf(te)} podtermów · cele: ${ce !== null ? ce : '—'}`, `<br>term: ${nf(te)} subterms · goals: ${ce !== null ? ce : '—'}`) : '')
      + (i >= 0 ? `<br><b>[${esc(KLP(KLN[KL[i]]))}]</b> ${esc(pierwsza(TXT[TX[i]]).slice(0, 70))}` : '');
    osDymek.hidden = false;
    const w = osDymek.offsetWidth;
    osDymek.style.transform = `translate(${clamp(x + 14 + w > ow ? x - w - 10 : x + 14, 4, ow - w - 4)}px, ${clamp(y - 60, 4, oh - 70)}px)`;
    osBrud2 = true;
  });
  osC.addEventListener('pointerleave', () => { osNad = null; osDymek.hidden = true; osBrud2 = true; });
  osC.addEventListener('pointerup', e => {
    const [x, y] = osPoz(e);
    if (przewija && !przewija.ruch) {
      const i = osWezel(x, y);
      if (i >= 0) wybierz(i); else { ustawTau(osUklad().t(x), true); zegarBrud = true; }
    }
    przewija = null;
  });
  osC.addEventListener('keydown', e => {
    const krok = T / 200;
    if (e.key === 'ArrowRight') ustawTau(tau + krok, true); else if (e.key === 'ArrowLeft') ustawTau(tau - krok, true);
    else if (e.key === 'Home') ustawTau(0, true); else if (e.key === 'End') ustawTau(T, true);
    else if (e.key === ' ') { gra ? pauza() : graj(); } else return;
    e.preventDefault(); zegarBrud = true; uiTeraz(true);
  });

  /* ───────────────────────── liczby na stronie ───────────────────────── */
  // liczebnik po polsku: 1 błąd, 2–4 błędy (bez 12–14), 5 błędów
  function odm(n, a, b, c) { return n === 1 ? a : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) ? b : c; }
  // cały dowód: werdykt z danych, czyli błędy w zapisie i, dla modułów z błędem, próby na klastrze (ten sam moduł
  // skompilowany jak w budowie, z elaboracją w tle, i w jednym wątku)
  function werdykt() {
    const ost = tr(`ostrzeżeń: ${nf(D.ostrzezenia)}`, `warnings: ${nf(D.ostrzezenia)}`);
    if (D.bledy === 0) return tr(`Lean nie zgłosił żadnego błędu (${ost}), więc jądro przyjęło każdą deklarację.`, `Lean reported no errors (${ost}), so the kernel accepted every declaration.`);
    const bm = D.bledyModuly || [];
    if (!bm.length || !bm.every(m => m.budowa === 0)) return tr(`Lean zgłosił ${nf(D.bledy)} ${odm(D.bledy, 'błąd', 'błędy', 'błędów')}.`, `Lean reported ${nf(D.bledy)} ${pn(D.bledy, 'error', 'errors')}.`);
    const jeden = bm.length === 1, ostatni = bm[bm.length - 1].jedenWatek;
    if (EN) return `In the log Lean reported ${nf(D.bledy)} ${pn(D.bledy, 'error', 'errors')} (${jeden ? 'module' : 'modules'} ${bm.map(m => m.n).join(', ')}), `
      + `but ${jeden ? 'this module, compiled' : 'these modules, compiled'} as in the build, with background elaboration, `
      + `${jeden ? 'passes' : 'pass'} without error, while in a single thread ${jeden ? 'it gives' : 'they give'} `
      + `${bm.map(m => nf(m.jedenWatek)).join(', ')} ${pn(ostatni, 'error', 'errors')}: this is an effect of the log being written in a single thread. `
      + `Apart from that Lean reported no errors (${ost}).`;
    return `W zapisie Lean zgłosił ${nf(D.bledy)} ${odm(D.bledy, 'błąd', 'błędy', 'błędów')} (${jeden ? 'moduł' : 'moduły'} ${bm.map(m => m.n).join(', ')}), `
      + `ale ${jeden ? 'ten moduł skompilowany' : 'te moduły skompilowane'} tak jak w budowie, z elaboracją w tle, `
      + `${jeden ? 'przechodzi' : 'przechodzą'} bez błędu, a w jednym wątku ${jeden ? 'daje' : 'dają'} `
      + `${bm.map(m => nf(m.jedenWatek)).join(', ')} ${odm(ostatni, 'błąd', 'błędy', 'błędów')}: to skutek zapisu w jednym wątku. `
      + `Poza tym Lean nie zgłosił żadnego błędu (${ost}).`;
  }
  {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(D.data || '');
    const v = {
      przydzialy: nf(S), komorki: nf(NN), komorka: nf(S / NN, 2), lean: D.lean, data: m ? (EN ? `${MIES[+m[2] - 1]} ${+m[3]}, ${m[1]}` : `${+m[3]}.${m[2]}.${m[1]}`) : '',
      wezly: nf(NW), zpomiaru: nf(D.zPomiaru), interp: nf(D.interpolowane), czasmierz: czas(T),
      przebieg: D.przebiegi && D.przebiegi.czasMs ? czas(D.przebiegi.czasMs) : '',
      sha: (D.sha256 || '').slice(0, 16) + '…', komunikat: (D.komunikaty[0] || {}).tekst || '',
    };
    if (WIELKI) {
      const dekl = MODY.reduce((a, m) => a + m.dekl.length, 0), wiersze = MODY.reduce((a, m) => a + m.wiersze, 0);
      Object.assign(v, {
        moduly: nf(MODY.length), deklaracje: nf(dekl), wiersze: nf(wiersze), polecenia: nf(D.polecWszystkie || 0),
        ciecie: nf(D.ciecie), ciecieKom: nf(D.ciecie * KC, 1), prog: nf(D.prog), wezlyPelne: nf(D.wezlyPelne),
        szczegolKiB: D.szczegol ? nf(Math.round(D.szczegol.bajty / 1024)) : '—',
        jedenRdzen: czas(T), commit: D.wydanie.commit.slice(0, 7), kroki: nf(KROKI.length),
        bazaS: nf(BAZA_MS / 1000), dop: proc(SEK_SELF[SEK_IDX.dop] / S), jad: proc(SEK_SELF[SEK_IDX.jad] / S),
        bud: proc(SEK_SELF[SEK_IDX.bud] / S), zle: proc(udzialZle(1) + udzialZle(2)),
        importy: czas(D.importMs || 0), toolchain: (D.wydanie.toolchain || '').split(':').pop(), progT: nf(D.progTekstu || 0),
        mathlib: (D.wydanie.mathlib || '').slice(0, 7), ponownie: nf(D.ponownie || 0),
        wTleOpis: EN ? `${nf(D.wTle || 0)} ${pn(D.wTle || 0, 'command', 'commands')} in ${nf(D.wTleModuly || 0)} ${pn(D.wTleModuly || 0, 'module', 'modules')}`
          : `${nf(D.wTle || 0)} ${odm(D.wTle || 0, 'polecenie', 'polecenia', 'poleceń')} w ${nf(D.wTleModuly || 0)} `
          + odm(D.wTleModuly || 0, 'module', 'modułach', 'modułach'),
        oszacowane: proc((D.oszacowane || 0) / S),
        werdykt: werdykt(),
      });
    }
    document.querySelectorAll('[data-md]').forEach(el => { el.textContent = v[el.dataset.md] || ''; });
  }

  /* ───────────────────────── start ───────────────────────── */
  {
    const tq = URLP.get('tryb'); if (tq && ['sektory', 'wynik', 'nazwa', 'czas', 'glebokosc'].includes(tq)) tryb = tq;
    const nq = URLP.get('nazwa'); if (nq && NAZWY.find(x => x.n === nq)) nazwa = nq;
    trybyEl.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tryb === tryb));
  }
  przeliczKolory();
  rozmiar(); osRozmiar();
  const tq = URLP.get('t');
  const auto = URLP.get('auto') !== '0' && tq === null && RUCH;
  ustawTau(tq !== null ? (tq === 'koniec' ? T : +tq || 0) : (RUCH ? 0 : T), true);
  malujWszystko();
  {
    const zq = +URLP.get('z'), xq = URLP.get('x'), yq = URLP.get('y');
    if (zq > 0) { z = clamp(zFit * zq, zFit * 0.7, Z_MAX); const cx = xq !== null ? +xq : N / 2, cy = yq !== null ? +yq : N / 2; ox = cx - vw / 2 / z; oy = cy - vh / 2 / z; }
    const wq = URLP.get('wezel');
    if (wq !== null && +wq >= 0 && +wq < NW) { wybrany = +wq; widok = 'wezel'; }
    const lq = URLP.get('wiersz'); if (lq) lq.split(',').forEach(l => PINY.add(+l));
    if (PINY.size) { rzedy.forEach(r => r.classList.toggle('pin', PINY.has(+r.dataset.l))); przeliczKolory(); malujWszystko(); }
    if (URLP.get('zakladka') === 'ludzku') zakladka = 'ludzku';
    tabL.setAttribute('aria-selected', zakladka === 'lean'); tabH.setAttribute('aria-selected', zakladka === 'ludzku');
  }
  legenda(); renderInsp(); kodZaznacz(); aktualizujPrzycisk(); aktualizujZegar(); kodBiezacy();
  new ResizeObserver(() => { rozmiar(); }).observe(mapaEl);
  new ResizeObserver(() => { osRozmiar(); }).observe(osEl);
  const mierz = () => { const c = document.createElement('canvas').getContext('2d'); c.font = `100px ${MONO}`; const w = c.measureText('MMMMMMMMMM').width / 1000; if (w > 0.3 && w < 1) ZNAK = w; zawiniete.clear(); brudno = true; osStat = null; };
  mierz();
  if (document.fonts) Promise.all(['12px "JuliaMono"', '600 12px "JuliaMono"', '12px "Inter"', '600 12px "Inter"'].map(f => document.fonts.load(f).catch(() => null))).then(mierz);
  requestAnimationFrame(t => { ostatnio = t; klatka(t); });
  if (WIELKI && URLP.get('modul')) {           // ?modul=New.Filling.TopFloor (albo końcówka nazwy): miasto do końca modułu
    const q = URLP.get('modul');
    let j = MODY.findIndex(m => m.n === q); if (j < 0) j = MODY.findIndex(m => m.n.endsWith('.' + q));
    if (j >= 0) { const i = MODY[j].w; if (tq === null) { ustawTau(T1[i], true); malujWszystko(); } wybierz(i); lecDoWezla(i); }
  }
  if (WIELKI && D.szczegol && window.fetch && window.createImageBitmap) {
    (async () => {
      try {
        const odp = await fetch((root.dataset.szczegol || D.szczegol.plik) + '?v=' + D.szczegol.sha256);   // strona może podać własną ścieżkę
        if (!odp.ok) throw new Error('HTTP ' + odp.status);
        const bmp = await createImageBitmap(await odp.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
        const cv = document.createElement('canvas'); cv.width = cv.height = N;
        const cx = cv.getContext('2d', { willReadFrequently: true });
        cx.drawImage(bmp, 0, 0);
        const px = cx.getImageData(0, 0, N, N).data;
        // R: klasa (127: brak) + 128 · (głębokość div 256); G: głębokość mod 256; B: 64 · wynik + numer kroku mod 64
        const k = new Uint8Array(NN), g = new Uint16Array(NN), h = new Uint8Array(NN);
        let suma = 0;
        for (let d = 0, j = 0; d < NN; d++, j += 4) {
          const r = px[j], kk = r & 127;
          k[d] = kk === 127 ? 255 : kk; g[d] = px[j + 1] | ((r >> 7) << 8); h[d] = px[j + 2];
          suma = (suma + r + 3 * px[j + 1] + 7 * px[j + 2]) >>> 0;
        }
        if (suma !== D.szczegol.suma) throw new Error(tr('suma kontrolna się nie zgadza', 'checksum mismatch'));
        SZK = k; SZG = g; SZH = h;
        odswiezKolory();
      } catch (e) { console.warn(tr('Miasto dowodu: bez obrazu szczegółu:', 'City of the proof: without the detail image:'), e.message || e); }
    })();
  }
  if (auto && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); if (tau <= 0 && !gra) graj(); } }, { threshold: 0.35 });
    io.observe(mapaEl);
  }
  window.MIASTO = {
    stan: () => ({ tau, T, zbud, z, zFit, ox, oy, tryb, wybrany, gra, widok, NW, nazwa, szczegol: !!SZK }),
    ustaw: o => {
      if (o.tryb) ustawTryb(o.tryb);
      if (o.nazwa) { nazwa = o.nazwa; odswiezKolory(); legenda(); }
      if (o.tau !== undefined) { gra = false; ustawTau(o.tau, true); aktualizujPrzycisk(); zegarBrud = true; uiTeraz(true); }
      if (o.z) { z = clamp(zFit * o.z, zFit * 0.7, Z_MAX); ox = (o.x !== undefined ? o.x : N / 2) - vw / 2 / z; oy = (o.y !== undefined ? o.y : N / 2) - vh / 2 / z; lot = null; brudno = true; }
      if (o.wezel !== undefined) { if (o.wezel >= 0) wybierz(o.wezel); else odznacz(); }
      if (o.obszar) { obszar = { prost: o.obszar }; pokazObszar(); }
      if (o.zakladka) ustawZakladke(o.zakladka);
      if (o.graj) graj();
    },
    /* przewodnik: przyciemnij wszystko poza wskazanym; o = null (nic) albo {moduly: [nr]}, {sektor: 'dop'},
       {wynik: 1}, {klasa: 'Meta.isDefEq'}, {polecenia: [nr]} (jak przypięte deklaracje) */
    fokus: o => {
      FOKM = null; izo = izoStala = null; PINY.clear();
      if (o && o.moduly) { FOKM = new Uint8Array(Math.max(1, (D.moduly || []).length)); o.moduly.forEach(m => { if (m >= 0 && m < FOKM.length) FOKM[m] = 1; }); }
      if (o && o.sektor !== undefined) { const j = SEK.findIndex(s => s.k === o.sektor); if (j >= 0) izo = izoStala = { typ: 'sektor', v: j }; }
      if (o && o.wynik !== undefined) izo = izoStala = { typ: 'wynik', v: o.wynik };
      if (o && o.klasa !== undefined) { const q = KLN.indexOf(o.klasa); if (q >= 0) izo = izoStala = { typ: 'klasa', v: q }; }
      if (o && o.polecenia) o.polecenia.forEach(q => PINY.add(q));
      document.querySelectorAll('#md-wiersze [data-p]').forEach(r => r.classList.toggle('pin', PINY.has(+r.dataset.p)));
      odswiezKolory(); legenda();
    },
    lec: (x, y, zm, ms) => lec(x, y, zFit * zm, ms),
    lecDoWezla: i => lecDoWezla(i),
    wezelPod: (x, y) => { const d = DX[(y | 0) * N + (x | 0)]; return d < zbud ? OWN[d] : -1; },
    ramka: i => ramkaWezla(i),
    blok: i => (WBk[i] < 0 ? null : [WBd[i], WBk[i], ...blokXY(WBd[i], WBk[i])]),
  };
  root.dataset.gotowe = '1';
})();
