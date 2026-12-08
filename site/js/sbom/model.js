// model.js: the logic behind /sbom. Reads CycloneDX and SPDX JSON into one shape, overlays VEX
// (from the SBOM itself, a CycloneDX VEX file, or OpenVEX), and grades the SBOM against the
// minimum elements most guidance asks for. Everything happens in the browser.

// ── one shape for both formats
// { format, spec, name, root, comps: Map(ref → comp), kids: Map(ref → [ref]), parents: Map, vulns: [], meta }
export function parseSBOM(text) {
  let doc;
  try { doc = JSON.parse(text); } catch (e) { throw new Error(`That isn’t valid JSON (${e.message}). Try the JSON Workbench to find the problem.`); }
  if (doc?.bomFormat === 'CycloneDX') return cyclone(doc);
  if (typeof doc?.spdxVersion === 'string') return spdx(doc);
  if (doc?.['@context'] && JSON.stringify(doc['@context']).includes('spdx.org/rdf/3')) throw new Error('This is SPDX 3.0. This explorer reads SPDX 2.x and CycloneDX JSON.');
  if (doc?.statements && String(doc['@context'] ?? '').includes('openvex')) throw new Error('This is an OpenVEX file. Load an SBOM first, then add this as a VEX overlay.');
  throw new Error('Not a CycloneDX or SPDX JSON document: it has neither "bomFormat": "CycloneDX" nor "spdxVersion".');
}

const licIds = (expr) => String(expr).replace(/[()]/g, ' ').split(/\s+(?:AND|OR|WITH)\s+|\s+/i).map((s) => s.trim()).filter((s) => s && !/^(AND|OR|WITH)$/i.test(s));

function cyclone(doc) {
  const comps = new Map(), kids = new Map();
  const add = (c) => {
    const ref = c['bom-ref'] || c.purl || `${c.name}@${c.version ?? '?'}`;
    const lic = (c.licenses ?? []).flatMap((l) => l.expression ? licIds(l.expression) : [l.license?.id || l.license?.name].filter(Boolean));
    comps.set(ref, {
      ref, name: c.group ? `${c.group}/${c.name}` : c.name, version: c.version ?? '', type: c.type ?? 'library', purl: c.purl ?? c.cpe ?? '',
      licenses: lic, supplier: c.supplier?.name ?? c.publisher ?? c.author ?? '', hashes: (c.hashes ?? []).length, scope: c.scope ?? '',
    });
    (c.components ?? []).forEach((child) => { add(child); push(kids, ref, child['bom-ref'] || child.purl || `${child.name}@${child.version ?? '?'}`); });
    return ref;
  };
  (doc.components ?? []).forEach(add);
  let root = null;
  const mc = doc.metadata?.component;
  if (mc) { root = add(mc); comps.get(root).isRoot = true; }
  for (const d of doc.dependencies ?? []) for (const k of d.dependsOn ?? []) push(kids, d.ref, k);
  const meta = {
    timestamp: doc.metadata?.timestamp ?? '',
    authors: [...(doc.metadata?.authors ?? []).map((a) => a.name), ...toolNames(doc.metadata?.tools)].filter(Boolean),
  };
  const vulns = (doc.vulnerabilities ?? []).map(cdxVuln);
  return finish({ format: 'CycloneDX', spec: doc.specVersion ?? '?', name: mc?.name ?? 'unnamed', root, comps, kids, meta, vulns, hasGraph: !!doc.dependencies?.length });
}
const toolNames = (t) => Array.isArray(t) ? t.map((x) => x.name) : [...(t?.components ?? []), ...(t?.services ?? [])].map((x) => x.name);

// CycloneDX analysis states, in VEX words
const CDX_STATE = { exploitable: 'affected', in_triage: 'under_investigation', resolved: 'fixed', resolved_with_pedigree: 'fixed', false_positive: 'not_affected', not_affected: 'not_affected' };
const SEV = ['none', 'info', 'low', 'medium', 'high', 'critical'];
function cdxVuln(v) {
  const sev = (v.ratings ?? []).map((r) => String(r.severity ?? '').toLowerCase()).sort((a, b) => SEV.indexOf(b) - SEV.indexOf(a))[0] ?? 'unknown';
  return {
    id: v.id, severity: SEV.includes(sev) ? sev : 'unknown', affects: (v.affects ?? []).map((a) => a.ref),
    status: v.analysis?.state ? CDX_STATE[v.analysis.state] ?? v.analysis.state : null,
    rawState: v.analysis?.state ?? null,
    justification: v.analysis?.justification ?? (v.analysis?.state === 'false_positive' ? 'false_positive' : ''),
    detail: v.analysis?.detail ?? '', response: v.analysis?.response ?? [], source: 'in the SBOM',
  };
}

