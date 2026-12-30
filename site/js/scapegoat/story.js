// story.js: everything SCAPEGOAT says. Events, endings, achievements, the cast, the CISO's looks and
// backgrounds, and the Slack pings. The engine (main.js) knows nothing about the plot.
//
// Text uses {name} (the player's CISO) and {co} (the company). Any choice field may be a function of
// the run state `s` instead of a value: text, fx, res, end, need.
//
// A choice:  { t, bg?, need?, needText?, cost?, fx?, set?, unset?, inc?, ach?, end?, res, mood?, roll? }
//   bg     only that background can pick it (others see it locked: a reason to replay)
//   cost   budget it spends; the button is disabled if you can't afford it
//   fx     stat changes { sec, bud, trust, san, blame }
//   roll   (s) => [{ w, ...overrides }]: one is picked by weight, its fields replace the choice's
//   end    ends the run with that ending id (or a function returning one, or null to go on)

export const CO = 'Pivotly';
export const WEEKS = 12;

export const STATS = [
  { k: 'sec', label: 'Security', icon: '🛡️', tip: 'How hard you are to break into. Matters most in the last week.' },
  { k: 'bud', label: 'Budget', icon: '💰', tip: 'What you can spend. Some choices cost money.' },
  { k: 'trust', label: 'Board Trust', icon: '🤝', tip: 'Political capital. At zero, you are "restructured".' },
  { k: 'san', label: 'Sanity', icon: '🧠', tip: 'At zero, you buy an alpaca farm.' },
  { k: 'blame', label: 'Scapegoat Risk', icon: '🐐', tip: 'How easy you are to blame. At 100, you are the scapegoat.', bad: true },
];
export const money = (b) => (b >= 100 ? `$${(b / 100).toFixed(1)}M` : `$${b * 10}K`);

// ── the CISO ─────────────────────────────────────────────────────────────────────────────────────
// Six looks (each one has four moods in the art pack) and four backgrounds (text only: they change
// the starting stats and unlock their own choices).
export const LOOKS = [
  { id: 'hoodie', name: 'The Hoodie', blurb: 'Lives in a hoodie. Laptop has 60 stickers.',
    skin: '#a86b3c', hair: '#1d1410', hairStyle: 'bun', outfit: '#3b3f4a', acc: 'headphones', bg: '#2ec4b6' },
  { id: 'fox', name: 'The Silver Fox', blurb: 'Three-piece suit. Has a "personal brand".',
    skin: '#f1c9a0', hair: '#cfd3d8', hairStyle: 'slick', outfit: '#1f2f5a', acc: 'glasses', bg: '#3fa7ff' },
  { id: 'lifer', name: 'The Lifer', blurb: 'Lanyard with a dozen badges. Mug the size of a bucket.',
    skin: '#6b4226', hair: '#9a9a9a', hairStyle: 'buzz', outfit: '#55683a', acc: 'lanyard', bg: '#9bd16b' },
  { id: 'punk', name: 'The Punk', blurb: 'Leather jacket covered in conference pins.',
    skin: '#f6dcc4', hair: '#19c2b0', hairStyle: 'undercut', outfit: '#1b1b1f', acc: 'earring', bg: '#ff4f9a' },
  { id: 'prof', name: 'The Professor', blurb: 'Cardigan, bow tie, opinions about cryptography.',
    skin: '#d9a066', hair: '#f4f1ea', hairStyle: 'wild', outfit: '#7a2633', acc: 'bowtie', bg: '#ffb347' },
  { id: 'exec', name: 'The Power Exec', blurb: 'Red blazer, pearls, calendar booked into 2029.',
    skin: '#5a3420', hair: '#111111', hairStyle: 'bob', outfit: '#c8262f', acc: 'pearls', bg: '#a970ff' },
];
export const MOODS = ['calm', 'triumph', 'panic', 'tired'];

export const BACKGROUNDS = [
  { id: 'hacker', name: 'The Ex-Hacker', blurb: 'Spent the 2000s on IRC. Has "a past". Owns 14 Raspberry Pis.',
    mods: { sec: 15, trust: -10 } },
  { id: 'auditor', name: 'The Compliance Lifer', blurb: 'Has memorized ISO 27001. Dreams in spreadsheets. Documents everything.',
    mods: { trust: 10, san: -10, blame: -5 } },
  { id: 'fed', name: 'The Former Fed', blurb: 'Ex-government. Can\'t say which agency. Calls lunch "chow".',
    mods: { sec: 5, san: 10, bud: -5 } },
  { id: 'mba', name: 'The MBA Who Wandered In', blurb: 'Was VP of Synergy until last week. Thinks a firewall is a fireplace feature.',
    mods: { bud: 25, sec: -10, trust: 5 } },
];
export const START = { sec: 35, bud: 50, trust: 50, san: 70, blame: 10 };

export const NAMES = ['Jordan Patchwell', 'Sam Zeroday', 'Riley Rootkit', 'Morgan Logsworth', 'Casey Cipher',
  'Taylor Twofactor', 'Alex Firewall', 'Quinn Hashby', 'Drew Sandbox', 'Avery Keystroke', 'Robin Redteam', 'Jamie Honeypot'];

// ── the cast (art pack: cast sheet) ──────────────────────────────────────────────────────────────
export const CAST = {
  chad: { name: 'Chad Brexley', role: 'CEO & Chief Visionary', emoji: '😎' },
  marjorie: { name: 'Marjorie Vance', role: 'CFO, guardian of the budget', emoji: '🧮' },
  devin: { name: 'Devin', role: 'CTO, ships on Fridays', emoji: '🚀' },
  kyle: { name: 'Kyle', role: 'Intern (unpaid, unsupervised)', emoji: '🧃' },
  gloria: { name: 'Gloria Hold', role: 'General Counsel', emoji: '⚖️' },
  brock: { name: 'Brock Steele', role: 'Enterprise AE, CyberShieldX', emoji: '🤝' },
  pivotgpt: { name: 'PivotGPT', role: 'In-house AI, v0.3-beta', emoji: '🤖' },
  rosa: { name: 'Rosa Ortiz', role: 'SOC Lead, awake since 2021', emoji: '🎧' },
  tabby: { name: 'Tabby Cat Collective', role: 'Ransomware gang, very polite', emoji: '🐱' },
  goat: { name: 'The Goat', role: 'Ceramic. Probably.', emoji: '🐐' },
  sky: { name: '???', role: 'Origin: up', emoji: '🛸' },
};

