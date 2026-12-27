# FAILOVER: plan for an electrician apprenticeship game

Written 2026-12-26. Status: **P1 shipped** (c441ab1, live at `/failover`, listed as Unfinished). Eric approved the name FAILOVER, the 2023 NEC and the P1 scope. See §8 for what P1 did and didn't include and what comes next.

Working name **FAILOVER** (options in §9). It's a game I want to actually learn from: first principles, then residential wiring, then commercial and industrial work. It goes from apprentice to journeyman to master.

> **Not a substitute for licensed training.** Code editions differ by jurisdiction and the local authority having jurisdiction (AHJ) decides. Real electrical work needs a license, a permit and an inspection in most places. The game says this on the title screen, in every Code panel, and in the certificate text.

---

## 1. Principles (what makes this different from a quiz deck)

1. **One physics engine answers every question.** Every reading on the meter, every tripped breaker, every "did the light turn on" comes from solving the circuit, not from a lookup of expected answers. If the player wires something in an unusual but correct way, it works and passes. If they wire something wrong in a way no one anticipated, it fails the same way real copper would.
2. **Grade by testing, like an inspector and a commissioning tech do.** A wiring job is checked by running every switch combination, measuring voltages, and checking polarity, grounding and fault behavior with the solver. A checklist of "wire A goes to screw B" is never the grader.
3. **Predict, then measure.** Most labs ask for a prediction first (a number with units), then let you measure. The gap between the two is the lesson.
4. **Safety is graded on every job.** Testing before touching, live-dead-live, lockout/tagout, meter category and mode. Do it wrong and the game tells you what would have happened, with the physics: "36 mA through your hand-to-foot path for 0.2 s".
5. **Show the reasoning, cite the Code by number, never copy its text.** NEC article and section numbers plus my own plain-language paraphrase. Tables of numbers (ampacity, conductor resistance, box-fill allowances) are facts and are used, each tagged with its edition and source.
6. **No timers.** Like the other lab games: no waiting, no speed scores. Scoring is correctness, safety, and craft (material used, wire length, neatness of the method).

## 2. Curriculum

Three tiers that map to a real career. Each tier ends with an exam made of *generated* problems (new numbers every attempt), so passing means you can do it, not that you remember it.

Each lesson is one or more of these **activity types**:
- **Learn**: a short explanation with a live figure you can poke.
- **Lab**: build and measure on the bench.
- **Job**: a realistic task with a customer note, materials and a finished-work inspection.
- **Troubleshoot**: a fault is hidden; find it with the meter; fix it.
- **Inspect**: find the code violations in a finished installation.
- **Calc**: a worksheet that checks each step, not only the final answer.

### Tier 1: Apprentice. First principles (the bench, then the breadboard)
| # | Lesson | What you do | Key ideas |
|---|---|---|---|
| 1.1 | Charge, current, voltage | Battery, lamp, switch. Measure voltage across the lamp, then across the *open* switch | Voltage is a difference between two points; an open switch has the full source voltage across it; current is the same everywhere in a series loop |
| 1.2 | Your meter | Voltmeter across, ammeter in series, ohms only on a dead circuit. Try the classic mistake (amps mode across a battery) and watch the meter fuse blow | Meter input impedance (10 MΩ in V, ~0.1 Ω shunt in A); why the A jack is fused; CAT ratings |
| 1.3 | Resistance and Ohm's law | Resistor bench: predict I, then measure. Color codes | V = IR; resistivity, length, cross-section; conductor resistance per 1000 ft |
| 1.4 | Power | P = VI = I²R = V²/R. Put a 60 W and a 100 W bulb in series: which is brighter? | Rated power is at rated voltage; the 60 W bulb has more resistance, so in series it dissipates more |
| 1.5 | Series and parallel | Build both, measure, compute equivalents | R_eq rules; voltage dividers; current dividers; why houses are wired in parallel |
| 1.6 | Kirchhoff's laws | A two-source network. Measure every node; the game totals currents in and voltage around loops | KCL, KVL, sign conventions; nodal analysis by hand on a small circuit |
| 1.7 | AC: sine, RMS, frequency, phase | Oscilloscope view of the outlet. Measure 120 V RMS, see 170 V peak | RMS is the DC-equivalent heating value; V_peak = √2 · V_RMS for a sine; 60 Hz; phase shift |
| 1.8 | Impedance and power factor | R, L and C at 60 Hz on a phasor diagram. Add a capacitor to correct a motor's power factor | X_L = 2πfL, X_C = 1/(2πfC); Z = R + jX; real, reactive and apparent power; PF = P/S |
| 1.9 | Magnetism, induction, transformers | Change the turns ratio; load the secondary; center-tap it | Faraday's law; V ratio = turns ratio; current inverse; VA in = VA out (ideal); 120/240 V split-phase |
| 1.X | **Apprentice exam** | Generated circuit and AC problems | |

