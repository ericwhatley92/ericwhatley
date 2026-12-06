// rg-glossary.js: the field guide for Release Gate. Every tooltip and the
// glossary dialog read from here, so a definition lives in exactly one place.

export const GLOSSARY = {
  // ── the basics
  devsecops: { g: 'Basics', t: 'DevSecOps', d: 'Building security into the same automated pipeline that builds and ships software, instead of bolting a security review on at the end.' },
  cicd: { g: 'Basics', t: 'CI/CD', d: 'Continuous integration and continuous delivery. Every change is built and tested automatically when it’s pushed, and good builds can be released without manual steps.' },
  pipeline: { g: 'Basics', t: 'Pipeline', d: 'The ordered set of automated jobs every change runs through before it can merge or ship.' },
  gitlabci: { g: 'Basics', t: '.gitlab-ci.yml', d: 'GitLab’s pipeline-as-code file. It lives in the repo, so pipeline changes are versioned and reviewed like any other code.' },
  mr: { g: 'Basics', t: 'Merge request (MR)', d: 'A proposed change to the code. The pipeline runs on it before it’s allowed to merge. GitHub calls the same thing a pull request.' },
  main: { g: 'Basics', t: 'main', d: 'The shared branch everyone builds from. Whatever merges to main is what ships.' },
  artifact: { g: 'Basics', t: 'Artifact', d: 'Something a build produces: a binary, a container image, a package. It’s what gets tested, signed and released.' },
  regression: { g: 'Basics', t: 'Regression', d: 'Something that used to work and broke because of a newer change.' },

  // ── pipeline design
  runner: { g: 'Pipeline design', t: 'Runner', d: 'A machine that executes pipeline jobs. More runners means more jobs can run in parallel, so changes wait less.' },
  needs: { g: 'Pipeline design', t: 'needs:', d: 'A GitLab keyword that says a job depends on another job’s output. The job starts as soon as its inputs exist, and the pipeline is invalid if the job it needs doesn’t come first.' },
  failfast: { g: 'Pipeline design', t: 'Fail fast', d: 'Run cheap, quick checks first. A change that fails a 2-second check never ties up a 6-second one.' },
  shiftleft: { g: 'Pipeline design', t: 'Shift left', d: 'Catch problems earlier on the timeline (further “left”): on the developer’s laptop or in the first CI job, where fixes are cheapest.' },
  template: { g: 'Pipeline design', t: 'Shared CI templates', d: 'Reusable pipeline definitions that many projects include. Fix a template once and every pipeline that uses it gets the fix.' },
  cache: { g: 'Pipeline design', t: 'Build cache', d: 'Reusing outputs from earlier builds when the inputs haven’t changed. Same result, much faster.' },
  skipci: { g: 'Pipeline design', t: '[skip ci]', d: 'A commit-message flag that skips the pipeline. Fine for a typo in the docs. A warning sign when developers use it because the pipeline is too slow.' },
  friction: { g: 'Pipeline design', t: 'Developer friction', d: 'Anything that slows developers down. Security controls with too much friction get worked around, which is worse than having a lighter control people actually use.' },
  confidence: { g: 'Pipeline design', t: 'Release confidence', d: 'Here: the share of merges that shipped with no hidden defects. In real life, how sure you are that a release does what it should and nothing it shouldn’t.' },
  hours: { g: 'Pipeline design', t: 'Engineering hours', d: 'Your time. Every improvement to the pipeline costs some, so you spend it where it buys the most risk reduction or the most speed.' },
  mentor: { g: 'Pipeline design', t: 'Mentoring', d: 'Teaching other engineers to read pipeline failures and fix them. It scales better than fixing everything yourself, and it means fewer mistakes in the first place.' },

  // ── testing
  build: { g: 'Testing', t: 'Build', d: 'Compiling source into an artifact. Flight software is usually cross-compiled for its target processor with a pinned toolchain, so every build uses the exact same compiler.' },
  brokenbuild: { g: 'Testing', t: 'Broken build', d: 'Code that doesn’t compile. If it reaches main, everyone who pulls the latest code is blocked until it’s fixed.' },
  sast: { g: 'Testing', t: 'SAST', d: 'Static application security testing: analyzing source code without running it, to find bug patterns like buffer overflows and use-after-free.' },
  cwe: { g: 'Testing', t: 'CWE', d: 'Common Weakness Enumeration: a catalog of bug types. CWE-787 is an out-of-bounds write, one of the most dangerous bugs in C and C++.' },
  unit: { g: 'Testing', t: 'Unit tests', d: 'Small, fast tests of individual functions. The first line of defense against regressions.' },
  sil: { g: 'Testing', t: 'SIL (software-in-the-loop)', d: 'Running the real flight code against a simulated vehicle and environment. Catches logic and timing problems without needing hardware.' },
  hil: { g: 'Testing', t: 'HIL (hardware-in-the-loop)', d: 'Running flight software on real or flight-like avionics wired to simulators. The only way to catch bugs that depend on real hardware and real timing. Benches are expensive and scarce.' },
  controlloop: { g: 'Testing', t: 'Control frame overrun', d: 'Flight software often runs on fixed time frames, for example every 10 ms. If the work doesn’t finish inside its frame, control decisions arrive late.' },
  spiimu: { g: 'Testing', t: 'SPI and IMU', d: 'SPI is a hardware bus for talking to chips. An IMU (inertial measurement unit) measures rotation and acceleration. Driver bugs between them often only show up on real hardware.' },

  // ── supply chain
  supplychain: { g: 'Supply chain', t: 'Supply-chain attack', d: 'Compromising software by tampering with something it’s built from or built with (a dependency, a build server, an artifact in transit) instead of attacking it directly.' },
  sbom: { g: 'Supply chain', t: 'SBOM', d: 'Software bill of materials: a machine-readable list of every component and version in a build, usually in SPDX or CycloneDX format. You can’t patch what you don’t know you ship.' },
  transitive: { g: 'Supply chain', t: 'Transitive dependency', d: 'A dependency of a dependency. Most of the code you ship is code you never chose directly.' },
  cve: { g: 'Supply chain', t: 'CVE', d: 'Common Vulnerabilities and Exposures: a public ID for one specific known vulnerability in one specific product, like CVE-2021-44228 (Log4Shell).' },
  cvss: { g: 'Supply chain', t: 'CVSS', d: 'A 0 to 10 severity score for a vulnerability. 7.0 and up is high, 9.0 and up is critical.' },
  vulnscan: { g: 'Supply chain', t: 'Vulnerability scanning', d: 'Matching your SBOM against vulnerability databases. A finding only counts once it’s driven to closure: fixed, mitigated, or formally accepted as risk.' },
  license: { g: 'Supply chain', t: 'License scanning', d: 'Checking every dependency’s license. Copyleft licenses like GPL can require you to publish your own source if you distribute a binary that links them.' },
  repro: { g: 'Supply chain', t: 'Reproducible build', d: 'Building the same source twice gives bit-for-bit identical output. That lets anyone verify a binary really came from the source it claims.' },
  pinning: { g: 'Supply chain', t: 'Pinned dependencies', d: 'Locking every dependency to an exact version, ideally with its hash, instead of “latest”. The build can’t change underneath you, and a swapped package fails the hash check.' },
  digest: { g: 'Supply chain', t: 'Digest (hash)', d: 'A cryptographic fingerprint of a file, such as SHA-256. Change one bit and the digest changes completely.' },
  baseimage: { g: 'Supply chain', t: 'Minimal hardened base image', d: 'The starting container image a build is layered on, stripped to only what’s needed. Fewer packages means fewer CVEs and less to attack.' },
  signing: { g: 'Supply chain', t: 'Artifact signing', d: 'Cryptographically signing build outputs so anyone can verify who built them and that they weren’t changed. Sigstore’s cosign is a common tool.' },
  provenance: { g: 'Supply chain', t: 'Provenance', d: 'A signed record of how an artifact was built: which commit, which builder, which inputs. It turns “trust me” into something you can check.' },
  slsa: { g: 'Supply chain', t: 'SLSA', d: 'Supply-chain Levels for Software Artifacts: a framework of increasingly strong guarantees that an artifact was built from what it claims, by who it claims.' },
  promote: { g: 'Supply chain', t: 'Verify and promote', d: 'Checking an artifact’s signature and digest, then moving it to the release registry. The exact bits that were tested are the bits that ship. Nothing is rebuilt.' },

  // ── secrets
  secrets: { g: 'Secrets', t: 'Secret scanning', d: 'Detecting credentials (API keys, tokens, passwords) in code. Once a secret lands in git history, assume it’s compromised and rotate it.' },
  precommit: { g: 'Secrets', t: 'Pre-commit hook', d: 'A check that runs on the developer’s own machine before a commit is even created. As far left as a check can go.' },

  // ── compliance
  accreditor: { g: 'Compliance', t: 'Accreditor', d: 'The authority who reviews a system’s security evidence and formally accepts its risk before it’s allowed to operate.' },
  evidence: { g: 'Compliance', t: 'Compliance evidence', d: 'Proof that a control actually happened: scan results, SBOMs, signatures, test reports. Best produced automatically by the pipeline, not assembled by hand before an audit.' },
  ssdf: { g: 'Compliance', t: 'NIST SSDF', d: 'The Secure Software Development Framework (NIST SP 800-218): practices for producing secure software. A good pipeline automates a lot of it.' },
  residual: { g: 'Compliance', t: 'Residual risk', d: 'The risk left over after your controls. Every program accepts some. The job is knowing what it is and choosing it on purpose.' },
};

