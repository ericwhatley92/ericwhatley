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
| ✓ | 240.6(A) | Standard ampere ratings, Table 240.6(A): 10, 15, 20, 25, 30 … 400 and up. Checked 2026-12-26 (it starts at 10 A) | `STANDARD_OCPD` |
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
| ✓ | 110.14(C) | For circuits of 100 A or less (or 14–1 AWG), size conductors from the 60 °C ampacity column unless the equipment is listed and marked for more. | 2.9 |
| ✓ | 200.11 | The grounded conductor must not be connected to a terminal in a way that reverses the designated polarity: white on silver, black on brass. | 2.6 |
| ✓ | 210.8(A) | Receptacles in a home near water or grounded surfaces need ground-fault protection for people: bathrooms, kitchens, garages, outdoors, basements, crawl spaces, laundry areas, near sinks and tubs, and more. | 2.8 |
| ✓ | 210.12(B) | Most 120 V, 15 and 20 A circuits feeding the living areas of a home (kitchens, bedrooms, living rooms, hallways, closets, laundry areas and similar) need arc-fault protection. | 2.8 |
| ✓ | 210.19 | An informational note recommends sizing branch circuits for about 3% voltage drop, and 5% overall with the feeder. Advice, not a requirement. | 2.10 |
| ✓ | 210.19(A)(1) | Conductors are sized for the noncontinuous load plus 125% of the continuous load. | 2.9 |
| ✓ | 210.20(A) | The overcurrent device is sized for the noncontinuous load plus 125% of the continuous load. | 2.9 |
| ✓ | 310.16 | The table of allowable ampacities for insulated conductors, by size and by 60, 75 and 90 °C insulation rating. | 2.9 |
| ✓ | 314.16(A) | A box’s volume comes from its marking or the standard table, plus any marked extension rings and covers. | 2.11 |
| ✓ | 314.16(B) | Each conductor entering counts once, all clamps together once, each device strap twice, all grounds together once (with a quarter more beyond four), each at its table volume. | 2.11 |
| ✓ | 404.2(A) | Wire multi-location switching so all the switching is in the ungrounded (hot) conductor. | 2.7 |
| ✓ | 406.4(A) | Receptacles on 15 and 20 A branch circuits are the grounding type (replacements without a ground have their own rules). | 2.6 |
| ✓ | 406.12 | 15 and 20 A, 125 and 250 V receptacles in homes (and many other places) must be tamper-resistant. | 2.6 |
| ✓ | 210.8(A)(6) | In 2023 every kitchen receptacle in a dwelling needs GFCI protection, not only the countertop ones. Checked 2026-12-26 | 2.18 |
| ✓ | 210.11(C)(1)–(4) | At least two 20 A small-appliance circuits, a 20 A laundry circuit, a 20 A bathroom circuit, a 20 A garage circuit. Checked 2026-12-26 | 2.14 |
| ✓ | 210.52(A)(1), (A)(2) | No point along the floor line more than 6 ft from a receptacle; wall space is 2 ft or wider. Checked 2026-12-26 | 2.14 |
| ✓ | 210.52(C)(1), (C)(2) | Countertops 12 in or wider: no point more than 24 in from a receptacle. Island receptacles are optional in 2023, with provision for a future one. Checked 2026-12-26 | 2.14 |
| ✓ | 210.52(D) | A receptacle within 3 ft of the outside edge of each bathroom basin. Checked 2026-12-26 | 2.14 |
| ✓ | 210.52(E)(1) | Front and back outdoor receptacles, reachable from grade, no higher than 6½ ft. Checked 2026-12-26 | 2.14 |
| ✓ | 210.52(H) | Hallways 10 ft or longer get a receptacle. Checked 2026-12-26 | 2.14 |
| ✓ | 210.70(A)(1), (A)(2) | Lighting outlet controlled by a listed wall-mounted control in habitable rooms, kitchens, laundry areas, bathrooms; also hallways, stairways, garages, outdoor entrances. Checked 2026-12-26 | 2.14 |
| ✓ | 220.41 | Dwelling unit load at least 3 VA/ft², including general-use receptacles and lighting outlets. Was cited as Table 220.12, which in 2023 is for non-dwellings. Checked 2026-12-26 | 2.15, 2.17 |
| ✓ | Table 220.45 | Dwelling demand factors: 3,000 VA at 100%, to 120,000 VA at 35%, rest at 25%. Was cited as Table 220.42. Checked 2026-12-26 | 2.15, 2.17 |
| ✓ | 220.52(A), (B) | 1,500 VA per small-appliance circuit and for laundry. Checked 2026-12-26 | 2.15 |
| ✓ | 220.53 | 75% for four or more fastened-in-place appliances, excluding cooking equipment, dryers, space heating, A/C and EVSE. Checked 2026-12-26 | 2.15 |
| ✓ | 220.54 | Dryer at 5,000 W or nameplate, whichever is larger. Checked 2026-12-26 | 2.15 |
| ✓ | Table 220.55 | Column C, one appliance up to 12 kW: 8 kW. Checked 2026-12-26 | 2.15 |
| ✓ | 220.60 | Noncoincident loads: only the largest counts. Checked 2026-12-26 | 2.15 |
| ✓ | 220.82 | The optional method for a dwelling unit. Checked 2026-12-26 | 2.15 |
| ✓ | 215.2(A)(1), 215.3 | Feeder conductors and OCPD at noncontinuous plus 125% of continuous. The 3%/5% voltage-drop note is 215.2(A)(2) Informational Note No. 2. Checked 2026-12-26 | 3.3, 3.12 |
| ✓ | 110.14(C)(1)(a), (b), 110.14(D) | 60 °C column for 100 A or less (14–1 AWG) unless marked; 75 °C above. 110.14(D) is terminal torque. Checked 2026-12-26 | 3.3, 3.12, c.13 |
| ✓ | 240.4(B) | Next higher standard size up to 800 A, with conditions. Checked 2026-12-26 | 3.3 |
| ✓ | 240.21(B)(1), (B)(2) | 10 ft tap: at least the device supplied (1/10 of the feeder OCPD for field taps leaving the enclosure); 25 ft tap: at least 1/3. Checked 2026-12-26 | 3.3 |
| ✓ | Table 450.3(B) | Transformers 1000 V and less, primary only, 9 A or more: 125%, next standard size allowed. Checked 2026-12-26 | 3.4 |
| ✓ | 250.30(A)(1), (A)(5) | Separately derived system: system bonding jumper; grounding electrode conductor. Checked 2026-12-26 | 3.4, c.12 |
| ✓ | 430.6(A)(1), (A)(2) | Table FLC for conductors and short-circuit protection; nameplate for overloads. Checked 2026-12-26 | 3.5 |
| ✓ | 430.22, 430.32(A)(1), 430.37 | Conductors 125% FLC; overloads 125% (SF ≥1.15 or rise ≤40 °C) else 115%; an overload in each phase. Checked 2026-12-26 | 3.5, 3.12 |
| ✓ | Table 430.52(C)(1), 430.52(C)(1)(a) | Inverse-time breaker 250%; next size up allowed by (C)(1)(a). Was cited as Table 430.52 / an exception. Checked 2026-12-26 | 3.5 |
| ✓ | Table 430.250 | 460 V: 5 hp 7.6 A, 10 hp 14 A, 20 hp 27 A. Checked 2026-12-26 | 3.5, 3.11 |
| ✓ | Table 310.16 (75 °C Cu) | 14 = 20, 12 = 25, 10 = 35, 1/0 = 150, 2/0 = 175, 3/0 = 200, 4/0 = 230. Checked 2026-12-26 | 3.3, 3.12 |
| ✓ | Ch. 9 Tables 1, 4, 5 | 53/31/40%; EMT 40% areas 0.122, 0.213, 0.346 in²; THHN 0.0097, 0.0133, 0.0211, 0.0366 in². Checked 2026-12-26 | 3.6, 3.11 |
| ✓ | 358.24(A), (B) | Bends without damage; no more than 360° between pull points. Was cited as 358.24/358.26. Checked 2026-12-26 | 3.6 |
| ✓ | Table 220.42(A) | Non-dwelling lighting: office 1.3 VA/ft², retail 1.9. Was cited as Table 220.12. Checked 2026-12-26 | 3.7 |
| ✓ | 700.3, 700.5, 700.10(B), 700.12, 701.12, 700.32, Art. 702 | Emergency testing, transfer equipment, separate wiring, 10 s; standby 60 s; selective coordination; optional standby. Checked 2026-12-26 | 3.8, 3.9, c.14 |
| ✓ | 110.9, 110.10, 110.24(A) | Interrupting rating; circuit impedance; available fault current marking with date. Checked 2026-12-26 | 3.9 |
| ✓ | 110.16(A), (B) | Arc flash warning; (B) service and feeder-supplied equipment 1000 A or more gets a label per industry practice with the date. Was described as 1200 A with voltage/fault current/clearing time. Checked 2026-12-26 | 3.10, 3.12 |
| ✓ | 240.87, Table 110.26(A)(1), 210.8(B), Table 310.15(C)(1) | Arc energy reduction for breakers of 1200 A or more; working space 3 ft for 0–150 V to ground; commercial GFCI for bathrooms, kitchens, sink areas, rooftops, outdoors; 80/70/50% for 4–6/7–9/10–20 conductors. Checked 2026-12-26 | 3.6, 3.10, 3.12 |
| ✓ | Table 314.16(A), Table 314.16(B)(1) | 18.0 in³ for a 3 × 2 × 3-1/2 device box, 21.0 in³ for a 4 × 1-1/2 square box; 2.00 / 2.25 / 2.50 in³ per 14 / 12 / 10 AWG conductor | 2.11 |

## Other standards

NFPA 70E (2024): 130.5 arc flash risk assessment; 130.5(E)(1) the 1.2 cal/cm² boundary; Table 130.4(E)(a) approach boundaries; 120.6 establishing an electrically safe work condition. Checked 2026-12-26.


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
