// levels/block.js: Level 1, "The Block". Maple Street on election day. Data only: no logic.
// Rule fields: all / any / none (facts), min / max (counters), at / before (clock), delay (minutes),
// adds / removes (facts), counters (deltas), text, variants [{all, none, text}], icon, ending, world, silent.
// Order matters only to break ties at the same minute.
import { t } from '../engine.js';

const objects = [
  { id: 'rex', name: 'Rex', sub: "Gus's dog, tied up outside the café", icon: 'dog', x: 25.3, y: 65, verbs: [
    { id: 'untie', label: 'Untie his leash', hint: 'Freedom!', adds: ['rex_loose'], removes: ['rex_tied'], text: 'You quietly untie Rex.' },
    { id: 'pet', label: 'Give him a good long pet', hint: 'Who is a good boy', adds: ['rex_devoted'], text: 'You scratch Rex behind the ears for five minutes. He is now completely devoted to you.' },
    { id: 'bark', label: 'Bark at him', hint: 'Why would you', adds: ['rex_riled'], text: 'You bark at Rex. Rex is offended.' },
  ] },
  { id: 'sign', name: 'Café sign', sub: "Bean There's sandwich board", icon: 'placard', x: 10.3, y: 67, verbs: [
    { id: 'free', label: 'Write "FREE COFFEE" on it', hint: 'Generous', adds: ['sign_free'], text: 'You rub out "Latte $5" and chalk in FREE COFFEE.' },
    { id: 'kick', label: 'Knock it over', hint: 'Flat on the sidewalk', adds: ['sign_down'], text: 'You knock the café sign flat across the sidewalk.' },
  ] },
  { id: 'phone', name: 'Payphone', sub: 'It still works, somehow', icon: 'phone', x: 2.8, y: 62, verbs: [
    { id: 'tip', label: 'Tip off Channel 6', hint: '"Something big is happening on Maple St"', group: 'phone_tip', adds: ['news_tipped'], text: 'You call the Channel 6 tip line: "Something big is going to happen on Maple Street today."' },
    { id: 'cake', label: 'Order a giant cake to the rally', hint: 'Bill it to City Hall', group: 'phone_cake', adds: ['cake_ordered'], text: 'You call Crumb & Co. and order a six-tier cake for the mayor\'s rally. "Bill City Hall."' },
  ] },
  { id: 'hydrant', name: 'Fire hydrant', sub: 'The valve is loose', icon: 'hydrant', x: 29.4, y: 72, verbs: [
    { id: 'open', label: 'Crank the valve open', hint: 'Whoosh', adds: ['hydrant_gushing'], text: 'You crank the hydrant open. Water geysers thirty feet into the air.' },
  ] },
  { id: 'rig', name: "Marco's rig", sub: "The window washer's rope and bucket", icon: 'bucket', x: 45.9, y: 67, verbs: [
    { id: 'rope', label: 'Loosen the rope knot', hint: 'Just a little', adds: ['rope_loose'], text: "You loosen the knot on Marco's scaffold rope. Just a little." },
    { id: 'bucket', label: 'Tip the soap bucket', hint: 'Suds everywhere', adds: ['sidewalk_soapy'], text: "You tip Marco's bucket. Soapy water slicks the whole sidewalk." },
  ] },
  { id: 'pigeons', name: 'Pigeons', sub: 'Thirty of them, on the wire', icon: 'pigeon', x: 55, y: 17, verbs: [
    { id: 'crumbs', label: 'Scatter your breakfast crumbs', hint: 'Make friends', adds: ['pigeons_fed'], removes: ['pigeons_on_wire'], text: 'You scatter crumbs. Every pigeon on the wire swoops down to feast at your feet.' },
    { id: 'clap', label: 'Clap as loud as you can', hint: 'CLAP', adds: ['noise'], text: 'You clap. It echoes down Maple Street.' },
  ] },
  { id: 'trafficbox', name: 'Traffic control box', sub: 'Someone left it unlocked', icon: 'traffic', x: 52.5, y: 64, verbs: [
    { id: 'blink', label: 'Flip it to "blink red"', hint: 'All of them', adds: ['lights_blinking'], text: 'You flip the switch. Every light on Maple Street starts blinking red.' },
  ] },
  { id: 'news', name: 'Newspaper box', sub: "Today's Maple Leaf", icon: 'newspaper', x: 56.6, y: 68, verbs: [
    { id: 'take', label: 'Take every single paper', hint: '40 papers, one quarter', adds: ['papers_gone'], text: 'You put in one quarter and take all forty papers.' },
  ] },
  { id: 'window', name: 'Third-floor window', sub: 'Mr. Whiskers watches the birds', icon: 'cat', x: 62.5, y: 26, verbs: [
    { id: 'open', label: 'Climb the fire escape, open the window', hint: 'Fresh air for kitty', adds: ['window_open'], text: "You climb the fire escape and push Mrs. Alvarez's window wide open." },
    { id: 'tap', label: 'Tap on the glass', hint: 'Tap tap', adds: ['cat_startled'], text: "You toss a pebble at Mr. Whiskers' window. Tink." },
  ] },
  { id: 'postbox', name: 'Postbox', sub: 'Pickup at 8:00', icon: 'postbox', x: 72.8, y: 66, verbs: [
    { id: 'note', label: 'Post a love note to the barista', hint: 'Anonymous, of course', adds: ['note_in_post'], text: 'You post an unsigned love note addressed to "The Barista, Bean There Café."' },
    { id: 'jam', label: 'Jam the slot with gum', hint: 'Gross', adds: ['postbox_jammed'], text: 'You jam the postbox slot with a wad of gum.' },
  ] },
  { id: 'banana', name: 'Your banana', sub: 'In your pocket', icon: 'banana', x: 75.9, y: 76, verbs: [
    { id: 'peel', label: 'Eat it, drop the peel by the crosswalk', hint: 'Classic', group: 'banana', adds: ['peel_down'], text: 'You eat your banana and drop the peel by the crosswalk.' },
  ] },
  { id: 'bakery', name: 'Crumb & Co. back door', sub: 'The bakers are on a smoke break', icon: 'croissant', x: 86.6, y: 59, verbs: [
    { id: 'salt', label: 'Swap the sugar and the salt', hint: 'Sweet. Or not.', adds: ['salt_swap'], text: 'You slip in the back door of Crumb & Co. and swap the sugar bins for salt.' },
  ] },
  { id: 'busstop', name: 'Bus stop timetable', sub: 'Next bus 8:15', icon: 'busstop', x: 77.2, y: 62, verbs: [
    { id: 'change', label: 'Change 8:15 to 8:45', hint: 'A small edit', adds: ['timetable_wrong'], text: 'You take a marker to the timetable: the 8:15 is now the 8:45.' },
  ] },
  { id: 'lena', name: 'Lena', sub: 'Nervous. Big interview at 9:00.', icon: 'lena', x: 80.6, y: 63, verbs: [
    { id: 'rehearse', label: 'Help her rehearse', hint: '"Tell me about a weakness"', adds: ['lena_calm'], text: 'You run mock interview questions with Lena. By the third one she is laughing.' },
    { id: 'banana', label: 'Give her your banana', hint: 'She skipped breakfast', group: 'banana', adds: ['lena_fed'], text: 'Lena skipped breakfast. She takes your banana gratefully.' },
  ] },
  { id: 'car', name: 'Campaign car', sub: "Mayor Pell's face on the door; driver inside the café", icon: 'car', x: 62.5, y: 83, verbs: [
    { id: 'honk', label: 'Lean on the horn', hint: 'HOOOONK', adds: ['noise'], text: 'You lean on the horn for a full five seconds.' },
    { id: 'brake', label: 'Release the parking brake', hint: 'Maple St is a hill', adds: ['car_rolling'], removes: ['car_parked'], text: 'You reach in the open window and release the parking brake.' },
  ] },
  { id: 'banner', name: 'Festival banner', sub: '"MAPLE FESTIVAL TONIGHT"', icon: 'scissors', x: 35, y: 28, verbs: [
    { id: 'cut', label: 'Cut one of its strings', hint: 'Snip', adds: ['banner_hanging'], removes: ['banner_up'], text: 'You snip one string. The festival banner swings down and dangles low over the street.' },
  ] },
  { id: 'balloons', name: 'Balloon cart', sub: '200 helium balloons for the festival', icon: 'balloon', x: 93.8, y: 58, verbs: [
    { id: 'release', label: 'Untie them all', hint: 'Freedom, again', adds: ['balloons_free'], text: 'You untie the whole bunch. Two hundred balloons rise over Maple Street.' },
    { id: 'pop', label: 'Pop one, right next to everybody', hint: 'BANG', adds: ['noise'], text: 'You pop a balloon. BANG.' },
  ] },
];

