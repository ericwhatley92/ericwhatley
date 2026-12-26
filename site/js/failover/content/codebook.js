// codebook.js: the references you collect as you finish lessons, each in my own words. These paraphrase
// what a section is about; they are not the code's text. Numbers are the 2023 NEC unless noted, and they move
// between editions. Your jurisdiction adopts an edition (and amendments): check the one you work under.
export const CODEBOOK = {
  '110.14(A)': { title: 'Terminals', gist: 'A terminal takes one conductor unless it’s identified for more. Splice with a pigtail instead of doubling up under a screw.' },
  '200.7(C)': { title: 'White or gray used as a hot', gist: 'A white or gray conductor in a cable can be used as an ungrounded conductor only in the cases allowed, and it must be re-identified (tape, paint) where it’s visible.' },
  '200.7(C)(1)': { title: 'Switch loops', gist: 'In a cable switch loop, the re-identified white may be the supply to the switch, but not the switched return to the outlet.' },
  '200.10(C)': { title: 'Screw shells', gist: 'The screw shell of a lampholder connects to the grounded (neutral) conductor.' },
  '210.4(B)': { title: 'Multiwire branch circuits', gist: 'The hots of a multiwire branch circuit must be disconnected together at the panel: a 2-pole breaker or identified handle ties.' },
  '230': { title: 'Services', gist: 'The article for the conductors and equipment between the utility and the building’s wiring.' },
  '230.79': { title: 'Minimum service rating', gist: 'A one-family dwelling’s service disconnect is at least 100 A, three-wire.' },
  '230.85': { title: 'Emergency disconnect', gist: 'One- and two-family dwellings need an outdoor emergency disconnect that first responders can reach (since 2020).' },
  '240.4(D)': { title: 'Small conductors', gist: 'Unless an exception applies, copper 14 AWG is protected at 15 A, 12 AWG at 20 A, 10 AWG at 30 A.' },
  '250.4(A)(5)': { title: 'Effective ground-fault current path', gist: 'Metal that could become energized must form a low-impedance path back to the source so faults trip the breaker. The earth is not an effective ground-fault current path.' },
  '250.6': { title: 'Objectionable current', gist: 'Grounding must be arranged so it doesn’t carry current in normal operation.' },
  '250.24(A)(5)': { title: 'No neutral-to-ground downstream', gist: 'Past the service disconnect, the grounded (neutral) conductor isn’t connected to equipment grounding conductors or to earth.' },
  '250.28': { title: 'Main bonding jumper', gist: 'At the service, a main bonding jumper connects the equipment grounding conductors and the service enclosure to the grounded conductor. This is the one neutral-to-ground bond.' },
  '250.53(A)(2)': { title: 'Supplemental electrode', gist: 'A single rod, pipe or plate electrode needs a second electrode unless it’s shown to be 25 Ω or less to earth.' },
  '250.118': { title: 'Types of equipment grounding conductor', gist: 'What may serve as an EGC: a copper or aluminum wire, and certain metal raceways and cable armor.' },
  '250.142(B)': { title: 'Neutral not used for grounding downstream', gist: 'On the load side of the service, the grounded conductor isn’t used to ground equipment (with narrow exceptions for existing installations).' },
  '250.148': { title: 'EGCs in boxes', gist: 'Equipment grounding conductors in a box are connected together and to a metal box, so removing a device doesn’t break the ground path.' },
  '300.13(B)': { title: 'Neutral continuity in MWBCs', gist: 'On a multiwire branch circuit, removing a device can’t open the neutral: splice the neutrals and pigtail to the device.' },
  '404.2(B)': { title: 'Switches don’t open the neutral', gist: 'Switches and breakers don’t disconnect the grounded conductor (except where every conductor opens together).' },
  '404.2(C)': { title: 'Neutral at switch locations', gist: 'Lighting switch locations generally need a grounded (neutral) conductor available, with exceptions such as accessible framing or raceway.' },
  '410.90': { title: 'Lampholder polarity', gist: 'Screw-shell lampholders connect so the shell goes to the grounded conductor.' },
  'OSHA 1910.147': { title: 'Control of hazardous energy', gist: 'The federal lockout/tagout standard: written procedures, training, and the sequence from preparation to verification.' },
  'OSHA 1910.333': { title: 'Electrical safety-related work practices', gist: 'De-energize live parts unless that creates a greater hazard or is infeasible, lock and tag, and verify with a tester.' },
  'NFPA 70E 120.5': { title: 'Verifying an electrically safe condition', gist: 'Test each conductor phase to phase and phase to ground with an adequately rated tester, checked on a known source before and after (2024 edition numbering).' },
};
