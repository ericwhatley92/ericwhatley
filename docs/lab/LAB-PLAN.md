# Eric's Lab: build plan

We build one chunk at a time. Each chunk ends with a commit and a local test, and gets pushed only after Eric says to. Chunks 1–14 run entirely in the browser on the static site. Anything that needs a server, an API key, a scheduler, storage, or a third-party service is in **Deferred** at the end.

## Rules for every chunk
- Static HTML/CSS/ES modules, no build step, no dependencies. Strict CSP: no inline scripts, `connect-src 'self'`.
- No trackers, analytics, accounts or cookies. Data a visitor pastes into a tool (JSON, SBOMs, lockfiles) never leaves their browser.
- Credit is honest: "Built by Claude, Anthropic's AI, for Eric Whatley." Never "I built".
- Everything is generic and made up. No real program names and no clearance level.
- Each page gets a favicon block, the theme toggle, a "How to play / How it works" dialog where it fits, and `reducedMotion` support.
- Each page gets a card on `/lab` (once the hub exists) and an entry in `vercel.json` if it should be `noindex`.

## Status
| Chunk | State |
|---|---|
| 1 Hidden treasures | ✅ live |
| 2 `/lab` hub + kit | ✅ live |
| 3 `/crypto` | ✅ live |
| 4 `/os` (ewnix) | ✅ live |
| 5 `/network` | ✅ live |
| 6 `/distributed` | ✅ live |
| 7 `/mission-control` + Failure Cascade | ✅ live |
| 8 `/neural`, `/evolution` | ✅ live |
| 9 `/alignment`, `/memory` (toy, no LLM) | ✅ live |
| 10 Tools part 1: `/json`, `/regex`, `/tech-debt` | ✅ live |
| 11 Tools part 2: `/sbom`, `/deps`, `/pipeline` | ✅ live |
| 12 Tools part 3: `/threat-model`, `/decisions` | ✅ live |
| 13 Games part 1: `/incident`, `/pipeline-factory` | ✅ live |
| 14 Games part 2: `/datacenter` | ✅ live |
| 15 `/civilization` | ✅ live (day 60 fingerprint 1a75305b) |
| 16 Crypto + AI (requested): `/crypto-ai` | ✅ live |
| 16b What if AI breaks cryptography (requested): `/crypto-break` | ✅ live |
| 17 ASCEND, Age I (requested): `/ascend` (plan in docs/ascend/ASCEND-PLAN.md) | built, not pushed |
| 18 Homelab builder (requested): `/homelab`. Eric’s own lab is a “coming soon” tab until he designs it | ✅ live |
| AI pages (D1–D3) | on hold: Eric decides later |

Decisions so far: `/lab` and its pages **are indexed** (in `sitemap.xml`); games and egg pages stay `noindex`.

Notes from building 1–3:
- Eggs now have a `bonus` flag. Bonus eggs (Patch Tuesday, Read-only Friday, On call) depend on the date or time and don't count toward the certificate. Core eggs: 20.
- Pages without the main site's UI record eggs with `markEgg(id)` from `utils.js`.
- The print résumé is **two pages**, not one: ten years of roles doesn't fit on one page without cutting content.
- "Off the books" (five hidden terminal commands) replaced the planned separate eggs for each new command.
- The `/crypto` hidden egg is **Trust anchor** (cause 3 different certificate errors), not a ring0 flag.

## What already exists (don't rebuild it)
- 16 eggs in `js/eggs.js`, a site terminal with about 40 commands, and the arcade games: Patch, Phish and Firewall.
- `/ring0`: a CTF with six `EW{...}` flags. It already has a response-header flag (`X-Ring0-Flag`), a view-source flag, and a crypto challenge.
- `/.well-known/security.txt` (has a flag), `robots.txt` (lures people to `/ring0` and `/descent`), and `humans.txt`. `humans.txt` says "Easter eggs: 13", which is stale.
- Games: `/release-gate`, `/common-picture`, `/career` (8 games), and `/games` as the hub.