const rules = [
  // ── Noise travels ─────────────────────────────────────────────
  { id: 'noise_pigeons', all: ['noise', 'pigeons_on_wire'], delay: 1, adds: ['pigeons_scattered'], removes: ['pigeons_on_wire'], icon: 'pigeon', text: 'The pigeons on the wire burst into the air in a panic.' },
  { id: 'noise_rex', all: ['noise', 'rex_tied'], none: ['rex_riled'], delay: 1, adds: ['rex_riled'], icon: 'dog', text: 'Rex jumps up and starts barking.' },
  { id: 'noise_cat', all: ['noise', 'cat_on_sill'], none: ['window_open', 'cat_startled'], delay: 2, adds: ['cat_startled'], icon: 'cat', text: 'Up on the third floor, Mr. Whiskers jumps out of his skin.' },
  { id: 'rex_barks', all: ['rex_riled', 'rex_tied'], delay: 1, adds: ['noise', 'barking'], icon: 'loud', text: 'Rex barks. And barks. And barks.' },
  { id: 'gus_storms', all: ['barking', 'gus_in_cafe', 'rex_tied'], delay: 4, adds: ['gus_at_park', 'rex_with_gus'], removes: ['rex_tied', 'gus_in_cafe'], icon: 'gus', text: 'Gus storms out of the café: "Rex! Hush!" He drags Rex off to the park early.' },

  // ── The cat ───────────────────────────────────────────────────
  { id: 'cat_pot', all: ['cat_startled', 'cat_on_sill'], delay: 1, adds: ['pot_falls'], icon: 'plant', text: 'Mr. Whiskers bolts and knocks a geranium pot off the windowsill.' },
  { id: 'pot_car', all: ['pot_falls', 'car_parked'], delay: 1, adds: ['car_alarm', 'noise'], icon: 'siren', text: "The pot smashes onto the windshield of Mayor Pell's campaign car. WEE-OO WEE-OO." },
  { id: 'pot_curb', all: ['pot_falls'], none: ['car_parked'], delay: 1, icon: 'plant', text: 'The pot smashes on the empty curb where the campaign car used to be.' },
  { id: 'cat_out', all: ['window_open', 'cat_on_sill'], delay: 10, adds: ['cat_on_ledge'], removes: ['cat_on_sill'], icon: 'cat', text: 'Mr. Whiskers steps out of the open window onto the ledge.' },
  { id: 'cat_wire', all: ['cat_on_ledge', 'pigeons_on_wire'], delay: 20, adds: ['cat_stuck'], removes: ['cat_on_ledge'], icon: 'cat', text: 'He leaps for a pigeon. He misses the pigeon. He is now clinging to the telephone wire.' },
  { id: 'cat_banner', all: ['cat_on_ledge', 'banner_hanging'], delay: 15, adds: ['cat_loose'], removes: ['cat_on_ledge'], icon: 'cat', text: 'Mr. Whiskers spots the dangling festival banner and climbs down it to the street, like a very small firefighter.' },
  { id: 'cat_sun', all: ['cat_on_ledge'], none: ['pigeons_on_wire', 'banner_hanging'], delay: 40, icon: 'sun', ending: 'sunbathe', text: 'Mr. Whiskers finds a sunny spot on the ledge and sleeps there until dinner.' },
  { id: 'cat_call', all: ['cat_stuck'], delay: 5, adds: ['fire_called'], icon: 'phone', text: 'Mrs. Alvarez spots her cat on the wire and calls the fire department.' },
  { id: 'cat_fire', all: ['fire_called'], none: ['fire_truck', 'gridlock'], delay: 25, adds: ['fire_truck'], icon: 'firetruck', text: 'Engine 9 pulls up, sirens blaring.' },
  { id: 'cat_fire_slow', all: ['fire_called', 'gridlock'], none: ['fire_truck'], delay: 70, adds: ['fire_truck'], icon: 'firetruck', text: 'Engine 9 finally crawls through the gridlock, an hour late.' },
  { id: 'cat_rescue', all: ['cat_stuck', 'fire_truck'], at: t('11:15'), adds: ['cat_rescued'], removes: ['cat_stuck'], icon: 'ladder', text: 'After a three-hour standoff along the wire, firefighters bring Mr. Whiskers down. A crowd cheers.' },
  { id: 'cat_filmed', all: ['cat_rescued', 'news_van'], none: ['van_broken'], before: t('11:20'), adds: ['cat_famous'], icon: 'camera', text: 'Channel 6, here since morning, got every second of the rescue on camera.' },
  { id: 'cat_rally', all: ['cat_loose', 'rally_on'], delay: 5, adds: ['cat_on_stage'], icon: 'cat', text: 'Mr. Whiskers wanders through the rally crowd and hops up onto the stage.' },
  { id: 'cat_chase', all: ['cat_on_stage', 'rex_at_rally'], delay: 2, adds: ['cat_famous', 'rex_famous'], counters: { scandal: 1 }, icon: 'collision', text: 'Rex spots the cat. The chase knocks over the podium, two flags and the mayor.' },
  { id: 'cat_held', all: ['cat_on_stage'], none: ['rex_at_rally'], delay: 3, adds: ['cat_famous'], counters: { scandal: -1 }, icon: 'cat', text: 'Mayor Pell scoops up Mr. Whiskers and finishes her speech with a cat on her shoulder. The cameras love it.' },
  { id: 'cat_news', all: ['cat_famous'], at: t('18:00'), icon: 'tv', ending: 'cat_news', text: 'The 6 o\'clock news leads with Mr. Whiskers.',
    variants: [{ all: ['cat_rescued'], text: 'The 6 o\'clock news leads with "The Cat on the Wire." Mr. Whiskers is a star.' }] },

  // ── Rex and Gus ───────────────────────────────────────────────
  { id: 'rex_charge', all: ['rex_loose', 'pigeons_fed'], delay: 2, adds: ['pigeons_scattered', 'rex_roaming'], removes: ['pigeons_fed'], icon: 'collision', text: 'Rex charges the pigeons eating your crumbs. A hundred birds explode into the air.' },
  { id: 'rex_roam', all: ['rex_loose'], none: ['pigeons_fed', 'rex_roaming'], delay: 3, adds: ['rex_roaming'], icon: 'paws', text: 'Free at last, Rex trots off to sniff every tree on Maple Street.' },
  { id: 'gus_search', all: ['rex_roaming', 'gus_in_cafe'], at: t('7:45'), adds: ['gus_searching'], removes: ['gus_in_cafe'], icon: 'gus', text: 'Gus comes out of the café to an empty leash. He will spend all day searching for Rex.' },
  { id: 'gus_devoted', all: ['rex_devoted', 'rex_tied', 'gus_in_cafe'], at: t('7:45'), adds: ['gus_stays'], icon: 'dog', text: 'Rex refuses to leave: he is waiting for you. Gus sighs, orders another coffee, and stays put.' },
  { id: 'gus_leaves', all: ['rex_tied', 'gus_in_cafe'], none: ['rex_devoted'], at: t('7:45'), adds: ['gus_at_park', 'rex_with_gus'], removes: ['rex_tied', 'gus_in_cafe'], icon: 'gus', world: true, text: 'Gus finishes his coffee and walks Rex to the park.' },
  { id: 'gus_slips', all: ['sidewalk_soapy', 'rex_with_gus'], delay: 1, before: t('8:30'), adds: ['rex_loose', 'gus_searching'], removes: ['rex_with_gus', 'gus_at_park'], icon: 'soap', text: "Gus slips on the soapsuds outside the bank. Rex's leash flies out of his hand." },
  { id: 'dot_chase', all: ['rex_roaming', 'mail_bag'], none: ['mail_scattered'], at: t('8:02'), adds: ['mail_scattered'], icon: 'dog', text: 'Rex spots Dot the mail carrier. Dot drops her mailbag and runs for it.' },
  { id: 'rex_rally', all: ['rex_roaming', 'rally_on'], adds: ['rex_at_rally'], icon: 'hotdog', text: 'Rex follows the smell of hot dogs to the mayor\'s rally.' },
  { id: 'gus_finds', all: ['gus_searching', 'rex_at_rally'], delay: 8, adds: ['gus_at_rally'], icon: 'gus', text: 'Gus finally finds Rex... in the front row of his estranged daughter\'s rally. Gus is Mayor Pell\'s father.' },
  { id: 'gus_papers', all: ['papers_gone', 'gus_at_park'], delay: 5, adds: ['gus_bored'], icon: 'newspaper', text: 'At the park, Gus goes to read his morning paper. The box was empty. He has nothing to do all day.' },
  { id: 'gus_bored_rally', all: ['gus_bored', 'rally_on'], adds: ['gus_at_rally'], icon: 'gus', text: 'Bored out of his mind, Gus wanders over to see what his estranged daughter, the mayor, is up to.' },
  { id: 'gus_cafe_rally', all: ['gus_stays', 'rally_on'], adds: ['gus_at_rally', 'rex_at_rally'], removes: ['rex_tied', 'gus_in_cafe'], icon: 'gus', text: 'Still stuck at the café, Gus hears the rally start. He drags Rex off to see his estranged daughter, the mayor.' },
  { id: 'gus_heckle', all: ['gus_at_rally', 'rally_on'], at: t('12:15'), adds: ['gus_famous'], counters: { scandal: 1 }, icon: 'loud', ending: 'family_feud', text: 'Gus heckles from the front row: "Barbara! You still owe me twenty dollars! And you never call!" The press finds out who he is.' },
  { id: 'rex_sandwich', all: ['rex_at_rally', 'rally_on'], none: ['cat_on_stage'], at: t('12:20'), adds: ['rex_famous'], icon: 'sandwich', text: 'Rex leaps onto the stage and steals the mayor\'s sandwich mid-sentence.' },
  { id: 'rex_news', all: ['rex_famous'], at: t('18:00'), icon: 'tv', ending: 'rex_news', text: 'Rex is on the 6 o\'clock news. The clip has a million views by 7.' },

  // ── The mail ──────────────────────────────────────────────────
  { id: 'ruiz_posts', none: ['postbox_jammed'], at: t('7:50'), adds: ['resignation_posted'], icon: 'scientist', world: true, text: 'Dr. Ruiz, the observatory astronomer, posts her resignation. Thirty years listening for aliens. Nothing. She is done.' },
  { id: 'ruiz_jam', all: ['postbox_jammed'], at: t('7:50'), adds: ['ruiz_stays'], icon: 'scientist', text: 'Dr. Ruiz tries to post her resignation letter. The slot is jammed. "Fine. Tomorrow." She will work one more night.' },
  { id: 'mail_pickup', none: ['postbox_jammed'], at: t('8:00'), adds: ['mail_bag'], icon: 'mail', world: true, text: 'Dot the mail carrier empties the postbox.' },
  { id: 'dot_gum', all: ['postbox_jammed'], at: t('8:00'), icon: 'mail', text: 'Dot spends twenty minutes prying gum out of the postbox slot. She is not happy.' },
  { id: 'dot_sign', all: ['sign_down', 'mail_bag'], none: ['mail_scattered'], delay: 1, adds: ['mail_scattered'], icon: 'mail', text: 'Dot trips over the knocked-down café sign. Letters everywhere.' },
  { id: 'dot_soap', all: ['sidewalk_soapy', 'mail_bag'], none: ['mail_scattered'], delay: 1, adds: ['mail_scattered'], icon: 'soap', text: 'Dot hits the soapsuds and goes down. Letters everywhere.' },
  { id: 'note_delivered', all: ['mail_bag', 'note_in_post'], none: ['mail_scattered'], at: t('8:30'), adds: ['priya_note'], icon: 'loveletter', text: 'Dot delivers your anonymous love note to Priya, the barista.' },
  { id: 'note_flies', all: ['mail_scattered', 'note_in_post'], delay: 1, adds: ['note_flying'], icon: 'loveletter', text: 'Your love note catches the breeze and flutters down Maple Street.' },
  { id: 'resign_lost', all: ['mail_scattered', 'resignation_posted'], delay: 2, adds: ['ruiz_stays'], icon: 'memo', text: 'Dr. Ruiz\'s resignation letter blows down a storm drain. The observatory will never get it.' },
  { id: 'priya_looks', all: ['priya_note', 'marco_up'], delay: 5, adds: ['priya_thinks_marco'], icon: 'barista', text: 'Priya reads the note, looks up, and sees Marco waving from the scaffold across the street. She decides it was him.' },
  { id: 'priya_latte', all: ['priya_thinks_marco'], none: ['marco_dangling'], at: t('11:00'), adds: ['date_pm'], icon: 'coffee', text: 'Priya brings Marco a free latte and a shy smile. He has no idea what is going on. He says yes anyway.',
    variants: [{ all: ['marco_saved'], text: 'Priya runs over the moment Marco is down safe, with a latte and a hug. He has no idea why. He says yes anyway.' }] },
  { id: 'date_pm', all: ['date_pm'], at: t('19:00'), icon: 'hearts', ending: 'love_pm', text: 'Priya and Marco go on a date. Neither of them ever finds out who wrote the note.' },
  { id: 'note_catch', all: ['note_flying', 'theo_jogging', 'lena_at_stop'], none: ['theo_down'], adds: ['met_lt'], icon: 'loveletter', text: 'Theo the jogger snatches your note out of the air and hands it to Lena. She reads it. She looks at him. He looks at her.' },
  { id: 'note_face', all: ['note_flying', 'theo_down', 'lena_at_stop'], adds: ['met_lt'], icon: 'loveletter', text: 'Your note lands on Theo\'s face as he lies on the sidewalk. Lena comes over to read it to him. They both go red.' },
  { id: 'note_river', all: ['note_flying'], none: ['lena_at_stop'], delay: 10, icon: 'duck', text: 'Your note blows all the way into the river. Somewhere, a duck is very flattered.' },

  // ── Theo and Lena ─────────────────────────────────────────────
  { id: 'theo_jogs', at: t('8:05'), adds: ['theo_jogging'], icon: 'runner', world: true, text: 'Theo, Channel 6\'s weather intern, jogs past on his morning run.' },
  { id: 'theo_slips', all: ['theo_jogging'], any: ['peel_down', 'sign_down', 'sidewalk_soapy'], adds: ['theo_down'], icon: 'cartwheel', text: 'Theo goes down hard.',
    variants: [{ all: ['peel_down'], text: 'Theo steps on your banana peel and goes fully airborne.' },
               { all: ['sign_down'], text: 'Theo trips over the knocked-down café sign.' },
               { all: ['sidewalk_soapy'], text: 'Theo hits the soapsuds and slides ten feet on his back.' }] },
  { id: 'theo_cafe', all: ['theo_jogging', 'sign_free'], none: ['theo_down'], delay: 1, adds: ['theo_in_cafe'], icon: 'coffee', text: 'Theo smells FREE COFFEE and joins the line.' },
  { id: 'theo_gone', all: ['theo_jogging'], at: t('8:07'), removes: ['theo_jogging'], silent: true },
  { id: 'lena_helps', all: ['theo_down', 'lena_at_stop'], any: ['lena_calm', 'lena_fed'], delay: 1, adds: ['met_lt'], icon: 'lena', text: 'Lena, steady thanks to you, rushes over to help him up. They laugh about it. They swap numbers.' },
  { id: 'theo_limps', all: ['theo_down'], none: ['met_lt'], delay: 3, adds: ['theo_hurt'], icon: 'bandage', text: 'Nobody helps. Theo limps home with a twisted ankle.' },
  { id: 'weather', all: ['theo_hurt'], at: t('18:00'), icon: 'football', ending: 'weather_sports', text: 'With Theo out, the sports guy does the weather: "Tomorrow, a seventy percent chance of touchdowns."' },
  { id: 'lena_cafe', all: ['timetable_wrong', 'lena_at_stop'], delay: 10, adds: ['lena_in_cafe'], removes: ['lena_at_stop'], icon: 'busstop', text: 'Lena checks the timetable (next bus 8:45?) and goes into the café to wait.' },
  { id: 'cafe_meet', all: ['theo_in_cafe', 'lena_in_cafe'], delay: 5, adds: ['met_lt'], icon: 'coffee', text: 'The café is so packed that Theo has to share a table with Lena. They talk for forty minutes.' },
  { id: 'bus', all: ['lena_at_stop'], none: ['gridlock'], at: t('8:15'), adds: ['lena_on_bus'], removes: ['lena_at_stop'], icon: 'bus', world: true, text: 'The 8:15 bus arrives. Lena gets on.' },
  { id: 'bus_late', all: ['lena_at_stop', 'gridlock'], at: t('8:50'), adds: ['lena_late'], removes: ['lena_at_stop'], icon: 'bus', text: 'Stuck in gridlock, the 8:15 bus finally shows up at 8:50. Lena is going to be late.' },
  { id: 'bus_845', all: ['lena_in_cafe'], at: t('8:45'), adds: ['lena_late'], removes: ['lena_in_cafe'], icon: 'bus', text: 'Lena catches the 8:45 bus. Her interview is at 9:00, across town.' },
  { id: 'hired', all: ['lena_on_bus'], any: ['lena_calm', 'lena_fed'], at: t('9:00'), adds: ['lena_hired'], icon: 'lena', text: 'Lena walks into her interview at the Pell campaign calm and ready. She is hired on the spot as the mayor\'s speechwriter.',
    variants: [{ all: ['lena_fed'], none: ['lena_calm'], text: 'Lena walks into her interview with a full stomach and a clear head. She is hired on the spot as the mayor\'s speechwriter.' }] },
  { id: 'not_hired', all: ['lena_on_bus'], none: ['lena_calm', 'lena_fed'], at: t('9:00'), icon: 'lena', world: true, text: 'Lena\'s stomach growls through the entire interview. They will "be in touch."' },
  { id: 'lena_late_job', all: ['lena_late'], at: t('9:30'), adds: ['lena_no_job'], icon: 'lena', text: 'Lena arrives half an hour late. The job goes to someone else.' },
  { id: 'speech', all: ['lena_hired'], at: t('11:00'), adds: ['good_speech'], icon: 'memo', text: 'Lena rewrites the mayor\'s rally speech in an hour. It is genuinely good.' },
  { id: 'speech_lands', all: ['good_speech', 'rally_on'], at: t('12:10'), counters: { scandal: -1 }, icon: 'mic', text: 'Pell delivers Lena\'s speech. The crowd eats it up.' },
  { id: 'lena_job', all: ['lena_hired'], at: t('17:00'), icon: 'briefcase', ending: 'lena_job', text: 'Lena\'s first day as a speechwriter ends with her words on the evening news.' },
  { id: 'date_lt', all: ['met_lt'], at: t('19:00'), icon: 'couple', ending: 'love_lt', text: 'Lena and Theo go on a date.',
    variants: [{ all: ['lena_hired'], text: 'Lena and Theo go on a date to celebrate her new job.' },
               { all: ['lena_no_job'], text: 'Lena and Theo go on a date. He spends it cheering her up about the job. It works.' }] },

  // ── Free coffee ───────────────────────────────────────────────
  { id: 'cafe_line', all: ['sign_free'], delay: 20, adds: ['cafe_packed'], icon: 'people', text: 'Word spreads fast: FREE COFFEE. The line wraps around the block.' },
  { id: 'cafe_bust', all: ['cafe_packed'], at: t('10:00'), icon: 'coffee', ending: 'cafe_bust', text: 'Bean There gives away 412 coffees before the owner notices the sign.' },

  // ── The hydrant, the flood and the substation ─────────────────
  { id: 'flood', all: ['hydrant_gushing'], delay: 30, adds: ['street_flooded'], icon: 'wave', text: 'Maple Street floods ankle-deep.' },
  { id: 'fire_hydrant', all: ['hydrant_gushing'], none: ['fire_truck', 'gridlock'], at: t('8:30'), adds: ['fire_truck'], icon: 'firetruck', text: 'Someone finally calls in the hydrant. Engine 9 arrives.' },
  { id: 'fire_hydrant_slow', all: ['hydrant_gushing', 'gridlock'], none: ['fire_truck'], at: t('9:30'), adds: ['fire_truck'], icon: 'firetruck', text: 'Engine 9 fights through the gridlock to the gushing hydrant.' },
  { id: 'hydrant_shut', all: ['hydrant_gushing', 'fire_truck'], delay: 15, adds: ['hydrant_shut'], removes: ['hydrant_gushing'], icon: 'firefighter', text: 'Firefighters wrench the hydrant shut.' },
  { id: 'vault', all: ['street_flooded'], delay: 40, adds: ['substation_wet'], icon: 'plug', text: 'Floodwater pours through a grate into the electrical substation vault under the street. Nobody notices.' },
  { id: 'drain', all: ['street_flooded', 'hydrant_shut'], delay: 60, removes: ['street_flooded'], silent: true },
  { id: 'water_park', all: ['street_flooded'], none: ['cash_storm'], at: t('9:00'), icon: 'droplet', ending: 'water_park', text: 'Kids in swimsuits turn Maple Street into a water park.' },
  { id: 'pump', all: ['substation_wet', 'fire_truck'], none: ['cat_stuck', 'marco_dangling', 'gridlock'], at: t('11:00'), before: t('11:10'), adds: ['vault_pumped'], removes: ['substation_wet'], icon: 'firefighter', text: 'Before leaving, the fire crew pumps out the flooded substation vault. Disaster averted, and nobody ever knows.' },
  { id: 'pump_busy', all: ['substation_wet', 'fire_truck'], any: ['cat_stuck', 'marco_dangling'], at: t('11:00'), before: t('11:10'), icon: 'firefighter', text: 'The crew meant to pump out the flooded substation, but they are busy with a rescue. They forget.' },
  { id: 'pump_jam', all: ['substation_wet', 'gridlock'], none: ['vault_pumped'], at: t('11:05'), before: t('11:10'), icon: 'traffic', text: 'The pump truck for the substation is stuck in gridlock. It turns back.' },
  { id: 'lights_on', at: t('20:00'), adds: ['festival_lights'], icon: 'bulb', world: true, text: 'The Maple Festival switches on ten thousand lights.' },
  { id: 'blackout', all: ['substation_wet', 'festival_lights'], delay: 2, adds: ['blackout'], icon: 'night', ending: 'blackout', text: 'The festival lights hit the waterlogged substation. It shorts out. The entire city goes dark.' },

  // ── Marco ─────────────────────────────────────────────────────
  { id: 'marco_starts', at: t('7:15'), adds: ['marco_up'], icon: 'worker', world: true, text: 'Marco starts washing the bank\'s windows from his scaffold.' },
  { id: 'dangle', all: ['rope_loose', 'marco_up'], at: t('10:45'), adds: ['marco_dangling'], removes: ['marco_up'], icon: 'climber', text: 'The loosened rope gives way. Marco\'s scaffold tips, and he dangles six floors up!' },
  { id: 'marco_call', all: ['marco_dangling'], none: ['fire_truck'], delay: 2, adds: ['fire_called_marco'], icon: 'phone', text: 'Someone on the sidewalk calls 911.' },
  { id: 'marco_fire', all: ['fire_called_marco'], none: ['fire_truck'], delay: 15, adds: ['fire_truck'], icon: 'firetruck', text: 'Engine 9 races to the bank.' },
  { id: 'marco_saved', all: ['marco_dangling', 'fire_truck'], at: t('11:20'), adds: ['marco_saved'], removes: ['marco_dangling'], icon: 'ladder', ending: 'marco_saved', text: 'Firefighters bring Marco down safe, if a little green.' },
  { id: 'photo_op', all: ['marco_saved', 'news_van'], none: ['van_broken'], delay: 5, counters: { scandal: -1 }, icon: 'camera', text: 'Mayor Pell, early for her rally, hugs Marco for the Channel 6 cameras.' },

  // ── Pigeons ───────────────────────────────────────────────────
  { id: 'poop', all: ['pigeons_scattered', 'car_parked'], delay: 2, adds: ['car_covered'], icon: 'poo', text: 'The panicked flock passes directly over the mayor\'s campaign car. Direct hits. All of them.' },
  { id: 'poop_rally', all: ['car_covered', 'car_parked'], at: t('11:45'), counters: { scandal: 1 }, icon: 'car', ending: 'poop_car', text: 'Sal drives Mayor Pell to her rally without looking at the car. Her face on the door is... decorated. Every phone in the plaza comes out.' },
  { id: 'pigeons_follow', all: ['pigeons_fed', 'rally_on'], delay: 5, adds: ['pigeons_at_rally'], icon: 'pigeon', text: 'Your well-fed pigeons follow the crowd to the rally, hoping for more crumbs.' },
  { id: 'cake_attack', all: ['pigeons_at_rally', 'cake_at_rally'], delay: 5, counters: { scandal: 1 }, icon: 'cake', ending: 'pigeon_cake', text: 'Fifty pigeons dive-bomb the six-tier cake. Frosting everywhere. The mayor flees the stage.' },
  { id: 'pigeon_head', all: ['pigeons_at_rally'], none: ['cake_at_rally'], delay: 8, counters: { scandal: -1 }, icon: 'pigeon', ending: 'pigeon_head', text: 'A pigeon lands on Mayor Pell\'s head mid-speech and stays there. She keeps going. The crowd goes wild.' },

  // ── The campaign car ──────────────────────────────────────────
  { id: 'car_fountain', all: ['car_rolling'], delay: 2, adds: ['car_in_fountain'], removes: ['car_rolling'], icon: 'fountain', text: 'The campaign car rolls silently down Maple Street and splashes into the plaza fountain.' },
  { id: 'sal_finds', all: ['car_in_fountain'], at: t('7:40'), adds: ['tow_called'], icon: 'phone', text: 'Sal, the mayor\'s driver, finds the car in the fountain and calls a tow truck.' },
  { id: 'tow', all: ['tow_called'], none: ['gridlock'], at: t('9:00'), adds: ['plaza_blocked'], icon: 'tow', ending: 'car_fountain', text: 'The tow truck hauls the dripping campaign car out of the fountain, and parks across the plaza entrance to do it.' },
  { id: 'tow_slow', all: ['tow_called', 'gridlock'], at: t('10:30'), icon: 'tow', ending: 'car_fountain', text: 'The tow truck finally fights through the gridlock and hauls the campaign car out of the fountain.' },
  { id: 'fountain_filmed', all: ['car_in_fountain', 'news_van'], none: ['van_broken'], before: t('9:00'), counters: { scandal: 1 }, icon: 'camera', text: 'Channel 6, chasing your tip, films the mayor\'s face bobbing in the fountain. Live.' },
  { id: 'mayor_walks', all: ['car_in_fountain'], at: t('11:40'), adds: ['mayor_walks'], icon: 'mayor', text: 'With her car out of action, Mayor Pell walks to her own rally.' },
  { id: 'mayor_slips', all: ['mayor_walks', 'peel_down'], delay: 5, counters: { scandal: 1 }, icon: 'banana', ending: 'mayor_slip', text: '...and steps on your banana peel. Thirty people film it.' },

  // ── Gridlock ──────────────────────────────────────────────────
  { id: 'balloon_wire', all: ['balloons_free', 'pigeons_on_wire'], delay: 5, adds: ['pigeons_scattered'], removes: ['pigeons_on_wire'], icon: 'balloon', text: 'Two hundred balloons rise past the wire. The pigeons panic.' },
  { id: 'balloon_lines', all: ['balloons_free'], delay: 20, adds: ['lights_out'], icon: 'zap', text: 'Your balloons tangle in the power line over the intersection. Sparks! The traffic lights die.' },
  { id: 'gridlock', any: ['lights_blinking', 'lights_out'], delay: 10, adds: ['gridlock'], icon: 'traffic', text: 'With no working lights, downtown traffic locks up solid.' },
  { id: 'gridlock_blame', all: ['gridlock'], at: t('17:00'), counters: { scandal: 1 }, icon: 'traffic', ending: 'gridlock', text: 'The evening commute takes three hours. Voters blame City Hall.' },

  // ── News van ──────────────────────────────────────────────────
  { id: 'van_tip', all: ['news_tipped'], none: ['gridlock'], at: t('8:50'), adds: ['news_van'], icon: 'satellite', text: 'Channel 6 takes your tip seriously. A news van parks on Maple Street, looking for "something big."' },
  { id: 'van_tip_slow', all: ['news_tipped', 'gridlock'], none: ['news_van'], at: t('10:00'), adds: ['news_van'], icon: 'satellite', text: 'After an hour in gridlock, the Channel 6 van chasing your tip reaches Maple Street.' },
  { id: 'van', none: ['news_van', 'gridlock'], at: t('11:30'), adds: ['news_van'], icon: 'satellite', world: true, text: 'Channel 6\'s van arrives to cover the rally.' },
  { id: 'van_slow', all: ['gridlock'], none: ['news_van'], at: t('12:30'), adds: ['news_van'], icon: 'satellite', text: 'Channel 6\'s van crawls in at 12:30. They missed the rally.' },
  { id: 'van_snag', all: ['banner_hanging', 'news_van'], adds: ['van_broken'], removes: ['banner_hanging'], icon: 'satellite', text: 'The van\'s antenna mast snags the dangling banner and snaps clean off. No live broadcasts today.' },

  // ── Fireworks and the armored truck ───────────────────────────
  { id: 'truck_snag', all: ['banner_hanging'], none: ['gridlock', 'plaza_blocked'], at: t('9:00'), adds: ['fireworks_spilled'], removes: ['banner_hanging'], icon: 'fireworks', text: 'Hal\'s fireworks truck snags the dangling banner. Crates tumble into the street.' },
  { id: 'curb', all: ['plaza_blocked'], none: ['gridlock', 'fireworks_spilled'], at: t('9:00'), adds: ['fireworks_curb'], icon: 'fireworks', text: 'Hal can\'t get his fireworks truck past the tow truck, so he stacks the crates on the Maple Street curb.' },
  { id: 'soaked', all: ['fireworks_spilled', 'street_flooded'], delay: 3, adds: ['fireworks_ruined'], removes: ['fireworks_spilled'], icon: 'wave', text: 'The crates land in the flood. Every firework is soaked.' },
  { id: 'hal_coffee', all: ['fireworks_spilled', 'cafe_packed'], delay: 5, adds: ['hal_distracted'], icon: 'coffee', text: 'Hal decides the crates can wait. FREE COFFEE.' },
  { id: 'hal_rex', all: ['fireworks_spilled', 'rex_roaming'], delay: 3, adds: ['hal_distracted'], icon: 'dog', text: 'Rex grabs a rocket in his mouth and bolts. Hal gives chase for an hour.' },
  { id: 'hal_cleans', all: ['fireworks_spilled'], none: ['hal_distracted'], delay: 25, removes: ['fireworks_spilled'], icon: 'fireworks', text: 'Hal gathers up every crate and carries them to the plaza. Close call.' },
  { id: 'bang', all: ['fireworks_spilled'], none: ['gridlock'], at: t('10:00'), adds: ['truck_blown'], removes: ['fireworks_spilled'], icon: 'collision', text: 'The bank\'s armored truck rolls right over the fireworks in the street. BANG. BANG. BANG.' },
  { id: 'curb_bang', all: ['fireworks_curb', 'cafe_packed'], none: ['gridlock'], at: t('10:00'), adds: ['truck_blown'], removes: ['fireworks_curb'], icon: 'collision', text: 'To get around the coffee line, the armored truck mounts the curb, right over Hal\'s crates. BANG.' },
  { id: 'curb_ok', all: ['fireworks_curb'], at: t('10:30'), removes: ['fireworks_curb'], icon: 'fireworks', text: 'The tow truck leaves, and Hal hauls his crates into the plaza.' },
  { id: 'cash', all: ['truck_blown'], delay: 1, adds: ['cash_storm'], icon: 'money', ending: 'cash_storm', text: 'The armored truck\'s doors blow open. Two million dollars flutter down over Maple Street.' },
  { id: 'frenzy', all: ['cash_storm'], delay: 30, adds: ['gridlock'], icon: 'people', text: 'Half the city drops everything to come grab cash. Traffic stops dead.' },
  { id: 'cancel', any: ['fireworks_ruined', 'truck_blown'], at: t('17:00'), counters: { scandal: 1 }, icon: 'fireworks', ending: 'festival_cancelled', text: 'City Hall cancels the Maple Festival fireworks. There are no fireworks left.',
    variants: [{ all: ['fireworks_ruined'], text: 'City Hall cancels the Maple Festival fireworks. They are all waterlogged.' }] },

  // ── Bakery and cake ───────────────────────────────────────────
  { id: 'bakery_open', at: t('9:00'), adds: ['bakery_open'], icon: 'croissant', world: true, text: 'Crumb & Co. opens for the day.' },
  { id: 'salty', all: ['salt_swap', 'bakery_open'], adds: ['salty'], icon: 'salt', text: 'Every croissant at Crumb & Co. comes out of the oven made with salt instead of sugar.' },
  { id: 'salt_trend', all: ['salty', 'news_van'], none: ['van_broken'], before: t('10:30'), adds: ['bakery_famous'], icon: 'salt', ending: 'salt_trend', text: 'The Channel 6 crew grabs breakfast at Crumb & Co. The anchor\'s face at first bite goes viral. By lunch, people are lining up to try one.' },
  { id: 'bakery_closes', all: ['salty'], none: ['bakery_famous'], at: t('10:30'), adds: ['bakery_closed'], icon: 'croissant', ending: 'bakery_closed', text: 'Customers revolt. Crumb & Co. closes for the day.' },
  { id: 'cake', all: ['cake_ordered'], none: ['bakery_closed'], at: t('11:50'), adds: ['cake_at_rally'], icon: 'cake', text: 'Crumb & Co. delivers a six-tier cake to the rally. The bill goes to City Hall: $4,000.' },
  { id: 'no_cake', all: ['cake_ordered', 'bakery_closed'], at: t('11:50'), icon: 'cake', text: 'The giant cake never comes. Crumb & Co. closed early.' },
  { id: 'spit', all: ['cake_at_rally', 'salt_swap', 'rally_on'], at: t('12:20'), adds: ['spit'], counters: { scandal: 2 }, icon: 'splash', text: 'Pell cuts the cake and takes a big ceremonial bite. It is pure salt. She sprays it over the front row.' },
  { id: 'spit_viral', all: ['spit', 'news_van'], none: ['van_broken'], delay: 5, icon: 'globe', ending: 'spit_take', text: 'The clip airs on every network on Earth before dinner.' },
  { id: 'cake_bill', all: ['cake_at_rally'], at: t('17:30'), counters: { scandal: 1 }, icon: 'tv', ending: 'cakegate', text: 'Channel 6 asks who paid for a $4,000 rally cake. The answer: taxpayers.' },

  // ── The rally and the election ────────────────────────────────
  { id: 'rally', at: t('12:00'), adds: ['rally_on'], icon: 'mic', world: true, text: 'Mayor Pell takes the stage in the plaza for her final rally.' },
  { id: 'rally_end', all: ['rally_on'], at: t('13:00'), removes: ['rally_on'], silent: true },
  { id: 'polls', at: t('20:00'), adds: ['polls_closed'], icon: 'ballot', world: true, text: 'The polls close.' },
  { id: 'lose', all: ['polls_closed'], min: { scandal: 3 }, icon: 'ballot', ending: 'mayor_loses', text: 'Mayor Pell loses re-election in a stunner.' },
  { id: 'gus_wins', all: ['polls_closed', 'gus_famous'], min: { scandal: 3 }, delay: 1, icon: 'crown', ending: 'gus_mayor', text: 'Thousands write in the cranky old man from the rally. Gus is the new mayor. "I didn\'t even want it."' },
  { id: 'narrow', all: ['polls_closed'], min: { scandal: 1 }, max: { scandal: 2 }, icon: 'ballot', ending: 'mayor_narrow', text: 'Mayor Pell squeaks back into office by a few hundred votes.' },
  { id: 'landslide', all: ['polls_closed'], max: { scandal: -1 }, icon: 'trophy', ending: 'landslide', text: 'Mayor Pell wins re-election in a landslide.' },
  { id: 'reelected', all: ['polls_closed'], min: { scandal: 0 }, max: { scandal: 0 }, icon: 'ballot', world: true, text: 'Mayor Pell wins re-election, as expected.' },

  // ── The observatory ───────────────────────────────────────────
  { id: 'ruiz_shift', all: ['ruiz_stays'], at: t('21:00'), adds: ['ruiz_observing'], icon: 'telescope', text: 'The observatory calls: "Dr. Ruiz, you\'re on tonight." She never resigned, so she drives up the mountain.',
    variants: [{ all: ['postbox_jammed'], text: 'Dr. Ruiz, still employed thanks to a jammed postbox, drives up the mountain for one more night shift.' }] },
  { id: 'signal', all: ['ruiz_observing', 'blackout'], at: t('22:30'), adds: ['signal'], icon: 'satellite', text: 'With the city dark for the first time in fifty years, the sky is perfect. Ruiz\'s dish picks up a pattern. A repeating one.' },
  { id: 'contact', all: ['signal'], at: t('23:30'), icon: 'alien', ending: 'first_contact', text: 'It is not noise. It is a reply. First contact.' },
  { id: 'ruiz_nothing', all: ['ruiz_observing'], none: ['blackout'], at: t('23:00'), icon: 'telescope', ending: 'ruiz_stays', text: 'The city glow drowns out the sky, as usual. Ruiz hears nothing. But she is glad she stayed.' },
];