function spdx(doc) {
  const comps = new Map(), kids = new Map();
  for (const p of doc.packages ?? []) {
    const lic = [p.licenseConcluded, p.licenseDeclared].find((l) => l && l !== 'NOASSERTION' && l !== 'NONE');
    comps.set(p.SPDXID, {
      ref: p.SPDXID, name: p.name, version: p.versionInfo ?? '', type: p.primaryPackagePurpose?.toLowerCase() ?? 'library',
      purl: (p.externalRefs ?? []).find((r) => r.referenceType === 'purl')?.referenceLocator ?? '',
      licenses: lic ? licIds(lic) : [], supplier: String(p.supplier ?? '').replace(/^(Organization|Person):\s*/, '').replace(/^NOASSERTION$/, ''),
      hashes: (p.checksums ?? []).length, scope: '',
    });
  }
  let root = (doc.documentDescribes ?? [])[0] ?? null;
  let edges = 0;
  for (const r of doc.relationships ?? []) {
    const a = r.spdxElementId, t = r.relationshipType, b = r.relatedSpdxElement;
    if (t === 'DESCRIBES' && a === doc.SPDXID) { root ??= b; continue; }
    if (t === 'DESCRIBED_BY' && b === doc.SPDXID) { root ??= a; continue; }
    if (!comps.has(a) || !comps.has(b)) continue;
    // A DEPENDS_ON B and A CONTAINS B point down; B DEPENDENCY_OF A (and DEV_/BUILD_… variants) point up
    if (t === 'DEPENDS_ON' || t === 'CONTAINS') { push(kids, a, b); edges++; }
    else if (/DEPENDENCY_OF$/.test(t) || t === 'CONTAINED_BY') { push(kids, b, a); edges++; }
  }
  if (root && comps.has(root)) comps.get(root).isRoot = true;
  const meta = { timestamp: doc.creationInfo?.created ?? '', authors: (doc.creationInfo?.creators ?? []).map((c) => c.replace(/^(Tool|Organization|Person):\s*/, '')) };
  return finish({ format: 'SPDX', spec: doc.spdxVersion.replace('SPDX-', ''), name: doc.name ?? 'unnamed', root, comps, kids, meta, vulns: [], hasGraph: edges > 0 });
}

function push(m, k, v) { if (!m.has(k)) m.set(k, []); if (!m.get(k).includes(v)) m.get(k).push(v); }
function finish(s) {
  s.parents = new Map();
  for (const [a, bs] of s.kids) for (const b of bs) push(s.parents, b, a);
  // roots: the described component, plus anything nobody depends on (so nothing is lost)
  const orphans = [...s.comps.keys()].filter((r) => r !== s.root && !s.parents.has(r));
  if (s.root && s.comps.has(s.root)) {
    if (!s.hasGraph) for (const o of orphans) push(s.kids, s.root, o), push(s.parents, o, s.root);
    s.roots = [s.root, ...(s.hasGraph ? orphans : [])];
  } else s.roots = orphans.length ? orphans : [...s.comps.keys()].slice(0, 1);
  s.byPurl = new Map([...s.comps.values()].filter((c) => c.purl).map((c) => [c.purl.split('?')[0], c.ref]));
  return s;
}

// ── VEX overlay: a CycloneDX VEX/BOM with vulnerabilities, or an OpenVEX document
export function parseVEX(text, sbom) {
  let doc;
  try { doc = JSON.parse(text); } catch (e) { throw new Error(`That VEX file isn’t valid JSON (${e.message}).`); }
  const resolve = (id) => sbom.comps.has(id) ? id : sbom.byPurl.get(String(id).split('?')[0]) ?? id;
  if (doc?.bomFormat === 'CycloneDX') {
    if (!doc.vulnerabilities?.length) throw new Error('This CycloneDX file has no vulnerabilities section, so there’s nothing to overlay.');
    return doc.vulnerabilities.map((v) => { const x = cdxVuln(v); x.affects = x.affects.map(resolve); x.source = 'CycloneDX VEX file'; return x; });
  }
  if (Array.isArray(doc?.statements)) {
    return doc.statements.map((st) => ({
      id: st.vulnerability?.name ?? st.vulnerability?.['@id'] ?? st.vulnerability ?? '?', severity: 'unknown',
      affects: (st.products ?? []).flatMap((p) => [p['@id'] ?? p, ...(p.subcomponents ?? []).map((s) => s['@id'] ?? s)]).map(resolve),
      status: st.status, rawState: st.status, justification: st.justification ?? '', detail: st.impact_statement ?? st.status_notes ?? '',
      response: st.action_statement ? [st.action_statement] : [], source: 'OpenVEX file',
    }));
  }
  throw new Error('Not a VEX document I can read: expected OpenVEX (“statements”) or CycloneDX with “vulnerabilities”.');
}

