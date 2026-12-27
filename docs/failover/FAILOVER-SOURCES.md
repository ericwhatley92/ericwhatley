# FAILOVER: sources to verify

Every code reference and every table value the game uses, in one list, so it can be checked against the
book. Baseline: **NEC 2023 (NFPA 70)**. The game paraphrases sections and never quotes them. Values come
from `site/js/failover/content/reference.js`, and paraphrases from `site/js/failover/content/codebook.js`.

NFPA has a free read-only NEC online (account needed). Tick each row once you've checked it in the 2023 edition.

Flags:
- **⚑** marks numbering I'm least sure of. These sections were renumbered or reorganized around the 2023
  edition, or the standard has a newer edition than the one cited.
- **Where used** names the lesson that relies on the row.

## NEC sections

Every row below was checked against NFPA’s free-access 2023 NEC on 2026-12-26.

| ✓ | Section | What the game says it covers (paraphrase) | Where used |
|---|---|---|---|
| ✓ | 110.14(A) | One conductor per terminal unless the terminal is identified for more; otherwise use a pigtail | 2.5 (auto-pigtail at screws) |
| ✓ | 200.7(C) | When a white or gray conductor in a cable may be used as an ungrounded conductor, and that it is re-identified | 2.5 |
| ✓ | 200.7(C)(1) | In a cable switch loop, the re-identified white may be the supply to the switch, not the switched return | 2.5 (14/2 switch loop) |
| ✓ | 200.10(C) | A screw shell connects to the grounded conductor | 2.5 |
| ✓ | 210.4(B) | MWBC ungrounded conductors are disconnected simultaneously at the point of origin | 2.4 |
| ✓ | Art. 230 | Services | 2.2 |
| ✓ | 230.79(C) | One-family dwelling service disconnect is at least 100 A, 3-wire. Checked against the 2023 text on 2026-12-26 | 2.2 |
| ✓ | 230.85 | Outdoor emergency disconnect for one- and two-family dwellings. Checked against the 2023 text on 2026-12-26 | 2.2 |
| ✓ | 240.4(D) | Small-conductor OCPD limits: copper 14 AWG at 15 A, 12 AWG at 20 A, 10 AWG at 30 A | 2.5 grader, 1.4 |
| ✓ | 240.6(A) | Standard ampere ratings (15, 20, 25, 30 … 200) | `STANDARD_OCPD` |
| ✓ | 250.4(A)(5) | An effective ground-fault current path (low impedance, able to open the OCPD); earth isn't one | 2.3 |
| ✓ | 250.6 | Objectionable current over grounding conductors | 2.3 (bootleg ground) |
| ✓ | 250.24(B) | No grounded-conductor-to-ground connection on the load side of the service disconnect. Was cited as 250.24(A)(5); in 2023 it's 250.24(B), “Load-Side Grounding Connections” (checked 2026-12-26). The main bonding jumper is 250.24(C) | 2.3 |
| ✓ | 250.28 | Main bonding jumper | 2.3 (missing-MBJ step) |
| ✓ | 250.53(A)(2) | A single rod, pipe or plate electrode needs a supplemental electrode unless it is 25 Ω or less. Checked against the 2023 text on 2026-12-26 | 2.3 |
| ✓ | 250.118 | Types of equipment grounding conductors | 2.3 |
| ✓ | 250.142(B) | The grounded conductor isn't used to ground equipment on the load side of the service | 2.3 |
| ✓ | 250.148 | EGCs spliced together in boxes, so removing a device doesn't break the ground | 2.5 |
| ✓ | 300.13(B) | MWBC neutral continuity doesn't depend on device terminals | 2.4 |
| ✓ | 404.2(B) | Switches don't disconnect the grounded conductor | 2.5 grader (switched neutral) |
| ✓ | 404.2(C) | A grounded conductor at switch locations, with exceptions | 2.5 (14/3 vs 14/2) |
| ✓ | 410.90 | Screw-shell lampholder polarity | 2.5 |

## Other standards