const endings = {
  quiet:              { scale: 1, icon: 'sun', title: 'Just Another Tuesday', blurb: 'Nothing you did mattered much. Maple Street shrugged and carried on.' },
  sunbathe:           { scale: 1, icon: 'cat', title: 'A Very Relaxed Cat', blurb: 'Mr. Whiskers had the best day of anyone on Maple Street.' },
  love_pm:            { scale: 2, icon: 'hearts', title: 'Love From Above', blurb: 'A barista, a window washer and a note neither of them wrote.' },
  love_lt:            { scale: 2, icon: 'couple', title: 'Two Strangers, One Table', blurb: 'A nervous job seeker and a weather intern. Forecast: warm.' },
  weather_sports:     { scale: 2, icon: 'football', title: 'Weather by the Sports Guy', blurb: 'Channel 6 viewers prepare for a cold front and a two-point conversion.' },
  lena_job:           { scale: 2, icon: 'briefcase', title: 'Lena Gets the Job', blurb: 'One good morning, one great interview, one new speechwriter.' },
  cafe_bust:          { scale: 2, icon: 'coffee', title: '412 Free Coffees', blurb: 'Bean There will remember this day. So will the owner\'s accountant.' },
  water_park:         { scale: 2, icon: 'droplet', title: 'Maple Street Water Park', blurb: 'Best day of the summer, according to every kid on the block.' },
  marco_saved:        { scale: 2, icon: 'ladder', title: 'Window Washer Rescued', blurb: 'Marco is fine. Marco is taking tomorrow off.' },
  car_fountain:       { scale: 2, icon: 'fountain', title: 'The Campaign Car Goes for a Swim', blurb: 'The mayor\'s face, slightly damp.' },
  bakery_closed:      { scale: 2, icon: 'salt', title: 'Crumb & Co. Closes Early', blurb: 'Salt croissants did not catch on. Not today, anyway.' },
  ruiz_stays:         { scale: 2, icon: 'telescope', title: 'One More Night', blurb: 'Dr. Ruiz didn\'t quit. The sky stayed quiet, but she\'ll be back tomorrow.' },
  mayor_slip:         { scale: 2, icon: 'banana', title: 'Mayor Takes a Tumble', blurb: 'One banana peel, thirty phones, one very long afternoon for the press office.' },
  poop_car:           { scale: 3, icon: 'poo', title: 'The Decorated Campaign Car', blurb: 'The photo of the mayor\'s face, generously decorated by pigeons, is on every phone in the city.' },
  family_feud:        { scale: 3, icon: 'loud', title: 'Family Feud, Live', blurb: 'The mayor\'s estranged father, a front-row seat and twenty dollars he wants back.' },
  cakegate:           { scale: 3, icon: 'cake', title: 'Cakegate', blurb: 'Six tiers, four thousand dollars, zero explanations.' },
  pigeon_cake:        { scale: 3, icon: 'pigeon', title: 'Pigeons vs. Cake', blurb: 'The pigeons won. The cake did not.' },
  cat_news:           { scale: 3, icon: 'tv', title: 'Mr. Whiskers, Star', blurb: 'A cat from Maple Street leads the evening news.' },
  rex_news:           { scale: 3, icon: 'dog', title: 'Dog Steals the Show', blurb: 'Rex is famous. Rex does not care. Rex wants a sandwich.' },
  pigeon_head:        { scale: 3, icon: 'pigeon', title: 'A Pigeon Endorses Pell', blurb: 'The most popular politician in the city is a pigeon.' },
  gridlock:           { scale: 3, icon: 'traffic', title: 'Maple Street Gridlock', blurb: 'Three-hour commutes, and everyone knows whose fault it is (City Hall\'s).' },
  festival_cancelled: { scale: 3, icon: 'fireworks', title: 'No Fireworks This Year', blurb: 'The Maple Festival goes ahead in silence. Kids are furious.' },
  mayor_narrow:       { scale: 3, minor: true, icon: 'ballot', title: 'Pell Squeaks By', blurb: 'Bruised but re-elected. Close, but not close enough.' },
  landslide:          { scale: 3, icon: 'trophy', title: 'Pell in a Landslide', blurb: 'You meant well. You re-elected the mayor by thirty points.' },
  mayor_loses:        { scale: 4, icon: 'ballot', title: 'Pell Voted Out', blurb: 'Twelve years in office, undone on one Tuesday on Maple Street.' },
  gus_mayor:          { scale: 4, icon: 'crown', title: 'Mayor Gus', blurb: 'The city\'s new mayor is a grumpy retiree with a dog and no plan.' },
  blackout:           { scale: 4, icon: 'night', title: 'The City Goes Dark', blurb: 'A million people look up and see the stars.' },
  salt_trend:         { scale: 5, icon: 'salt', title: 'The Salt Croissant Craze', blurb: 'By Friday there are salt croissants in Paris.' },
  spit_take:          { scale: 5, icon: 'globe', title: 'The Spit Heard Round the World', blurb: 'Played on every network, in every language, forever.' },
  cash_storm:         { scale: 5, icon: 'money', title: 'It\'s Raining Money', blurb: 'Two million dollars over Maple Street, live on national TV.' },
  first_contact:      { scale: 6, icon: 'alien', title: 'First Contact', blurb: 'Because of you, humanity is not alone. Because of a fire hydrant, really.' },
};