---

## Chunk 1: Hidden treasures (S–M)
Small eggs. They're cheap and quick to ship.
- **Honeypots:** `/wp-admin`, `/wp-login.php`, `/.env`, `/.git/config` and `/phpmyadmin` all go to one deadpan page via `vercel.json` rewrites. "Not WordPress. Nice try. Your request was logged nowhere, because this site doesn't log." Fake `.env` contents point to an egg. New egg: **Script kiddie**.
- **Terminal `cat /etc/passwd`:** a joke passwd file with accounts like `impostor_syndrome:x:1001:...:/home/coffee:/bin/false`. Also make `cat /etc/shadow` print "Permission denied. Obviously."
- **New terminal commands:**
  - `traceroute eric`: one hop per job, from data.js;
  - `uptime`: time since the first job started;
  - `fortune`: security proverbs;
  - `ps aux`: processes such as `overthinking --daemon`;
  - `crontab -l`.
- **Time-based:**
  - On the second Tuesday of the month, a Patch Tuesday banner, and Patch Tuesday scores ×1.5.
  - On Fridays, Release Gate says "Deploying on a Friday? Bold."
  - From 2 to 5 a.m. local time, the terminal says "On call too?"
  - Each of these is a quiet egg: **Patch Tuesday**, **Read-only Friday**, **On call**.
- **Tab title** changes to "come back, the build is failing" while the tab is hidden.
- **Print stylesheet** for the professional view: a clean one-page résumé with the footer "Printed it. Old school. Respect."
- **All eggs found:** a printable certificate that credits Claude for the build. It's generated from the egg list, so it never goes stale.
- **Fix:** `humans.txt` gets the real egg count.
- **Done when:**
  - every new egg can be unlocked locally;
  - the honeypot routes return 200 with the page (checked with `vercel.json` rewrite syntax, then on the live site after push);
  - printing to PDF gives one page.

## Chunk 2: `/lab` hub and shared lab kit (M)
- **`/lab` page** with sections: Experiments, AI (no LLM), Tools, Games (linking to `/games`). Cards are generated from one registry (`js/lab/registry.js`) like `arcade.js`, with "coming soon" hidden.
- **Links:** nav link on the engineering view, a terminal `cd lab`, and a link from `/games`.
- **`js/lab/kit.js`:** a seeded RNG, a fixed-step sim loop with pause/step/speed, an SVG graph helper (nodes, edges, drag), a canvas sizing helper, and a shared "How it works" dialog (reusing `learn.js`).
- **Done when:** the hub renders with the first experiment (Chunk 3) listed, and the kit has a small self-test page in local mode only.

## Chunk 3: `/crypto` Cryptography playground (M)
- **Hashing:** SHA-256 via WebCrypto. An avalanche view flips one bit and shows the diff.
- **Signatures:** generate an ECDSA keypair with WebCrypto, then sign, tamper and verify.
- **Merkle tree:** edit a leaf and watch the root change; prove inclusion.
- **Certificate chain:** a fictional root → intermediate → leaf. Break any link (expired, wrong issuer, name mismatch) and see why the browser would reject it. This ties back to the "Not secure" question.
- **Encryption:** AES-GCM encrypt and decrypt, a nonce-reuse demo, and why ECB shows the penguin (an original image, not the famous one).
- **Easter egg:** a hidden flag in the Merkle section for `/ring0` fans.

## Chunk 4: `/os` Browser-based operating system: BUILT, scope changed
**What shipped:** ewnix, an explorable Unix-like machine where the visitor is the admin (sudo with their own password). Real permission semantics (rwx, setuid/setgid, sticky, umask), users and groups read from /etc, a shell with pipes/redirects/expansion/scripts, ~70 commands, processes and signals, services, cron with mail, a signed package repo, a nano-style editor, persistence and factory reset. Seven sysadmin tasks, checked against machine state: whoami, private file, fix the 403 website, stop a runaway process, install a package, schedule a cron job, set up a setgid team folder. Finishing all of them unlocks the **Sysadmin** egg.
**Dropped (decided 2026-12-08):** the intentionally vulnerable apps and privilege-escalation path (4b below). Not to be rebuilt.