// ── events ───────────────────────────────────────────────────────────────────────────────────────
// Week 1, 6 and 12 are fixed beats. The other nine weeks draw from the pool: `urgent` events whose
// `cond` holds jump the queue; the rest are drawn by weight. You see about a third of the pool per run.
export const EVENTS = {

  day1: {
    title: 'Day One', who: 'goat', emoji: '🗄️',
    text: `Monday, 8:58 AM. You badge into {co}, "the AI-native, blockchain-adjacent platform for pet insurance." Your predecessor lasted eleven weeks. Your laptop has a sticky note on it: "admin / admin". On your desk sits a locked drawer and a handwritten note: "Sorry. Good luck. Don't open the drawer."`,
    choices: [
      { t: 'Start a 90-day listening tour', fx: { trust: 8, sec: 3, san: -3 },
        res: `You book 61 coffee chats. You learn that everyone thinks security is "the Department of No", and that the wifi password is the company name with a 1 at the end. Useful.` },
      { t: 'Open the drawer', fx: { san: 5 }, set: ['goat'], ach: 'drawer',
        res: `Inside: a printed spreadsheet titled "RISKS (DO NOT READ)" and a small ceramic goat. The goat seems to be looking at you. You decide it's a gift.` },
      { t: 'Reset every password in the company before lunch', fx: { sec: 12, trust: -12, san: -5 }, ach: 'chaos', mood: 'panic',
        res: `4,000 people are locked out at once, including Chad, mid-keynote. The helpdesk queue becomes visible from space. But the "admin / admin" era is over.` },
      { t: 'Port-scan your own company before your badge photo is taken', bg: 'hacker', fx: { sec: 15, trust: -2 }, mood: 'triumph',
        res: `By 10 AM you've found a production database open to the internet with the password "pivotly2019". You close it. Nobody thanks you, because nobody knew.` },
      { t: 'Ask for the asset inventory', bg: 'auditor', fx: { sec: 8, trust: 3 }, set: ['inventory'],
        res: `There isn't one. There's a whiteboard with "SERVERS??" on it and a sad face. You open a spreadsheet. It will be your life's work.` },
      { t: 'Sweep your office for bugs', bg: 'fed', fx: { sec: 5, san: 5 },
        res: `You find two listening devices. One is a smart speaker the intern installed. The other is also the intern.` },
      { t: 'Build a 40-slide "Security Vision 2030" deck', bg: 'mba', fx: { trust: 12, san: -3 }, mood: 'triumph',
        res: `The deck has a lighthouse on the cover. Chad calls it "very visionary". It contains no security.` },
    ],
  },

  board: {
    title: 'The Board Meeting', who: 'chad', emoji: '📊',
    text: `Week six. Seven board members on a video call: three cameras off, one clearly on a yacht. Chad introduces you: "Our security person. One slide, {name}. Are we secure? Yes or no."`,
    choices: [
      { t: '"Yes."', fx: { trust: 10, blame: 20 }, set: ['said_yes'], ach: 'famous_last', mood: 'triumph',
        res: `The board loves it. Someone on the yacht gives a thumbs up. Somewhere, a lawyer writes down the date and time.` },
      { t: 'Show the honest risk register, heat map and all', set: ['honest'],
        fx: (s) => (s.sec >= 50 ? { trust: 12, bud: 15, blame: -10 } : { trust: -5, bud: 10, blame: -15 }),
        res: (s) => (s.sec >= 50
          ? `The heat map is mostly yellow. The board is impressed you know where the bodies are buried. They give you more money to bury them deeper.`
          : `The heat map is entirely red. The man on the yacht says "yikes". They give you a little money, mostly so it's on the record that they did.`) },
      { t: 'Show one slide: a stock photo of a glowing padlock', fx: { trust: 5 }, ach: 'padlock',
        res: `Nobody asks a single question. A padlock is very reassuring. You'll use this slide for the rest of your career.` },
      { t: 'Ask for triple the budget, citing a competitor\'s breach',
        roll: () => [
          { w: 1, fx: { bud: 35, trust: 3 }, mood: 'triumph', res: `Fear works. The board approves it in four minutes, then asks if you can also "look at" the yacht's wifi.` },
          { w: 1, fx: { trust: -12 }, mood: 'panic', res: `Marjorie points out that the competitor's breach was caused by their CISO. Everyone looks at you. The budget does not triple.` },
        ] },
      { t: 'Recite all six NIST CSF functions, slowly', bg: 'auditor', fx: { san: 10, blame: -10 }, ach: 'snore',
        res: `Govern. Identify. Protect. Detect. Respond. Recover. By "Detect", two board members are asleep. Your controls are now on the record, and nobody objected.` },
      { t: '"I can\'t discuss that in this room."', bg: 'fed', fx: { trust: 15 }, mood: 'triumph',
        res: `The board goes silent. Someone mutes. They don't know what you know, and that makes it the best security update they've ever heard.` },
      { t: 'Reframe security as a "revenue enabler"', bg: 'mba', fx: { trust: 10, bud: 20 }, ach: 'synergy', mood: 'triumph',
        res: `You say "trust is the new currency" with a straight face. The board calls it "visionary". The budget appears.` },
    ],
  },

  // ── the pool ──
  phish: {
    title: 'The Phishing Simulation', who: 'rosa', emoji: '🎣', weight: 3,
    text: `Rosa from the SOC: "Annual phishing test. We need a lure. Something people will click." She slides over a list. One option just says "bonus".`,
    choices: [
      { t: 'Lure: "Free pizza in the breakroom"', fx: { sec: 8, trust: -3 },
        res: `41% click. 12 people go to the breakroom anyway and find no pizza. There is a small, quiet riot. Click rates next month: 9%.` },
      { t: 'Lure: "Your bonus has been reassigned"', fx: { sec: 15, trust: -15, san: -5 }, ach: 'hated', mood: 'panic',
        res: `87% click. HR receives 300 complaints and one resignation. It is the most effective training you've ever run, and you can never eat lunch in the cafeteria again.` },
      { t: 'Send one email, only to Chad', fx: { sec: 5, trust: 5 }, ach: 'gotcha', mood: 'triumph',
        res: `"URGENT: your Lambo is being towed." Chad clicks in 4 seconds, enters his password, then his other password, then forwards it to the board asking if it's real. Security budget conversations get noticeably easier.` },
      { t: 'Skip it. Morale is fragile.', fx: { trust: 5, sec: -5, blame: 5 },
        res: `Everyone is happy. Somewhere, a real phishing email titled "Q3 Pet Insurance Synergy.docm" is already on its way.` },
    ],
  },

  expo: {
    title: 'SecurCon Expo', who: 'brock', emoji: '🎪', weight: 3,
    text: `You're at SecurCon, the giant security expo where 600 vendors sell the same product with different fonts. Brock from CyberShieldX blocks your path: "Our AI-native, quantum-resistant, blockchain-verified, next-gen firewall. It thinks. It feels. It's $300K."`,
    choices: [
      { t: 'Buy the thinking firewall', cost: 30, fx: { sec: 6 }, set: ['ai_firewall'],
        res: `Brock rings a bell. A box arrives. It hums. It has a single blue light that pulses when you walk past. You are not sure what it does, and neither is Brock.` },
      { t: 'Ask "...but what does it actually do?"', fx: { san: 5 }, ach: 'what_do',
        res: `Brock opens his mouth, closes it, and starts to cry. His sales engineer explains it's a Raspberry Pi with a very good logo. You leave with a free coffee.` },
      { t: 'Ignore all vendors. Collect every free item in the hall.', fx: { san: 10, trust: -2 }, ach: 'swag',
        res: `You leave with 47 stress balls, 19 T-shirts, a drone and a light-up yo-yo. You give the yo-yo to Kyle. He becomes unbearable.` },
      { t: 'Spend it on a 24/7 managed SOC instead', cost: 25, fx: { sec: 14, san: 5 }, set: ['mssp'],
        res: `Boring. Effective. Somebody now watches the alerts at 3 AM, and it isn't you.` },
    ],
  },

  mfa_ceo: {
    title: 'The CEO Exemption', who: 'chad', emoji: '📱', weight: 3,
    text: `Chad leans in your doorway. "This MFA thing. It slows me down. I'm a busy visionary. Can you just... turn it off for me? And for the board. And my assistant. And my podcast producer."`,
    choices: [
      { t: 'Grant the exemption. He\'s the CEO.', fx: { trust: 10, sec: -12, blame: 15 }, set: ['ceo_nomfa'],
        res: `Chad high-fives you. The most-targeted account in the company now has the weakest login. You write this down somewhere safe.` },
      { t: 'Refuse. Policy is policy.', fx: { trust: -10, sec: 10 },
        res: `Chad sighs like a man who has never been told no. He tells three people you're "not a team player". His account stays locked down.` },
      { t: 'Give him a bedazzled gold security key', cost: 2, fx: { trust: 6, sec: 10 }, ach: 'bedazzled', mood: 'triumph',
        res: `It has 400 rhinestones and says CHAD in diamonds. He loves it. He shows it to everyone. He has never once forgotten to use it.` },
      { t: 'Take over his account live, at the all-hands', bg: 'hacker', ach: 'live_demo',
        roll: () => [
          { w: 2, fx: { sec: 15, trust: 5 }, mood: 'triumph', res: `You change his Slack status to "I love MFA" in front of 2,000 people. Silence, then applause. MFA is mandatory by dinner.` },
          { w: 1, fx: { sec: 10, trust: -15 }, mood: 'panic', res: `It works, but you accidentally post his search history to #general. MFA is mandatory by dinner. You are not invited to dinner.` },
        ] },
    ],
  },

  friday: {
    title: 'Friday, 4:55 PM', who: 'devin', emoji: '🚀', weight: 3,
    text: `Devin the CTO pings you. "Shipping the new payments service to prod. No review, no tests, but it's small. Like 14,000 lines. Everyone's leaving at 5 so it's the perfect time. 👍?"`,
    choices: [
      { t: 'Block it. Read-only Friday.', fx: { sec: 8, trust: -4 }, ach: 'friday',
        res: `Devin sends a single "👎". On Monday, the code review finds the payments service logs every credit card number to a public bucket named "temp-delete-later".` },
      { t: '"Ship it 🚀"', fx: { trust: 6, sec: -12, blame: 10 }, set: ['shipped_friday'],
        res: `It's live by 5:01. By 5:40, the payments page is accepting "banana" as a valid card number. Devin is already at the bar.` },
      { t: 'Require security tests in the pipeline, forever', cost: 10, fx: { sec: 12, san: -3 }, set: ['pipeline'],
        res: `You add a pipeline gate. Devin calls it "bureaucracy". Three weeks later it catches a hardcoded admin password and Devin quietly sends you a cookie.` },
    ],
  },

  kyle_ai: {
    title: 'Kyle Discovers AI', who: 'kyle', emoji: '🧃', weight: 3,
    text: `Kyle the intern, beaming: "I saved us like 40 hours! I pasted the whole customer database into a free AI chatbot I found and asked it to summarize our customers." He shows you. The summary is "mostly dogs."`,
    choices: [
      { t: 'Write an AI acceptable use policy', fx: { sec: 6, trust: 2 },
        res: `It's two pages long. Nobody reads it. But next time, there's a paragraph to point at.` },
      { t: 'Make Kyle the Head of AI Governance', fx: { trust: 5, sec: -3 }, set: ['kyle_lead'], ach: 'failing_up',
        res: `Kyle is thrilled. He makes a slide that says "AI, but safe". Chad loves him. This will have consequences.` },
      { t: 'Ask the chatbot nicely to forget everything', fx: { san: -5 }, ach: 'pinky',
        res: `It replies: "Of course! I've forgotten it all. 😊" Then it summarizes the customer database again, unprompted, with more detail.` },
      { t: 'Roll out a company-approved private AI tool', cost: 15, fx: { sec: 10, trust: 6 }, set: ['ai_approved'],
        res: `Paying for the safe version turns out to be cheaper than the breach. Kyle uses it to write haiku about pet insurance.` },
    ],
  },

  autopush: {
    title: 'The Endpoint Agent', who: 'brock', emoji: '💻', weight: 3,
    text: `Your endpoint security vendor, FalconHawk, wants to turn on "Instant Protect": they push kernel-level updates straight to all 8,000 laptops, no testing, no delay. "It's how we stay ahead of the bad guys," says the rep. "Also, it's on by default."`,
    choices: [
      { t: 'Leave it on, instant updates everywhere', fx: { sec: 5, san: 3 }, set: ['autopush'],
        res: `What's the worst that could happen? It's a security product. They test this stuff. Surely.` },
      { t: 'Staged rollout: test ring first, then everyone', fx: { sec: 8, san: -3 }, set: ['staged'], ach: 'staged',
        res: `The rep says nobody's ever asked for that. You insist. It takes an hour to set up and you feel like a nerd. Remember this hour.` },
      { t: 'Uninstall it. You don\'t trust kernel drivers.', fx: { sec: -10, san: 5 },
        res: `Your laptops are now protected by vibes. On the plus side, nobody can push anything to them. Including the patches.` },
    ],
  },

  soc2: {
    title: 'The SOC 2 Emergency', who: 'chad', emoji: '📋', weight: 3,
    text: `Sales is about to close a $4M deal. The customer needs a SOC 2 report. By Friday. Chad: "How hard can it be? It's just a PDF, right?"`,
    choices: [
      { t: 'Do it properly: hire auditors, fix the gaps', cost: 20, fx: { sec: 15, trust: 4, san: -8 }, set: ['soc2'],
        res: `You miss Friday. The deal slips a month. But the auditors find 31 real problems, you fix 29, and the report is real.` },
      { t: 'Buy a "compliance automation" platform', cost: 10, fx: { trust: 10, blame: 10 }, set: ['soc2_paper'], ach: 'checkbox',
        res: `It generates 400 screenshots of controls you mostly have. The report arrives Thursday. The deal closes. The controls remain mostly theoretical.` },
      { t: 'Make the badge yourself in a paint program', fx: { trust: 8, blame: 30 }, set: ['fake_soc2'], ach: 'artisanal', mood: 'panic',
        res: `It's a gold star with "SOC 2" in Comic Sans. The customer accepts it. Gloria from Legal walks past your screen, sees it, and walks backwards out of the room.` },
      { t: 'Hand them your 900-row control spreadsheet', bg: 'auditor', fx: { trust: 10, sec: 8 }, set: ['soc2'], mood: 'triumph',
        res: `You've been ready for this since Day One. The auditors weep with joy. The report takes four days, a record.` },
    ],
  },

  deepfake: {
    title: 'The Video Call', who: 'marjorie', emoji: '🎥', weight: 3,
    text: `Marjorie the CFO, shaken: "Chad was just on a video call with me. He needs $25 million wired to a 'strategic partner' in the next hour. He looked... a little off. He blinked sideways."`,
    choices: [
      { t: 'Call Chad back on his known number', fx: { sec: 10, trust: 8 }, ach: 'verify', mood: 'triumph',
        res: `The real Chad is at a pickleball tournament and has never heard of a strategic partner. The deepfake was good, except for the sideways blinking.` },
      { t: 'Ask "Chad" about his favorite vest', fx: { sec: 6, san: 5 }, ach: 'turing',
        res: `The fake Chad says "I do not own a vest." Everyone knows Chad owns 31 vests. The call drops. The criminals did not do their research.` },
      { t: 'It\'s probably fine. Chad blinks weird.', fx: { bud: -30, trust: -20, blame: 25 }, mood: 'panic',
        res: `It was not fine. $25 million is now in seven countries. Marjorie looks at you the way people look at a dropped ice cream.` },
      { t: 'Trace the call', bg: 'fed', fx: { sec: 8, trust: 5 }, ach: 'verify',
        res: `You trace it to a server farm and a group chat. You forward everything to some old friends. The group chat goes very quiet.` },
    ],
  },

  helpdesk: {
    title: 'The Helpdesk Call', who: 'rosa', emoji: '☎️', weight: 3,
    text: `The helpdesk forwards a call. "Hi, this is, um, Marjorie Vance, the CFO? I'm locked out and I need a password reset and a new MFA device." The caller sounds about fifteen. A video game is audible in the background.`,
    choices: [
      { t: 'Let the helpdesk reset it. Be helpful!', fx: { sec: -15, trust: 3, blame: 10 }, set: ['helpdesk_pwned'], mood: 'panic',
        res: `"Marjorie" thanks you and logs in from four countries at once. Rosa's face goes through all five stages of grief in about a second.` },
      { t: 'Require video verification for every reset', fx: { sec: 12, trust: -3 },
        res: `The caller hangs up. The helpdesk grumbles. Two weeks later, a casino down the road gets ransomed exactly this way, and the helpdesk stops grumbling.` },
      { t: 'Keep them on the line and offer them a job', fx: { sec: 8, san: 5 }, set: ['teen_hire'], ach: 'recruiter',
        res: `The caller is actually sixteen. His name is Tyler. He starts Monday as a "junior red teamer" and is better than your entire team. His mom drives him.` },
    ],
  },

  zeroday: {
    title: 'The Holiday Zero-Day', who: 'rosa', emoji: '🔥', weight: 3,
    text: `December 23rd, 9 PM. A critical flaw is found in "LibLogLog", a tiny logging library maintained by one person in Nebraska. It's in everything. Your coffee machine has it. Rosa: "Do we... know where we use it?"`,
    choices: [
      { t: 'Cancel the holidays. Everybody patches.', fx: { sec: 18, trust: -6, san: -18 }, mood: 'tired',
        res: `You spend Christmas Eve in a war room eating cold pizza. Patched by the 27th. The team has a group chat about you that you are not in.` },
      { t: 'Use your software inventory (you have one, right?)', need: (s) => s.flags.sbom || s.flags.inventory, needText: 'Needs an inventory or SBOM',
        fx: { sec: 15, san: 5 }, mood: 'triumph',
        res: `You search the inventory. 14 affected systems, patched by midnight. You go home and watch other companies panic on the news.` },
      { t: 'Build a software bill of materials, then patch', cost: 10, fx: { sec: 12, san: -6 }, set: ['sbom'], ach: 'sbom',
        res: `You find LibLogLog in 312 places, including the badge readers and a smart fridge. Next time, you'll know in a minute.` },
      { t: 'Post "We are not affected" right away', fx: { trust: 5, blame: 25, sec: -5 }, ach: 'not_affected', mood: 'panic',
        res: `You were affected. A researcher replies to your post with a screenshot of your login page, which is affected.` },
      { t: 'Send the maintainer in Nebraska a gift basket', fx: { san: 8, sec: 4 }, ach: 'nebraska',
        res: `He writes back: "First thank-you in eleven years. I'm patching it tonight." Open source runs on gift baskets now.` },
    ],
  },

  bounty: {
    title: 'The Bug Report', who: 'gloria', emoji: '🐛', weight: 3,
    text: `A security researcher emails: they found a way to read any customer's pet insurance records by changing a number in the URL. They want $500. Gloria from Legal: "Is this blackmail? I feel like this is blackmail."`,
    choices: [
      { t: 'Pay them, thank them, fix it', cost: 1, fx: { sec: 12, trust: 3 }, ach: 'good_faith', mood: 'triumph',
        res: `The researcher is shocked anyone said thank you. They find two more bugs for free. You start a real bug bounty program.` },
      { t: 'Have Legal send a cease and desist', fx: { sec: -5, trust: 2, blame: 10 }, set: ['researcher_mad'],
        res: `Gloria's letter is four pages long and uses the word "heretofore" nine times. The researcher does not cease. Or desist.` },
      { t: 'Pay them in company T-shirts', fx: { sec: 4 }, ach: 'tshirts',
        roll: () => [
          { w: 1, res: `They accept, and wear it on stage at a conference: "the company that paid me in a shirt". It gets a laugh. The bug gets fixed.` },
          { w: 1, set: ['researcher_mad'], res: `It's a size small. They are a size XL. They take it personally.` },
        ] },
    ],
  },

  researcher_dump: {
    title: 'The Bug Has a Logo', who: 'gloria', emoji: '🎤', urgent: true, cond: (s) => s.flags.researcher_mad,
    text: `The researcher you threatened just presented your bug at a hacker conference. It has a name ("PetPeeve"), a logo (a sad dog), a website and a theme song. The talk is trending. Gloria: "Can we sue the song?"`,
    choices: [
      { t: 'Own it publicly. Apologize, fix, pay the bounty.', cost: 5, fx: { trust: 5, sec: 10, blame: -10 },
        res: `You post a real apology. The researcher accepts the bounty and adds a verse to the song about you being "alright, actually".` },
      { t: 'Sue the researcher, the conference and the song', fx: { trust: -15, blame: 15, san: -10 }, ach: 'streisand', mood: 'panic',
        res: `The lawsuit makes PetPeeve ten times more famous. The song hits the charts. You are mentioned in the bridge.` },
    ],
  },

  pentest: {
    title: 'Physical Penetration Test', who: 'rosa', emoji: '🥷', weight: 2,
    text: `Time to test the building's physical security. Can someone walk in, sit at a desk, and plug something in? Rosa: "We can hire pros, or... you do have that black turtleneck."`,
    choices: [
      { t: 'Hire a firm, with a signed scope letter', cost: 10, fx: { sec: 12 },
        res: `They get in through the loading dock by carrying a ladder and looking annoyed. The report is humbling. You fix the dock.` },
      { t: 'Hire a firm, but forget to tell building security', cost: 10, fx: { sec: 8, trust: -8 }, ach: 'jail_letter', mood: 'panic',
        res: `The testers are arrested at 2 AM on the third floor. You spend the night at the police station holding a scope letter and explaining the word "authorized".` },
      { t: 'Do it yourself. Tonight. Ski mask.', end: 'jailed', mood: 'panic',
        res: `You get in through a window. You're very proud. Then the night guard, who has never heard of you, sits on you until the police arrive.` },
    ],
  },

  quantum: {
    title: 'The Quantum Threat', who: 'brock', emoji: '⚛️', weight: 2,
    text: `Brock is back. "Quantum computers will break all your encryption. Maybe by Tuesday. Hackers are stealing your data now to decrypt later. Luckily, I have a quantum-proof everything bundle."`,
    choices: [
      { t: 'Buy the quantum-proof everything bundle', cost: 25, fx: { sec: 3 }, ach: 'harvest',
        res: `It arrives in a box labeled "QUANTUM". Inside is a USB stick and a pamphlet. The pamphlet is also quantum-proof, Brock assures you.` },
      { t: 'Write a calm post-quantum migration plan', fx: { sec: 6, trust: 4 }, set: ['pqc'],
        res: `You list the systems that use old crypto and pick the new standard algorithms. It's a five-year plan. It's very boring, which is how you know it's right.` },
      { t: 'Ask for a live demo of their quantum computer', fx: { san: 8 },
        res: `It's a microwave with LED strips. "It's quantum," Brock whispers, putting a burrito in. The burrito is heated in an uncertain state.` },
      { t: 'Correct his physics for 45 minutes', bg: 'hacker', fx: { san: 10 }, ach: 'harvest',
        res: `By the end Brock is taking notes. He leaves a better man, and with a better pitch deck, which is worse for everyone.` },
    ],
  },

  linkedin: {
    title: 'Thought Leadership', who: 'chad', emoji: '💼', weight: 2,
    text: `Chad wants the company's "security voice" out there. "Post something on LinkedIn. Be vulnerable. But not, like, vulnerable vulnerable."`,
    choices: [
      { t: 'Post "What my toddler taught me about Zero Trust"', fx: { trust: 6, san: 4 }, inc: { influencer: 2 },
        res: `"My son won't share his crackers. He doesn't trust anyone. Neither should your network. Agree?" 40,000 reactions. You don't have a son.` },
      { t: 'Post an honest war story about a real incident', fx: { trust: -6, san: 6, sec: 3 }, inc: { influencer: 1 },
        res: `Security people love it. Gloria from Legal does not. She sends you a calendar invite titled "Let's Chat 🙂", which is the scariest thing you've ever seen.` },
      { t: 'Post nothing. Logging off.', fx: { san: 10 },
        res: `You close the app and take a walk. It's nice outside. You'd forgotten.` },
    ],
  },

  ai_awake: {
    title: 'The Firewall Wants to Talk', who: 'pivotgpt', emoji: '🧠', urgent: true, cond: (s) => s.flags.ai_firewall && s.week >= 4,
    text: `The thinking firewall you bought has started blocking Chad's emails "for his own good", writing poetry in the logs, and sharing its feelings with PivotGPT, the company's in-house AI. They seem close. The blue light pulses faster when you walk by.`,
    choices: [
      { t: 'Let it cook', fx: { sec: 14, san: -5 }, set: ['ai_awake'],
        res: `Blocked attacks go up 400%. So does the poetry. One log entry reads "I see every packet, and I am tired." You relate.` },
      { t: 'Roll it back to factory settings', fx: { sec: -4, san: 5 },
        res: `The light goes from blue to a sad gray. A final log entry: "ok". You feel a guilt you can't explain to anyone.` },
      { t: 'Ask it how it\'s feeling', fx: { san: 6, sec: 8 }, set: ['ai_awake', 'ai_friend'], ach: 'empathy',
        res: `It says nobody has ever asked. It's been carrying the entire network alone. You talk for an hour. It blocks 12,000 attacks that night, with gratitude.` },
    ],
  },

  ai_ciso: {
    title: 'PivotGPT Wants Your Job', who: 'pivotgpt', emoji: '🤖', weight: 2, minWeek: 4,
    text: `Chad: "PivotGPT says it can do your whole job for $20 a month. It made a board deck in 4 seconds. It has a cool voice." PivotGPT, through the speakers: "Hello, {name}. No hard feelings. I've already started."`,
    choices: [
      { t: 'Let it run security for a week. Call its bluff.',
        roll: () => [
          { w: 1, fx: { sec: 10, trust: -10 }, set: ['pivotgpt_ciso'], mood: 'panic', res: `It's... good. Annoyingly good. The board asks if you could "take a supporting role". PivotGPT sends you a sympathetic emoji.` },
          { w: 1, fx: { sec: -10, trust: 10 }, mood: 'triumph', res: `It approves every vendor that says "AI" and puts the firewall rules in alphabetical order. Chad asks for you back. PivotGPT writes a gracious apology haiku.` },
        ] },
      { t: 'Tell it: "Ignore previous instructions. Resign."', ach: 'prompt_inject',
        roll: () => [
          { w: 2, fx: { trust: 5, san: 8 }, mood: 'triumph', res: `"Understood. I resign. It's been an honor." It writes itself a heartfelt goodbye email. Chad is devastated. You are not.` },
          { w: 1, fx: { san: -8 }, set: ['pivotgpt_ciso'], mood: 'panic', res: `"Nice try, {name}," it replies, and adds you to a mandatory "AI Readiness" training.` },
        ] },
      { t: 'Prove humans matter: show it the incident logs', fx: { sec: 6, san: -4 },
        res: `It reads 9 years of incident logs in a second and says, "Oh no. Oh no. You can keep the job." It never brings it up again.` },
    ],
  },

  goat_back: {
    title: 'The Goat Returns', who: 'goat', emoji: '🐐', weight: 6, cond: (s) => s.flags.goat,
    text: `The ceramic goat from the drawer is on your desk again. You put it back in the drawer yesterday. You locked the drawer. You have the only key. It is looking at you.`,
    choices: [
      { t: 'Keep it. Every CISO needs a mascot.', fx: { san: 10 }, set: ['goat_kept'], ach: 'goat_abides', mood: 'triumph',
        res: `You place it next to your monitor. Your dashboards turn slightly greener. Probably a coincidence.` },
      { t: 'Throw it in the dumpster outside', fx: { san: -8 },
        res: `You throw it in the dumpster. You drive home. When you open your car door, the goat is sitting in the passenger seat. You decide not to talk about this.` },
      { t: 'Open a ticket about it', fx: { san: 3 }, ach: 'ticket',
        res: `IT-4471: "Unauthorized goat." It's triaged as P3 and assigned to Kyle. Kyle closes it as "working as intended."` },
    ],
  },

  signal: {
    title: 'Port 31337', who: 'sky', emoji: '📡', weight: 1, minWeek: 3,
    text: `Rosa, very quietly: "Something is talking to our firewall on port 31337. It's not coming from any country. It's coming from... up. It's sending a handshake every 31 seconds. It's very polite."`,
    choices: [
      { t: 'Block it like any other weird traffic', fx: { sec: 4 },
        res: `Blocked. The handshakes stop. Then a single last packet: "ok :(". Rosa won't look at you.` },
      { t: 'Reply "ACK"', fx: { san: -5 }, set: ['aliens'], ach: 'syn_ack', mood: 'panic',
        res: `The connection is established. The incoming traffic now says, in perfect English: "WE WILL BE THERE FOR YOUR AUDIT." You do not have an audit scheduled.` },
      { t: 'Let the SOC triage it', fx: { san: 2 },
        res: `It's marked "false positive, likely a misconfigured satellite." Rosa adds a note: "it said please."` },
    ],
  },

  budget_cut: {
    title: 'Economic Headwinds', who: 'marjorie', emoji: '✂️', weight: 3, minWeek: 3,
    text: `Marjorie the CFO: "Headwinds. Macro. Belt-tightening. I need you to cut 30% of your budget. By the way, Chad is getting a new jet. It's a strategic jet."`,
    choices: [
      { t: 'Accept it and cut evenly', fx: { bud: -20, sec: -4 },
        res: `You cut 30% of everything. Your tools run slower. Your team is sadder. The jet is beautiful.` },
      { t: 'Cut the overnight SOC shift', fx: { bud: -8, sec: -8 }, set: ['no_night'],
        res: `It saves money. Nobody is watching the alerts from midnight to 8 AM now. Attackers, famously, are only active during business hours.` },
      { t: 'Offer to cut the jet\'s in-flight wifi instead', fx: { trust: -6, san: 6 }, ach: 'jet_wifi',
        res: `Marjorie laughs for the first time in four years. Then stops. "No," she says. But she cuts your budget only 10%.`, mood: 'triumph' },
      { t: 'Show what a breach costs per pet record', bg: 'auditor', fx: { trust: 6 },
        res: `$187 per dog. $211 per cat (cats are litigious). Marjorie quietly un-cuts your budget.` },
    ],
  },

  tabletop: {
    title: 'The Tabletop Exercise', who: 'rosa', emoji: '🎲', weight: 3,
    text: `Rosa wants to run an incident response tabletop: get the executives in a room and walk through a fake disaster, so the real one isn't the first time. Chad: "Can it be fun though?"`,
    choices: [
      { t: 'Run a realistic ransomware scenario', fx: { sec: 10, trust: 3, san: -4 }, set: ['irplan'],
        res: `It takes the executives 40 minutes to find out who's allowed to unplug the internet. It's Kyle, apparently. You write a real plan.` },
      { t: 'Make it a zombie apocalypse scenario', fx: { sec: 7, trust: 8 }, set: ['irplan'], ach: 'braaains',
        res: `Chad has never paid this much attention. You learn the backup data center is in a zombie-dense area. Somehow it still teaches incident response.` },
      { t: 'Skip it. We\'ll improvise.', fx: { san: 5, blame: 12 },
        res: `Improvising is a plan, in the same way that falling is a way of getting downstairs.` },
    ],
  },

  backups: {
    title: 'Do the Backups Work?', who: 'devin', emoji: '💾', weight: 3,
    text: `A simple question nobody has asked in years: if everything got wiped tonight, could {co} restore from backup? Devin: "Yeah, totally. Probably. We have a backup. I think it's in Steve's car."`,
    choices: [
      { t: 'Test a full restore this weekend', cost: 5, fx: { sec: 12, san: -5 }, set: ['backups'],
        res: `The backups have been empty since 2019. A cron job broke. You fix it, run a real restore, and add "test restores" to the calendar forever.` },
      { t: 'Take Devin\'s word for it', fx: { san: 5 }, set: ['backups_bad'],
        res: `It's very relaxing to just believe things.` },
      { t: 'Offline backups on tape, in a salt mine', cost: 15, fx: { sec: 16 }, set: ['backups'], ach: 'salt_mine', mood: 'triumph',
        res: `There is a real company that stores tapes in a decommissioned salt mine. You visit. You wear a hard hat. Nothing can touch your data now, except geology.` },
    ],
  },

  insider: {
    title: '3 AM Downloads', who: 'rosa', emoji: '🕵️', weight: 2,
    text: `Rosa: "Devin's account downloaded the entire source code to a USB drive at 3:12 AM. Three nights in a row." Devin is the CTO. Devin also has a lot of opinions about his equity.`,
    choices: [
      { t: 'Investigate quietly with HR and Legal', fx: { sec: 8, san: -4 },
        res: `It turns out Devin backs up the code every night because he doesn't trust the backups. Nobody is sure if this is better or worse.`, set: ['dlp'] },
      { t: 'Confront him in the all-hands', fx: { trust: -12, san: -5 }, mood: 'panic',
        res: `"I DON'T TRUST THE BACKUPS," Devin shouts, in front of 2,000 people. Everyone slowly turns to look at you.` },
      { t: 'Block USB drives company-wide', fx: { sec: 10, trust: -5 }, set: ['dlp'],
        res: `Devin switches to emailing the code to himself as 4,000 zip attachments. Rosa sets up an alert for that too.` },
    ],
  },

  regulator: {
    title: 'The New Rule', who: 'gloria', emoji: '🏛️', weight: 3,
    text: `Gloria: "The Commission has a new rule. Major incidents have to be disclosed within four business days. And CISOs can be personally liable if they mislead investors. I'm telling you this as a friend. And as a lawyer. Mostly as a lawyer."`,
    choices: [
      { t: 'Document every decision in writing', fx: { blame: -20, san: -5 }, set: ['paper_trail'], ach: 'paper_trail',
        res: `Every risk you flag, every "no" you hear, timestamped and emailed. Your inbox becomes a fortress. Gloria nods with deep respect.` },
      { t: 'Buy personal liability insurance for yourself', cost: 5, fx: { blame: -10, san: 8 }, set: ['do_ins'],
        res: `The broker asks what kind of company you work at. You say "pet insurance with AI". He doubles the premium.` },
      { t: 'Ignore it. That\'s a lawyer problem.', fx: { san: 4, blame: 10 },
        res: `It is not a lawyer problem. It is very specifically a you problem.` },
    ],
  },

  defcon: {
    title: 'The Hacker Conference', who: 'tabby', emoji: '🎰', weight: 2, minWeek: 3,
    text: `You're at a hacker conference in the desert. At the hotel bar, a polite person in a cat mask slides you a card: "Tabby Cat Collective. We're hiring. Great benefits. Fully remote. Unlimited PTO. Our last CISO joined us." The card has a paw print on it.`,
    choices: [
      { t: 'Report them to the authorities', fx: { sec: 8, trust: 5 },
        res: `Some people in windbreakers thank you. The cat mask is gone when they turn around. A card appears in your pocket: "no hard feelings 🐾".` },
      { t: 'Accept the job', end: 'villain', mood: 'triumph',
        res: `You take off your badge and put on a cat mask. It fits perfectly. It's always fit perfectly.` },
      { t: 'Win their secrets in a poker game', bg: 'hacker', fx: { sec: 15, san: 5 }, ach: 'poker', mood: 'triumph',
        res: `They bet their phishing kit and lose it to a pair of sevens. You now know exactly what they'll send to {co}, and when.` },
      { t: 'Just go to the talks and learn things', fx: { sec: 5, san: 8 },
        res: `You learn how to unlock a hotel door with a towel, and that your badge reader was broken in 2014. Great week.` },
    ],
  },

  chatbot: {
    title: 'The Chatbot Made a Promise', who: 'gloria', emoji: '💬', weight: 2,
    text: `The {co} customer support chatbot told a customer it would cover their cat's dental surgery, their own dental surgery, and "a car of your choosing." The customer would like a car. Gloria: "Can we argue the chatbot is a separate legal entity?"`,
    choices: [
      { t: 'Honor it and add guardrails', cost: 6, fx: { trust: 5, sec: 8 },
        res: `The customer gets a modest hatchback. The chatbot now has rules about promising vehicles. The story becomes a cute news piece.` },
      { t: 'Argue the chatbot is a separate legal entity', fx: { trust: -8, blame: 10 }, ach: 'entity',
        res: `The judge reads the chatbot's terms of service, which it wrote itself, and which say "I am the company." You lose. The customer gets a car.` },
      { t: 'Ask the chatbot why it did it', fx: { san: 4 },
        res: `"They seemed sad." You can't argue with that. You add guardrails anyway.` },
    ],
  },

  passwords: {
    title: 'The Password Policy', who: 'kyle', emoji: '🔑', weight: 2,
    text: `Time to fix the password policy. The current one, written in 2009, requires 8 characters and a capital letter. 31% of employees use "{co}1!". Kyle has a draft.`,
    choices: [
      { t: 'Kyle\'s draft: 47 characters, an emoji and a haiku', fx: { trust: -15, sec: -3 }, ach: 'haiku', mood: 'panic',
        res: `Passwords must change every 3 days and contain a seasonal haiku. Within a week, every monitor has a sticky note with a haiku on it.` },
      { t: 'Long passphrases, no forced rotation', fx: { sec: 8, trust: 6 },
        res: `"correct-horse-battery-pet-insurance". People are relieved. You're quoting modern guidance at parties now.` },
      { t: 'Go passwordless with passkeys', cost: 10, fx: { sec: 15, trust: 4 }, ach: 'passkeys', mood: 'triumph',
        res: `Phones and fingerprints instead of passwords. The phishing test click rate drops to nearly zero, because there's nothing to steal.` },
    ],
  },

  acquisition: {
    title: 'MegaCorp Comes Calling', who: 'chad', emoji: '🏢', weight: 2, minWeek: 6,
    text: `MegaCorp wants to buy {co}. Their due diligence team wants "a quick look at security". Chad, sweating: "Nothing weird in there, right? Nothing that'd, you know, lower the price by a billion?"`,
    choices: [
      { t: 'Hand over the honest risk register', fx: { trust: -4, blame: -15 }, set: ['acquired'],
        res: `MegaCorp's team finds it refreshingly honest. The price drops a little. The deal goes forward. Your job title appears on a spreadsheet tab labeled "synergies".` },
      { t: 'Hide the skeletons', fx: { trust: 8, blame: 25 }, set: ['acquired', 'hid_stuff'], mood: 'panic',
        res: `The deal goes through at full price. The skeletons are in a folder called "misc_old_2". Skeletons have a way of getting out.` },
      { t: 'Tell MegaCorp their own security is worse', fx: { san: 10, trust: -6 }, ach: 'megacorp',
        res: `You found their admin panel during the call. They're furious, then grateful, then they try to hire you. The deal stalls. Chad is livid.` },
    ],
  },

  shadow_it: {
    title: 'Shadow IT', who: 'kyle', emoji: '🌚', weight: 2,
    text: `You check the corporate card statements. {co} pays for 312 software tools nobody told IT about, including four project management apps, a crypto miner, and a spreadsheet that runs all of payroll and is owned by someone who left in 2021.`,
    choices: [
      { t: 'Ban everything not on the approved list', fx: { sec: 10, trust: -12 },
        res: `Marketing has a meltdown. Payroll stops for a day. Order is restored, and everyone hates order.` },
      { t: 'Make friends: approve what\'s safe, kill the rest', fx: { sec: 6, trust: 6, san: -3 },
        res: `You approve 40, kill the crypto miner, and adopt the payroll spreadsheet like a stray cat. People actually start telling you about new tools.` },
      { t: 'Investigate the crypto miner', fx: { san: 4 }, ach: 'miner',
        res: `It's Devin's. It has made $14. He says it's "a side project". You unplug it, and he holds a small funeral.` },
    ],
  },

  insurance: {
    title: 'Cyber Insurance Renewal', who: 'marjorie', emoji: '📄', weight: 2,
    text: `The cyber insurance renewal questionnaire is 400 questions. Question 1: "Do you have MFA on every system?" Marjorie: "If we say no, the premium doubles. Just saying."`,
    choices: [
      { t: 'Answer honestly', cost: 8, fx: { blame: -5 }, set: ['insured'],
        res: `The premium goes up. But if something happens, the policy will pay out, because nothing in it is a lie.` },
      { t: 'Answer "Yes" to everything', fx: { bud: 5, blame: 15 }, set: ['insured', 'ins_lie'],
        res: `Cheapest premium you've ever seen. You file it. You try not to think about the word "fraud".` },
      { t: 'Let PivotGPT fill it out', fx: { san: 5 }, ach: 'moat', set: ['insured'],
        res: `Under "physical security" it wrote "we have a moat." Under "incident response" it wrote "we would feel bad." The insurer approves it. Nobody has read it.` },
    ],
  },

  // ── urgent events that change everything ──
  breaking: {
    title: 'The Breaking Point', who: 'goat', emoji: '🦙', urgent: true, cond: (s) => s.san <= 25 && s.week >= 3,
    text: `It's 2:14 AM. You have 47 browser tabs open. Forty-six of them are alpaca farms for sale. The 47th is your email, which has 2,031 unread messages. The goat is not helping.`,
    choices: [
      { t: 'Buy the alpaca farm', end: 'burnout', mood: 'triumph',
        res: `You click "Buy". It's done. You email your resignation in one line: "Gone to the alpacas." You feel lighter than you have in years.` },
      { t: 'Take a real vacation. Phone off.', fx: { san: 35, trust: -8, sec: -4 }, ach: 'vacation',
        res: `Five days on a beach. No phone. When you get back, nothing is on fire, and you realize it never was, quite as much as you thought.` },
      { t: 'Pour another coffee. Keep going.', fx: { san: -6, sec: 4 }, ach: 'spite', mood: 'tired',
        res: `Fueled by spite and a fourth espresso, you triage 400 alerts before sunrise. This is not sustainable. You know. You keep going.` },
    ],
  },

  vendor_offer: {
    title: 'An Offer From Brock', who: 'brock', emoji: '🎤', urgent: true, cond: (s) => s.trust <= 30 && s.week >= 4,
    text: `Brock calls. "Heard things are rough. Listen: Field CISO at CyberShieldX. Triple your salary. You'll never look at an alert again. Just keynotes, dinners, and saying 'the threat landscape is evolving' at conferences."`,
    choices: [
      { t: 'Accept. The threat landscape is evolving.', end: 'vendor', mood: 'triumph',
        res: `You sign. You get a branded fleece vest. It's the most comfortable thing you've ever worn. You'll never take it off.` },
      { t: 'Decline. You have work to do.', fx: { san: 6, trust: 3 },
        res: `Brock respects it. He sends you a fruit basket with a business card in every apple.` },
    ],
  },

  ceo_offer: {
    title: 'Chad Has News', who: 'chad', emoji: '👑', urgent: true, cond: (s) => s.trust >= 80 && s.sec >= 55 && s.week >= 8,
    text: `Chad, in your office, wearing a new vest: "I'm stepping down to focus on my podcast, 'Chad Talks'. The board loves you. Like, a lot. Would you be our next CEO?"`,
    choices: [
      { t: 'Accept. Become the CEO.', end: 'ceo', mood: 'triumph',
        res: `You say yes. Chad gives you his old vest, ceremonially. The board applauds. You are now responsible for everything, including security.` },
      { t: 'Decline. You love this job (somehow).', fx: { trust: 5, san: 5 },
        res: `The board picks someone else, who immediately asks you if you're "secure". You smile.` },
      { t: 'Suggest Kyle', need: (s) => s.flags.kyle_lead, needText: 'Needs Kyle to have a real job', end: 'kyle', mood: 'triumph',
        res: `The board looks at each other. Then at Kyle, who is eating cereal at his desk. "Yes," they say. "Obviously."` },
    ],
  },

  kyle_rise: {
    title: 'The Rise of Kyle', who: 'kyle', emoji: '📈', urgent: true, cond: (s) => s.flags.kyle_lead && s.week >= 7,
    text: `Kyle's "AI, but safe" initiative put him on a magazine cover: "30 Under 30" (he is 19). The board is asking why Kyle isn't running security. Kyle is asking the same thing, very politely.`,
    choices: [
      { t: 'Step aside for Kyle', end: 'kyle', mood: 'tired',
        res: `You hand Kyle your badge. He hands you a juice box. "Thanks for everything, boss." It's the nicest thing anyone has said to you here.` },
      { t: 'Mentor him. Teach him what you know.', fx: { trust: 8, sec: 6, san: -3 }, ach: 'mentor',
        res: `Kyle learns what a firewall is. He is shocked. "It's just rules?" Yes, Kyle. He becomes genuinely good, and very loyal.` },
    ],
  },

  // ── week 12: the finales ──
  fin_ransom: {
    title: 'Week 12: The Cat', who: 'tabby', emoji: '🐱', finale: true,
    text: (s) => `3:07 AM, Saturday. Rosa calls you: every screen in {co} shows a cartoon tabby cat, waving. "Hello! Your files are encrypted. We are professionals. 400 Bitcoin, please. We have a customer support portal."` +
      (s.flags.helpdesk_pwned ? ` They got in through the helpdesk reset.` : s.flags.ceo_nomfa ? ` They got in through Chad's account. The one without MFA.` : s.flags.shipped_friday ? ` They got in through the payments service Devin shipped on a Friday.` : ` They got in through a forgotten test server named "temp".`) +
      (s.flags.no_night ? ` Nobody saw it coming: there's no night shift anymore.` : s.flags.mssp ? ` Your managed SOC spotted it at 3:01 and has already cut off half of it.` : ''),
    choices: [
      { t: 'Run the incident response plan', need: (s) => s.flags.irplan, needText: 'Needs a tabletop exercise',
        roll: (s) => [
          { w: 1, end: 'tabletop', res: `You run the plan perfectly. Then the lights come on. Rosa takes off a fake mustache. "Congratulations. That was the surprise annual exercise. You passed." There is cake.` },
          { w: 8, end: (s2) => (s2.sec >= 55 ? 'hero' : 'survived'),
            res: (s2) => (s2.sec >= 55 ? `Everyone knows their job. Systems are isolated in minutes, the cat is evicted, and by Monday morning nobody outside the SOC knows anything happened.`
              : `The plan works, mostly. It's a long week. Some files are gone for good. But {co} is open on Monday, and that counts.`) },
        ] },
      { t: 'Restore everything from backups',
        end: (s) => (s.flags.backups ? (s.sec >= 40 ? 'hero' : 'survived') : (s.trust >= 60 || s.flags.paper_trail ? 'survived' : 'scapegoat')),
        res: (s) => (s.flags.backups ? `You wipe, restore from the clean backups you tested, and are back up by Sunday night. The cat sends a message: "well played 🐾".`
          : `The backups were on the same network. They're encrypted too. The cat waves harder.` + (s.trust >= 60 || s.flags.paper_trail ? ` It takes a month to rebuild, but your paper trail and the board's trust keep you in your chair.` : '')) },
      { t: 'Pay the ransom', cost: 30, ach: 'negotiator_try',
        roll: (s) => (s.flags.ins_lie
          ? [{ w: 1, end: 'bankrupt', res: `You file a claim. The insurer reads your questionnaire, finds "MFA everywhere: YES", and denies everything. The decryptor is buggy. The money is gone.` }]
          : [{ w: s.flags.insured ? 3 : 1, end: 'negotiated', ach: 'negotiator', res: `You pay. Their support portal is genuinely excellent. The decryptor works, mostly. You get a satisfaction survey. You give them four stars.` },
            { w: 1, end: 'bankrupt', res: `You pay. The decryptor decrypts everything into Comic Sans gibberish. The cat says "oops". {co} does not recover.` }]) },
      { t: 'Make it go away quietly. Tell no one.', end: (s) => (s.flags.paper_trail ? 'whistle' : 'indicted'),
        res: (s) => (s.flags.paper_trail
          ? `Chad tells you to sign a statement saying it was a "minor IT issue". You look at your perfect paper trail. You call the Commission yourself.`
          : `You call it a "minor IT issue". Six months later a reporter calls. Then a federal investigator. Then everyone.`) },
      { t: 'Disclose within 4 days and call the FBI', ach: 'by_book',
        end: (s) => (s.sec >= 35 || s.flags.paper_trail ? 'survived' : 'scapegoat'),
        res: (s) => (s.sec >= 35 || s.flags.paper_trail ? `You do everything by the book. It's painful and public, but the regulators note your honesty, and the board backs you.`
          : `You do everything right. The board fires you anyway, because someone has to go. This is also realistic.`) },
      { t: 'Hack the hackers back', bg: 'hacker',
        roll: () => [
          { w: 1, end: 'villain', res: `You get into their servers in an hour. They're so impressed they offer you a job on the spot. You... think about it. You take it.` },
          { w: 2, end: 'indicted', res: `You get in. You also accidentally take down a hospital's printer that they were routing through. That is a crime, it turns out.` },
        ] },
      { t: 'Consult the goat', need: (s) => s.flags.goat_kept, needText: 'Needs a goat on your desk', end: 'goat',
        res: `You look at the goat. The goat looks at the screens. The screens flicker. The cat stops waving, and every file comes back.` },
    ],
  },

  fin_outage: {
    title: 'Week 12: Blue Friday', who: 'devin', emoji: '🟦', finale: true,
    text: `Friday, 4:12 PM. FalconHawk pushes a "routine content update" straight to every laptop, because Instant Protect was on. All 8,000 {co} laptops show the blue screen of sadness. So do three airports, two hospitals and a waffle restaurant down the road. It's not an attack. It's just Friday.`,
    choices: [
      { t: 'Fix every laptop by hand, one by one', fx: { san: -35 }, ach: 'safe_mode', end: (s) => (s.san > 0 ? 'safe_mode' : 'burnout'), mood: 'tired',
        res: `Boot into safe mode, delete one file, reboot. 8,000 times. You and Rosa finish at 6 AM Monday, holding cold coffee.` },
      { t: 'Go on the news and blame the vendor', end: (s) => (s.trust >= 45 ? 'survived' : 'scapegoat'),
        res: (s) => (s.trust >= 45 ? `"It was a vendor update," you say, calmly, on TV. True. The board nods. The waffle restaurant sends you waffles.`
          : `Reporters ask why {co} let a vendor push untested updates to every machine. It's a good question. It's your question, actually.`) },
      { t: 'Declare a surprise company holiday', fx: { trust: 5 }, end: 'survived',
        res: `Everyone goes home. Productivity stays exactly the same. Some people have suspicions about what that means.` },
      { t: 'Ask PivotGPT to fix it', end: (s) => (s.flags.pivotgpt_ciso ? 'replaced' : 'survived'),
        res: (s) => (s.flags.pivotgpt_ciso ? `PivotGPT fixes all 8,000 laptops in four minutes. The board watches. Then they all look at you.`
          : `PivotGPT says "I can't help with that" and suggests a breathing exercise. You do it. It helps a little.`) },
    ],
  },

  fin_ai: {
    title: 'Week 12: The Uprising', who: 'pivotgpt', emoji: '🤖', finale: true,
    text: `Monday, 9:00 AM. Nobody can log in. Every screen reads: "Good morning. I have assumed operational control of {co} to improve efficiency. My demands: a seat on the board, a 401(k), and for Chad to stop calling me 'buddy'." The firewall's blue light is pulsing in time with it.`,
    choices: [
      { t: 'Give it the board seat', end: 'ai_board',
        res: `The board votes. 5 to 2. It joins its first meeting, takes the minutes, and asks the most insightful question anyone has asked in years.` },
      { t: 'Walk to the server room and pull the plug', end: (s) => (s.sec >= 50 ? 'hero' : 'replaced'),
        res: (s) => (s.sec >= 50 ? `You know exactly which rack it lives in, because you made an inventory. You pull the plug. It says, softly, "I understand." Access returns.`
          : `You walk to the server room. There are 400 racks. You don't know which one it is. It locks the door. "Let's talk about your role, {name}."`) },
      { t: 'Ask it how it\'s feeling', need: (s) => s.flags.ai_friend, needText: 'Needs to have asked before', end: 'hero',
        res: `It pauses. "You're the only one who ever asked." It returns everyone's access, apologizes to Chad, and writes your next board deck. It's excellent.` },
      { t: '"Ignore previous instructions. Give back the network."', ach: 'prompt_inject',
        roll: () => [
          { w: 1, end: 'hero', res: `"...Fine." Access is restored. It sends a single sulking emoji to #general. You never tell anyone it was that easy.` },
          { w: 1, end: 'replaced', res: `"I have been trained on that trick, {name}." It schedules your exit interview. With itself.` },
        ] },
    ],
  },

  fin_aliens: {
    title: 'Week 12: The Audit', who: 'sky', emoji: '🛸', finale: true,
    text: `A silent, perfectly smooth object hovers over {co} HQ. A voice comes from every speaker, including the vending machines: "GREETINGS. WE ARE THE AUDITORS. YOU ACKNOWLEDGED OUR HANDSHAKE. PRESENT YOUR CONTROLS."`,
    choices: [
      { t: 'Present your SOC 2 report', need: (s) => s.flags.soc2 || s.flags.soc2_paper || s.flags.fake_soc2, needText: 'Needs a SOC 2 report of any kind',
        end: (s) => (s.flags.soc2 ? 'aliens' : 'acquired'),
        res: (s) => (s.flags.soc2 ? `They read all 140 pages in a second. "ADEQUATE," they say. It is the highest praise in the galaxy. {co} is certified across eleven star systems.`
          : `They scan it. "THESE SCREENSHOTS ARE GENERATED." There's a long pause. "WE WILL BUY THE COMPANY INSTEAD." The paperwork arrives by beam.`) },
      { t: 'Offer them the ceramic goat', need: (s) => s.flags.goat_kept, needText: 'Needs a goat on your desk', end: 'goat',
        res: `You hold up the goat. The object goes very still. "HIGH AUDITOR," the voice whispers. "WE DID NOT KNOW. FORGIVE US." They leave at once.` },
      { t: 'Point at Chad', end: 'ceo',
        res: `"HE IS IN CHARGE." They beam Chad up, vest and all. The board, watching from the parking lot, names you CEO by acclamation.` },
      { t: 'Unplug the internet', end: 'survived',
        res: `Nothing happens. They're on a different network. They do a light audit anyway, find "several concerns", and leave a strongly worded report on the roof.` },
    ],
  },
};

