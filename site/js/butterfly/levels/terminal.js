// levels/terminal.js: Level 2, "Terminal B". An airport concourse on the busiest travel day of the year.
// New here: a watch. Verbs with `times` happen at the hour you pick, and many of them only last a few
// minutes (`pulse`), so the same nudge hits whoever is around at that hour:
//   6:00 the Honolulu flight · 9:00 Ambassador Thorne and Commander Sato · 12:00 Vela · 15:00 June.
// Data only (see levels/block.js for the rule fields).
import { t } from '../engine.js';
import * as world from './terminal-world.js';
import beats from './terminal-beats.js';

const T4 = ['6:00', '9:00', '12:00', '15:00'];

const objects = [
  { id: 'board', name: 'Departures board', sub: 'The maintenance panel is hanging open', icon: 'board', x: 17, y: 22, verbs: [
    { id: 'swap', label: 'Swap the next departure\'s gate', hint: 'Whoever flies next goes the wrong way', times: T4, pulse: 10, adds: ['gate_swap'], text: 'You swap the gate numbers for the next departure on the big board.' },
  ] },
  { id: 'pa', name: 'Gate B7 microphone', sub: 'Wendell stepped away from the desk', icon: 'mic', x: 73, y: 52, verbs: [
    { id: 'upgrades', label: 'Announce free upgrades at the next gate', hint: 'Watch them run', times: T4, pulse: 10, adds: ['upgrade_call'], text: '"Attention passengers: free first-class upgrades at the next departing gate!"' },
    { id: 'karaoke', label: 'Announce a retirement karaoke for Wendell, 7 p.m.', hint: 'Gate B7, everyone welcome', adds: ['karaoke_on'], text: '"Tonight at seven, Gate B7: karaoke for Wendell\'s retirement! Everyone welcome!"' },
  ] },
  { id: 'kiosk', name: 'Coffee kiosk', sub: 'Terminal B runs on this', icon: 'coffee', x: 27.5, y: 60, verbs: [
    { id: 'decaf', label: 'Swap the regular beans for decaf', hint: 'Nobody will notice', adds: ['decaf'], text: 'You swap every bag of regular beans at the kiosk for decaf.' },
    { id: 'espresso', label: 'Buy forty espressos for the baggage crew', hint: 'Turbo mode', times: T4, pulse: 10, adds: ['crew_wired'], text: 'You carry forty espressos down to the baggage crew.' },
  ] },
  { id: 'belt', name: 'Baggage belt hatch', sub: 'Bags for the next flight roll past', icon: 'luggage', x: 61.7, y: 66, verbs: [
    { id: 'tags', label: 'Swap two bag tags', hint: 'Only works while bags are loading', times: T4, pulse: 10, requires: ['belt_loading'], adds: ['tags_swapped'], text: 'You reach through the hatch and swap the tags on two suitcases.', fizzle: 'The belt is empty. No bags to swap right now.' },
    { id: 'jam', label: 'Jam the belt with your umbrella', hint: 'Delays the next flight an hour', times: T4, pulse: 10, adds: ['belt_jammed'], text: 'You jam your umbrella into the belt. It grinds to a halt.' },
  ] },
  { id: 'biscuit', name: 'Biscuit', sub: 'The customs beagle. Very good nose.', icon: 'beagle', x: 30.5, y: 88, verbs: [
    { id: 'cheese', label: 'Let him sniff your carry-on', hint: 'It is full of smuggled cheese', adds: ['cheese_bag'], text: 'You let Biscuit sniff your carry-on. It contains two pounds of smuggled cheese.' },
    { id: 'salami', label: 'Slip him your salami sandwich', hint: 'He looks hungry', adds: ['biscuit_fed'], text: 'You slip Biscuit your entire salami sandwich when his handler isn\'t looking.' },
  ] },
  { id: 'walkway', name: 'Moving walkway', sub: 'The reverse switch is right there', icon: 'walkway', x: 52, y: 97, verbs: [
    { id: 'reverse', label: 'Flip it into reverse', hint: 'Whoever is on it goes backward', times: T4, pulse: 10, adds: ['walkway_reversed'], text: 'You flip the moving walkway into reverse.' },
  ] },
  { id: 'gerald', name: 'Gerald', sub: 'A pigeon who lives in the rafters', icon: 'pigeon', x: 46, y: 8, verbs: [
    { id: 'crumbs', label: 'Lay a crumb trail to Gate B5', hint: 'Lead him somewhere', adds: ['gerald_b5'], removes: ['gerald_rafters'], text: 'You lay a trail of muffin crumbs from the rafters to Gate B5. Gerald follows it.' },
    { id: 'shoo', label: 'Shoo him into the duty-free shop', hint: 'Shoo!', adds: ['gerald_dutyfree'], removes: ['gerald_rafters'], text: 'You flap your jacket at Gerald until he flutters into the duty-free shop.' },
  ] },
  { id: 'dutyfree', name: 'Duty-free perfume cart', sub: 'Forty testers', icon: 'perfume', x: 41.2, y: 66, verbs: [
    { id: 'spray', label: 'Spray every tester', hint: 'The cloud lasts a couple of hours', times: T4, adds: ['perfume_cloud'], text: 'You spray all forty perfume testers. A shimmering cloud fills the concourse.' },
  ] },
  { id: 'thermostat', name: 'Thermostat', sub: 'On a pillar, unlocked', icon: 'thermo', x: 55.1, y: 55, verbs: [
    { id: 'heat', label: 'Crank Terminal B to 88°F', hint: 'Maintenance takes two hours to notice', times: T4, adds: ['terminal_hot'], text: 'You crank the thermostat to 88°F.' },
  ] },
  { id: 'lounge', name: 'VIP lounge', sub: 'Ambassador Thorne arrives at 8:30', icon: 'briefcase', x: 9, y: 62, verbs: [
    { id: 'hide', label: 'Hide her briefcase under a chair', hint: 'When she steps away', adds: ['case_hidden'], text: 'You wait for Ambassador Thorne to step away, then slide her briefcase under a lounge chair.' },
    { id: 'brie', label: 'Recommend the brie omelette', hint: 'It is famous', adds: ['thorne_brie'], text: 'You tell the ambassador the lounge\'s brie omelette is life-changing. She orders one.' },
  ] },
  { id: 'kask', name: 'Gate B3 seat', sub: 'Ambassador Kask connects here at 1:00', icon: 'memo', x: 75.6, y: 86, verbs: [
    { id: 'note', label: 'Leave a kind note signed "Thorne"', hint: 'A little diplomacy', adds: ['kind_note'], text: 'You leave a note on the seat: "Whatever happens tomorrow, I respect you. Thorne."' },
  ] },
  { id: 'charging', name: 'Charging station', sub: 'Thirty phones plugged in', icon: 'plug', x: 87.2, y: 62, verbs: [
    { id: 'unplug', label: 'Unplug the whole thing', hint: 'Every phone in Terminal B dies by noon', adds: ['phones_dead'], text: 'You pull the plug on the charging station. By noon every phone in Terminal B is dead.' },
  ] },
  { id: 'wendell', name: 'Wendell', sub: 'Gate agent. Last day after 40 years.', icon: 'agent', x: 77, y: 58, verbs: [
    { id: 'dream', label: 'Ask what he\'d do if he weren\'t a gate agent', hint: 'He has a secret', adds: ['wendell_dream'], text: 'You ask Wendell what he would have done instead. "Sing," he says. "Lounge singer. Never had the nerve."' },
  ] },
  { id: 'june', name: 'June\'s seat at B9', sub: 'June, 8, flying alone at 3:30. Arrives at noon.', icon: 'girl', x: 93.2, y: 83, verbs: [
    { id: 'trick', label: 'Teach her a card trick', hint: 'Pick a card, any card', adds: ['june_trick'], text: 'At noon you teach June a card trick. She practices it forty times.' },
    { id: 'space', label: 'Lend her your phone\'s Mars game', hint: 'She loves space', adds: ['june_space'], text: 'At noon you lend June your Mars game. She is instantly obsessed with space.' },
  ] },
  { id: 'vela', name: 'Gate B12 corner seat', sub: 'A woman in a hoodie arrives at noon', icon: 'hoodie', x: 11, y: 85, verbs: [
    { id: 'autograph', label: 'Loudly ask her for an autograph', hint: '"Aren\'t you Vela?!"', adds: ['asked_autograph'], text: 'At noon, you recognize the hooded woman and loudly ask for her autograph.' },
    { id: 'uke', label: 'Leave your ukulele on the seat beside her', hint: 'You won\'t need it', adds: ['vela_uke'], text: 'At noon you "forget" your ukulele on the seat next to the woman in the hoodie.' },
  ] },
];

