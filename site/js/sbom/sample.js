// sample.js: a made-up application's SBOM, in CycloneDX and SPDX, plus an OpenVEX file for it.
// Every package name, supplier and CVE number here is fictional.
import { cyrb53 } from '../utils.js';

// name, version, license, supplier, dependencies
const PKGS = [
  ['example-portal', '2.4.0', 'Apache-2.0', 'Example Corp', ['web-kernel@5.1.0', 'tiny-router@3.0.2', 'imgshrink@3.1.9', 'formcheck@1.8.0', 'logfmt-x@0.9.3', 'chartkit@4.2.0', 'pdfmaker@2.0.1']],
  ['web-kernel', '5.1.0', 'MIT', 'Kernelworks', ['http-core@2.3.1', 'tinyparse@2.0.0', 'cookie-jar-lite@1.0.4', 'oldcrypto@0.4.2']],
  ['http-core', '2.3.1', 'MIT', 'Kernelworks', ['tinyparse@1.4.0', 'stream-utils@1.2.0', 'mime-db-lite@1.52.0']],
  ['tinyparse', '2.0.0', 'MIT', 'Parsing Guild', []],
  ['tinyparse', '1.4.0', 'MIT', 'Parsing Guild', []],
  ['cookie-jar-lite', '1.0.4', 'BSD-3-Clause', 'J. Example', []],
  ['oldcrypto', '0.4.2', '', '', []],
  ['stream-utils', '1.2.0', 'MIT', 'Streamfolk', []],
  ['mime-db-lite', '1.52.0', 'MIT', 'Kernelworks', []],
  ['tiny-router', '3.0.2', 'MIT', 'Routefinders', ['path-match@6.2.1', 'stream-utils@1.2.0']],
  ['path-match', '6.2.1', 'MIT', 'Routefinders', []],
  ['imgshrink', '3.1.9', 'Apache-2.0', 'Pixel Co-op', ['native-bindings@2.6.0', 'color-space@1.1.0', 'yamlish@0.3.1']],
  ['native-bindings', '2.6.0', 'MIT', 'Pixel Co-op', ['node-addon-shim@5.0.0', 'build-helper@']],
  ['node-addon-shim', '5.0.0', 'MIT', '', []],
  ['build-helper', '', '', '', []],
  ['color-space', '1.1.0', 'GPL-3.0-only', 'Hue Collective', ['color-names@1.1.4']],
  ['color-names', '1.1.4', 'MIT', 'Hue Collective', []],
  ['yamlish', '0.3.1', 'MIT', '', []],
  ['formcheck', '1.8.0', 'ISC', 'Formsmiths', ['quickmatch@4.0.2', 'tinyparse@2.0.0']],
  ['quickmatch', '4.0.2', 'MIT', 'Formsmiths', []],
  ['logfmt-x', '0.9.3', 'MIT', 'Logline', ['stream-utils@1.2.0', 'ansi-paint@2.1.0']],
  ['ansi-paint', '2.1.0', 'MIT', 'Logline', ['color-names@1.1.4']],
  ['chartkit', '4.2.0', 'MPL-2.0', 'Plotters United', ['color-space@1.1.0', 'svg-path-x@1.0.0', 'mathlite@3.3.0']],
  ['svg-path-x', '1.0.0', 'Apache-2.0', 'Plotters United', []],
  ['mathlite', '3.3.0', 'BSD-2-Clause', 'Plotters United', []],
  ['pdfmaker', '2.0.1', 'AGPL-3.0-only', 'Docuforge', ['font-subset@1.2.2', 'svg-path-x@1.0.0', 'zlib-port@1.0.11']],
  ['font-subset', '1.2.2', 'OFL-1.1', 'Docuforge', []],
  ['zlib-port', '1.0.11', 'Zlib', '', []],
];
const ref = (n, v) => `${n}@${v}`;
const purl = (n, v) => (n === 'build-helper' ? '' : `pkg:npm/${n}@${v}`);
const hash = (n, v) => [0, 1, 2, 3].map((i) => cyrb53(`${n}${v}${i}`).toString(16).padStart(14, '0')).join('').slice(0, 64);

const VULNS = [
  { id: 'CVE-2026-41001', sev: 'critical', on: 'imgshrink@3.1.9', state: 'exploitable', response: ['update'], detail: 'Uploaded images reach the vulnerable decoder. Upgrade to 3.2.1.' },
  { id: 'CVE-2026-41002', sev: 'high', on: 'tinyparse@1.4.0', state: 'not_affected', just: 'code_not_reachable', detail: 'Only the streaming API is used; the vulnerable synchronous parser is never called.' },
  { id: 'CVE-2026-41003', sev: 'medium', on: 'logfmt-x@0.9.3', state: 'not_affected' },
  { id: 'CVE-2026-41004', sev: 'high', on: 'oldcrypto@0.4.2', state: 'in_triage', detail: 'Checking whether session tokens use the affected function.' },
  { id: 'CVE-2026-41005', sev: 'medium', on: 'yamlish@0.3.1' },
];