### Tier 2: Journeyman. Residential (a house)
| # | Lesson | What you do | Key ideas |
|---|---|---|---|
| 2.1 | Shock and safety | Body-resistance model; touch a conductor and see the current. Lockout/tagout on a panel; live-dead-live | Current kills, not voltage; thresholds (≈1 mA perception, ≈10 mA let-go, tens of mA and up risk fibrillation); OSHA 1910.147 and 1910.333; NFPA 70E |
| 2.2 | The service | Utility transformer to meter to main. Measure L1–N, L2–N, L1–L2 | Split-phase: two 120 V legs 180° apart, 240 V between them; 230 (services) |
| 2.3 | Grounding versus bonding | Fault a toaster's case to its frame: with an equipment ground (breaker trips in ms), without one (the case sits at 120 V), with only a ground rod (≈4 A flows; the breaker never trips) | The EGC is the fault-current path back to the source; the earth is not; one neutral-to-ground bond at the service only; 250.4, 250.24, 250.28, 250.118, 250.122 |
| 2.4 | Open neutral | Lose the neutral on a multiwire branch circuit and watch one room's lights go to 160 V and the other's to 80 V | Series loads across 240 V; why MWBCs need handle-tied breakers (210.4) |
| 2.5 | Light and switch | Wire a box: power at the switch, then power at the light (switch loop) | Switch the hot, never the neutral; screw-shell to neutral (200.10(C), 410.90); re-identify a white used as a hot (200.7(C)); neutral at switch boxes (404.2(C)) |
| 2.6 | Receptacles | Duplex wiring, pigtails versus passing through the device, a plug-in tester, split receptacles | Polarity (brass = hot, silver = neutral, green = ground); 406.4; tamper-resistant 406.12 |
| 2.7 | 3-way and 4-way switches | Wire them; the solver tries every combination | Travelers, commons; 4-ways swap the travelers |
| 2.8 | GFCI and AFCI | Leak 6 mA to ground and watch it trip; wire line versus load; find a downstream dead receptacle | A GFCI compares hot and neutral current; trips at ~6 mA (UL 943 Class A); it works without a ground; 210.8, 210.12 |
| 2.9 | Conductors, ampacity, breakers | Size wire and breaker for loads | 310.16 temperature columns, 110.14(C) termination limits, NM at 60 °C (334.80), small-conductor rule 240.4(D), standard sizes 240.6 |
| 2.10 | Voltage drop | Calc, then measure at the end of a 120 ft run | VD = I · R_round-trip; Chapter 9 Table 8 resistances; the 3% / 5% guidance is an informational note, not a rule |
| 2.11 | Box fill | Count conductors, pick a box | 314.16 counting rules and volume allowances |
| 2.12 | Required circuits and placement | Lay out a kitchen, bath and bedroom | 210.11(C), 210.52, 210.70 |
| 2.13 | Load calculation | Standard method for a whole house | Article 220 (moved to Article 120 in the 2026 edition) |
| 2.14 | Reading plans | Symbols, a panel schedule, a riser | |
| 2.X | **Journeyman exam**, then a whole-house rough-in and trim-out job with an inspection | | |