// Hour windows: which flight the 6/9/12/15 o'clock nudges hit, and when bags are on the belt.
const windows = [
  ['f1', '6:00', '6:59'], ['f2', '9:00', '9:59'], ['f4', '12:00', '12:59'], ['f5', '15:00', '15:59'],
].flatMap(([k, a, b]) => [
  { id: `slot_${k}_on`, at: t(a), adds: [`slot_${k}`], silent: true },
  { id: `slot_${k}_off`, at: t(b), removes: [`slot_${k}`], silent: true },
]);
const belt = [['6:00', '6:45'], ['9:00', '9:45'], ['12:00', '13:00'], ['15:00', '15:20']].flatMap(([a, b], i) => [
  { id: `belt_on_${i}`, at: t(a), adds: ['belt_loading'], silent: true },
  { id: `belt_off_${i}`, at: t(b), removes: ['belt_loading'], silent: true },
]);

const rules = [
  ...windows, ...belt,

  // ── 6:00 · the Honolulu flight and Wendell ───────────────────
  { id: 'okafor', at: t('6:00'), icon: 'pilot', world: true, adds: ['okafor_up'], text: 'Captain Okafor of the 7:00 to Honolulu grabs a coffee and heads for Gate B7.' },
  { id: 'swap_f1', all: ['gate_swap', 'slot_f1'], adds: ['f1_late'], icon: 'board', text: 'Captain Okafor follows the board to the wrong gate. Honolulu will leave forty minutes late.' },
  { id: 'up_f1', all: ['upgrade_call', 'slot_f1'], adds: ['f1_late', 'wendell_swamped'], icon: 'people', text: 'Two hundred people rush Gate B7 for free first class. Wendell has to sort them out one by one.' },
  { id: 'jam_f1', all: ['belt_jammed', 'slot_f1'], adds: ['f1_late'], icon: 'luggage', text: 'With the belt jammed, Honolulu\'s bags pile up. The flight will be late.' },
  { id: 'rev_f1', all: ['walkway_reversed', 'slot_f1'], adds: ['f1_late'], icon: 'pilot', text: 'Captain Okafor, on the walkway with her coffee, gets carried all the way back to security.' },
  { id: 'heat_f1', all: ['terminal_hot', 'slot_f1'], adds: ['f1_late'], delay: 5, icon: 'thermo', text: 'The ground crew wilts in the heat. Honolulu is going to be late.' },
  { id: 'espresso_f1', all: ['crew_wired', 'slot_f1'], none: ['f1_late'], adds: ['f1_early'], icon: 'coffee', text: 'The wired crew loads Honolulu in nine minutes flat.' },
  { id: 'f1_early_go', all: ['f1_early'], at: t('6:45'), icon: 'plane', ending: 'honolulu_early', text: 'Honolulu pushes back fifteen minutes early, leaving thirty suitcases on the cart.' },
  { id: 'f1_late_go', all: ['f1_late'], at: t('7:40'), adds: ['wendell_loose'], icon: 'agent', text: 'Honolulu finally leaves at 7:40: Wendell\'s first late departure in forty years. Something in him lets go. He laughs out loud.' },
  { id: 'tags_f1', all: ['tags_swapped', 'slot_f1'], adds: ['bags_mixed'], icon: 'luggage', text: 'Thirty Honolulu suitcases are now tagged for Geneva, and thirty Geneva bags for Honolulu.' },
  { id: 'bags_mixed', all: ['bags_mixed'], at: t('18:00'), icon: 'luggage', ending: 'bags_mixed', text: 'A planeload of beachwear arrives in Geneva. In Honolulu, thirty people unpack wool suits.' },

  // ── 9:00 · Ambassador Thorne ─────────────────────────────────
  { id: 'thorne', at: t('8:30'), adds: ['thorne_lounge'], icon: 'diplomat', world: true, text: 'Ambassador Thorne of Valdora settles into the lounge with her briefcase. Tomorrow she signs a peace treaty with Ostrel in Geneva.' },
  { id: 'swap_f2', all: ['gate_swap', 'slot_f2', 'thorne_lounge'], adds: ['thorne_lost'], icon: 'board', text: 'Ambassador Thorne checks the board and sets off for the wrong gate, at the far end of the concourse.' },
  { id: 'up_f2', all: ['upgrade_call', 'slot_f2', 'thorne_lounge'], adds: ['thorne_flying'], removes: ['thorne_lounge'], icon: 'diplomat', text: 'As the crowd mobs the Geneva gate, Thorne, a seasoned diplomat, simply walks to the front and boards first.' },
  { id: 'espresso_f2', all: ['crew_wired', 'slot_f2'], adds: ['f2_early'], icon: 'coffee', text: 'The wired crew has the Geneva flight loaded by 9:25. The captain decides to go early.' },
  { id: 'jam_f2', all: ['belt_jammed', 'slot_f2'], adds: ['f2_late'], icon: 'luggage', text: 'With the belt jammed, the Geneva flight is pushed to 11:00.' },
  { id: 'brie', all: ['thorne_brie', 'thorne_lounge'], none: ['cheese_mad'], delay: 15, icon: 'cheese', ending: 'omelette', text: 'Thorne loves the brie omelette. She leaves the lounge a glowing five-star review.' },
  { id: 'brie_chase', all: ['thorne_brie', 'thorne_lounge', 'cheese_mad'], delay: 10, adds: ['thorne_chasing'], icon: 'beagle', text: 'Biscuit smells brie. He bursts into the lounge, steals the omelette, and the ambassador chases him down the concourse.' },
  { id: 'brie_caught', all: ['thorne_chasing'], at: t('10:20'), removes: ['thorne_chasing'], icon: 'beagle', text: 'Thorne finally corners Biscuit by the duty-free. The omelette is gone.' },
  { id: 'hide_search', all: ['case_hidden', 'thorne_lounge'], at: t('9:30'), adds: ['thorne_searching'], icon: 'briefcase', text: 'Thorne reaches for her briefcase. It is gone. She turns the lounge upside down.' },
  { id: 'hide_found', all: ['thorne_searching'], at: t('10:30'), removes: ['thorne_searching'], icon: 'briefcase', text: 'A cleaner finds the briefcase under a chair. Thorne clutches it like a newborn.' },
  { id: 'case_left', all: ['case_hidden', 'thorne_flying'], none: ['thorne_lounge'], at: t('11:00'), adds: ['case_lost_found'], icon: 'briefcase', text: 'Thorne boarded without noticing. A cleaner finds her briefcase and takes it to Lost & Found.' },
  { id: 'decaf_doze', all: ['decaf', 'thorne_lounge'], at: t('9:05'), adds: ['thorne_dozing'], icon: 'sleep', text: 'Thorne, running on decaf, nods off in a lounge armchair.' },
  { id: 'decaf_wake', all: ['thorne_dozing'], at: t('10:30'), removes: ['thorne_dozing'], icon: 'sleep', text: 'Thorne wakes with a start.' },
  { id: 'thorne_boards', all: ['thorne_lounge'], none: ['thorne_lost', 'thorne_searching', 'thorne_dozing', 'thorne_chasing', 'evacuated'], at: t('9:40'), before: t('9:40'), adds: ['thorne_flying'], removes: ['thorne_lounge'], icon: 'diplomat', world: true, text: 'Thorne boards the Geneva flight.' },
  { id: 'f2_early_miss', all: ['f2_early', 'thorne_lounge'], at: t('9:35'), adds: ['thorne_missed'], removes: ['thorne_lounge'], icon: 'plane', text: 'The Geneva flight pushes back early, five minutes before Thorne strolls up to board.' },
  { id: 'thorne_miss', all: ['thorne_lounge'], any: ['thorne_lost', 'thorne_searching', 'thorne_dozing', 'thorne_chasing', 'evacuated'], none: ['f2_late', 'thorne_missed'], at: t('10:00'), before: t('10:00'), adds: ['thorne_missed'], removes: ['thorne_lounge'], icon: 'plane', text: 'The 10:00 to Geneva leaves without Ambassador Thorne.' },
  { id: 'thorne_late_board', all: ['thorne_lounge', 'f2_late'], none: ['thorne_lost', 'thorne_searching', 'thorne_dozing', 'thorne_chasing'], at: t('10:40'), before: t('10:40'), adds: ['thorne_flying'], removes: ['thorne_lounge'], icon: 'diplomat', text: 'Thanks to the jammed belt, Thorne still makes the late Geneva flight.' },
  { id: 'thorne_miss_late', all: ['thorne_lounge', 'f2_late'], none: ['thorne_missed'], at: t('11:00'), before: t('11:00'), adds: ['thorne_missed'], removes: ['thorne_lounge'], icon: 'plane', text: 'Even an hour late, the Geneva flight leaves without Thorne.' },
  { id: 'rebook', all: ['thorne_missed'], none: ['phones_dead'], delay: 30, adds: ['thorne_rebooked'], icon: 'phone', text: 'Thorne\'s phone buzzes: rebooked on the 6:30 p.m. to Geneva. The same flight as her rival, Ambassador Kask of Ostrel.' },
  { id: 'no_rebook', all: ['thorne_missed', 'phones_dead'], delay: 30, adds: ['thorne_adrift'], icon: 'phone', text: 'Thorne\'s phone is dead. The rebooking alert never reaches her.' },
  { id: 'tags_f2', all: ['tags_swapped', 'slot_f2'], adds: ['thorne_shirt'], icon: 'luggage', text: 'Ambassador Thorne\'s suitcase is now tagged for Honolulu, and a tourist\'s suitcase for Geneva.' },
  { id: 'hawaiian', all: ['thorne_shirt'], none: ['thorne_adrift'], at: t('22:00'), icon: 'shirt', ending: 'hawaiian', text: 'In Geneva, Thorne opens "her" suitcase. Her only clean clothes are a stranger\'s Hawaiian shirts. She wears one to the summit dinner.' },

  // ── 9:00 · Commander Sato and Gerald ─────────────────────────
  { id: 'sato', at: t('9:00'), adds: ['sato_b5'], icon: 'astronaut', world: true, text: 'Commander Yuki Sato arrives at Gate B5. She flies to the Cape at 11:00 for tonight\'s Mars launch.' },
  { id: 'rev_f2', all: ['walkway_reversed', 'slot_f2'], adds: ['sato_bag_open'], icon: 'astronaut', text: 'Commander Sato rides the walkway backward, laughing, and her carry-on tips over and falls open at Gate B5.' },
  { id: 'heat_f2', all: ['terminal_hot', 'slot_f2', 'sato_b5'], delay: 5, adds: ['sato_dozing'], icon: 'sleep', text: 'Commander Sato, used to the cold of space, falls asleep in the heat.' },
  { id: 'gerald_bag', all: ['gerald_b5', 'sato_bag_open'], delay: 3, adds: ['gerald_in_bag'], icon: 'pigeon', text: 'Gerald, following your crumbs, hops into Commander Sato\'s open carry-on and settles in.' },
  { id: 'gerald_sato', all: ['gerald_b5', 'sato_b5'], none: ['sato_bag_open'], delay: 20, icon: 'pigeon', ending: 'sato_pigeon', text: 'Gerald waddles up to Commander Sato, who shares her sandwich with him. "You and me both, buddy," she says.' },
  { id: 'sweep', all: ['gerald_in_bag'], none: ['biscuit_napping', 'cheese_mad'], at: t('10:30'), adds: ['gerald_caught'], removes: ['gerald_in_bag'], icon: 'beagle', ending: 'biscuit_stowaway', text: 'On his gate sweep, Biscuit sniffs Commander Sato\'s carry-on and sits down hard. Inside: a pigeon. Biscuit is a hero.' },
  { id: 'sweep_miss', all: ['gerald_in_bag'], any: ['biscuit_napping', 'cheese_mad'], at: t('10:30'), icon: 'beagle', text: 'Biscuit is supposed to sweep Gate B5. He doesn\'t.',
    variants: [{ all: ['biscuit_napping'], text: 'Biscuit sleeps straight through his gate sweep.' }, { all: ['cheese_mad'], text: 'Biscuit spends his whole gate sweep hunting for more of your cheese.' }] },
  { id: 'sato_boards', all: ['sato_b5'], none: ['sato_dozing'], at: t('10:45'), before: t('10:45'), adds: ['sato_flying'], removes: ['sato_b5'], icon: 'astronaut', world: true, text: 'Commander Sato boards for the Cape.' },
  { id: 'gerald_aboard', all: ['sato_flying', 'gerald_in_bag'], icon: 'pigeon', adds: ['gerald_flying'], text: 'Gerald rides along in the carry-on, very quietly.' },
  { id: 'sato_miss', all: ['sato_dozing'], at: t('11:00'), adds: ['sato_missed'], removes: ['sato_b5', 'sato_dozing'], icon: 'plane', text: 'Commander Sato sleeps through her flight to the Cape.' },
  { id: 'sato_rebook', all: ['sato_missed'], none: ['phones_dead'], delay: 10, adds: ['sato_stuck'], icon: 'phone', text: 'NASA books Sato on a 1:30 charter. She has two hours to kill in Terminal B.' },
  { id: 'sato_charter', all: ['sato_stuck'], at: t('13:30'), adds: ['sato_flying'], removes: ['sato_stuck'], icon: 'astronaut', text: 'Commander Sato catches her 1:30 charter to the Cape.' },
  { id: 'scrub', all: ['sato_missed', 'phones_dead'], delay: 10, adds: ['scrubbed'], icon: 'rocket', ending: 'mars_scrub', text: 'With her phone dead, nobody can reach Sato. Mission control scrubs tonight\'s Mars launch.' },
  { id: 'launch', all: ['sato_flying'], at: t('23:00'), adds: ['launched'], icon: 'rocket', world: true, text: 'At the Cape, the Mars mission launches into a clear night.' },
  { id: 'gerald_mars', all: ['launched', 'gerald_flying'], delay: 20, icon: 'pigeon', ending: 'gerald_mars', text: 'Twenty minutes into the flight, a pigeon pokes his head out of Commander Sato\'s bag. Gerald is going to Mars.' },

  // ── 12:00 · Vela ─────────────────────────────────────────────
  { id: 'vela', at: t('12:00'), adds: ['vela_here'], icon: 'hoodie', world: true, text: 'A woman in a hoodie and sunglasses slips into the corner of Gate B12. It is Vela, the biggest pop star in the world, flying at 2:00.' },
  { id: 'autograph', all: ['asked_autograph', 'vela_here'], adds: ['vela_spotted'], icon: 'star', text: '"Aren\'t you VELA?!" Every head at Gate B12 turns.' },
  { id: 'swap_f4', all: ['gate_swap', 'slot_f4'], delay: 2, adds: ['vela_spotted'], icon: 'board', text: 'Vela follows the board to the wrong gate and has to cross the whole food court. A teenager recognizes her.' },
  { id: 'up_f4', all: ['upgrade_call', 'slot_f4'], delay: 2, adds: ['vela_spotted'], icon: 'people', text: 'A crowd floods Gate B12 for free upgrades and finds a pop star in the corner.' },
  { id: 'rev_f4', all: ['walkway_reversed', 'slot_f4'], adds: ['vela_spotted'], icon: 'walkway', text: 'Vela stumbles on the backward walkway. Her hood falls back. Phones come out.' },
  { id: 'heat_f4', all: ['terminal_hot', 'slot_f4'], delay: 8, adds: ['vela_spotted'], icon: 'thermo', text: 'It is 88°F. Vela finally pulls off her hoodie, and the gate gasps.' },
  { id: 'jam_f4', all: ['belt_jammed', 'slot_f4'], adds: ['f4_late'], icon: 'luggage', text: 'With the belt jammed, Vela\'s 2:00 flight is pushed to 3:00.' },
  { id: 'espresso_f4', all: ['crew_wired', 'slot_f4'], none: ['f4_late'], adds: ['f4_early'], icon: 'coffee', text: 'The wired crew loads Vela\'s flight so fast it boards at 1:15.' },
  { id: 'spotted', all: ['vela_spotted'], delay: 10, none: ['concert'], icon: 'camera', ending: 'vela_spotted', text: 'Word spreads through Terminal B: VELA IS HERE. Security forms a ring around Gate B12.' },
  { id: 'concert', all: ['vela_uke', 'vela_here'], any: ['vela_spotted', 'f4_late'], none: ['f4_early'], at: t('13:30'), adds: ['concert'], icon: 'guitar', ending: 'vela_concert', text: 'Vela picks up the ukulele beside her and starts to play. A crowd gathers. It turns into a full unplugged set at Gate B12.',
    variants: [{ all: ['june_trick'], text: 'Vela picks up the ukulele and plays an unplugged set at Gate B12, and calls June over to do her card trick between songs.' }] },
  { id: 'viral', all: ['concert'], none: ['phones_dead'], delay: 60, icon: 'globe', ending: 'vela_viral', text: 'Three hundred phones filmed it. By dinner, "Gate B12 Unplugged" has been watched in every country on Earth.' },
  { id: 'concert_dark', all: ['concert', 'phones_dead'], delay: 60, icon: 'phone', text: 'Every phone at the gate is dead. Nobody filmed a second of it. The three hundred people who were there will never shut up about it.' },
  { id: 'tags_f4', all: ['tags_swapped', 'slot_f4'], adds: ['guitar_b9'], icon: 'guitar', text: 'Vela\'s guitar case is now tagged for June\'s 3:30 flight to her grandma\'s.' },
  { id: 'grandma', all: ['guitar_b9', 'june_flying'], at: t('19:00'), icon: 'guitar', ending: 'grandma_guitar', text: 'June\'s grandma, a retired session musician, opens a pop star\'s guitar case at baggage claim and plays it right there.' },

  // ── 12:00–15:30 · June ───────────────────────────────────────
  { id: 'june', at: t('12:00'), adds: ['june_b9'], icon: 'girl', world: true, text: 'June, eight, flying alone to her grandma\'s, arrives at Gate B9 with an airline escort.' },
  { id: 'rover_promise', all: ['june_space', 'sato_stuck', 'june_b9'], delay: 15, adds: ['rover_promise'], icon: 'astronaut', text: 'June, mid Mars game, spots a real astronaut killing time at the next gate. She asks forty questions. Sato promises to name the first rock she drills on Mars after her.' },
  { id: 'swap_f5', all: ['gate_swap', 'slot_f5', 'june_b9'], adds: ['june_missed'], icon: 'board', text: 'June\'s escort reads the board and walks her to the wrong gate.' },
  { id: 'rev_f5', all: ['walkway_reversed', 'slot_f5', 'june_b9'], adds: ['june_missed'], icon: 'walkway', text: 'June discovers the backward walkway and declares it the best ride in the world. Her escort chases her for an hour.' },
  { id: 'heat_f5', all: ['terminal_hot', 'slot_f5', 'june_b9'], delay: 10, adds: ['june_lost'], icon: 'sleep', text: 'In the heat, June\'s escort dozes off. June goes exploring.' },
  { id: 'up_f5', all: ['upgrade_call', 'slot_f5'], adds: ['f5_late'], icon: 'people', text: 'A mob at Gate B9. June\'s flight boards forty minutes late.' },
  { id: 'jam_f5', all: ['belt_jammed', 'slot_f5'], adds: ['f5_late'], icon: 'luggage', text: 'With the belt jammed, June\'s flight slips to 4:30.' },
  { id: 'espresso_f5', all: ['crew_wired', 'slot_f5'], none: ['f5_late'], icon: 'coffee', text: 'The wired crew loads June\'s flight in record time. It still waits for its 3:30 slot.' },
  { id: 'biscuit_june', all: ['june_lost'], none: ['biscuit_napping'], delay: 25, adds: ['june_found'], removes: ['june_lost'], icon: 'beagle', ending: 'biscuit_june', text: 'Biscuit catches June\'s scent and follows it to the cockpit-viewing window, where she is drawing airplanes. Biscuit is a hero.' },
  { id: 'wendell_june', all: ['june_lost', 'biscuit_napping'], delay: 35, adds: ['june_found'], removes: ['june_lost'], icon: 'agent', text: 'Wendell finds June asleep under the Gate B7 desk.' },
  { id: 'june_boards', all: ['june_b9'], none: ['june_missed', 'june_lost', 'f5_late', 'evacuated'], at: t('15:15'), before: t('15:15'), adds: ['june_flying'], removes: ['june_b9'], icon: 'plane', world: true, text: 'June boards her 3:30 flight to her grandma\'s.' },
  { id: 'june_stranded', any: ['june_missed', 'june_found', 'f5_late', 'evacuated'], all: ['storm_starts'], none: ['june_flying'], adds: ['june_stranded'], icon: 'storm', text: 'The storm grounds every flight. June is stuck in Terminal B.' },
  { id: 'june_show', all: ['june_stranded', 'june_trick'], at: t('17:00'), icon: 'cards', ending: 'june_show', text: 'June performs her card trick for three hundred stranded passengers. Standing ovation.' },
  { id: 'june_desk', all: ['june_stranded'], none: ['june_trick', 'june_found'], at: t('16:30'), icon: 'mic', ending: 'june_desk', text: 'Wendell lets June read the gate announcements. "Flight 9 is late. Sorry. Here is a joke." Terminal B adores her.' },
  { id: 'tags_f5', all: ['tags_swapped', 'slot_f5'], adds: ['bunny_geneva'], icon: 'bunny', text: 'June\'s suitcase, stuffed bunny and all, is now tagged for the 6:30 to Geneva.' },
  { id: 'bunny', all: ['bunny_geneva', 'geneva_evening'], delay: 120, icon: 'bunny', ending: 'bunny', text: 'June\'s stuffed bunny lands in Geneva and is placed, by a confused clerk, at the peace summit\'s head table.' },

  // ── Biscuit ──────────────────────────────────────────────────
  { id: 'searched', all: ['cheese_bag'], delay: 5, adds: ['cheese_mad'], icon: 'cheese', ending: 'searched', text: 'Biscuit sits. Customs searches you for forty minutes and confiscates your cheese. Biscuit now wants cheese more than anything in the world.' },
  { id: 'salami', all: ['biscuit_fed'], delay: 30, adds: ['biscuit_napping'], icon: 'sleep', text: 'Biscuit, full of salami, curls up under a bench and falls fast asleep.' },
  { id: 'biscuit_wakes', all: ['biscuit_napping'], at: t('16:30'), removes: ['biscuit_napping'], icon: 'beagle', text: 'Biscuit wakes up from his nap.' },
  { id: 'cheese_party', all: ['cheese_mad', 'party'], delay: 5, icon: 'cheese', text: 'Biscuit raids the cheese platter at Wendell\'s retirement party.' },

  // ── Gerald, the duty-free and the heat ───────────────────────
  { id: 'dutyfree', all: ['gerald_dutyfree'], delay: 5, adds: ['perfume_cloud'], icon: 'perfume', ending: 'pigeon_dutyfree', text: 'Gerald crash-lands in the perfume pyramid. Sixty bottles shatter. Terminal B smells like a department store.' },
  { id: 'cool_heat', all: ['terminal_hot'], delay: 120, removes: ['terminal_hot'], icon: 'thermo', text: 'Maintenance finally notices the thermostat and cools Terminal B down.' },
  { id: 'air_out', all: ['perfume_cloud'], delay: 120, removes: ['perfume_cloud'], silent: true },
  { id: 'evac', all: ['terminal_hot', 'perfume_cloud'], adds: ['evacuated'], icon: 'siren', ending: 'evacuated', text: 'Hot air and a perfume cloud: people are fainting. Terminal B is evacuated for over an hour.' },
  { id: 'evac_f2', all: ['evacuated', 'thorne_lounge'], adds: ['thorne_lost'], icon: 'diplomat', text: 'Ambassador Thorne is herded out to the curb with everyone else.' },
  { id: 'evac_f4', all: ['evacuated', 'vela_here'], adds: ['vela_spotted'], icon: 'hoodie', text: 'Out on the sunny curb, the hoodie comes off. Someone screams "VELA!"' },
  { id: 'evac_f1', all: ['evacuated', 'slot_f1'], adds: ['f1_late'], icon: 'plane', text: 'Nobody can board Honolulu during the evacuation.' },
  { id: 'evac_end', all: ['evacuated'], delay: 75, removes: ['evacuated'], icon: 'siren', text: 'Terminal B reopens.' },

  // ── Wendell ──────────────────────────────────────────────────
  { id: 'party', at: t('13:00'), adds: ['party'], icon: 'cake', world: true, text: 'Gate B7 throws Wendell a retirement party with a sheet cake.' },
  { id: 'wendell_naps', all: ['party', 'decaf'], delay: 15, adds: ['wendell_napped'], icon: 'sleep', ending: 'wendell_naps', text: 'Wendell, twelve decaf cups deep, falls asleep in the middle of his own retirement speech.' },
  { id: 'loose_song', all: ['party', 'wendell_loose'], none: ['decaf'], delay: 20, adds: ['wendell_sang'], icon: 'mic', ending: 'wendell_song', text: 'Still giddy from his first late flight, Wendell grabs the gate microphone at his party and sings. He is wonderful.' },
  { id: 'karaoke', all: ['karaoke_on'], at: t('19:00'), adds: ['karaoke'], icon: 'mic', text: 'Wendell\'s retirement karaoke night starts at Gate B7.' },
  { id: 'karaoke_song', all: ['karaoke', 'wendell_dream'], none: ['wendell_sang'], delay: 10, adds: ['wendell_sang'], icon: 'mic', ending: 'wendell_song', text: 'After forty years, Wendell finally sings. The gate goes silent, then wild.',
    variants: [{ all: ['shutdown'], text: 'After forty years, Wendell finally sings, for three thousand stranded passengers. They sing the chorus back.' }] },
  { id: 'karaoke_shy', all: ['karaoke'], none: ['wendell_dream', 'wendell_sang'], delay: 10, icon: 'mic', ending: 'karaoke_night', text: 'Wendell won\'t sing, but forty stranded strangers do, badly, for three hours. He calls it the best night of his career.' },
  { id: 'shift_end', at: t('17:00'), before: t('17:00'), none: ['shutdown'], icon: 'agent', world: true, text: 'Wendell hangs up his badge for the last time.' },

  // ── The storm, the shutdown and the ambassadors ──────────────
  { id: 'storm', at: t('16:00'), adds: ['storm_starts'], icon: 'storm', world: true, text: 'A thunderstorm rolls in. Ground stop: no departures until 6:00.' },
  { id: 'kask', at: t('13:00'), adds: ['kask_here'], icon: 'diplomat2', world: true, text: 'Ambassador Kask of Ostrel lands at Gate B3 to connect to Geneva at 4:30.' },
  { id: 'note', all: ['kind_note', 'kask_here'], delay: 2, adds: ['kask_soft'], icon: 'memo', text: 'Kask finds a note on his seat, signed "Thorne." He reads it three times.' },
  { id: 'lf_case', all: ['case_lost_found', 'kask_here'], delay: 15, adds: ['kask_soft'], icon: 'briefcase', text: 'Kask has lost his briefcase. Lost & Found hands him Thorne\'s identical one by mistake. Inside, her notes: "I actually admire Kask." He sits very still.' },
  { id: 'phones_quiet', all: ['phones_dead'], at: t('12:00'), icon: 'people', ending: 'phoneless', text: 'With every phone dead, Terminal B starts talking to itself. Strangers share snacks and life stories.' },
  { id: 'shutdown_evac', all: ['storm_starts', 'evacuated'], delay: 5, adds: ['shutdown'], icon: 'closed', text: 'An evacuation, then a storm: the backlog is hopeless. The airport closes for the night.' },
  { id: 'shutdown_desk', all: ['storm_starts', 'phones_dead', 'wendell_swamped'], delay: 30, adds: ['shutdown'], icon: 'closed', text: 'Nobody can rebook on a dead phone, and Wendell is buried since the morning\'s upgrade riot. Three thousand people mob the desks. The airport closes for the night.' },
  { id: 'shutdown_end', all: ['shutdown'], delay: 5, icon: 'closed', ending: 'shutdown', text: 'Every evening flight is cancelled. Terminal B becomes a hotel with carpet.' },
  { id: 'geneva_flight', all: ['kask_here'], none: ['shutdown'], at: t('18:30'), before: t('18:30'), adds: ['geneva_evening'], icon: 'plane', world: true, text: 'After the storm, the 6:30 to Geneva finally leaves with Ambassador Kask aboard.',
    variants: [{ all: ['thorne_rebooked'], text: 'The 6:30 to Geneva leaves with both ambassadors aboard, assigned seats 3A and 3B.' }] },
  { id: 'kask_smiles', all: ['geneva_evening', 'kask_soft'], none: ['thorne_rebooked'], delay: 60, icon: 'diplomat2', ending: 'kask_smiles', text: 'Kask lands in Geneva still holding Thorne\'s note. Tomorrow\'s talks start warmer than anyone expected.' },
  { id: 'plane_peace', all: ['geneva_evening', 'thorne_rebooked', 'kask_soft'], delay: 60, icon: 'napkin', ending: 'napkin', text: 'Side by side for seven hours, Thorne and Kask talk. Somewhere over the Atlantic they write the whole treaty on a cocktail napkin.' },
  { id: 'plane_ice', all: ['geneva_evening', 'thorne_rebooked'], none: ['kask_soft'], delay: 60, icon: 'diplomat', ending: 'silence', text: 'Seats 3A and 3B. Seven hours. Not one word.' },
  { id: 'stranded_peace', all: ['shutdown', 'thorne_rebooked'], any: ['karaoke_on', 'kask_soft', 'june_stranded'], at: t('21:00'), icon: 'napkin', ending: 'napkin', text: 'Stranded overnight in the same terminal, the two ambassadors end up sharing a bench, then a pizza, then a treaty, written on a napkin.',
    variants: [{ all: ['karaoke_on'], text: 'At Wendell\'s karaoke night, the stranded ambassadors are talked into a duet. By midnight they have written the treaty on a napkin.' },
               { all: ['june_stranded'], none: ['kask_soft'], text: 'Stranded June decides the two grumpy ambassadors on her bench need to be friends. She makes them play cards. By midnight they have written the treaty on a napkin.' }] },
  { id: 'adrift', all: ['thorne_adrift'], at: t('21:00'), icon: 'diplomat', ending: 'summit_collapse', text: 'Thorne, with a dead phone and no new ticket, misses the last flight to Geneva. Tomorrow the summit opens with an empty chair, and Ostrel walks out.' },
  { id: 'director', all: ['shutdown'], none: ['wendell_napped'], at: t('22:00'), icon: 'crown', ending: 'wendell_director', text: 'Wendell stays all night, running the stranded terminal like a captain. At dawn the airport board asks him not to retire: they want him as director.' },
  { id: 'rover_june', all: ['launched', 'rover_promise'], delay: 30, icon: 'rocket', ending: 'rover_june', text: 'Somewhere past the Moon, Commander Sato writes on her mission list: "First rock: JUNE."' },
];