export function cyclonedx() {
  const [root, ...rest] = PKGS;
  const comp = ([n, v, lic, sup]) => ({
    type: n === root[0] ? 'application' : 'library', 'bom-ref': ref(n, v), name: n, ...(v ? { version: v } : {}),
    ...(sup ? { supplier: { name: sup } } : {}), ...(lic ? { licenses: [{ license: { id: lic } }] } : {}),
    ...(purl(n, v) ? { purl: purl(n, v) } : {}), ...(n === 'build-helper' ? {} : { hashes: [{ alg: 'SHA-256', content: hash(n, v) }] }),
  });
  return {
    bomFormat: 'CycloneDX', specVersion: '1.5', serialNumber: 'urn:uuid:3e671687-395b-41f5-a30f-a58921a69b79', version: 1,
    metadata: { timestamp: '2026-12-01T16:20:00Z', tools: { components: [{ type: 'application', name: 'example-sbom-generator', version: '1.0.0' }] }, component: comp(root) },
    components: rest.map(comp),
    dependencies: PKGS.map(([n, v, , , deps]) => ({ ref: ref(n, v), dependsOn: deps })),
    vulnerabilities: VULNS.map((x) => ({
      id: x.id, source: { name: 'NVD' }, ratings: [{ severity: x.sev }], affects: [{ ref: x.on }],
      ...(x.state ? { analysis: { state: x.state, ...(x.just ? { justification: x.just } : {}), ...(x.response ? { response: x.response } : {}), ...(x.detail ? { detail: x.detail } : {}) } } : {}),
    })),
  };
}

const sid = (n, v) => `SPDXRef-Package-${n}-${v || 'unknown'}`.replace(/[^A-Za-z0-9.-]/g, '-');
export function spdx() {
  return {
    spdxVersion: 'SPDX-2.3', dataLicense: 'CC0-1.0', SPDXID: 'SPDXRef-DOCUMENT', name: 'example-portal-2.4.0',
    documentNamespace: 'https://example.com/spdx/example-portal-2.4.0',
    creationInfo: { created: '2026-12-01T16:20:00Z', creators: ['Tool: example-sbom-generator-1.0.0'] },
    packages: PKGS.map(([n, v, lic, sup]) => ({
      SPDXID: sid(n, v), name: n, versionInfo: v || undefined, downloadLocation: 'NOASSERTION',
      supplier: sup ? `Organization: ${sup}` : 'NOASSERTION', licenseConcluded: lic || 'NOASSERTION', licenseDeclared: lic || 'NOASSERTION',
      ...(purl(n, v) ? { externalRefs: [{ referenceCategory: 'PACKAGE-MANAGER', referenceType: 'purl', referenceLocator: purl(n, v) }] } : {}),
      ...(n === 'build-helper' ? {} : { checksums: [{ algorithm: 'SHA256', checksumValue: hash(n, v) }] }),
    })),
    relationships: [
      { spdxElementId: 'SPDXRef-DOCUMENT', relationshipType: 'DESCRIBES', relatedSpdxElement: sid(PKGS[0][0], PKGS[0][1]) },
      ...PKGS.flatMap(([n, v, , , deps]) => deps.map((d) => { const [dn, dv] = d.split('@'); return { spdxElementId: sid(n, v), relationshipType: 'DEPENDS_ON', relatedSpdxElement: sid(dn, dv) }; })),
    ],
  };
}

// a separate VEX file, the way many vendors publish them: matched to the SBOM by package URL
export function openvex() {
  return {
    '@context': 'https://openvex.dev/ns/v0.2.0', '@id': 'https://example.com/vex/example-portal-2.4.0', author: 'Example Corp product security',
    timestamp: '2026-12-02T09:00:00Z', version: 1,
    statements: [
      { vulnerability: { name: 'CVE-2026-41001' }, products: [{ '@id': 'pkg:npm/imgshrink@3.1.9' }], status: 'affected', action_statement: 'Upgrade imgshrink to 3.2.1 in the next release.' },
      { vulnerability: { name: 'CVE-2026-41002' }, products: [{ '@id': 'pkg:npm/tinyparse@1.4.0' }], status: 'not_affected', justification: 'vulnerable_code_not_in_execute_path', impact_statement: 'Only the streaming API is used.' },
      { vulnerability: { name: 'CVE-2026-41003' }, products: [{ '@id': 'pkg:npm/logfmt-x@0.9.3' }], status: 'not_affected' },
      { vulnerability: { name: 'CVE-2026-41006' }, products: [{ '@id': 'pkg:npm/left-trim@1.0.0' }], status: 'fixed' },
    ],
  };
}
