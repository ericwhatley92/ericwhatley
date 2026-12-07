// cp-glossary.js: the field guide for Common Picture. Every tooltip and the
// glossary dialog read from here. Textbook-level and generic on purpose:
// no real programs, systems, message formats or numbers.

export const GLOSSARY = {
  // ── the basics
  c2: { g: 'Basics', t: 'Command and control (C2)', d: 'Software that gathers what many sensors see, builds one shared picture of it, and helps people make decisions from that picture.' },
  picture: { g: 'Basics', t: 'Common picture', d: 'One shared, agreed view of everything in the area: every aircraft shown once, in the right place, with the right identity. Every operator works from the same picture.' },
  sensor: { g: 'Basics', t: 'Sensor', d: 'Anything that reports where things are: a radar, a data link from another site, an aircraft broadcasting its own position. Each one has its own errors.' },
  plot: { g: 'Basics', t: 'Plot (detection)', d: 'One raw report from one sensor: “something was here at this time.” The faint dots on the scope. A plot has no memory and no identity.' },
  track: { g: 'Basics', t: 'Track', d: 'The software’s running estimate of one object: position, velocity, identity and history, updated every time a new plot is associated with it.' },
  tn: { g: 'Basics', t: 'Track number (TN)', d: 'A label for one track, shared across the whole system so everyone can say “TN 0412” and mean the same aircraft.' },
  fusion: { g: 'Basics', t: 'Sensor fusion', d: 'Combining reports from several sensors into one composite track per object, so the picture is better than any single sensor could make it.' },
  composite: { g: 'Basics', t: 'Composite track', d: 'A track built from more than one sensor. The sources line on a selected track shows which sensors are feeding it.' },
  quality: { g: 'Basics', t: 'Picture quality', d: 'Here: the share of aircraft-seconds where each aircraft had exactly one track, close to where it really was, with an acceptable identity.' },

  // ── correlation
  correlation: { g: 'Correlation', t: 'Correlation (association)', d: 'Deciding which track a new plot belongs to. Get it right and the picture is clean. Get it wrong and you get duplicates or swapped tracks.' },
  gate: { g: 'Correlation', t: 'Correlation gate', d: 'How far a plot can be from a track and still be associated with it. Too tight and real updates miss, making duplicates. Too wide and nearby aircraft steal each other’s updates.' },
  dual: { g: 'Correlation', t: 'Dual track', d: 'Two symbols for one aircraft. Usually two sensors disagreeing about where it is, by more than the gate allows. Operators lose trust in a picture fast when this happens.' },
  swap: { g: 'Correlation', t: 'Track swap / false merge', d: 'Two aircraft near each other and the tracker mixes up their updates. The track, and its identity, can end up following the wrong aircraft.' },
  falsetrack: { g: 'Correlation', t: 'False track', d: 'A symbol with no aircraft under it, left behind by bad data or a bad association.' },
  tentative: { g: 'Correlation', t: 'Tentative track', d: 'A track that has only a hit or two. Shown as a small + until it has enough updates to be trusted, so noise doesn’t clutter the picture.' },
  coast: { g: 'Correlation', t: 'Coasting', d: 'Keeping a track alive and predicting it forward for a while after updates stop, in case the sensor just missed a scan.' },
  predict: { g: 'Correlation', t: 'Predictive gating', d: 'Comparing a new plot with where the track should be by now (using its velocity), not with where it was last time. Here, a simple alpha-beta filter does the predicting.' },
  alphabeta: { g: 'Correlation', t: 'Alpha-beta filter', d: 'A simple tracking filter. Predict ahead, measure the error to the new plot, and correct the position by a fraction (alpha) and the velocity by a smaller fraction (beta). A cheap cousin of the Kalman filter.' },
  kinematics: { g: 'Correlation', t: 'Kinematics', d: 'How something moves: position, speed, heading, turns. Comparing kinematics is how you tell two nearby aircraft apart, or catch data that doesn’t add up.' },

  // ── sensors and time
  registration: { g: 'Sensors and time', t: 'Sensor registration', d: 'Measuring and removing each sensor’s fixed error (bias), like a radar that is slightly misaligned. Without it, two good sensors report the same aircraft in two different places.' },
  bias: { g: 'Sensors and time', t: 'Bias', d: 'An error that is the same every time, unlike random noise. Averaging doesn’t remove it. You have to measure and correct it.' },
  latency: { g: 'Sensors and time', t: 'Latency', d: 'The delay between a measurement and its arrival. A two-second-old position for a fast aircraft is a position it left a long way back.' },
  timealign: { g: 'Sensors and time', t: 'Time alignment', d: 'Using each report’s own timestamp to move it to a common time before comparing it with tracks. It only works if every clock in the system agrees.' },
  clock: { g: 'Sensors and time', t: 'Clock sync and monitoring', d: 'Keeping every machine’s clock agreed, using protocols like NTP or PTP, and alerting when one drifts. In a distributed system, a bad clock looks exactly like bad data.' },
  datalink: { g: 'Sensors and time', t: 'Data link', d: 'A network that shares tracks and reports between sites and platforms. It extends coverage beyond your own sensors, and its data arrives later than your own.' },
  realtime: { g: 'Sensors and time', t: 'Real-time system', d: 'Software where a late answer is a wrong answer. A perfect position that arrives too late is still a bad picture.' },
  distributed: { g: 'Sensors and time', t: 'Distributed system', d: 'Many processes on many machines working together over a network. Messages get delayed, dropped and reordered, and parts restart. The software has to expect all of that.' },

  // ── middleware
  pubsub: { g: 'Middleware', t: 'Publish/subscribe', d: 'Senders publish data to a named topic, and anyone interested subscribes to it. Publishers and subscribers don’t need to know about each other, which makes it easy to add a new display or sensor.' },
  dds: { g: 'Middleware', t: 'DDS', d: 'Data Distribution Service: an open standard for publish/subscribe middleware, common in real-time and defense systems. Its big feature is QoS policies you set per topic.' },
  topic: { g: 'Middleware', t: 'Topic', d: 'A named, typed stream of data, like “link/tracks” or “track/identity”. Each topic can have its own QoS.' },
  qos: { g: 'Middleware', t: 'QoS policy', d: 'Quality-of-service settings that tell the middleware how to deliver a topic: reliably or not, how much history to keep, what late joiners get. The right setting depends on the data.' },
  reliability: { g: 'Middleware', t: 'Reliability QoS', d: 'BEST_EFFORT sends each sample once and doesn’t care if it’s lost: fast, fine for data that is replaced every second. RELIABLE resends lost samples, at the cost of extra delay when the network is lossy.' },
  durability: { g: 'Middleware', t: 'Durability QoS', d: 'What a subscriber that joins late gets. VOLATILE: only new samples from now on. TRANSIENT_LOCAL: the publisher keeps the latest samples and replays them to late joiners.' },
  latejoiner: { g: 'Middleware', t: 'Late joiner', d: 'A subscriber that starts after the data was published, like a display that restarts. Data that is only published when it changes (like an identity) never reaches it unless durability replays it.' },

  // ── identity
  identity: { g: 'Identity', t: 'Standard identity', d: 'The label on a track: Pending (not assessed yet), Unknown, Friend, Neutral (civil traffic, for example), or Suspect. Each has its own symbol shape and color, so it reads at a glance.' },
  symbology: { g: 'Identity', t: 'Symbology', d: 'Standard shapes and colors for identities. Here: blue circle for Friend, green square for Neutral, yellow cloverleaf for Unknown or Pending, red diamond for Suspect.' },
  iff: { g: 'Identity', t: 'IFF', d: 'Identification friend or foe. An interrogator asks an aircraft’s transponder to reply. A valid reply is strong evidence. No reply is just missing evidence: a broken transponder looks the same.' },
  mode5: { g: 'Identity', t: 'Secure IFF mode', d: 'A cryptographically protected IFF reply. Hard to fake, so a valid reply is strong evidence of a friendly aircraft. Called Mode 5 in public documentation.' },
  mode3: { g: 'Identity', t: 'Mode 3/A code', d: 'A four-digit code a transponder replies with, set by the pilot. Useful, but anyone can set any code, so it identifies, it doesn’t authenticate.' },
  adsb: { g: 'Identity', t: 'ADS-B', d: 'Automatic Dependent Surveillance-Broadcast: aircraft broadcast their own GPS position, speed and callsign. Great coverage, but it is self-reported and unauthenticated.' },
  spoof: { g: 'Identity', t: 'Spoofing', d: 'Broadcasting false data on purpose, like a fake ADS-B position or callsign. The defense is cross-checking self-reported data against something independent, like radar.' },
  crosscheck: { g: 'Identity', t: 'Cross-checking', d: 'Comparing what an aircraft says about itself (ADS-B) with what your own sensors measure. If the claimed position or speed doesn’t match the radar track, something is wrong.' },
  combatid: { g: 'Identity', t: 'Combat identification', d: 'The process of reaching an identity from all the evidence: IFF, broadcasts, flight plans, airways, behavior. Labeling civil or friendly traffic as Suspect is the error the whole process exists to prevent.' },
  airway: { g: 'Identity', t: 'Airway', d: 'A published route civil traffic flies along. Flying in an airway at airliner speed with matching ADS-B is ordinary. Any one of those alone proves little.' },
  rules: { g: 'Identity', t: 'ID rules engine', d: 'Automation that applies identity rules to clear-cut evidence, so operators can spend attention on the odd tracks. Only as good as its rules: one that trusts ADS-B can be fooled by it.' },

  // ── the team
  safe: { g: 'The team', t: 'Program increment (PI)', d: 'In SAFe (Scaled Agile), a fixed block of several sprints that many teams plan together. Here each round is an increment, planned with story points.' },
  points: { g: 'The team', t: 'Story points', d: 'A team’s rough measure of effort. You get a few each increment and spend them on the work that improves the picture most.' },
  demo: { g: 'The team', t: 'Demo day', d: 'A time-compressed release for a demonstration or exercise: more traffic, real users watching, and things restarting in the middle.' },
  operatorui: { g: 'The team', t: 'Operator UI', d: 'The screens operators use: scope, track table, evidence. Good C2 UI shows the evidence behind an identity, not just the label, and makes the right action fast.' },
};

// One field note per increment.
export const TIPS = [
  'One radar, a few aircraft. Click a track to see its evidence, then give it an identity with the buttons or the F, N, U and S keys. Pending tracks cost picture quality after a few seconds.',
  'A second radar comes online, and it disagrees with the first by a few miles. Watch the faint plots: white for radar A, orange for radar B. Two symbols for one aircraft is a dual track.',
  'A data link adds coverage to the east, but its reports arrive two seconds late, and BEST_EFFORT drops some of them. Purple plots are link reports.',
  'Radar B’s clock is going to drift partway through, and one aircraft is going to lie about who it is. Check its evidence.',
  'Demo day. More traffic, everything at once, and a display node restarts halfway through for a rolling update.',
];