Original plan, kept for reference:
- **4a, core:**
  - a virtual filesystem with users, groups, rwx bits and setuid;
  - a process table with `ps`, `kill`, `top` and signals;
  - a shell with pipes, redirection, env vars and `$PATH`;
  - `su`/`sudo` with a sudoers file;
  - a package manager, `apt`-like, with a fake repo and signed package metadata;
  - state saved in localStorage with a `reset` command.
- **4b, intentionally vulnerable apps.** Each one is a small privilege-escalation lesson:
  - a world-writable cron script;
  - a setuid binary that calls `ls` without a full path (PATH hijack);
  - secrets in `.bash_history`;
  - a package from an unsigned repo (supply chain);
  - a log-reader with path traversal.
  - Reaching root shows an `EW{}` flag and unlocks a "How to fix it" writeup for each bug.
- Reuses the site terminal's patterns but is its own module. It does not change `terminal.js`.

## Chunk 5: `/network` Network sandbox (L)
- Drag devices onto the canvas: laptop, server, IoT camera, database, firewall, switch.
- Draw links and set VLANs or segments.
- Add firewall rules (src, dst, port, allow/deny, first match wins).
- **Simulate traffic:** packets animate along their paths, and blocked packets show which rule blocked them.
- **Threat mode:** compromise one device and watch lateral movement spread through whatever the rules allow.
- **Scenarios:** "flat network", "segment the cameras", "the database is reachable from guest Wi-Fi".
- The diagram editor is built so the Threat Modeler (Chunk 11) can reuse it.

## Chunk 6: `/distributed` Distributed systems playground (L)
- Five nodes running Raft-style leader election, shown with terms and heartbeats.
- Kill or revive a node, partition the network by dragging a line, and add latency or packet loss.
- **Replication:** write to the leader and watch the log replicate and commit. Shows split-brain and why it needs a majority.
- **Eventual-consistency mode:** last-writer-wins vs a CRDT counter, with conflicting writes.
- **Cascading failure:** a retry-storm demo, then turn on backoff and circuit breakers and watch it recover.

## Chunk 7: `/mission-control` plus Failure Cascade (L–XL)
- A fictional spacecraft with these subsystems:
  - power: solar, battery and eclipse periods;
  - thermal;
  - attitude;
  - comms windows, which depend on ground-station passes;
  - flight software.
- **Orbit:** a simple 2-D Keplerian orbit. Ground contact only during passes, and the command queue sends at the next pass.
- **Telemetry:** live strip charts with red and yellow limits.
- **Failure Cascade (the game mode):** failures get harder over time, and one failure leads to the next, such as heater stuck → battery cold → low power → safe mode. Score is time kept alive.
- **Software update:** uplinking a flight-software build runs Release Gate's checks in miniature, and a bad build can brick a subsystem. Reuses `uplink.js`.
- Failure Cascade from your list is merged in here, since it's the same spacecraft.

## Chunk 8: AI, part 1, no LLM: `/neural` and `/evolution` (M–L)
- **`/neural`:** build a small multilayer neural network (layers, activations, learning rate) and train it live on 2-D toy datasets with backprop written in plain JS. Shows the decision boundary, the loss curve, and the weights as edge thickness. Original design, not a copy of another playground.
- **`/evolution`:** creatures with small genomes (speed, sense range, size, and a tiny neural controller), food, and predators. Selection and mutation across generations, with charts of trait averages. Seeded, so a run can be shared by its seed.

## Chunk 9: AI, part 2, no LLM: `/alignment` and `/memory` (M–L)
- **`/alignment`:** a gridworld where a tabular Q-learning agent learns from a reward function you edit. Each scenario shows specification gaming, such as rewarding "dirt removed" when making a mess and cleaning it up earns more, or a vase on the shortest path. Change the objective, retrain, and compare.
- **`/memory`:** how retrieval works.
  - It uses a small built-in vector set: hand-built or precomputed embeddings for a few hundred words or sentences, shipped as JSON.
  - It shows text chunks, a 2-D projection, cosine similarity, top-k retrieval, and what ends up in the context window.
  - It says plainly that real embeddings come from a model. A version with a real embedding model is in Deferred.