const goals = [
  { id: 'love', title: 'Make two strangers fall in love', anyEnding: ['love_lt', 'love_pm'],
    hints: ['Somebody on this street is very easy to send a message to.', 'Dot picks up the post at 8:00 and delivers it by 8:30.', 'Post the love note. Priya will look up and see someone.'] },
  { id: 'cat', title: 'Get Mr. Whiskers on the evening news', ending: 'cat_news',
    hints: ['Mr. Whiskers wants to go outside. The birds on the wire look tasty.', 'A cat stuck on a wire draws a fire crew, but the cameras only come for the rally at 11:30.', 'Open the window and get Channel 6 here early. Or get the cat to the rally another way.'] },
  { id: 'festival', title: 'Cancel the Maple Festival fireworks', ending: 'festival_cancelled',
    hints: ['Hal delivers the fireworks at 9:00. The banner over the street hangs at just the right height to cause trouble.', 'Spilled fireworks can be ruined by water or by a heavy truck.', 'Cut the banner string and open the hydrant.'] },
  { id: 'cash', title: 'Make it rain money', ending: 'cash_storm',
    hints: ['The bank\'s armored truck comes at 10:00 sharp.', 'Hal cleans up spilled crates fast, unless something distracts him.', 'Cut the banner, then give Hal a reason to wander off: free coffee, or a loose dog.'] },
  { id: 'blackout', title: 'Black out the city', ending: 'blackout',
    hints: ['There is an electrical vault under Maple Street.', 'Floodwater reaches the vault, but the fire crew pumps it out at 11:00, if they are free.', 'Open the hydrant, then keep the crew busy at 11:00: a cat on a wire, a dangling window washer, or traffic.'] },
  { id: 'mayor', title: 'Vote Mayor Pell out of office', ending: 'mayor_loses',
    hints: ['Every embarrassment costs Pell votes. Three is enough. Some things you do will help her instead.', 'Pigeon droppings, gridlock, a family feud and expensive cake are all embarrassing.', 'Try: scare the pigeons, set the lights blinking, and order the cake.'] },
  { id: 'gus', title: 'Get Gus elected mayor', ending: 'gus_mayor',
    hints: ['Gus is the mayor\'s father. They don\'t speak. He\'d have plenty to say at her rally.', 'Gus goes to the rally if he\'s bored, if he can\'t leave the café, or if he\'s chasing Rex.', 'Get Gus to the rally and make sure Pell loses (three embarrassments).'] },
  { id: 'contact', title: 'Make contact with alien life', ending: 'first_contact',
    hints: ['Dr. Ruiz is quitting the observatory today. Her letter goes in the postbox at 7:50.', 'Keep Ruiz on the job, and give her a truly dark sky tonight.', 'Stop the resignation letter (jam the box or scatter the mail) and black out the city.'] },
];