| ✓ | Reference | Paraphrase | Where used |
|---|---|---|---|
| ☐ | OSHA 29 CFR 1910.147 | Control of hazardous energy (lockout/tagout) | 2.1 |
| ☐ | OSHA 29 CFR 1910.333 | Electrical safety-related work practices, including de-energizing and verifying | 2.1 |
| ✓ | NFPA 70E 120.6 | Process for establishing and verifying an electrically safe work condition. 120.5 in the 2021 edition; 120.6 in 2024, which the game now cites (checked 2026-12-26) | 2.1 |
| ☐ | UL 943 | Class A GFCI: trips at 6 mA, doesn't trip below 4 mA | `SHOCK_BANDS` notes |
| ☐ | IEC 60479-1 | Effects of current on the body. The game uses representative bands only | `SHOCK_BANDS` |

## Table values

### NEC Chapter 9 Table 8: DC resistance, uncoated copper, 75 °C, Ω per 1000 ft

The game uses solid values for 14–10 AWG and stranded values for 8 AWG and up.

| ✓ | AWG | Ω/kft |
|---|---|---|
| ✓ | 14 (solid) | 3.07 |
| ✓ | 12 (solid) | 1.93 |
| ✓ | 10 (solid) | 1.21 |
| ✓ | 8 (str.) | 0.778 |
| ✓ | 6 | 0.491 |
| ✓ | 4 | 0.308 |
| ✓ | 3 | 0.245 |
| ✓ | 2 | 0.194 |
| ✓ | 1 | 0.154 |
| ✓ | 1/0 | 0.122 |
| ✓ | 2/0 | 0.0967 |
| ✓ | 3/0 | 0.0766 |
| ✓ | 4/0 | 0.0608 |

### NEC Table 310.16: copper ampacity, 30 °C ambient, ≤3 current-carrying conductors

| ✓ | AWG | 60 °C | 75 °C | 90 °C |
|---|---|---|---|---|
| ✓ | 14 | 15 | 20 | 25 |
| ✓ | 12 | 20 | 25 | 30 |
| ✓ | 10 | 30 | 35 | 40 |
| ✓ | 8 | 40 | 50 | 55 |
| ✓ | 6 | 55 | 65 | 75 |
| ✓ | 4 | 70 | 85 | 95 |
| ✓ | 3 | 85 | 100 | 115 |
| ✓ | 2 | 95 | 115 | 130 |
| ✓ | 1 | 110 | 130 | 145 |
| ✓ | 1/0 | 125 | 150 | 170 |
| ✓ | 2/0 | 145 | 175 | 195 |
| ✓ | 3/0 | 165 | 200 | 225 |
| ✓ | 4/0 | 195 | 230 | 260 |

### Physical constants and modelling choices (not code)

| ✓ | Value | Source or reasoning |
|---|---|---|
| ☐ | Copper resistivity 1.724 × 10⁻⁸ Ω·m at 20 °C, α = 0.00393 /°C | IACS annealed copper standard |
| ☐ | Tungsten hot/cold ratio 13 | Typical 12–15× for incandescent filaments |
| ☐ | Meter: 10 MΩ V input, 3 kΩ LoZ, 0.1 Ω amps shunt with a 10 A fuse, 1 mA ohms test current | Typical handheld DMM; representative, not a specific model |
| ☐ | Breaker: no trip ≤100%, t = 180/(m² − 1) s, magnetic ≥10× in one cycle | Representative thermal-magnetic curve, not one manufacturer's; inside UL 489 practice (e.g. 135% clears within an hour; this curve gives about 3.7 min) |
| ☐ | Earth electrode 25 Ω; utility pole ground 25 Ω | Illustrative. Real values vary widely with soil |
| ☐ | Utility source impedance 0.02 + j0.03 Ω per leg | Illustrative for a residential service drop |
| ☐ | Body resistance options (wet, dry, etc.) in lesson 2.1 | Representative values within IEC 60479-1 ranges |

## Things the game says outright, to keep true

- The 2026 NEC reorganizes several articles, and many jurisdictions still enforce 2017, 2020 or 2023.
  Local amendments apply, and the authority having jurisdiction decides.
- Not a substitute for licensed training. It says so on the title screen and in About.