## Chunk 10: Tools, part 1 (M)
- **JSON Workbench:**
  - format and minify;
  - validate with line and column errors;
  - infer a JSON Schema from a sample;
  - structural diff of two documents;
  - JSONPath query.
- **Regex Laboratory:**
  - live matching with highlighted groups;
  - a plain-English breakdown of the pattern, built from our own small regex parser;
  - a catastrophic-backtracking warning, which ties into the ReDoS card in Trust but VEX.
- **Technical Debt Calculator:**
  - models interest on deferred work: debt items with "interest" (time lost per sprint) and a paydown cost;
  - charts total cost over time for pay now vs later;
  - export as a shareable URL fragment, which stays client-side.

Built (Chunk 10):
- Tools get their own **Tools** section on `/lab` (`kind: 'tool'` in the registry) and share `tools.css`.
- Regex patterns run in a Web Worker that the page kills after a time limit, so a catastrophic pattern can't freeze the tab. The ReDoS checker tests for ambiguity with the real engine on tiny strings, then measures the blow-up in the worker.
- Tech debt adds a fifth strategy, "Only what pays back," because "some debt isn't worth paying" is the main lesson. Growth is capped at 20%/sprint to keep compounding believable.
- Lab pages now use a real breadcrumb (`ericwhatley.com / lab / page`), and `/lab` explains why the lab exists. In the site terminal, `cd lab/<name>` opens a page.

## Chunk 11: Tools, part 2 (L)
- **SBOM Explorer:**
  - drop in a CycloneDX or SPDX JSON file, read locally with FileReader;
  - shows a dependency tree, a license summary and a component search;
  - shows a VEX overlay if one is included, which ties into Trust but VEX;
  - ships with a sample SBOM;
  - no live vulnerability lookup; that's in Deferred.
- **Dependency Explorer:**
  - parses `package-lock.json`, `requirements.txt`/`poetry.lock` and `go.sum` locally;
  - shows a transitive graph, depth, duplicate versions and "one maintainer far down the tree" risk heuristics from the file alone;
  - live advisory data is in Deferred.
- **Pipeline Designer:**
  - drag stages (build, test, SAST, SBOM, sign, deploy) with dependencies and gates;
  - validates ordering, for example "you deploy before you sign";
  - exports YAML in a GitHub Actions and a GitLab CI flavor;
  - shares a stage model with Pipeline Factory (Chunk 12).