// Field notes shown while planning each release.
export const TIPS = [
  'Fail fast: put the 1 to 2 second checks before the slow ones. A change that fails static analysis never needs a HIL bench.',
  'An SBOM is both evidence and an input. The vulnerability and license scanners read it, so generate it once, right after the build.',
  'Signing proves who built an artifact. Verifying before promotion proves nobody changed it afterward. You need both.',
  'HIL benches are scarce. Real teams push everything they can into SIL and save hardware time for what only hardware can catch.',
  'Supply-chain attacks target the build, not the code. Pinned, hash-verified inputs plus verify-before-promote is how you notice.',
];

// What each escaped defect should teach.
export const LESSONS = {
  compile: 'Gate every merge on a passing build. It’s the cheapest check there is.',
  logic: 'Unit tests are what let a team change code quickly without fear.',
  memory: 'C and C++ give you no safety net. Static analysis is the net.',
  secret: 'Scan for secrets in CI and before commit. Rotate anything that leaks, even briefly.',
  cve: 'Know what you ship (SBOM), check it against known vulnerabilities, and drive findings to closure.',
  license: 'License problems are legal risk. They’re cheap to catch in CI and expensive to find at delivery.',
  unpinned: 'If you can’t rebuild a release bit-for-bit, you can’t prove what’s in it.',
  timing: 'Timing bugs hide in simulation shortcuts. Test under realistic load, on real timing.',
  hardware: 'Some bugs only exist on hardware. That’s what the HIL bench is for.',
  tamper: 'Verify signatures and digests at every hand-off. Trust is checked, not assumed.',
};