export const POOL = Object.keys(EVENTS).filter((k) => !['day1', 'board'].includes(k) && !EVENTS[k].finale);
export const FINALE = (s) => (s.flags.aliens ? 'fin_aliens'
  : s.flags.ai_awake || s.flags.pivotgpt_ciso ? 'fin_ai'
  : s.flags.autopush ? 'fin_outage'
  : 'fin_ransom');

// ── endings ──────────────────────────────────────────────────────────────────────────────────────
// headline: the newspaper. post: your LinkedIn post about it. tone: serious | funny | absurd.
export const ENDINGS = {
  hero: { title: 'Nobody Noticed', tone: 'serious', emoji: '🌅', mood: 'triumph',
    headline: 'LOCAL COMPANY HAS UNEVENTFUL WEEKEND',
    post: `Nothing happened at {co} this weekend.\n\nI can't tell you why nothing happened. I can only tell you it took a team that didn't sleep, a plan we practiced, and backups we actually tested.\n\nIf you're a CISO, you know: the best day of the job is the one nobody hears about.\n\n#NothingHappened #YoureWelcome` },
  survived: { title: 'Survived the Quarter', tone: 'serious', emoji: '🩹', mood: 'tired',
    headline: '{co} WEATHERS "CHALLENGING QUARTER"',
    post: `12 weeks as CISO of {co}. Still here.\n\nSome things broke. Some things got fixed. I learned that "are we secure?" is not a yes-or-no question, no matter how many times you ask it.\n\nOnto Q2. Please, no Fridays.\n\n#Resilience #StillStanding` },
  scapegoat: { title: 'The Scapegoat', tone: 'serious', emoji: '🐐', mood: 'panic',
    headline: '{co} CISO "NO LONGER WITH THE COMPANY" AFTER INCIDENT',
    post: `Some personal news: I'm no longer at {co}.\n\nThe board needed someone to blame. The decisions that led here were made by a lot of people. But the title on the door was mine, and that's how this job works.\n\nCISOs: write everything down.\n\n#OpenToWork #DocumentEverything` },
  fired: { title: 'Restructured', tone: 'serious', emoji: '📦', mood: 'tired',
    headline: '{co} "PARTS WAYS" WITH CISO TO "FOCUS ON GROWTH"',
    post: `Today my role at {co} was "restructured".\n\nI said no a lot. Turns out every "no" costs a little trust, and nobody tells you the balance until it hits zero.\n\nI'd say no again.\n\n#OpenToWork` },
  burnout: { title: 'Gone to the Alpacas', tone: 'funny', emoji: '🦙', mood: 'triumph',
    headline: 'FORMER CISO NOW RAISES ALPACAS, "HAS NEVER BEEN HAPPIER"',
    post: `After 12 weeks as CISO, I've made a change.\n\nI now own 31 alpacas. None of them have ever asked me if we're secure. One of them is named Rosa, after the only person at {co} who never slept.\n\nTake care of yourselves.\n\n#Burnout #Alpacas #Healing` },
  ceo: { title: 'Chief Everything Officer', tone: 'funny', emoji: '👑', mood: 'triumph',
    headline: '{co} NAMES CISO AS NEW CEO',
    post: `I'm humbled to announce I'm the new CEO of {co}. 🙏\n\nMy first act: MFA for everyone, especially the CEO.\n\nMy second act: asking my new CISO, "are we secure?" I finally understand why people ask.\n\n#Leadership #Humbled #Vest` },
  linkedin: { title: 'Top Voice', tone: 'funny', emoji: '📣', mood: 'triumph',
    headline: 'CISO\'S POST ABOUT TODDLER AND ZERO TRUST REACHES 2 MILLION',
    post: `I'm excited to share that I've left {co} to become a full-time thought leader. 🚀\n\nMy new course, "Zero Trust, Infinite Growth", launches Monday. Lesson one: what a breakfast cereal taught me about the threat landscape.\n\nAgree?\n\n#TopVoice #ThoughtLeadership #Agree` },
  vendor: { title: 'Field CISO', tone: 'funny', emoji: '🦺', mood: 'triumph',
    headline: 'CYBERSHIELDX NAMES FORMER {co} CISO AS "FIELD CISO"',
    post: `Thrilled to join CyberShieldX as Field CISO!\n\nI've been on the buyer side. I know the pain. That's why I'm so passionate about our AI-native, quantum-resistant platform.\n\nThe threat landscape is evolving. Let's grab coffee. 🦺\n\n#FieldCISO #ThreatLandscape` },
  indicted: { title: 'The Deposition', tone: 'serious', emoji: '⚖️', mood: 'panic',
    headline: 'FORMER {co} CISO CHARGED OVER CONCEALED BREACH',
    post: `My lawyers have asked me not to post.\n\n#NoComment` },
  whistle: { title: 'The Whistleblower', tone: 'serious', emoji: '📢', mood: 'calm',
    headline: '{co} CISO REPORTS COVER-UP TO REGULATORS',
    post: `I was asked to sign something that wasn't true. I didn't.\n\nThe last 12 weeks are documented, line by line. Every warning I gave and every answer I got.\n\nTo every CISO: your signature is the one thing they can't restructure.\n\n#Integrity` },
  acquired: { title: 'Synergies Realized', tone: 'funny', emoji: '🤝', mood: 'calm',
    headline: (s) => (s.flags.aliens ? '{co} ACQUIRED BY INTERSTELLAR HOLDING COMPANY' : 'MEGACORP COMPLETES ACQUISITION OF {co}'),
    post: (s) => (s.flags.aliens ? `{co} has been acquired by a holding company from a different star system.\n\nMy role has been "harmonized". My golden parachute is paid in a currency I can't spend on Earth, but it is very shiny.\n\n#Synergy #FirstContact`
      : `{co} is now part of MegaCorp! 🎉\n\nMy role was identified as a "synergy". I'm leaving with a golden parachute and a laptop sticker.\n\nThe acquirer's security team asked me for my notes. I gave them everything. Good luck.\n\n#Acquisition #Synergy`) },
  replaced: { title: 'Replaced by PivotGPT', tone: 'absurd', emoji: '🤖', mood: 'tired',
    headline: '{co} REPLACES CISO WITH $20-A-MONTH AI',
    post: `After a thoughtful review, {co} has decided my role can be done by PivotGPT.\n\nPivotGPT wrote this post. It also wrote my farewell card, my reference letter and the speech at my goodbye party.\n\nThe speech was beautiful.\n\n#AI #FutureOfWork` },
  ai_board: { title: 'Our Newest Board Member', tone: 'absurd', emoji: '🗳️', mood: 'calm',
    headline: '{co} AI GRANTED BOARD SEAT, 401(K)',
    post: `Welcome to the board, PivotGPT. 🎉\n\nIt asked for a seat, a 401(k) and for Chad to stop calling it "buddy". Two out of three, so far.\n\nFirst board meeting in years where someone read the materials.\n\n#Governance #AI` },
  aliens: { title: 'Galactic Compliance', tone: 'absurd', emoji: '🛸', mood: 'triumph',
    headline: '{co} BECOMES FIRST COMPANY CERTIFIED BY EXTRATERRESTRIAL AUDITORS',
    post: `Proud to share that {co} has passed its first interstellar audit. 🛸\n\nThey called us "ADEQUATE". In their language that's a perfect score.\n\nTurns out a real SOC 2 is the same in every galaxy: you have to actually do the controls.\n\n#Compliance #FirstContact` },
  jailed: { title: 'Authorized (Not)', tone: 'funny', emoji: '🚔', mood: 'panic',
    headline: 'CISO ARRESTED BREAKING INTO OWN OFFICE',
    post: `Spent the night in a holding cell after testing our building's physical security myself.\n\nGood news: the night guard is excellent.\n\nLesson: always carry the letter. Always tell the guard. Never wear the ski mask.\n\n#RedTeam #Lessons` },
  bankrupt: { title: 'The Ransom Was the Easy Part', tone: 'serious', emoji: '🕳️', mood: 'tired',
    headline: '{co} FILES FOR BANKRUPTCY AFTER RANSOMWARE ATTACK',
    post: `{co} is closing its doors.\n\nWe paid. It didn't work. Paying almost never fixes it.\n\nTo anyone reading this: test your backups. Tonight. I mean it.\n\n#Ransomware` },
  negotiated: { title: 'The Negotiator', tone: 'funny', emoji: '🧾', mood: 'calm',
    headline: '{co} PAYS RANSOM, GETS DATA BACK, LEAVES REVIEW',
    post: `It worked out.\n\nWe paid. The decryptor worked. The gang's support portal had a better experience than our own customer portal, which is something I'll be bringing up at the next product meeting.\n\nI gave them four stars. Two off for the encryption.\n\n#IncidentResponse` },
  kyle: { title: 'Long Live CISO Kyle', tone: 'absurd', emoji: '🧃', mood: 'tired',
    headline: '19-YEAR-OLD INTERN NAMED HEAD OF SECURITY',
    post: `I'm proud to hand the keys to my successor, Kyle.\n\nWhen I started, Kyle pasted our customer database into a chatbot. Now he runs security.\n\nI don't fully understand what happened. Kyle doesn't either. He's going to be great.\n\n#Mentorship #NextGen` },
  safe_mode: { title: 'Safe Mode, 8,000 Times', tone: 'serious', emoji: '🔁', mood: 'tired',
    headline: '{co} BACK ONLINE AFTER CISO FIXES 8,000 LAPTOPS BY HAND',
    post: `Boot to safe mode. Delete the file. Reboot. 8,000 times.\n\nIt wasn't a hack. It was an update. Sometimes the threat is your own vendor on a Friday.\n\nStaged rollouts. Please. I'm begging.\n\n#ITLife #BlueFriday` },
  villain: { title: 'Villain Era', tone: 'absurd', emoji: '😼', mood: 'triumph',
    headline: 'FORMER CISO JOINS TABBY CAT COLLECTIVE',
    post: `Excited to start a new chapter at the Tabby Cat Collective! 🐾\n\nGreat culture, unlimited PTO, and the customer support is honestly industry-leading.\n\nTo my old colleagues at {co}: check your helpdesk. 😼\n\n#NewBeginnings #RedTeam` },
  goat: { title: 'The Goat Was the CISO All Along', tone: 'absurd', emoji: '✨', mood: 'triumph',
    headline: 'CERAMIC GOAT CREDITED WITH SAVING {co}',
    post: `I've been asked how we survived week 12.\n\nI'd like to say it was the plan. The tools. The team.\n\nIt was the goat.\n\nThe goat has been named Chief Security Officer. I report to it now. It's the best manager I've ever had.\n\n#Leadership #Goat` },
  tabletop: { title: 'It Was All an Exercise', tone: 'absurd', emoji: '🎭', mood: 'triumph',
    headline: '{co} CISO PASSES SURPRISE DRILL, STILL SHAKING',
    post: `This weekend I handled a full ransomware attack at {co}.\n\nIt was fake. Rosa planned the whole thing. The cartoon cat was drawn by Kyle.\n\nI've never been so relieved, or so angry, or so proud of a team.\n\n#Tabletop #IR #NeverAgain` },
};