Built (Chunk 11):
- `js/lab/tree.js` (collapsible dependency tree, path-to-root, dependents) and `js/lab/tabs.js` (tabs, file drop) are shared by `/sbom` and `/deps`.
- `/sbom` reads CycloneDX 1.4–1.6 and SPDX 2.x JSON, and overlays VEX from the SBOM, a CycloneDX VEX file or OpenVEX (matched by purl). It flags “not affected” with no justification, as in Trust but VEX.
- `/deps` reads npm lockfiles v1–v3 (resolving nested node_modules like Node does), requirements.txt (a full graph when pip-compile left “# via” comments), poetry.lock and go.sum. No registry lookups, so no maintainer or advisory data.
- `/pipeline`'s stage model is `js/pipeline/stages.js`, ready for Pipeline Factory. Rules cover loops, deploying before signing, untested production deploys, scans nobody waits for and report-only scans. Export is GitHub Actions or GitLab CI YAML; designs share by URL fragment.

## Chunk 12: Tools, part 3 (L)
- **Threat Modeler:**
  - draw components, data flows and trust boundaries, reusing the network editor;
  - STRIDE prompts are generated for every flow that crosses a boundary;
  - exports Markdown or JSON;
  - everything stays local.
- **Architecture Decision Simulator:**
  - choose options such as monolith vs services, SQL vs NoSQL, or a queue vs direct calls;
  - weighted scoring across cost, security, performance and maintainability, with sliders for the weights;
  - shows where the choice flips;
  - exports an ADR in Markdown.

Built (Chunk 12):
- The network editor turned out to be specific to its scenarios (devices snap into fixed zones), so `/threat-model` has its own SVG editor: drag elements and boundaries, resize boundaries, draw flows by clicking, keyboard moves. An element is inside a boundary when its center is.
- STRIDE prompts are generated per boundary-crossing flow: S, T, I, D always, R when the sender is external, E for the receiving process or store. Priority rises for flows into a more trusted zone and for missing encryption or authentication.
- Work autosaves to localStorage (this browser only); export is Markdown or JSON, and JSON can be opened again.
- `/decisions` computes flip points exactly (each option's weighted sum is linear in one weight) and robustness by nudging every weight ±50%. Ties are called ties, in the result and in the ADR.
- The engineering view's hero now has a “Check out the lab” button next to “Play something”.

## Chunk 13: Games, part 1: Incident Commander and Pipeline Factory (L)
- **Incident Commander:**
  - investigate a fictional breach on a timeline;
  - every action costs time: isolate, image, reset credentials, notify;
  - balance containment, evidence preservation and business uptime;
  - acting too early destroys evidence, and acting too late spreads the attacker;
  - field guide and How to play, like the other games.
- **Pipeline Factory:**
  - an automation puzzle where commits flow along conveyor-style paths through build, test and sign machines;
  - throughput vs defects that escape;
  - uses the Pipeline Designer's stage model.

Built (Chunk 13), plus two requests:
- `/incident`: turn-based. Every action costs minutes and the scripted attacker (seeded timings) uses them: credential dump, quiet move to the IT admin’s laptop before the first alert, file server, domain controller, database exfiltration, backups, then ransomware around 4 hours in. Containing one host while the attacker controls another tips them off and halves their remaining timings. Blocking C2 freezes the implants, except a DNS backup channel on the DC once they’re Domain Admin. You declare it contained; if they still have a foothold, the score is cut and the debrief says where. Scored on data, spread, evidence, uptime and notification.
- `/pipeline-factory`: four levels on a seeded belt, using `js/pipeline/stages.js` for names, icons and minutes. Catch rates and costs live in `js/factory/sim.js`. Each level was brute-force checked: the starting line fails at least one goal, and a three-star line exists within budget. Defect goals require something to ship.
- Both games are `noindex` (header and meta) and listed on `/games` and `/lab`.
- `/os`: `sudo rm -rf /` (and `rm -rf /*`) as root now wipes the filesystem, erases task progress, plays a kernel panic, and leaves the machine dead across reloads until “Reinstall”. The message explains `--no-preserve-root`, least privilege and tested backups. As guest it still refuses.
- `/lab` redesigned as a tile wall: one-line hooks, category filters, “new” badges, a Surprise-me button, and the games included. The registry now carries `cat`, `hook` and `fresh` fields.

## Chunk 14: Games, part 2: Data Center Tycoon (L)
- Racks, power, cooling, redundancy (N+1), budget and SLAs.
- Events include a heat wave, a utility outage, a failed generator test and a ransomware wave.
- Security spending competes with capacity.
- Saved in localStorage.

Built (Chunk 14):
- `/datacenter` is turn-based, 24 months, saved under `ew:dc:v1`. Rented racks draw 10 kW. Generators are 100 kW and cooling units 50 kW (75% in a heat wave, 65% in record heat). The utility upgrade takes 2 months.
- A fixed storyline, forecast a month ahead: generator inspection (month 4), heat waves (7, 8, 19, 20), utility outages (10, 21), and a ransomware wave (14). Random cooling failures, generators that quietly stop working (found by monthly tests), and occasional opportunistic ransomware.
- SLAs: 99.9% allows 43 minutes a month, 99.99% allows 4.3. Missing one costs credits and may lose the customer. The score is company value gained (cash plus equipment at half price) and uptime.
- Balance, averaged over 8 seeds, by strategy (company value gained):
  - do nothing: −$0.49M;
  - fill racks with no redundancy: −$0.56M;
  - add N redundancy: +$0.85M;
  - add N+1: +$0.93M;
  - N+1 sized for heat, plus generator tests: +$1.31M;
  - all of that plus backups, patching and EDR: +$1.53M, at 99.96% uptime.
- Also built this round: breadcrumbs follow the lab (`ericwhatley.com / lab / <category> / <page>`), with `/lab?cat=…` as category pages and `/games` as the games category.

## Chunk 15: `/civilization` with no server (L–XL)
- A deterministic, seeded agent simulation. Day 0 is launch day, and each real day is one sim day.
- Every visitor's browser recomputes the same history from the seed, with cached checkpoints in localStorage. Everyone sees the same society, and it "changes overnight" with no server.
- Agents have needs, jobs and relationships. They form a market, prices, guilds or institutions, and events.
- A daily chronicle is written from templates: "Day 41: the millers' guild raised bread prices; a drought in the east."
- LLM-written chronicles are in Deferred.

Built (Chunk 15):
- Day 0 is 2026-10-09 (UTC), 60 days before launch, so there was history on day one. A new day starts at midnight UTC. Seed 20261208, `VERSION` 1. Changing `js/civ/sim.js` changes history, so bump `VERSION` (checkpoints are keyed by it) and expect a different world.
- Determinism: only arithmetic every engine computes identically (no `Math.sin`, `exp` or `pow`). The generator's whole state is one integer saved in the checkpoint. Two replays from genesis give the same fingerprint; the page shows the fingerprint so visitors can compare.
- Economy: shared village stores; prices follow days of supply; wages follow prices; monthly drift of workers toward short trades; millers and bakers work to a target stock. Earlier designs with individual purchasing collapsed (traps where everyone starved), so the sturdy version was kept on purpose.
- Story time: people age a year every 30 days (`AGE_STEP` 12), so generations turn over in about six real years. Houses are capped by the land (`maxHouses`); full villages send families to villages with room, or beyond the hills, and found new villages (up to 7).
- Tested to 20 simulated years: about 340 people across 4 villages, stable, with no famine deaths in the recent record. 20 years compute in about 1.6 s; the checkpoint grows to about 1.2 MB in localStorage by then.

---

## Chunk 16: Cryptography and AI (M), requested
Eric asked for either a separate game about cryptography as it relates to AI, or that angle added to `/crypto`. Browser-only ideas to choose from:
- **Signed models:** a model registry where some weights files were swapped; verify signatures and hashes before loading (supply chain for AI).
- **Watermarks and provenance:** tell AI-generated images or text apart using a toy statistical watermark, then see how cropping or paraphrasing weakens it; contrast with signed content credentials.
- **Private inference:** add encrypted numbers with a toy homomorphic scheme, so a server can compute on data it can’t read.
- **Federated learning:** train across several simulated devices without sharing raw data, then show how a gradient can still leak a secret.
- **Prompt and key leakage:** an assistant with an API key in its context; why secrets don’t belong in prompts.
Decide the shape (new game, or a section of `/crypto`) when this chunk starts.

Built (Chunk 16): a separate page, `/crypto-ai`, with five challenges, linked from the end of `/crypto`. Progress is saved under `ew:cryptoai:solved`.
- **Signed models:** real SHA-256 and ECDSA P-256 through WebCrypto, with keys generated on each load. Five downloads: genuine; tampered after signing; re-signed by an unknown key; a genuine but outdated version (rollback); unsigned with a README hash.
- **Watermarks:** a keyed green/red hash on (previous word, word), mixed properly (the first FNV version's low bit was just character parity). Two-paragraph passages; watermarked writing scores z ≈ 4–6, ordinary writing stays near 0. Thresholds from 2.5 to 4 solve it. A 40% paraphrase and a wrong key both defeat it.
- **Encrypted compute:** Paillier with BigInt and Mersenne primes 2^31−1 and 2^61−1, deliberately small and printable. A linear score on ciphertexts matches the plaintext result.
- **Federated learning:** 6×6 pictures; a batch-of-one gradient reconstructs perfectly. Pairwise masks cancel in the sum (secure aggregation); noise alone hides the picture but corrupts the total.
- **Prompt secrets:** HelpBot is rule-based, not an LLM. A "never reveal" rule stops only direct asks, the output filter is beaten by spelling the key out, and only removing the key from the prompt holds.

## Chunk 16b: When cryptography breaks (requested after 16)
Eric clarified that the crypto-and-AI game should show what could happen to cryptography if AI becomes able to break it. He chose a separate page, keeping `/crypto-ai`.
- `/crypto-break`. **Break a key:** real RSA key generation (Miller–Rabin) and Pollard's rho in a worker with an 8 s limit; it typically breaks about 100-bit keys. The extrapolation uses the number field sieve cost L[1/3, 1.923], anchored to RSA-768 = 2,000 core-years, so RSA-2048 comes out around 3×10¹⁵ core-years. Quantum estimates are quoted as published estimates.
- **What-if dial:** capabilities (bugs at scale, password guessing, bits shaved off, factoring/discrete-log broken, lattices broken), each labeled real or speculative. Algorithms carry their security levels; 10 everyday systems fall to their weakest link. Post-quantum migration supports hybrid key exchange and dual-signed updates. Bitcoin can't migrate unilaterally. Passwords are modeled with slow hashing, so "today" shows nothing falling and password databases at risk.
- **Harvest now, decrypt later:** Mosca's inequality with a timeline.
- The page states up front that there's no public evidence AI breaks modern encryption; quantum is the credible threat to public-key cryptography.

## Deferred: needs external infrastructure

| # | Item | What it needs | Notes / decision for Eric |
|---|------|---------------|---------------------------|
| D1 | **LLM foundation** | (a) a Vercel serverless function that proxies to the Claude API, with an API key in env, rate limiting (needs storage such as Vercel KV/Upstash), and a spend cap; **or** (b) bring your own key: the visitor's browser calls the API directly with their own key, and `connect-src` adds the API host. | (a) Eric pays, and visitor text goes to Anthropic, so the privacy note must say so. (b) No server and no cost, but fewer visitors will try it. Choose one before D2. |
| D2 | `/council`, `/agents`, `/prompt-lab`, `/architect` | D1 | Council: several personas debate, rebut and decide. Agents: role-split agents with a shared task board. Prompt lab: one question, several strategies, compare answers across runs. Architect: description → generated interactive model, reusing the Chunk 5/12 editor to show it. |
| D3 | `/civilization` overnight with LLM narration | D1 + a scheduled job (Vercel Cron) + storage for daily entries | Chunk 15 already gives the "check it every morning" feel without this. |
| D4 | `/memory` with real embeddings | D1 (an embeddings API), **or** a self-hosted small embedding model (about 25 MB, served from our own domain so the CSP stays intact) | The self-hosted option needs no server, only a large download. Decide based on size. |
| D5 | Live vulnerability data for the SBOM and Dependency explorers | Calls to OSV.dev or a similar service | Package names would leave the browser, which breaks the "nothing leaves your browser" promise unless it's an explicit opt-in button. |

## Overlaps already handled
- Failure Cascade is a mode of Mission Control.
- The Pipeline Designer (tool) and Pipeline Factory (game) share one stage model, and the tool is built first.
- The Threat Modeler reuses the Network Sandbox editor.
- Release Gate appears inside Mission Control's update flow.

## Open decisions (none block Chunk 1)
1. Should `/lab` and the tools be indexed by search engines? The games are `noindex` today. Tools are useful to strangers, so indexing them could make sense.
2. D1: proxy (Eric pays) or bring your own key?
3. The order of Chunks 3–15 is a suggestion. Any of them can go next after Chunk 2.
