#!/usr/bin/env python3
"""What arXiv:2612.03144 (O. Holtz, "The Riemann Hypothesis for humans") can replace in the Lean proof.

The paper's Theorem 1.1 derives RH from an averaged one-sided bound for the remainder R_d of the weighted count of
inert primes. The formal proof proves a pointwise bound for the same remainder (`eventually_primeError_le_rpow`),
which implies the paper's hypothesis. So the paper can replace exactly what the formal proof uses between that bound
and RH: the declarations reachable from `riemannHypothesis` and not from the bound, in the kernel's dependency graph,
and the results in the same position in the proof in layers.

Writes analyses/holtz-2612.03144/README.md and exchangeable.json. Every number on the page is computed here.

    python3 -B scripts/holtz_exchange.py
"""
from __future__ import annotations

import gzip
import json
import re
import subprocess
from collections import Counter
from pathlib import Path
from urllib.parse import quote

RR = Path(__file__).resolve().parents[1]
WS = Path(json.loads((RR / "private" / "config.json").read_text())["writeup_workspace"]).expanduser()
OUT = RR / "analyses" / "holtz-2612.03144"
PAPER = RR / "private" / "literature" / "arxiv-2612.03144-v1"
SITE = "https://nasqret.github.io/riemann-rev"
LAYERS = SITE + "/writeup/browse/layers/#p="
ROOT_DECL, CUT_DECL = "riemannHypothesis", "eventually_primeError_le_rpow"
ROOT_RESULT, CUT_RESULT = "final-theorems/t:1", "main-inequality/t:2"
OWN = ("Lib", "New", "Main", "Statements")                      # the artifact's own modules


def fmt(n: int) -> str:
    return f"{n:,}"


def reach(start, succ) -> set:
    seen, todo = {start}, [start]
    while todo:
        for m in succ(todo.pop()):
            if m not in seen:
                seen.add(m)
                todo.append(m)
    return seen


def section_pages(pdf: Path, heads: dict) -> dict:
    """The page on which each heading first appears (pdftotext, page by page)."""
    n = int(re.search(r"Pages:\s+(\d+)", subprocess.run(["pdfinfo", str(pdf)], capture_output=True, text=True).stdout).group(1))
    found = {}
    for p in range(1, n + 1):
        text = subprocess.run(["pdftotext", "-f", str(p), "-l", str(p), "-layout", str(pdf), "-"], capture_output=True, text=True).stdout
        for key, pat in heads.items():
            if key not in found and re.search(pat, text, re.M):
                found[key] = p
    return {**found, "pages": n}


