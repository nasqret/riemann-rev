"""Import "the metropolis of the proof" into city/: a map of the work Lean does to check the condensed edition.

    python3 -B scripts/import_city.py                # the source folder: "city_source" in private/config.json
    python3 -B scripts/import_city.py --from SITE    # SITE: the lecture site's folder (aplety/, assets/)

The pages, their data and their figures are made in the repository of a public lecture (11 December 2026): a
generator reads one recording of Lean 4.35.0 checking every module of the condensed edition on one node of a
computing cluster (10 December 2026) and computes every number the pages show. This script copies the English
page to city/index.html and the Polish page to city/pl.html with what they load, adapts the links and the
navigation to this site, loads the text fonts from Google Fonts as the home page does (the code font JuliaMono is
copied with its licence), and records the SHA-256 of every source file and of every copy in city/PROVENANCE.json.
city/ is generated: never edit it by hand, run this script again.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "city"

# (source under the lecture site, destination under city/)
FILES = [
    ("assets/css/tokens.css", "assets/css/tokens.css"),
    ("assets/css/aplety.css", "assets/css/aplety.css"),
    ("assets/css/miasto-rh.css", "assets/css/miasto-rh.css"),
    ("assets/css/miasto-rh-strona.css", "assets/css/miasto-rh-strona.css"),
    ("assets/js/aplety.js", "assets/js/aplety.js"),
    ("assets/js/lean-miasto-rh.js", "assets/js/lean-miasto-rh.js"),
    ("assets/js/lean-miasto-rh-koszt.js", "assets/js/lean-miasto-rh-koszt.js"),
    ("assets/js/miasto-dowodu.js", "assets/js/miasto-dowodu.js"),
    ("assets/js/miasto-rh-strona.js", "assets/js/miasto-rh-strona.js"),
    ("assets/img/miasto-rh-szczegol.png", "assets/img/miasto-rh-szczegol.png"),
    ("assets/fonts/JuliaMono-Regular.woff2", "assets/fonts/JuliaMono-Regular.woff2"),
    ("assets/fonts/JuliaMono-Medium.woff2", "assets/fonts/JuliaMono-Medium.woff2"),
    ("assets/fonts/JuliaMono-SemiBold.woff2", "assets/fonts/JuliaMono-SemiBold.woff2"),
    ("assets/fonts/JuliaMono-LICENSE.txt", "assets/fonts/JuliaMono-LICENSE.txt"),
]
PAGES = [("aplety/miasto-rh-en.html", "index.html", "en"), ("aplety/miasto-rh.html", "pl.html", "pl")]

GOOGLE_FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com">\n'
                '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
                '<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700'
                '&family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet">\n'
                '<link rel="stylesheet" href="assets/css/juliamono.css">')

NAV = {
    "en": ('<header class="ap-top">\n  <a href="../index.html">← riemann-rev: the announced proof, read as mathematics</a>\n'
           '  <a href="pl.html" hreflang="pl" lang="pl">Polski</a>\n  <span class="ap-gap"></span>\n'
           '  <button type="button" class="ap-theme" aria-pressed="false"><i aria-hidden="true"></i><span>Dark theme</span></button>\n'
           '</header>'),
    "pl": ('<header class="ap-top">\n  <a href="../index.html" hreflang="en" lang="en">← riemann-rev (English)</a>\n'
           '  <a href="index.html" hreflang="en" lang="en">English version</a>\n  <span class="ap-gap"></span>\n'
           '  <button type="button" class="ap-theme" aria-pressed="false"><i aria-hidden="true"></i><span>Motyw ciemny</span></button>\n'
           '</header>'),
}
FOOT = {
    "en": ('<footer class="ap-foot">\n  <p>Made for the IX Stanisław Ulam lecture (Poznań, 11 December 2026) and copied into this site by '
           '<code>scripts/import_city.py</code>; the SHA-256 of every file is in <a href="PROVENANCE.json">PROVENANCE.json</a> · '
           '<a href="../index.html">home of this site</a> · <a href="pl.html" hreflang="pl" lang="pl">wersja polska</a></p>\n</footer>'),
    "pl": ('<footer class="ap-foot">\n  <p>Przygotowane na IX wykład im. Stanisława Ulama (Poznań, 11 grudnia 2026) i skopiowane na tę stronę '
           'programem <code>scripts/import_city.py</code>; sumy SHA-256 wszystkich plików są w <a href="PROVENANCE.json">PROVENANCE.json</a> · '
           '<a href="../index.html" hreflang="en" lang="en">strona główna (po angielsku)</a> · <a href="index.html" hreflang="en" lang="en">English version</a></p>\n</footer>'),
}
PART = {"en": "riemann-rev · a visual companion · mock-up", "pl": "riemann-rev · ilustracja · makieta"}
LOCAL_SOURCES = {
    "en": ('      <li>The recorder (a Lean program run with <code>lean --run</code>), the cluster job scripts and the generators '
           'are kept in the lecture’s repository. The commands and options quoted on this page are copied from them, and '
           'every number on it is computed from the recording by the generators. The SHA-256 of every copied file is in '
           '<a href="PROVENANCE.json">PROVENANCE.json</a>.</li>'),
    "pl": ('      <li>Program zapisujący (program w Leanie uruchamiany przez <code>lean --run</code>), skrypty zadania na klastrze '
           'i generatory są w repozytorium wykładu. Cytowane na tej stronie polecenia i opcje pochodzą z nich, a każdą liczbę '
           'generatory liczą z zapisu. Sumy SHA-256 skopiowanych plików: <a href="PROVENANCE.json">PROVENANCE.json</a>.</li>'),
}


def sha(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()


def block(text: str, name: str, new: str, where: str) -> str:
    """Replace the block <!-- NAME --> … <!-- /NAME --> (markers included) by new; exactly one block must exist."""
    pat = re.compile(r"<!-- " + name + r" -->.*?<!-- /" + name + r" -->", re.S)
    if len(pat.findall(text)) != 1:
        raise SystemExit(f"import_city: {where}: expected one block {name}")
    return pat.sub(lambda _m: new, text)


def adapt(text: str, lang: str, where: str) -> str:
    one = lambda old, new: (text.replace(old, new, 1) if text.count(old) == 1  # noqa: E731
                            else (_ for _ in ()).throw(SystemExit(f"import_city: {where}: expected one {old[:50]!r}")))
    text = one('<link rel="stylesheet" href="../assets/css/fonts.css">', GOOGLE_FONTS)
    text = block(text, "NAWIGACJA", NAV[lang], where)
    text = block(text, "STOPKA", FOOT[lang], where)
    text = block(text, "ZRODLA-LOKALNE", LOCAL_SOURCES[lang], where)
    if lang == "pl":
        text = block(text, "EUKLIDES", "", where)
        text = one(" · Jak udowodniono hipotezę Riemanna?</title>", "</title>")
    text = re.sub(r'(<p class="ap-part" id="mr-czesc">)[^<]*(</p>)', lambda m: m.group(1) + PART[lang] + m.group(2), text, count=1)
    text = text.replace('"../assets/', '"assets/')
    left = [s for s in ('../assets/', 'miasto-dowodu.html', '../index.html#aplety', 'fonts.css', 'udowodniono') if s in text]
    if left:
        raise SystemExit(f"import_city: {where}: still contains {left}")
    return text


def juliamono_css(fonts_css: str) -> str:
    faces = [b for b in re.findall(r"@font-face\s*\{.*?\}", fonts_css, re.S) if "JuliaMono" in b]
    if len(faces) != 3:
        raise SystemExit(f"import_city: fonts.css: expected three JuliaMono faces, found {len(faces)}")
    return ("/* JuliaMono (SIL Open Font License 1.1, assets/fonts/JuliaMono-LICENSE.txt): the code font of the pages.\n"
            "   The text fonts come from Google Fonts; generated by scripts/import_city.py. */\n" + "\n".join(faces) + "\n")


def payload(js: str) -> dict:
    """The object that a generated data file assigns to window: from its first "{" to its last "}"."""
    i, j = js.index("{", js.index("window.")), js.rindex("}")
    return json.loads(js[i:j + 1])


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--from", dest="src", help="the lecture site's folder (with aplety/ and assets/)")
    a = ap.parse_args()
    src = a.src
    if not src:
        cfg = ROOT / "private" / "config.json"
        src = json.loads(cfg.read_text(encoding="utf-8")).get("city_source") if cfg.is_file() else None
    if not src:
        print("import_city: no source; pass --from SITE")
        return 1
    src = Path(src).expanduser()
    try:
        commit = subprocess.run(["git", "-C", str(src), "rev-parse", "HEAD"], capture_output=True, text=True, check=True).stdout.strip()
        dirty = subprocess.run(["git", "-C", str(src), "status", "--porcelain", "--", "."], capture_output=True, text=True,
                               check=True).stdout.strip()
    except (subprocess.CalledProcessError, FileNotFoundError):
        commit, dirty = None, ""
    if dirty:
        print("import_city: the lecture site has uncommitted changes; commit them first, so that the copy names a commit")
        return 1

    if OUT.exists():
        shutil.rmtree(OUT)
    rows = []
    for s, d in FILES:
        b = (src / s).read_bytes()
        (OUT / d).parent.mkdir(parents=True, exist_ok=True)
        (OUT / d).write_bytes(b)
        rows.append({"from": s, "to": "city/" + d, "sha256_source": sha(b), "sha256": sha(b)})
    fonts = (src / "assets/css/fonts.css").read_bytes()
    jm = juliamono_css(fonts.decode("utf-8")).encode("utf-8")
    (OUT / "assets/css/juliamono.css").write_bytes(jm)
    rows.append({"from": "assets/css/fonts.css (the JuliaMono faces)", "to": "city/assets/css/juliamono.css",
                 "sha256_source": sha(fonts), "sha256": sha(jm)})
    for s, d, lang in PAGES:
        b = (src / s).read_bytes()
        out = adapt(b.decode("utf-8"), lang, s).encode("utf-8")
        (OUT / d).write_bytes(out)
        rows.append({"from": s, "to": "city/" + d, "sha256_source": sha(b), "sha256": sha(out)})

    data = (src / "assets/js/lean-miasto-rh.js").read_text(encoding="utf-8")
    rec = re.search(r'"data":\s*"(\d{4}-\d{2}-\d{2})"', data)
    lean = re.search(r'"lean":\s*"([^"]+)"', data)
    edition = re.search(r'"commit":\s*"([0-9a-f]{40})"', data)
    D, K = payload(data), payload((src / "assets/js/lean-miasto-rh-koszt.js").read_text(encoding="utf-8"))
    summary = {   # read by the home page (scripts/build_site.py); computed by the lecture's generators
        "modules": len(D["moduly"]), "declarations": sum(len(m["dekl"]) for m in D["moduly"]),
        "lines": sum(m["wiersze"] for m in D["moduly"]), "commands": D["polecWszystkie"],
        "allocations": D["przydzialy"], "steps": D["wezlyPelne"],
        "core_ms": K["czasMs"], "imports_ms": K["importMs"],
        "wall_s": next(z["s"] for z in K["zadania"] if z["lista"] == "lista.txt"),
        "at_a_time": next(z["naraz"] for z in K["zadania"] if z["lista"] == "lista.txt"),
        "cpu": K["cpu"]["model"], "cores": K["cpu"]["cpus"],
    }
    if abs(summary["core_ms"] - D["czasMs"]) >= 1.0:          # the generators round to 0.1 ms
        raise SystemExit("import_city: the cost data and the map data disagree on the time of the commands")
    prov = {
        "what": "the metropolis of the proof: a map of the work Lean does to check the condensed edition, with a guided "
                "tour and the cost of the check line by line",
        "made_by": "scripts/import_city.py",
        "source": "the repository of the IX Stanisław Ulam lecture (11 December 2026), folder site/",
        "source_commit": commit,
        "imported_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "recording": {"date": rec.group(1) if rec else None, "lean": lean.group(1) if lean else None,
                      "edition_commit": edition.group(1) if edition else None},
        "summary": summary,
        "files": rows,
    }
    (OUT / "PROVENANCE.json").write_text(json.dumps(prov, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    size = sum(p.stat().st_size for p in OUT.rglob("*") if p.is_file()) / 2**20
    print(f"import_city: {len(rows)} files, {size:.1f} MiB -> city/ (lecture commit {commit[:7] if commit else '?'}, "
          f"recording {prov['recording']['date']})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
