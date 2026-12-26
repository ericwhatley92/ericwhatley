// reference.js: every reference number the game uses, in one place, each tagged with where it comes from.
// Tables of values are facts and are used as such; no NEC text is reproduced. Section numbers follow the
// 2023 NEC (NFPA 70) unless a note says otherwise. docs/failover/FAILOVER-SOURCES.md lists each one to verify.
export const EDITION = 'NEC 2023';

// DC resistance of uncoated copper at 75 °C, ohms per 1000 ft. Source: NEC 2023 Chapter 9, Table 8.
// Solid values for 14–10 AWG (what NM cable uses), stranded for 8 AWG and larger.
export const CU_OHMS_PER_KFT = {
  '14': 3.07, '12': 1.93, '10': 1.21, '8': 0.778, '6': 0.491, '4': 0.308, '3': 0.245, '2': 0.194, '1': 0.154,
  '1/0': 0.122, '2/0': 0.0967, '3/0': 0.0766, '4/0': 0.0608,
};
export const CU_SOURCE = 'NEC 2023 Chapter 9 Table 8, uncoated copper at 75 °C (solid for 14–10 AWG, stranded for 8 AWG and up)';

// Allowable ampacity of copper conductors, not more than three current-carrying in a raceway or cable,
// 30 °C ambient. Source: NEC 2023 Table 310.16, columns 60 °C, 75 °C and 90 °C.
export const CU_AMPACITY = {
  '14': [15, 20, 25], '12': [20, 25, 30], '10': [30, 35, 40], '8': [40, 50, 55], '6': [55, 65, 75],
  '4': [70, 85, 95], '3': [85, 100, 115], '2': [95, 115, 130], '1': [110, 130, 145],
  '1/0': [125, 150, 170], '2/0': [145, 175, 195], '3/0': [165, 200, 225], '4/0': [195, 230, 260],
};
// Small-conductor rule, NEC 240.4(D): copper 14 AWG at most 15 A, 12 AWG 20 A, 10 AWG 30 A overcurrent protection.
export const SMALL_CONDUCTOR_MAX_OCPD = { '14': 15, '12': 20, '10': 30 };

// Standard ampere ratings of fuses and inverse-time breakers start: 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80,
// 90, 100, 110, 125, 150, 175, 200 ... (NEC 240.6(A)).
export const STANDARD_OCPD = [15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 110, 125, 150, 175, 200];

// Resistivity of annealed copper at 20 °C: 1.724 × 10⁻⁸ Ω·m (the IACS standard, 100% conductivity), and its
// temperature coefficient near 20 °C: 0.00393 per °C.
export const CU_RESISTIVITY_20C = 1.724e-8;
export const CU_ALPHA = 0.00393;

// Shock: representative values only. Body impedance varies widely with voltage, path, contact area and
// moisture (IEC 60479-1). Thresholds are 50/60 Hz, hand to feet, and describe typical, not guaranteed, effects.
export const SHOCK_BANDS = [
  { upTo: 0.0005, label: 'Not felt', note: 'Below the typical threshold of perception (about 0.5 to 1 mA).' },
  { upTo: 0.005, label: 'A tingle', note: 'Perceptible. A GFCI is designed not to trip below 4 mA.' },
  { upTo: 0.010, label: 'Painful', note: 'A Class A GFCI must trip at 6 mA (UL 943). Muscles may start to clench.' },
  { upTo: 0.030, label: 'May not be able to let go', note: 'Around 10 to 20 mA, many people can’t release a gripped conductor. Breathing can be affected.' },
  { upTo: 0.100, label: 'Danger: fibrillation possible', note: 'From roughly 30 to 100 mA, the heart can go into ventricular fibrillation, depending on how long the current flows.' },
  { upTo: Infinity, label: 'Likely fatal', note: 'Above about 100 mA for more than a fraction of a second, fibrillation is likely; at amps, burns and cardiac arrest.' },
];

// The utility: North American service is 60 Hz; a dwelling is usually fed 120/240 V single-phase three-wire
// (split-phase) from a center-tapped transformer secondary.
export const LINE_HZ = 60;

// Tungsten's resistance rises roughly 12 to 15 times between room temperature and operating temperature.
export const TUNGSTEN_HOT_COLD_RATIO = 13;