const scene = `
  <div class="sky"></div><div class="sun"></div>
  <div class="bld cafe"><span class="awning"></span><span class="bname">BEAN THERE</span><span class="win w1"></span><span class="door"></span></div>
  <div class="bld bank"><span class="bname">FIRST MAPLE BANK</span><span class="cols"></span><span class="scaffold"></span></div>
  <div class="bld apts"><span class="wins"></span><span class="fire-escape"></span><span class="catwin"></span></div>
  <div class="bld bakery"><span class="awning"></span><span class="bname">CRUMB &amp; CO.</span><span class="win w1"></span></div>
  <svg class="wires" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 13 Q 26 17 52 13" /><path d="M29 6 Q 49 9 72 6" />
  </svg>
  <div class="banner" id="banner-deco"><span>MAPLE FESTIVAL TONIGHT</span></div>
  <div class="sidewalk"></div><div class="street"><span class="lane"></span><span class="crosswalk"></span></div>
  <div class="pole"></div>
  <div class="shelter"></div>
  <div class="plaza mono">PLAZA →<small>rally at noon</small></div>
  <!-- decorative townsfolk (not clickable) -->
  <img class="deco" src="/assets/butterfly/icons/gus.svg" alt="" style="left:13%;top:50%">
  <img class="deco" src="/assets/butterfly/icons/worker.svg" alt="" style="left:42%;top:18.5%">
  <img class="deco" src="/assets/butterfly/icons/barista.svg" alt="" style="left:3%;top:52%">
  <img class="deco you" src="/assets/butterfly/icons/you.svg" alt="" style="left:61%;top:69%">`;

import beats from './block-beats.js';
import * as world from './block-world.js';

export default {
  id: 'block',
  title: 'The Block',
  place: 'Maple Street · Tuesday · Election Day',
  intro: 'It\'s 7:00 on Maple Street. Polls close at 8 tonight, the mayor has a rally at noon, and the Maple Festival fireworks start at dusk. You have time for three small things.',
  start: t('7:00'),
  end: t('23:59'),
  budget: 3,
  initial: ['rex_tied', 'gus_in_cafe', 'lena_at_stop', 'pigeons_on_wire', 'cat_on_sill', 'car_parked', 'banner_up'],
  counters: { scandal: 0 },
  quietEnding: 'quiet',
  scales: ['You', 'Street', 'Neighborhood', 'City', 'World', 'Cosmos'],
  paper: 'The Maple Leaf',
  date: 'Tuesday · Election Day',
  scene, sceneClass: 'lv-block',
  // The living world: an SVG street with a cast, routines, sound, and a beat for every nudge and rule.
  living: { ...world, beats, where: 'On Maple Street' },
  // Show a nudge in the scene before you play it.
  objects, rules, endings, goals,
};