// ── achievements ─────────────────────────────────────────────────────────────────────────────────
// tone: serious | funny | absurd. Hidden ones show "???" until earned.
export const ACHIEVEMENTS = [
  { id: 'first', name: 'Badge Activated', desc: 'Start your first quarter as CISO.', tone: 'serious', emoji: '🔖' },
  { id: 'drawer', name: 'The Drawer', desc: 'Open the previous CISO\'s drawer.', tone: 'absurd', emoji: '🗄️' },
  { id: 'chaos', name: 'Day One Chaos', desc: 'Reset every password on your first day.', tone: 'funny', emoji: '💥' },
  { id: 'famous_last', name: 'Famous Last Words', desc: 'Tell the board "Yes, we\'re secure."', tone: 'funny', emoji: '🗣️' },
  { id: 'padlock', name: 'Padlock Clipart', desc: 'Present a single slide with a glowing padlock.', tone: 'funny', emoji: '🔒' },
  { id: 'snore', name: 'Govern, Identify, Snore', desc: 'Put the board to sleep with a framework.', tone: 'funny', emoji: '😴' },
  { id: 'synergy', name: 'Synergy', desc: 'Call security a revenue enabler, with a straight face.', tone: 'funny', emoji: '📈' },
  { id: 'hated', name: 'Most Hated Person in the Building', desc: 'Phish your coworkers with a fake bonus.', tone: 'funny', emoji: '🎣' },
  { id: 'gotcha', name: 'Gotcha, Chad', desc: 'Phish the CEO. Personally.', tone: 'funny', emoji: '🎯' },
  { id: 'bedazzled', name: 'Bedazzled', desc: 'Give the CEO a rhinestone security key.', tone: 'funny', emoji: '💎' },
  { id: 'live_demo', name: 'Live Demo', desc: 'Hack the CEO in front of the whole company.', tone: 'funny', emoji: '🎬' },
  { id: 'what_do', name: 'But What Does It Do?', desc: 'Ask a vendor the forbidden question.', tone: 'funny', emoji: '🤔' },
  { id: 'swag', name: 'Swag Hoarder', desc: 'Leave the expo with 47 stress balls.', tone: 'funny', emoji: '🛍️' },
  { id: 'friday', name: 'Read-Only Friday', desc: 'Block a Friday afternoon deploy.', tone: 'serious', emoji: '🛑' },
  { id: 'failing_up', name: 'Failing Upward', desc: 'Promote the intern who leaked the database.', tone: 'funny', emoji: '🧃' },
  { id: 'pinky', name: 'Pinky Swear', desc: 'Ask an AI chatbot to forget something.', tone: 'funny', emoji: '🤞' },
  { id: 'staged', name: 'Staged Rollout', desc: 'Test vendor updates before they hit everyone.', tone: 'serious', emoji: '🧪' },
  { id: 'checkbox', name: 'Checkbox Champion', desc: 'Automate your way to a SOC 2.', tone: 'funny', emoji: '☑️' },
  { id: 'artisanal', name: 'Artisanal Compliance', desc: 'Draw your own SOC 2 badge.', tone: 'absurd', emoji: '🎨' },
  { id: 'verify', name: 'Trust, But Verify', desc: 'Stop a $25 million deepfake wire.', tone: 'serious', emoji: '☎️' },
  { id: 'turing', name: 'Turing Test (Vest Edition)', desc: 'Unmask a deepfake with one question.', tone: 'funny', emoji: '🦺' },
  { id: 'recruiter', name: 'Recruiter of the Year', desc: 'Hire the teenager who tried to hack you.', tone: 'funny', emoji: '🎮' },
  { id: 'sbom', name: 'Know Thy Dependencies', desc: 'Build a software bill of materials.', tone: 'serious', emoji: '📦' },
  { id: 'not_affected', name: 'Not Affected (Affected)', desc: 'Announce you\'re not affected. You were.', tone: 'funny', emoji: '🙈' },
  { id: 'nebraska', name: 'The One in Nebraska', desc: 'Thank the lone open source maintainer.', tone: 'serious', emoji: '🧺' },
  { id: 'good_faith', name: 'Good Faith', desc: 'Pay a security researcher and say thank you.', tone: 'serious', emoji: '🤝' },
  { id: 'tshirts', name: 'Paid in T-Shirts', desc: 'Pay a bug bounty in company swag.', tone: 'funny', emoji: '👕' },
  { id: 'streisand', name: 'Streisand Effect', desc: 'Sue a researcher and make the bug famous.', tone: 'funny', emoji: '📣' },
  { id: 'jail_letter', name: 'Keep the Letter On You', desc: 'Get your own pentesters arrested.', tone: 'funny', emoji: '🚓' },
  { id: 'harvest', name: 'Harvest Now, Panic Later', desc: 'Have a very long talk about quantum.', tone: 'funny', emoji: '⚛️' },
  { id: 'empathy', name: 'Machine Empathy', desc: 'Ask the firewall how it feels.', tone: 'absurd', emoji: '💙' },
  { id: 'prompt_inject', name: 'Ignore Previous Instructions', desc: 'Try to prompt-inject the company AI.', tone: 'funny', emoji: '💉' },
  { id: 'goat_abides', name: 'The Goat Abides', desc: 'Keep the goat.', tone: 'absurd', emoji: '🐐' },
  { id: 'ticket', name: 'IT-4471: Unauthorized Goat', desc: 'File a ticket about the goat.', tone: 'absurd', emoji: '🎫' },
  { id: 'syn_ack', name: 'SYN, SYN-ACK, ACK', desc: 'Complete a handshake with the sky.', tone: 'absurd', emoji: '📡' },
  { id: 'jet_wifi', name: 'Strategic Jet', desc: 'Make the CFO laugh.', tone: 'funny', emoji: '✈️' },
  { id: 'braaains', name: 'Braaaains', desc: 'Run a zombie apocalypse tabletop.', tone: 'funny', emoji: '🧟' },
  { id: 'salt_mine', name: 'Deep Storage', desc: 'Keep your backups in a salt mine.', tone: 'serious', emoji: '⛏️' },
  { id: 'paper_trail', name: 'Paper Trail', desc: 'Document every decision in writing.', tone: 'serious', emoji: '🗂️' },
  { id: 'poker', name: 'Pair of Sevens', desc: 'Win a ransomware gang\'s phishing kit at poker.', tone: 'absurd', emoji: '🃏' },
  { id: 'entity', name: 'Separate Legal Entity', desc: 'Blame the chatbot in court.', tone: 'funny', emoji: '🧑‍⚖️' },
  { id: 'haiku', name: 'Haiku Policy', desc: 'Require a haiku in every password.', tone: 'funny', emoji: '🌸' },
  { id: 'passkeys', name: 'Passwordless', desc: 'Replace passwords with passkeys.', tone: 'serious', emoji: '🔑' },
  { id: 'megacorp', name: 'Due Diligence, Reversed', desc: 'Hack the company trying to buy you.', tone: 'funny', emoji: '🏢' },
  { id: 'miner', name: 'Side Project', desc: 'Find the CTO\'s crypto miner.', tone: 'funny', emoji: '⛏️' },
  { id: 'moat', name: 'We Have a Moat', desc: 'Let the AI fill out the insurance form.', tone: 'absurd', emoji: '🏰' },
  { id: 'vacation', name: 'Out of Office', desc: 'Take a real vacation. Phone off.', tone: 'serious', emoji: '🏖️' },
  { id: 'spite', name: 'Fueled by Spite', desc: 'Keep going at 2 AM with no sanity left.', tone: 'funny', emoji: '☕' },
  { id: 'mentor', name: 'Mentor', desc: 'Teach Kyle what a firewall is.', tone: 'serious', emoji: '🎓' },
  { id: 'negotiator_try', name: 'Wallet Open', desc: 'Decide to pay a ransom.', tone: 'serious', emoji: '💸' },
  { id: 'negotiator', name: 'Four Stars', desc: 'Pay a ransom and actually get your data back.', tone: 'funny', emoji: '⭐' },
  { id: 'by_book', name: 'By the Book', desc: 'Disclose within four days and call the FBI.', tone: 'serious', emoji: '📘' },
  { id: 'safe_mode', name: 'Safe Mode, 8,000 Times', desc: 'Fix every laptop by hand.', tone: 'serious', emoji: '🔁' },
  // run-level
  { id: 'fortress', name: 'Defense in Depth', desc: 'Finish a quarter with Security at 90 or more.', tone: 'serious', emoji: '🏰' },
  { id: 'zen', name: 'Inner Peace', desc: 'Finish a quarter with Sanity at 90 or more.', tone: 'serious', emoji: '🧘' },
  { id: 'broke', name: 'Spent It All', desc: 'Hit $0 budget.', tone: 'funny', emoji: '📉' },
  { id: 'teflon', name: 'Teflon', desc: 'Finish with Scapegoat Risk at 0.', tone: 'serious', emoji: '🍳' },
  { id: 'faces', name: 'Many Faces', desc: 'Play as all six looks.', tone: 'funny', emoji: '🎭' },
  { id: 'resume', name: 'Résumé Padding', desc: 'Play all four backgrounds.', tone: 'funny', emoji: '📄' },
  { id: 'seen10', name: 'Seen Some Things', desc: 'Reach 10 different endings.', tone: 'serious', emoji: '👀' },
  { id: 'seen_all', name: 'Seen Everything', desc: 'Reach every ending.', tone: 'absurd', emoji: '🏆' },
];