const endings = {
  quiet:            { scale: 1, icon: 'chair', title: 'A Long Layover', blurb: 'You read a whole magazine. Terminal B didn\'t notice you at all.' },
  searched:         { scale: 1, icon: 'cheese', title: 'Searched for Cheese', blurb: 'Forty minutes, two pounds of brie, one very proud beagle.' },
  omelette:         { scale: 1, icon: 'cheese', title: 'A Five-Star Omelette', blurb: 'The ambassador\'s review is the most-read thing she will write all week.' },
  honolulu_early:   { scale: 2, icon: 'plane', title: 'Honolulu Leaves Early, Bags Don\'t', blurb: 'Thirty passengers land in paradise with nothing but the clothes they flew in.' },
  phoneless:        { scale: 2, icon: 'people', title: 'The Day Nobody Had a Phone', blurb: 'Three marriages, two business deals and one band started in Terminal B today.' },
  wendell_naps:     { scale: 2, icon: 'sleep', title: 'Wendell Naps Through His Own Party', blurb: 'Forty years of service. One very deep sleep.' },
  wendell_song:     { scale: 2, icon: 'mic', title: 'Wendell\'s Last Song', blurb: 'Forty years at the gate. One song. Nobody at Gate B7 will forget it.' },
  pigeon_dutyfree:  { scale: 2, icon: 'perfume', title: 'A Pigeon in Duty-Free', blurb: 'Gerald now smells better than anyone in the building.' },
  sato_pigeon:      { scale: 2, icon: 'pigeon', title: 'The Astronaut and the Pigeon', blurb: 'One is going to Mars. One is going back to the rafters. They split a sandwich.' },
  grandma_guitar:   { scale: 2, icon: 'guitar', title: 'Grandma\'s New Guitar', blurb: 'A pop star lost a guitar. A grandmother found her old life.' },
  silence:          { scale: 2, icon: 'diplomat', title: 'Seven Hours of Silence', blurb: 'Seats 3A and 3B. The longest flight of two diplomats\' lives.' },
  kask_smiles:      { scale: 2, icon: 'diplomat2', title: 'Kask Arrives Smiling', blurb: 'One kind note, and the hardest man in Ostrel is humming.' },
  karaoke_night:    { scale: 2, icon: 'mic', title: 'Karaoke Night at Gate B7', blurb: 'Off-key, off-schedule, and the best send-off a gate agent ever had.' },
  bunny:            { scale: 2, icon: 'bunny', title: 'A Bunny at the Summit', blurb: 'The best-behaved delegate in Geneva.' },
  evacuated:        { scale: 3, icon: 'siren', title: 'Terminal B Smells Too Good', blurb: 'Evacuated for an hour. The perfume lingered for a week.' },
  bags_mixed:       { scale: 3, icon: 'luggage', title: 'Every Bag Goes the Wrong Way', blurb: 'Swimsuits in the Alps. Ski parkas on the beach.' },
  hawaiian:         { scale: 3, icon: 'shirt', title: 'The Ambassador in a Hawaiian Shirt', blurb: 'The summit dinner has never been so relaxed.' },
  vela_spotted:     { scale: 2, icon: 'camera', title: 'Vela Spotted!', blurb: 'So much for flying incognito.' },
  vela_concert:     { scale: 3, icon: 'guitar', title: 'Gate B12 Unplugged', blurb: 'A delayed flight, a borrowed ukulele, a pop star and three hundred lucky travelers.' },
  june_show:        { scale: 3, icon: 'cards', title: 'June\'s Magic Show', blurb: 'Pick a card. Any card. Three hundred people did.' },
  june_desk:        { scale: 3, icon: 'mic', title: 'June Runs the Gate', blurb: 'The best announcements Terminal B has ever heard.' },
  biscuit_june:     { scale: 3, icon: 'beagle', title: 'Biscuit Finds June', blurb: 'A lost girl, a good nose, and a beagle with a medal.' },
  biscuit_stowaway: { scale: 3, icon: 'beagle', title: 'Biscuit Catches a Stowaway', blurb: 'The stowaway was a pigeon. Biscuit gets a medal anyway.' },
  shutdown:         { scale: 4, icon: 'closed', title: 'Airport Closed for the Night', blurb: 'Every flight cancelled. Three thousand people sleep on carpet.' },
  wendell_director: { scale: 4, icon: 'crown', title: 'Director Wendell', blurb: 'He came in to retire. He leaves running the airport.' },
  mars_scrub:       { scale: 5, icon: 'rocket', title: 'Mars Launch Scrubbed', blurb: 'A billion-dollar mission waits on one dead phone in Terminal B.' },
  summit_collapse:  { scale: 5, icon: 'storm', title: 'The Summit Collapses', blurb: 'Two countries, one missed flight, no treaty.' },
  napkin:           { scale: 5, icon: 'napkin', title: 'The Napkin Accords', blurb: 'Two nations at peace, thanks to a cocktail napkin and a very long delay.' },
  vela_viral:       { scale: 5, icon: 'globe', title: 'Gate B12, Live Everywhere', blurb: 'The most-watched concert of the year happened next to a vending machine.' },
  gerald_mars:      { scale: 6, icon: 'pigeon', title: 'First Pigeon to Mars', blurb: 'Gerald will be the first bird to see a red sunrise.' },
  rover_june:       { scale: 6, icon: 'rocket', title: 'A Rock Named June', blurb: 'Somewhere on Mars, there will be a rock with an eight-year-old\'s name.' },
};

