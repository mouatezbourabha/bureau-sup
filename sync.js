// Usage : node sync.js <planning.html> [out_dir]
// Lit le planning (artifact « Planning SUP Mouatez ») et écrit deux documents JSON
// pour l'app « Bureau SUP » : planning.json (blocs des jours, échéances, journal)
// et cours.json (artifacts de cours par matière). Aucune dépendance.
const fs = require("fs"), path = require("path"), vm = require("vm");
const src = fs.readFileSync(process.argv[2], "utf8");
const out = process.argv[3] || ".";
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error("Repère introuvable : " + a + " / " + b); return src.slice(i, j); };
const code = cut("const SUBJ=", "const store=") + "\n" + cut("const CA=", "const PROJ_OF=") +
  "\n;globalThis.__X={SUBJ,PLAN,COURS,DEADLINES,LOG,ART,RESSOURCES,L};";
const ctx = { console, Date, Math, JSON, String, Number, Object, Array, RegExp };
vm.createContext(ctx); vm.runInContext(code, ctx);
const { SUBJ, PLAN, COURS, DEADLINES, LOG, ART, RESSOURCES } = ctx.__X;

const head = (src.match(/mis à jour le ([^.<]+)/) || [])[1] || "";
const col = c => (String(c || "").match(/--([a-z]+)/) || [])[1] || "slate";
const clean = b => ({ t: b.t, e: b.e, s: b.s, title: b.title, note: b.note || "", kind: b.kind || "study",
  links: (b.links || []).map(l => [l[0], l[1]]) });
const days = {};
// Fenêtre : 3 jours avant → 28 jours après aujourd'hui (le document reste sous 256 Kio).
const t0 = new Date(), lo = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() - 3), hi = new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + 28);
const kk = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const LO = kk(lo), HI = kk(hi);
for (const k of new Set([...Object.keys(PLAN), ...Object.keys(COURS)])) {
  if (k < LO || k > HI) continue;
  days[k] = [...(PLAN[k] || []).map((b, i) => ({ ...clean(b), id: k + "#" + i })),
             ...(COURS[k] || []).map((b, i) => ({ ...clean(b), id: k + "#a" + i }))]
    .sort((a, b) => a.t.localeCompare(b.t));
}
const subjects = {};
for (const [k, v] of Object.entries(SUBJ)) subjects[k] = { n: v.n, c: col(v.c) };
const stamp = new Date().toISOString();
const planning = {
  updatedAt: stamp, header: head.trim(), sourceVersion: process.argv[4] || "",
  source: "https://claude.ai/artifact/ID_DU_PLANNING",
  subjects, days,
  deadlines: DEADLINES.map(d => ({ d: d.d, t: d.t, x: d.x || "", c: col(d.c) })),
  log: LOG.slice(0, 8).map(l => ({ when: l[0], title: l[1], text: l[2] }))
};
const cours = {
  updatedAt: stamp,
  art: ART.map(a => ({ p: a.p, s: a.s, n: a.n, u: a.u, def: a.def ? 1 : 0, k: a.k ? a.k.source : "" })),
  links: (RESSOURCES || []).map(([k, n, ls]) => ({ s: k, n, links: ls.map(l => [l[0], l[1]]) }))
};
fs.writeFileSync(path.join(out, "planning.json"), JSON.stringify(planning));
fs.writeFileSync(path.join(out, "cours.json"), JSON.stringify(cours));
console.log("OK", Object.keys(days).length, "jours,", ART.length, "artifacts,", stamp);