// what's wrong with each VEX statement, in the spirit of Trust but VEX
export function vexIssues(v, sbom) {
  const out = [];
  if (!v.status) out.push(['bad', 'No analysis yet: nobody has said whether this matters.']);
  if (v.status === 'not_affected' && !v.justification) out.push(['bad', '“Not affected” with no justification is a claim, not a statement. Say why, in a way someone can check.']);
  if (v.status === 'not_affected' && v.justification && !v.detail) out.push(['warn', 'Has a justification code but no detail. Which code path, which setting?']);
  if (v.status === 'affected' && !v.response.length && !v.detail) out.push(['warn', '“Affected” should say what to do: update, work around, or accept.']);
  if (v.status === 'under_investigation') out.push(['warn', 'Still being investigated. Fine for now, not fine forever.']);
  const missing = v.affects.filter((r) => !sbom.comps.has(r));
  if (missing.length) out.push(['warn', `Refers to ${missing.join(', ')}, which this SBOM doesn’t list.`]);
  return out;
}

// ── licenses, grouped by what they ask of you (a rough guide, not legal advice)
const PERMISSIVE = /^(MIT|MIT-0|ISC|BSD-[0-9]-Clause.*|Apache-2\.0|Apache-1\.1|Zlib|0BSD|Unlicense|CC0-1\.0|BSL-1\.0|Python-2\.0|PSF-2\.0|X11|WTFPL|Artistic-2\.0)$/i;
const WEAK = /^(LGPL-.*|MPL-.*|EPL-.*|CDDL-.*|CPL-1\.0|EUPL-.*)$/i;
const STRONG = /^(GPL-.*|AGPL-.*|SSPL-.*|OSL-.*|CC-BY-SA-.*)$/i;
export function licenseKind(id) {
  if (!id) return 'unknown';
  if (STRONG.test(id)) return 'strong';
  if (WEAK.test(id)) return 'weak';
  if (PERMISSIVE.test(id)) return 'permissive';
  return 'other';
}
export const KIND_TEXT = {
  permissive: ['Permissive', 'Use it almost anywhere; keep the copyright notice.'],
  weak: ['Weak copyleft', 'Changes to the library itself must be shared; your code usually doesn’t.'],
  strong: ['Strong copyleft', 'Distributing (or, for AGPL, serving) software that includes it can oblige you to release your source. Check with legal.'],
  other: ['Other / custom', 'A license this page doesn’t recognize. Read it.'],
  unknown: ['No license info', 'Unknown is the riskiest answer: you can’t know your obligations.'],
};

// ── quality: the minimum elements an SBOM should have for every component
export function quality(s) {
  const cs = [...s.comps.values()].filter((c) => !c.isRoot), n = cs.length || 1;
  const pct = (f) => cs.filter(f).length / n;
  const linked = cs.filter((c) => s.parents.has(c.ref)).length / n;
  return [
    { k: 'Component name', v: pct((c) => c.name), why: 'Every entry needs one.' },
    { k: 'Version', v: pct((c) => c.version), why: 'Without a version you can’t match vulnerabilities.' },
    { k: 'Supplier', v: pct((c) => c.supplier), why: 'Who to ask about it, and whose name is on it.' },
    { k: 'Unique identifier (purl or CPE)', v: pct((c) => c.purl), why: 'Names collide across ecosystems; a package URL doesn’t.' },
    { k: 'Dependency relationships', v: s.hasGraph ? linked : 0, why: 'Who pulls in what. Without it you can’t answer “why is this here?”' },
    { k: 'Author of the SBOM', v: s.meta.authors.length ? 1 : 0, why: 'The person or tool that produced it.' },
    { k: 'Timestamp', v: s.meta.timestamp ? 1 : 0, why: 'An SBOM describes one build at one moment.' },
    { k: 'License', v: pct((c) => c.licenses.length), why: 'Not a minimum element, but you’ll want it.', extra: true },
    { k: 'Hashes', v: pct((c) => c.hashes), why: 'Proves the component is the exact file that was described.', extra: true },
  ];
}