def main() -> None:
    art = json.loads((WS / "readback.json").read_text())["artifact"]
    commit, prefix = art["commit"], art["prefix"]
    repo = art["url"].split("/blob/")[0]

    def lean_url(module: str, a: int, b: int) -> str:
        return art["url"].format(commit=commit, path=prefix + module.replace(".", "/") + ".lean", a=a, b=b)

    # ---------------------------------------------------------------- declarations (the kernel's dependency graph)
    exp = json.load(gzip.open(WS / "reading" / "ledger" / "export-deps.json.gz"))
    by = {n["name"]: n for n in exp["nodes"]}
    succ = lambda k: [m for m in (by[k].get("type_uses") or []) + (by[k].get("value_uses") or []) if m in by]
    own = lambda k: by[k]["module"].split(".")[0] in OWN
    span = lambda k: by[k]["pos"]["end_line"] - by[k]["pos"]["start_line"] + 1 if by[k].get("pos") else 0
    R, C = reach(ROOT_DECL, succ), reach(CUT_DECL, succ)

    def tally(S):
        a = [k for k in S if own(k)]
        return {"declarations": len(a), "written": sum(1 for k in a if by[k].get("pos")), "lines": sum(span(k) for k in a)}

    ex = [k for k in R - C if own(k)]
    written = sorted((k for k in ex if by[k].get("pos")), key=lambda k: (by[k]["module"], by[k]["pos"]["start_line"]))
    generated = sorted(k for k in ex if not by[k].get("pos"))
    decls = [{"name": k, "kind": by[k]["kind"], "module": by[k]["module"], "lines": [by[k]["pos"]["start_line"], by[k]["pos"]["end_line"]],
              "url": lean_url(by[k]["module"], by[k]["pos"]["start_line"], by[k]["pos"]["end_line"])} for k in written]
    counts = {"root": tally(R), "cut": tally(C), "between": tally(R - C), "kernel_declarations": len(exp["nodes"])}
    counts["between"]["share_of_lines"] = counts["between"]["lines"] / counts["root"]["lines"]

    # ---------------------------------------------------------------- results (the proof in layers)
    g = json.loads((WS / "site" / "layers" / "data" / "graph.json").read_text())
    N = g["nodes"]
    ix = {n["id"]: i for i, n in enumerate(N)}
    gsucc = lambda i: (N[i].get("u") or []) + (N[i].get("f") or [])
    layered = lambda S: {i for i in S if N[i].get("L") is not None}
    GR, GC = reach(ix[ROOT_RESULT], gsucc), reach(ix[CUT_RESULT], gsucc)
    between = sorted(layered(GR - GC) - {ix[ROOT_RESULT]}, key=lambda i: (N[i]["L"], N[i]["id"]))
    shards = {}

    def lean_of(node):
        if node["id"].startswith("lib/"):
            name = node.get("d", "").strip()
            return name, (by[name]["module"], by[name]["pos"]["start_line"], by[name]["pos"]["end_line"]) if by.get(name, {}).get("pos") else None
        slug, lab = node["id"].split("/", 1)
        sh = shards.setdefault(slug, json.loads((WS / "site" / "layers" / "data" / "n" / f"{slug}.json").read_text()))
        ln = (sh["items"].get(lab, {}).get("lean") or [None])[0]
        if not ln:
            return None, None
        return ln["name"], (ln["file"][:-5].replace("/", "."), ln["lines"][0], ln["lines"][1])

    results = []
    for i in between:
        n = N[i]
        name, where = lean_of(n)
        results.append({"id": n["id"], "layer": n["L"], "result": n.get("d", "").strip() if not n["id"].startswith("lib/") else "a result of the library",
                        "title": " ".join((n.get("t") or "").split()), "lean": name,
                        "lean_url": lean_url(*where) if where else None, "layers_url": LAYERS + quote(n["id"], safe="")})
    rcounts = {"root": len(layered(GR)), "cut": len(layered(GC)), "between": len(results),
               "layers": len(g["counts"]), "library_on_the_way": sum(1 for i in layered(GR) if N[i]["id"].startswith("lib/"))}

    # ---------------------------------------------------------------- the two expositions (pages from the PDFs)
    hol = section_pages(PAPER / "2612.03144v1.pdf", {"s2": r"^\s*2\.\s+Sampling", "s4": r"^\s*4\.\s+Two cutoffs", "s5": r"^\s*5\.\s+What"})
    prov = json.loads((PAPER / "PROVENANCE.json").read_text())
    toc = subprocess.run(["pdftotext", "-f", "1", "-l", "2", "-layout", str(RR / "writeup" / "paper" / "paper.pdf"), "-"], capture_output=True, text=True).stdout
    p1 = {k: int(re.search(pat, toc, re.M).group(1)) for k, pat in
          {"s2": r"^2 The critical line.*?(\d+)\s*$", "s5": r"^5 Parameters.*?(\d+)\s*$"}.items()}

    # ---------------------------------------------------------------- the files that hold the written declarations
    files = Counter(d["module"] for d in decls)
    flines = {m: sum(d["lines"][1] - d["lines"][0] + 1 for d in decls if d["module"] == m) for m in files}
    sig = {k: next(d for d in decls if d["name"] == k) for k in
           ("entireL_ne_zero_of_primeError_le", "exists_entireL_quadTwist_ne_zero", "zero_density_quadTwist",
            "IsPolar.landau", "sum_sq_gaussianTheta_jacobiSym_le", "polya_vinogradov")}
    cut = by[CUT_DECL]["pos"]

    def decl_link(name: str) -> str:
        n = by[name]
        return lean_url(n["module"], n["pos"]["start_line"], n["pos"]["end_line"])

    data = {"schema": "riemann-rev/exchange/1",
            "paper": {"arxiv": prov["arxiv"], "title": prov["title"], "authors": prov["authors"], "submitted": prov["submitted"],
                      "pages": hol["pages"], "sections_2_3": [hol["s2"], hol["s4"]], "sections_4_5": [hol["s4"], hol["pages"]],
                      "source_sha256": prov["sha256"]["RH_humans.tex"]},
            "artifact": {"repository": repo, "commit": commit, "prefix": prefix, "toolchain": art["toolchain"]},
            "cut": {"root": ROOT_DECL, "bound_for_the_primes": CUT_DECL, "root_result": ROOT_RESULT, "cut_result": CUT_RESULT},
            "declarations": counts, "results": rcounts, "between_results": results,
            "links": {"all_between": LAYERS + ",".join(quote(x, safe="") for x in [ROOT_RESULT] + [r["id"] for r in results]),
                      "page": "https://github.com/nasqret/riemann-rev/tree/main/analyses/holtz-2612.03144"},
            "between_declarations_written": decls, "between_declarations_generated": generated}
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "exchangeable.json").write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n")

    # ---------------------------------------------------------------- the page
    c, cr, cb = counts["root"], counts["cut"], counts["between"]
    pct = f"{100 * cb['share_of_lines']:.2f} %"
    rest = f"{100 * (1 - cb['share_of_lines']):.1f} %"
    L = []
    w = L.append
    w("# What arXiv:2612.03144 can replace in the Lean proof of RH\n")
    w(f"O. Holtz, *{prov['title']}*, [arXiv:{prov['arxiv']}](https://arxiv.org/abs/{prov['arxiv']}) (submitted "
      f"{prov['submitted'][:10]}, {hol['pages']} pages), measured against the Lean formalization "
      f"[`lsernau/grh-lean`]({repo}/tree/{commit}/{prefix.rstrip('/')}), edition grh-compact, commit `{commit[:7]}` "
      f"(Lean {art['toolchain'].split(':v')[-1]}).\n")
    w("> The formal proof is a claim of its authors. This page was computed and written by Claude, an AI system, from "
      "Lean's dependency graph of the formalization; the counts are exact for the commit above. The reading of the "
      "paper has not been refereed.\n")
    w("## The answer\n")
    w("| | declarations of the formalization | written in its source | lines |")
    w("|---|---:|---:|---:|")
    w(f"| `{ROOT_DECL}` depends on | {fmt(c['declarations'])} | {fmt(c['written'])} | {fmt(c['lines'])} |")
    w(f"| the bound for the primes, `{CUT_DECL}`, depends on | {fmt(cr['declarations'])} | {fmt(cr['written'])} | {fmt(cr['lines'])} |")
    w(f"| **between the two: all that the paper can replace** | **{fmt(cb['declarations'])}** | **{fmt(cb['written'])}** | **{fmt(cb['lines'])} ({pct})** |\n")
    w(f"The other declarations are generated by Lean from the written ones (auxiliary proofs, equation lemmas). In the "
      f"[proof in layers]({SITE}/writeup/browse/layers/) the same cut leaves {rcounts['between']} of the "
      f"{fmt(rcounts['root'])} results on the way down from RH ({rcounts['layers']} layers); the bound for the primes "
      f"needs the other {fmt(rcounts['cut'])}.\n")
    w("## What the paper proves\n")
    w(f"1. **Sections 2–3 (pp. {hol['s2']}–{hol['s4']}), Theorem 1.1, a criterion of Landau type.** RH holds if, for "
      "every $\\varepsilon > 0$ and every prime $d$ with $d \\equiv 9239$ modulo $18480$, "
      "$\\sum_{j\\le T} 4j^3 R_d(j^4) \\le C_{d,\\varepsilon}\\, T^{2+\\varepsilon}$ for $T \\ge 2$. Here $R_d$ is a "
      "weighted count of the primes that do not split in $\\mathbb{Q}(\\sqrt{-d})$, centred so that $R_d(y) \\to 0$. "
      "A quadrature lemma moves the poles of the Mellin transform of $R_d$ to the sum over fourth powers; a quadratic "
      "twist with no zero at the supposed zero is chosen with Heath-Brown's quadratic large sieve (quoted); Landau's "
      "theorem concludes.")
    w(f"2. **Sections 4–5 (pp. {hol['s4']}–{hol['pages']}).** Corollary 5.2: RH follows from an arithmetic estimate (A) "
      "for a construction by iterated theta lifts. The paper does not prove (A): *\"The arithmetic bound for its "
      "signed finite-place contribution is not derived here.\"* Two inequalities that the corollary uses are attributed "
      "to \"the supplement\", which is not in its bibliography.\n")
    w("## Where the paper meets the formal proof\n")
    w(f"- **The same primes.** The formal [`Parameters`]({decl_link("Parameters")}) are a multiple $N_0$ of $18480$ and a prime $d$ "
      "with $d \\equiv N_0/2 - 1$ modulo $N_0$. For $N_0 = 18480$ these are exactly the paper's primes "
      "$d \\equiv 9239$.")
    w(f"- **The same remainder.** [`primeError d 18480`]({decl_link("primeError")}) is the paper's $R_d$: the same weight "
      "$\\Lambda(\\nu)(1-(\\nu/d))$ on $\\nu \\equiv 1$ modulo $18480$, the same $1/\\nu - 1/x$ and $\\log x/\\varphi(18480)$. "
      "Its constant makes the Mellin transform regular at $s=1$ (`isPolar_primeError`), and only one constant does, "
      "the paper's.")
    w(f"- **A stronger bound.** [`{CUT_DECL}`]({lean_url(by[CUT_DECL]['module'], cut['start_line'], cut['end_line'])}) "
      "gives $R(x) \\le x^{8\\varepsilon - 1/2}$ for all large $x$, for every $\\varepsilon$ in $(0, 1/100)$. Summed at "
      "$x = j^4$ it gives $\\sum_{j\\le T} 4j^3 R(j^4) \\le C\\, T^{2+32\\varepsilon}$, the paper's hypothesis.\n")
    w("So the formal bound and the paper's Theorem 1.1 together give RH. The paper can replace what the formal proof "
      "uses between the bound and RH, and nothing that the bound itself uses.\n")
    w(f"## The {rcounts['between']} results between the bound and RH\n")
    w("| layer | result | open it in the proof in layers | Lean |")
    w("|---:|---|---|---|")
    for r in results:
        lab = f"{r['result']} ({r['title']})" if r["title"] else r["result"]
        lean = f"[`{r['lean']}`]({r['lean_url']})" if r["lean_url"] else (f"`{r['lean']}`" if r["lean"] else "")
        w(f"| {r['layer']} | {lab} | [{r['id']}]({r['layers_url']}) | {lean} |")
    chain = LAYERS + ",".join(quote(x, safe="") for x in (ROOT_RESULT, "main-inequality/t:3", "one-sided-bound/t:2"))
    cutchain = LAYERS + ",".join(quote(x, safe="") for x in (ROOT_RESULT, "main-inequality/t:3", CUT_RESULT))
    allp = LAYERS + ",".join(quote(x, safe="") for x in [ROOT_RESULT] + [r["id"] for r in results])
    w(f"\nAll of them beside RH, in one view: [open the {len(results) + 1} panes]({allp}).\n")
    w(f"The way down through them: [RH → the zero-free half-plane → the one-sided criterion]({chain}). "
      f"The cut: [RH → the zero-free half-plane → the bound for the primes]({cutchain}), below which everything stays.\n")
    w(f"## The {cb['written']} declarations written in the source ({fmt(cb['lines'])} lines)\n")
    w("Lines are the source ranges of the declarations, docstrings included.\n")
    for m in sorted(files, key=lambda m: -flines[m]):
        w(f"**`{m}`**: {files[m]} declaration{'s' if files[m] != 1 else ''}, {flines[m]} line{'s' if flines[m] != 1 else ''}\n")
        for d in (d for d in decls if d["module"] == m):
            a, b = d["lines"]
            w(f"- [`{d['name']}`]({d['url']}) ({d['kind']}, " + (f"line {a})" if a == b else f"lines {a}–{b})"))
        w("")
    w(f"The {len(generated)} generated declarations are listed in [`exchangeable.json`](exchangeable.json).\n")
    w("## The same plan is already formalized\n")
    s = sig
    w(f"- [`entireL_ne_zero_of_primeError_le`]({s['entireL_ne_zero_of_primeError_le']['url']}): a one-sided bound for "
      "the remainder gives a zero-free half-plane for every Dirichlet $L$-function of the modulus. It chooses $d$ by "
      f"[`exists_entireL_quadTwist_ne_zero`]({s['exists_entireL_quadTwist_ne_zero']['url']}) and concludes with Landau's "
      f"theorem [`IsPolar.landau`]({s['IsPolar.landau']['url']}).")
    w(f"- [`zero_density_quadTwist`]({s['zero_density_quadTwist']['url']}): few quadratic twists have a zero in a box "
      f"to the right of $1/2$, proved from a mean value of theta sums over real characters "
      f"([`sum_sq_gaussianTheta_jacobiSym_le`]({s['sum_sq_gaussianTheta_jacobiSym_le']['url']})) and "
      f"[Pólya–Vinogradov]({s['polya_vinogradov']['url']}).\n")
    w("The paper's Lemma 3.1 quotes Heath-Brown's quadratic large sieve for the same step. It assumes an average at "
      "fourth powers where the formal criterion assumes a pointwise bound, and it proves RH, where the formal argument "
      "proves the zero-free half-plane for all Dirichlet $L$-functions.\n")
    w("## What we gain\n")
    w(f"- A human-readable account of the analytic step, pp. {hol['s2']}–{hol['s4']} of the paper, for RH alone. "
      f"[The first paper of this project]({SITE}/writeup/paper/paper.pdf) gives the step in its Sections 2–4 "
      f"(pp. {p1['s2']}–{p1['s5']}), for the half-plane statement.")
    w("- A weaker sufficient condition: an average of $R_d$ at fourth powers instead of a pointwise bound.")
    w(f"- Not a shorter formal proof. The part it can replace is {pct} of the lines, and that part already formalizes "
      f"the same argument. The other {rest} (theta lifts, heights, Galois representations and the rest) is untouched; "
      "the estimate (A) restates what that part must deliver and is left open.\n")
    w("## How this was computed\n")
    w(f"- Declarations: the graph of all {fmt(counts['kernel_declarations'])} declarations of the formalization with "
      "their dependencies as Lean's kernel records them (in the type and in the value), exported by the reading "
      f"project. The declarations reachable from `{ROOT_DECL}`, minus those reachable from `{CUT_DECL}`, counted over "
      "the formalization's own modules (`Lib`, `New`, `Main`, `Statements`).")
    w("- Results: the same difference in the graph of the proof in layers, whose edges are what each proof quotes, in "
      "the notes and in the formal proof.")
    w("- This page and [`exchangeable.json`](exchangeable.json) are written by "
      "[`scripts/holtz_exchange.py`](../../scripts/holtz_exchange.py).\n")
    (OUT / "README.md").write_text("\n".join(L) + "\n")
    print(f"between: {cb['declarations']} declarations ({cb['written']} written, {cb['lines']} lines, {pct}); "
          f"{rcounts['between']} of {rcounts['root']} results; pages {hol}, paper I {p1}")


if __name__ == "__main__":
    main()