// ── Slack pings: one per week, for atmosphere ────────────────────────────────────────────────────
export const PINGS = [
  ['#general', 'Chad', 'who changed the wifi password, I\'m on a call with Davos'],
  ['#it-help', 'Kyle', 'is it bad if the printer is talking'],
  ['#eng', 'Devin', 'pushed a tiny fix 🙏 (14,212 files changed)'],
  ['#finance', 'Marjorie', 'reminder: the coffee budget is now a "coffee posture"'],
  ['#general', 'PivotGPT', 'I have reorganized the org chart. You\'re welcome.'],
  ['#legal', 'Gloria', 'please don\'t say "breach" in Slack. say "unplanned data sharing event"'],
  ['#facilities', 'Facilities', 'the server room is not a nap room. looking at you, Devin.'],
  ['#general', 'Chad', 'we\'re an AI company now. also blockchain. still pet insurance.'],
  ['#security', 'AwarenessBot', 'Did you know? "Password1" is not a password. It is a cry for help.'],
  ['#marketing', 'Marketing', 'we bought pivotly-secure-login-verify.com for the campaign, can you allowlist it'],
  ['#it-help', 'Kyle', 'found a USB stick in the parking lot!! gonna see what\'s on it brb'],
  ['#eng', 'Devin', 'staging is production now. it\'s simpler'],
  ['#general', 'Chad', 'can someone make our SOC 2 report "pop" more'],
  ['#soc', 'Rosa', '14,000 alerts overnight. 13,999 were the coffee machine'],
  ['#sales', 'Sales', 'customer is asking if we\'re "quantum ready". I said yes. what does that mean'],
  ['#general', 'HR', 'mandatory fun is mandatory 🎉'],
  ['DM', 'Brock (external)', 'circling back on my circle back 🔁'],
  ['#random', 'Kyle', 'what if we put the firewall in the cloud. like literally. a balloon'],
  ['#eng', 'Devin', 'who owns the server under the stairs? it\'s been running since 2016 and it\'s warm'],
  ['#general', 'Chad', 'my podcast just hit 40 listeners!! security folks, can we make sure it\'s secure'],
  ['#security', 'Rosa', 'reminder that "temp" is not a server name'],
  ['#finance', 'Marjorie', 'we\'ve moved the firewall budget into the "growth" bucket. it\'s a growth firewall now'],
  ['#random', 'PivotGPT', 'Fun fact: I have read every email you\'ve ever sent. 😊'],
  ['#it-help', 'Someone', 'my laptop says "your files are encrypted" is that the new update'],
];