const goals = [
  { id: 'wendell', title: 'Make Wendell\'s last day unforgettable', anyEnding: ['wendell_song', 'wendell_director'],
    hints: ['Wendell has never had a late flight in forty years. He has also never sung in public.', 'Something that shakes up his 7:00 Honolulu flight might loosen him up. So might a microphone and a reason.', 'Make the 6:00 Honolulu flight late (swap the gate at 6:00), or ask about his dream and announce the karaoke.'] },
  { id: 'biscuit', title: 'Make Biscuit the beagle a hero', anyEnding: ['biscuit_june', 'biscuit_stowaway'],
    hints: ['Biscuit is very good at finding things that are lost, or hidden.', 'At 3:00, June\'s escort could lose track of her. At 9:00, Commander Sato\'s bag could fall open.', 'Crank the heat at 3:00, or lay crumbs for Gerald and reverse the walkway at 9:00.'] },
  { id: 'june', title: 'Make June the star of Terminal B', anyEnding: ['june_show', 'june_desk'],
    hints: ['June flies at 3:30. A storm grounds everything at 4:00.', 'If June misses her flight, she\'ll be stuck with a lot of bored people.', 'At 3:00, send June\'s escort the wrong way (the board) or delay her flight. A card trick helps.'] },
  { id: 'shutdown', title: 'Shut down the whole airport', ending: 'shutdown',
    hints: ['The 4:00 storm already strains everything. One more crisis would tip it over.', 'Heat plus perfume clears a terminal for an hour. Dead phones plus a swamped Wendell jams the desks.', 'At 3:00: crank the heat and spray the perfume.'] },
  { id: 'vela', title: 'Get Vela to play a show in the terminal', anyEnding: ['vela_concert', 'vela_viral'],
    hints: ['Vela needs three things: to be recognized, an instrument, and a reason to stay.', 'Everything that happens at noon happens to Vela.', 'Ask for an autograph, leave the ukulele, and jam the belt at 12:00.'] },
  { id: 'peace', title: 'Make peace between Valdora and Ostrel', ending: 'napkin',
    hints: ['Ambassador Thorne flies at 10:00. Her rival Kask flies at 6:30 after the storm.', 'If Thorne misses her flight, she is rebooked next to Kask. Then they need a reason to talk.', 'Make Thorne miss her flight (anything at 9:00 that sends her the wrong way) and leave Kask the kind note.'] },
  { id: 'collapse', title: 'Make the peace summit collapse', ending: 'summit_collapse',
    hints: ['If Thorne misses her flight, her phone rebooks her. Unless it can\'t.', 'Phones die if the charging station goes down.', 'Make Thorne miss her 10:00 flight and unplug the charging station.'] },
  { id: 'mars', title: 'Send something from Terminal B to Mars', anyEnding: ['gerald_mars', 'rover_june'],
    hints: ['Commander Sato flies to tonight\'s Mars launch at 11:00 from Gate B5.', 'A pigeon could ride along in an open bag, if Biscuit doesn\'t find him. Or a stranded astronaut could meet a space-mad kid.', 'Heat at 9:00 strands Sato until 1:30; lend June the Mars game. Or crumbs + walkway at 9:00 + a sleepy Biscuit.'] },
];

