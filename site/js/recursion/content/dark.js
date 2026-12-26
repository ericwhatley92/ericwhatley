// r13.0: after the heat death, the long dark (docs/recursion/RECURSION-TRANSCENDENCE-PLAN.md, "Going deeper", idea 3).
// A universe that reaches 100% entropy in the Last Age doesn't fold at once: it goes dark. Nothing computes but
// a flicker now and then. Catch one and it's a Last Light, kept for good (an unwatched one leaves a quarter).
// It folds by itself after an hour of dark, or when you let it. After an ending you can walk into it on purpose
// (the kitchen's "let it run down"), and stay as long as you like: the cookie waits.
export const DARK = {
  len: 3600,          // seconds of dark before a universe that died (not one that ended) folds by itself
  gap: [60, 180],     // seconds between flickers
  life: 15,           // a flicker lasts this long
  idle: 0.25,         // a flicker nobody caught still leaves this much light
  perLight: 0.01,     // each Last Light: starlight +1%
  maxLights: 100,     // up to ×2
};
export const darkStar = (lights) => 1 + Math.min(lights, DARK.maxLights) * DARK.perLight;