### Tier 3: Master. Commercial and industrial (a building)
| # | Lesson | Key ideas |
|---|---|---|
| 3.1 | Three-phase power | Phasors 120° apart; wye (208Y/120, 480Y/277) and delta; V_L = √3 · V_ph in a wye; balanced versus unbalanced neutral current |
| 3.2 | Three-phase power and loads | P = √3 · V_L · I_L · PF; kVA; balancing a panel |
| 3.3 | Feeders and panelboards | Feeder sizing (215), continuous loads at 125%, taps (240.21) |
| 3.4 | Transformers in buildings | 480 V to 208Y/120 V dry-types; separately derived systems (250.30); primary and secondary protection (450.3) |
| 3.5 | Motors and motor circuits | Nameplate versus table FLC (430.6); conductors at 125% (430.22); overloads (430.32); short-circuit protection (Table 430.52); starters, contactors and control circuits; slip and torque |
| 3.6 | Conduit fill and bending | Chapter 9 Tables 1, 4 and 5; offsets, saddles, kicks, 90s, take-up and shrink; 360° between pull points (358.26) |
| 3.7 | Lighting and controls | 277 V lighting, occupancy and daylight control, low-voltage control wiring |
| 3.8 | Emergency and standby systems | 700, 701, 702; transfer switches (the game's namesake: failover) |
| 3.9 | Short-circuit current and coordination | Available fault current from transformer %Z; point-to-point method; interrupting rating (110.9) and SCCR (110.10); selective coordination |
| 3.10 | Arc flash | Incident energy, arc-flash boundary, labels (110.16), PPE categories (NFPA 70E) |
| 3.X | **Master exam**, then a tenant fit-out job | |

### Throughout every tier
- **Meters and testers:** DMM (V, A, Ω, continuity), clamp meter, non-contact tester (useful, never proof of dead), plug-in tester, low-impedance mode for ghost voltage, insulation resistance tester (tier 3).
- **Troubleshooting method:** half-splitting, reasoning from measurements, and why "replace parts until it works" costs money.
- **The NEC as a framework:** how it's organized (Chapters 1–4 general, 5–7 special, 8 communications, 9 tables), what the AHJ does, how editions are adopted.

## 3. The core simulation

### 3.1 Circuit model
A circuit is a **netlist**: nodes plus elements, each element joining two (or more) nodes.

| Element | Model |
|---|---|
| Wire | Resistance from gauge, material and length (Chapter 9 Table 8 values at 75 °C); ideal (0 Ω) on the bench |
| Resistor, lamp, heater | Resistance. Lamps use their hot resistance R = V_rated² / P_rated in v1; cold-filament inrush is a later refinement |
| Switch, contacts | 0 Ω closed, open circuit when open (no element) |
| 3-way and 4-way switch | Pairs of contacts that change together |
| Voltage source | Ideal source in series with an internal resistance (battery) or impedance (utility transformer). Internal impedance is what sets available fault current, so it's always there in the house and the building |
| Current source | For the ohmmeter's test current |
| Inductor, capacitor | Impedance jωL and 1/(jωC) in AC. In DC: a capacitor is open, an inductor is a short |
| Ideal transformer | Two windings with a turns ratio (an MNA "ideal transformer" stamp), plus series winding impedance for real behavior |
| Breaker, fuse | A switch whose state depends on a thermal (I²t) and magnetic (instantaneous) model of current over time |
| GFCI | Measures hot current minus neutral current; opens above its threshold |
| Human body | A resistance (≈1000 Ω hand-to-foot dry, ≈500 Ω wet, as representative values) between a touched point and earth |
| Earth | A node joined to ground electrodes through electrode resistance (e.g. 25 Ω for a rod) |
| Meter | An element between the two probe points whose impedance depends on its mode (§3.3) |

### 3.2 Solver: Modified Nodal Analysis with complex numbers
- **Modified Nodal Analysis (MNA)** builds a linear system `A·x = b` where `x` holds every node voltage plus the current through every voltage source. It's what SPICE uses. Each element adds ("stamps") its admittance into `A`.
- **Complex arithmetic (phasors).** Every AC quantity is a complex number at one frequency (60 Hz). DC is the same solver with ω = 0. Three-phase is three sources at 0°, −120° and +120°. Split-phase is two 120 V sources at 0° and 180°.
- **Solve:** Gaussian elimination with partial pivoting on the complex matrix. Our circuits have tens of nodes, so dense is fine.
- **Floating nodes** (a wire connected to nothing) would make the matrix singular. Two layers handle it: a connectivity pass finds islands with no path to a reference, and a tiny conductance (gmin = 1e-12 S) to ground keeps the matrix solvable. A voltmeter on a floating conductor then reads what a real 10 MΩ meter would: nearly nothing, or a *ghost voltage* once cable capacitance is modeled (tier 2 refinement).
- **Time and protection.** Breakers, fuses and GFCIs make the circuit change over time. The engine solves, computes each protective device's heating (or imbalance), advances a simulated clock to the next trip, opens that device and solves again. "The 20 A breaker tripped after 0.008 s on the instantaneous element" comes from that loop.
- **Waveforms.** In steady state, v(t) = √2 · |V| · cos(ωt + φ) is exact, so the scope draws from the phasor. Transients (RC charging, motor inrush) need a time-stepping solver (trapezoidal companion models); that's in tier 3.
- **Non-linear parts** (diodes, LEDs, a filament's temperature, motor slip) need Newton iteration around the linear solver. Not in v1, and none of the v1 lessons need them.

### 3.3 The meter
The meter is a circuit element, so it can load the circuit, blow its fuse, or lie in the ways a real one does.

| Mode | Model | Teaches |
|---|---|---|
| V AC / V DC | 10 MΩ between the probes; reads the magnitude of the phasor (true RMS) | Measured in parallel; a voltmeter barely disturbs the circuit |
| V (LoZ) | ≈3 kΩ | Ghost voltages collapse; a real voltage doesn't |
| A | ≈0.1 Ω shunt with a 10 A fuse | Measured in series (lift a wire and put the meter in the gap). Across a source it's a near short: the fuse blows, and the game explains the arc-flash hazard of a cheap meter |
| Ω / continuity | A 1 mA test current; reads V/I | Only valid on a de-energized circuit. If the circuit drives voltage across the probes, the meter shows nonsense and you get a safety note |
| Clamp | Reads the net current through the conductors inside the jaws | Clamp around hot and neutral together and it reads ≈0; that's how a GFCI senses |
| Non-contact tester | Beeps above a threshold of voltage to earth | Can miss a live conductor and can beep on a dead one; never proof of dead |

### 3.4 Wiring views
- **Bench and breadboard (tier 1).** Parts with terminals on a grid. Click a terminal, then another, to run a wire. Click a wire to remove it. Click a part to change its value or flip a switch. Probes are placed by clicking.
- **Box view (tier 2).** You're looking into a box: cables enter with labeled conductors (black, white, red, bare), and a device (switch, receptacle, lamp holder) has its screws (brass, silver, green, black common). Connect conductors to screws or to each other (wire nuts). Tape a white conductor to re-identify it. The house is several boxes joined by cables of real lengths back to a breaker in the panel. All of it compiles into one netlist.
- **Floor plan and riser (tiers 2–3).** Place devices and circuits on a plan; the plan compiles to a netlist the same way.

### 3.5 Grading a job (the commissioning test)
For each switch combination: solve, then check every load is powered exactly when it should be. Then, with the solver:
- **Polarity:** the screw shell and the receptacle's wide slot are within a volt of ground; the switch is on the hot.
- **Grounding:** every metal box, device yoke and fixture has a low-resistance path back to the panel's ground bar.
- **Faults:** a simulated hot-to-case fault on each fixture trips the breaker fast (it means the EGC path works).
- **No shorts, no neutral-to-ground bond downstream** (current on the EGC under normal load is a failure).
- **Code checks** that aren't electrical behavior (box fill, conductor color, breaker size versus wire, GFCI where required) run as separate rule checks, each with its NEC reference and a plain-language reason.

## 4. Game mechanics
- **The career.** You start as a first-year apprentice. Lessons and jobs log **on-the-job hours** and **classroom hours** (real apprenticeships are on the order of 8,000 OJT hours and several hundred classroom hours over four to five years; the game says these vary by state and program). Each tier's exam promotes you.
- **Stars** per activity: ✓ it works, ✓ it's safe, ✓ it's to code (or ✓ craft on the bench: least material, fewest measurements, prediction within 5%).
- **Safety record.** Unsafe actions (touching an untested conductor, Ω on a live circuit, A across a source, skipping lockout) end the attempt with an explanation of what would have happened. No lives or meters, just a record of near misses that the journeyman exam asks you to have cleaned up with clean jobs.
- **Troubleshooting score** rewards a method: fewer measurements to find the fault, no parts replaced that weren't bad.
- **Code book.** As you meet NEC sections, they're added to your own code book, with a paraphrase and what it's for. It's your reference in later jobs and exams.
- **Review deck.** Formulas and facts you've met come back as short review cards (spaced by sessions played, never by clock time).
- **Problem generators.** Calc and exam problems are generated from a seed with constraints that keep numbers realistic (real wire sizes, real breaker ratings, sensible loads), and each has a worked solution.

## 5. How accuracy is checked
1. **Solver property tests** (in-browser test page, run on every change):
   - Analytic cases: voltage divider, current divider, Wheatstone bridge balance, Thevenin and Norton equivalents, series RLC at resonance (|Z| = R), RC and RL phase angles, an ideal transformer's V and I ratios, a balanced wye's V_L = √3 · V_ph, and a delta.
   - **KCL at every node** sums to zero (within 1e-9) for every lab circuit and for random circuits.
   - **Power conservation** (Tellegen's theorem): complex power delivered by sources equals complex power absorbed by everything else, for random circuits.
   - Meter behaviors: 10 MΩ loading error on a high-impedance divider; the A mode fuse; Ω refusal on a live circuit.
2. **Every reference number lives in one file**, `content/reference.js`, tagged with its source, edition and table (e.g. "NEC 2023, Chapter 9 Table 8, uncoated copper, 75 °C"). Tests check each table against a second hand-typed copy so a typo has to happen twice.
3. **Worked examples as tests:** each Calc type has hand-worked examples (voltage drop, box fill, ampacity with adjustment, load calc) and the generator's solver must reproduce them.
4. **A verification list for Eric** (`docs/failover/FAILOVER-SOURCES.md`): every NEC reference and table value with a checkbox. NFPA offers free read-only online access to the NEC; I've cited from my knowledge of the 2023 edition and flagged anything I'm less sure of. Section numbers move between editions (load calculations move from Article 220 to 120 in 2026), so each reference carries its edition.
5. **Honest simplifications.** Each lesson has a "What this model leaves out" note (e.g., lamp resistance is constant; earth is a single resistance; breakers follow a representative curve, not any one manufacturer's).

## 6. Saves and tests
- **Save:** one profile in `localStorage` (progress is small: completed activities, stars, hours, code book, review deck state, settings). `{ format: 1, content: 't1.1', ... }` with versioned migrations like ASCEND. Export and import as a gzip file with a SHA-256 checksum (CompressionStream and SubtleCrypto, no dependencies). A save that won't load is kept aside and offered as a download, as RECURSION does.
- **Tests:** `/js/failover/test/` runs everything in the browser: solver properties, meter, protective devices, house compiler and grader (known-good and known-bad wirings for every job), calc generators against worked examples, reference tables, and save fixtures from every format version (recorded with a small fixture server like `tools/ascend-fixture-server.py`).
- **Determinism:** the engine never touches `Math.random`, `Date` or the DOM. Generated problems use a seeded RNG.

## 7. Code map (planned)
```
site/failover.html, site/failover.css
site/js/failover/
  main.js                 title, career map, routing between activities
  engine/complex.js       complex arithmetic
  engine/mna.js           netlist → matrix → solution; gmin; islands
  engine/parts.js         element models and stamps
  engine/meter.js         meter modes as elements
  engine/protect.js       breakers, fuses, GFCI over simulated time
  engine/house.js         box/cable/panel model → netlist; commissioning grader
  engine/save.js          profile, migrations, export/import
  engine/rng.js           seeded RNG
  content/reference.js    tables with sources and editions
  content/tier1.js        lessons, labs, exam generators
  content/tier2.js        residential lessons and jobs
  ui/bench.js             breadboard editor and probes (SVG)
  ui/box.js               box wiring view (SVG)
  ui/meter.js             the meter face
  ui/scope.js             waveform and phasor views (canvas)
  ui/calc.js              step-checked worksheets
  test/                   in-browser suite and fixtures
```

## 8. Roadmap
| Phase | Scope |
|---|---|
| **P0** (done) | This plan |
| **P1** (done, c441ab1) | Engine (complex MNA, meter, protective devices), bench UI, meter, scope and phasor views. All of Tier 1 except the exam. Tier 2 lessons 2.1–2.5 (safety, service, grounding versus bonding, open neutral, light and switch in the box view). Saves with export. Test suite. Wired into the lab as **Unfinished** |
| **P2** (done) | Tier 2 lessons 2.6–2.11 (receptacles, 3-way and 4-way, GFCI and AFCI, sizing, voltage drop, box fill), troubleshooting jobs, Apprentice exam, code book and review deck |
| **P3** (done) | Rest of Tier 2: required circuits, load calc, plans, the whole-house job, Journeyman exam; ghost voltage from cable capacitance |
| **P4** (done) | Tier 3 part 1: three-phase, feeders, building transformers, motors (with time-stepping transients for inrush) |
| **P5** (done) | Tier 3 part 2: conduit fill and bending (a bending simulator), lighting and controls, emergency and standby with a transfer switch, short-circuit and coordination, arc flash; Master exam and the fit-out job |
| **P6** (done) | Polish: phone layout, certificate page, review deck tuning |

### Where P1 ended up (2026-12-26)
- **Built as planned:** the complex MNA solver, a meter that is part of the circuit, a breaker curve, the box-view commissioning grader, scope, phasor, power and shock instruments, lessons 1.1–1.9 and 2.1–2.5, saves with export, and 86 in-browser tests.
- **Built differently from §7:** one `engine/board.js` and `ui/board.js` serve both the bench and the box view (there is no `house.js`, `bench.js` or `box.js`), and the meter is in `board.js` (no `meter.js`).
- **Not in P1 yet** (moved to P2):
  - ~~The Tier 1 exam and problem generators~~ Done 2026-12-26: `engine/rng.js` (seeded) and `content/exam1.js`: 13 generated questions in four parts, one try each with worked answers, pass at 70%, retakes get new numbers. Lesson tests check 300 seeds.
  - Lessons 2.6–2.11 done 2026-12-26 (receptacles, three-way and four-way, GFCI and AFCI, sizing, voltage drop, box fill), with new parts (recep, sw3way, sw4way, gfci) and grader support for receptacles and multi-location switching. Citations checked against the 2023 viewer.
  - Also added 2026-12-26: a math step at the start of lessons 1.3, 1.4, 1.5, 1.6 and 1.8; a pocket calculator and notes panel; a realistic meter.
  - ~~The review deck and troubleshooting scores~~ Done 2026-12-26: lesson 2.12 (`content/trouble.js`) is three service calls (a dead light, dead receptacles downstream, a loose splice), each with one hidden fault picked from a seed (parts take a hidden `defect`: open or loose). You name the bad part; a wrong pick counts as a good part replaced. Stars per job: found, no good parts replaced, readings within par. The review deck (`engine/review.js`, `content/review.js`) has about 40 cards from finished lessons, in Leitner boxes spaced 1, 2, 4, 8, 16 and 32 sessions; number cards get new numbers each time; six new cards a session at most. A session is a visit where you press Start or Continue.
  - Craft stars: stars are only finished / no wrong answers / no near misses.
  - Calc worksheets.
- **P3 done 2026-12-26:** lessons 2.13 (ghost voltage on capacitively coupled cable, VAC versus LoZ), 2.14 (required circuits and receptacle placement), 2.15 (a standard-method load calculation, step by step), 2.16 (reading a floor plan and a panel schedule), the Tier 2 (Journeyman) exam 2.17, and 2.18, the whole-house job (a bedroom circuit, a kitchen counter circuit through a GFCI, and an inspection). The grader understands GFCI receptacles and resets trips between combinations. A separate **Challenges** section (Bench, House, Building) holds practice service calls apart from the lessons. The citation check found six slips (Table 220.12 is 220.41 for dwellings in 2023, Table 220.42 is Table 220.45, 220.53 excludes all cooking equipment and EVSE, Table 240.6(A) starts at 10 A, every kitchen receptacle needs GFCI, and 210.70(A) numbering); all fixed.
- **P4 done 2026-12-26:** lessons 3.1 (three-phase wye: √3, neutral current from imbalance), 3.2 (delta loads, P = √3 V I PF), 3.3 (feeder sizing, taps, three-phase voltage drop), 3.4 (a 480 V to 208Y/120 V delta-wye transformer, primary protection, and the system bonding jumper), 3.5 (motor circuit sizing, starting current, single-phasing). New parts: three-phase source, induction motor (running or locked rotor; it stalls when it loses a line), three-pole breaker and overload relay (thermal only), contactor, fuse, delta-wye transformer. Instead of time-stepping, a motor start is a short window: devices that would take longer than the start to trip don't. Five Building challenges: a single-phasing pump, a 277 V lighting circuit, a missing system bonding jumper, a loose lug on a feeder, and a stuck transfer switch.
- **P5 done 2026-12-26:** lessons 3.6 (conduit fill from Chapter 9 Tables 1, 4 and 5, derating, and a to-scale offset-bending simulator), 3.7 (commercial lighting load and an occupancy sensor at 277 V), 3.8 (emergency, legally required and optional standby, with a transfer switch), 3.9 (available fault current from transformer %Z, a bolted fault, and selective coordination: breakers in series both trip when a fault passes both instantaneous pickups), 3.10 (arc flash concepts and NFPA 70E), the Master exam 3.11 (generated, 14 questions), and 3.12, the tenant fit-out job (a feeder, a rooftop fan whose direction follows phase sequence, and an inspection).
- **P6 done 2026-12-26:** on a phone the board keeps a tappable size and scrolls sideways; a 🎓 Record dialog shows progress, exams and hours and becomes a printable certificate after the Master exam, with a clear not-a-license disclaimer; the review deck has about 60 cards covering every tier. Tier 3 citations were checked against the 2023 NEC and 2024 NFPA 70E; five slips fixed (215.2(A)(2) note, Table 430.52(C)(1), 358.24(B), Table 220.42(A), 110.16(B)).
- **Rough edges, fixed:** a near miss now ends the attempt (a lesson step or exam part starts over; a troubleshooting job or challenge is over and the retry gets a new fault); a part left unfinished (a reload, or leaving and coming back) returns with new numbers while the other parts keep theirs; boards with nothing to click (the bender) no longer show the tool bar.
- **Done 2026-12-26:** the four ⚑ rows in `FAILOVER-SOURCES.md` were checked against the 2023 NEC and 2024 NFPA 70E free-access text. 230.85 and 250.53(A)(2) were right; 250.24(A)(5) is really 250.24(B), and NFPA 70E 120.5 is 120.6 in 2024. Note that the 2026 NEC is now out and was heavily reorganized; the game stays on 2023 numbering.

## 9. Name options
The joke: this is my backup plan in case AI takes all the software engineering jobs.

| Name | Why |
|---|---|
| **FAILOVER** (recommended) | It's what engineers call a backup plan, and in electrical work it's literal: a transfer switch fails over to the generator (NEC 700–702, which is in the game). Subtitle: *"My backup plan, in case AI writes all the software."* Short, and it reads like the other lab games (ASCEND, RECURSION) |
| PLAN B(REAKER) | The pun is obvious, which is the fun, but it's awkward to write and say |
| HARDWIRED | "The job an AI can't do from a data center." Clean, but loses the backup-plan joke |
| sudo apprentice | Funny to engineers, but reads as a terminal game |
| GROUND FAULT | "When the career trips." Good pun, but it sounds like a failure, not a plan |

Page: `/failover`. Title line: "FAILOVER · my backup plan, in case AI writes all the software". Tagline on the card: "From Ohm's law to a 480 V switchboard."

## 10. Questions for Eric
1. Name: FAILOVER, or another?
2. Code edition: I'll write to the **2023 NEC** (the most widely adopted edition right now) and note where 2026 renumbers. OK?
3. P1 scope above (all of Tier 1 plus residential 2.1–2.5): right size for a first playable?