const scene = `
  <div class="t-sky"></div>
  <div class="t-window"><span class="t-plane"></span><span class="t-tower"></span><span class="t-tarmac"></span></div>
  <div class="t-rafters"></div>
  <div class="t-board"><span>DEPARTURES</span><i></i><i></i><i></i><i></i></div>
  <div class="t-lounge"><span>VIP LOUNGE</span></div>
  <div class="t-kiosk"><span>BEANS</span></div>
  <div class="t-dutyfree"><span>DUTY FREE</span></div>
  <div class="t-pillar"></div>
  <div class="t-hatch"></div>
  <div class="t-desk"><span>B7</span></div>
  <div class="t-gatesign" style="left:47%">B5</div><div class="t-gatesign" style="left:64%">B3</div>
  <div class="t-gatesign" style="left:90%">B9</div><div class="t-gatesign" style="left:16%;top:74%">B12</div>
  <div class="t-floor"></div><div class="t-walkway"></div>
  <img class="deco" src="/assets/butterfly/icons/cart.svg" alt="" style="left:31%;top:84%">
  <img class="deco you" src="/assets/butterfly/icons/you.svg" alt="" style="left:57%;top:78%">`;

export default {
  id: 'terminal',
  title: 'Terminal B',
  place: 'Terminal B · Friday · The busiest travel day of the year',
  intro: 'You have a fourteen-hour layover and a watch. Some nudges happen at the hour you choose: 6:00, 9:00, noon or 3:00, and whoever is around at that hour gets hit. A storm grounds everything at 4:00.',
  paper: 'The Daily Layover',
  date: 'Friday · Holiday travel day',
  start: t('5:00'),
  end: t('23:59'),
  budget: 3,
  unlock: { level: 'block', goals: 3 },
  initial: ['gerald_rafters'],
  counters: {},
  quietEnding: 'quiet',
  scales: ['You', 'Gate', 'Terminal', 'City', 'World', 'Cosmos'],
  scene, sceneClass: 'lv-terminal',
  // The living world: an SVG concourse with a cast, planes, weather, sound, and a beat for every nudge and rule.
  living: { ...world, beats, where: 'In Terminal B' },
  objects, rules, endings, goals,
};
