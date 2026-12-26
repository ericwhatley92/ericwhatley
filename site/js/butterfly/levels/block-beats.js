// block-beats.js: what you see happen on Maple Street in watch mode. Script language: stage.js.
// Street map (percent of the scene): café 0–27, bank 27–52, apartments 52–75, bakery 75–100.
// Sidewalk y ≈ 70–76, street lane y ≈ 86–90. The park is off the left edge, the plaza off the right.

const rally = (...icons) => `cut "At the rally in the plaza" ${icons.join(' ')}`;
const tv = (...icons) => `cut "Channel 6 · 6 o'clock news" tv ${icons.join(' ')}`;
const observatory = (...icons) => `cut "The observatory, on the hill" telescope ${icons.join(' ')}`;
const fireIn = (x) => `enter truck firetruck -12 88; drive truck ${x} 88 1.2 & emote truck siren`;
const vanIn = 'enter van satellite -12 88; drive van 50 87 1.3';
const lenaBus = 'enter bus bus -14 87; drive bus 82 87 1.4; hide lena; drive bus 114 87 1.2';

export default {
  alias: { cat: 'window' },
  hide: ['banner', 'banana'],
  reset: [['#banner-deco', 'hanging'], ['#banner-deco', 'gone']],
  cast: {
    gus: { icon: 'gus', x: 13, y: 50 },
    marco: { icon: 'worker', x: 42, y: 18.5 },
    priya: { icon: 'barista', x: 3, y: 52 },
    you: { icon: 'you', x: 61, y: 69 },
  },
  steps: {
    // ── your nudges (you walk over first; a sparkle follows) ──
    'rex.untie': 'hop rex & say rex "Woof!"',
    'rex.pet': 'emote rex hearts & hop rex',
    'rex.bark': 'say you "WOOF!" & shake rex',
    'sign.free': 'emote sign coffee & say you "FREE COFFEE. Heh."',
    'sign.kick': 'tilt sign 90 & shake sign',
    'phone.tip': 'say you "Channel 6? Something BIG is happening on Maple Street."',
    'phone.cake': 'say you "Six tiers. Send the bill to City Hall."',
    'hydrant.open': 'shake hydrant & burst droplet 30.5 66 10',
    'rig.rope': 'shake rig & say you "Just a little looser…"',
    'rig.bucket': 'tilt rig 110 & burst soap 44 72 8',
    'pigeons.crumbs': 'burst croissant 18 72 6; fly pigeons 18 69',
    'pigeons.clap': 'say you "CLAP! CLAP!" & burst sparkle 15 30 4',
    'trafficbox.blink': 'shake trafficbox & emote trafficbox zap',
    'news.take': 'shake news & burst newspaper 56.5 64 6',
    'window.open': 'fly you 66 30 0.6; emote cat question; fall you 61 72 0.6',
    'window.tap': 'shake cat & say you "tap tap tap"',
    'postbox.note': 'burst loveletter 70.5 62 3 & emote postbox hearts',
    'postbox.jam': 'shake postbox & emote postbox closed',
    'banana.peel': 'emote you banana; spawn peel banana 63 80 & hop peel',
    'bakery.salt': 'burst salt 86 55 6',
    'busstop.change': 'emote busstop memo & say you "8:45. Perfect."',
    'lena.rehearse': 'say lena "…and that is why I am your best hire!" & emote lena sparkle',
    'lena.banana': 'emote lena banana & hop lena',
    'car.honk': 'shake car & say car "HOOONK!"',
    'car.brake': 'shake car',
    'banner.cut': 'cls #banner-deco hanging & burst scissors 49 10 1',
    'balloons.release': 'float balloon 93 60 14',
    'balloons.pop': 'burst collision 93 62 1 & fx flash',

    // ── noise ──
    noise_pigeons: 'float pigeon 15 11 9 & hide pigeons',
    noise_rex: 'hop rex & emote rex loud',
    noise_cat: 'hop cat & emote cat question',
    rex_barks: 'say rex "WOOF! WOOF! WOOF!" & shake rex',
    gus_storms: 'walk gus 21 67 0.7; say gus "Rex! Hush!"; walk gus -8 71 1.4 & walk rex -5 73 1.4',

    // ── the cat ──
    cat_pot: 'spawn pot plant 64 28 & shake cat',
    pot_car: 'fall pot 37 82 0.6; hide pot & burst plant 37 82 6 & shake car & say car "WEE-OO! WEE-OO!"',
    pot_curb: 'fall pot 37 80 0.6; hide pot & burst plant 37 80 6',
    cat_out: 'walk cat 59 28 0.8',
    cat_wire: 'fly cat 30 15 0.9; shake cat & say cat "MRRROW?!"',
    cat_banner: 'walk cat 52 14 0.8; walk cat 50 72 1.3; hop cat',
    cat_sun: 'emote cat sun; emote cat sleep',
    cat_call: 'cut "Third floor" phone cat',
    cat_fire: fireIn(28),
    cat_fire_slow: fireIn(28),
    cat_rescue: 'enter ff firefighter 30 80; fly ff 30 20 1; fall cat 30 72 0.9 & fall ff 33 72 0.9; burst hearts 30 66 5',
    cat_filmed: 'emote van camera & hop cat',
    cat_rally: rally('cat', 'mic'),
    cat_chase: rally('dog', 'cat', 'collision'),
    cat_held: rally('mayor', 'cat', 'hearts'),
    cat_news: tv('cat'),

    // ── Rex and Gus ──
    rex_charge: 'run rex 18 70 0.5; float pigeon 18 66 14 & say rex "WOOF!" & hide pigeons',
    rex_roam: 'run rex 34 71; run rex 58 73; run rex 110 74',
    gus_search: 'walk gus 21 67 0.7; say gus "Rex? REX?"; walk gus 110 71 2',
    gus_devoted: 'emote rex hearts & say gus "Fine. Another coffee."',
    gus_leaves: 'walk gus 21 67 0.7; walk gus -8 71 1.4 & walk rex -5 73 1.4',
    gus_slips: 'enter gus gus -8 71; walk gus 42 73 1; spin gus & burst soap 42 75 6; run rex 110 74 1.2',
    dot_chase: 'enter dot mail 72 71; enter rex dog 110 74; run rex 76 73 0.6 & say dot "AAAH!"; burst mail 72 70 10 & run dot -8 72 1.4 & run rex -5 74 1.4',
    rex_rally: 'enter rex dog -8 74; run rex 110 74 1.2 & emote rex hotdog',
    gus_finds: rally('gus', 'dog', 'mayor'),
    gus_papers: 'cut "In the park" gus newspaper',
    gus_bored_rally: rally('gus', 'mayor'),
    gus_cafe_rally: 'walk gus 21 67 0.7; walk gus 110 71 1.6 & walk rex 112 73 1.6',
    gus_heckle: rally('gus', 'loud', 'mayor'),
    rex_sandwich: rally('dog', 'sandwich', 'mayor'),
    rex_news: tv('dog'),

    // ── the mail ──
    ruiz_posts: 'enter ruiz scientist -8 72; walk ruiz 68 71; burst memo 70.5 63 1; walk ruiz 110 72',
    ruiz_jam: 'enter ruiz scientist -8 72; walk ruiz 68 71; shake postbox & say ruiz "Fine. Tomorrow."; walk ruiz -8 72',
    mail_pickup: 'enter dot mail 110 72; walk dot 73 71 1; shake postbox & burst mail 70.5 64 3',
    dot_gum: 'enter dot mail 110 72; walk dot 73 71 1; shake postbox & say dot "Who DOES this?"',
    dot_sign: 'enter dot mail 110 72; walk dot 12 72 1.6; spin dot & burst mail 12 70 10',
    dot_soap: 'enter dot mail 110 72; walk dot 44 73 1.2; spin dot & burst mail 44 70 10',
    note_delivered: 'enter dot mail 110 72; walk dot 18 68 1.6; emote priya loveletter',
    note_flies: 'spawn note loveletter 50 70; fly note 74 44 1.2',
    resign_lost: 'spawn letter memo 46 72; fall letter 50 92 0.8; hide letter',
    priya_looks: 'emote priya hearts; say marco "Hi!" & hop marco',
    priya_latte: 'walk priya 40 71 1.4; emote priya coffee & emote marco hearts',
    date_pm: 'cut "Tonight" barista hearts worker',
    note_catch: 'enter theo runner -8 72; run theo 72 72 0.9; fly note @theo 0.4; hide note & walk theo 81 70 0.5; emote lena hearts & emote theo hearts',
    note_face: 'fall note @theo 0.6; walk lena ~-3 72 0.8; emote lena hearts & emote theo hearts',
    note_river: 'fly note 112 30 1.2',

    // ── Theo and Lena ──
    theo_jogs: 'enter theo runner -8 72; run theo 48 72 1.2',
    theo_slips: 'run theo 62 75 0.5; fly theo 64 62 0.35; spin theo & fall theo 66 76 0.45; emote theo bandage',
    theo_cafe: 'run theo 20 68 0.8; hide theo',
    lena_helps: 'walk lena @theo 1; say lena "Are you OK?" & hop theo; emote lena phone & emote theo phone',
    theo_limps: 'walk theo 110 73 2.2 & emote theo bandage',
    weather: tv('football', 'storm'),
    lena_cafe: 'emote lena busstop; walk lena 20 68 1.6; hide lena',
    cafe_meet: 'cut "Inside Bean There" lena coffee runner',
    bus: lenaBus,
    bus_late: 'crowd car 0 50 88 4 & say lena "Come ON…"; ' + lenaBus,
    bus_845: 'enter lena lena 20 68; walk lena 82 68 1.2; ' + lenaBus,
    hired: 'cut "Pell campaign office, 9:00" lena briefcase star',
    not_hired: 'cut "Pell campaign office, 9:00" lena question',
    lena_late_job: 'cut "Pell campaign office, 9:30" lena closed',
    speech: 'cut "Pell campaign office" lena memo',
    speech_lands: rally('mic', 'mayor', 'star'),
    lena_job: 'cut "Pell campaign office" lena briefcase',
    date_lt: 'cut "Tonight" lena hearts runner',

    // ── free coffee ──
    cafe_line: 'crowd people 4 46 74 7 & emote sign coffee',
    cafe_bust: 'burst coffee 20 62 10 & emote sign money; leave',

    // ── the hydrant, the flood, the substation ──
    flood: 'fx flood & burst droplet 30.5 66 12',
    fire_hydrant: fireIn(24),
    fire_hydrant_slow: fireIn(24),
    hydrant_shut: 'enter ff firefighter 24 82; walk ff 33 73 0.6; shake hydrant & say ff "Got it!"',
    vault: 'cut "Under the street: the substation" plug wave',
    water_park: 'crowd kid 18 60 82 5 & burst splash 40 82 8; burst splash 30 80 8; leave',
    drain: 'fx drain',
    pump: 'cut "Under the street: the substation" firefighter plug',
    pump_busy: 'cut "Under the street: the substation" plug wave',
    pump_jam: 'cut "The pump truck" traffic tow',
    lights_on: 'fx lights',
    blackout: 'burst zap 50 10 10 & fx flash; fx dark; say you "Uh-oh."',

    // ── Marco ──
    marco_starts: 'emote marco sparkle',
    dangle: 'tilt marco 35 & fall marco 44 30 0.4; shake marco & say marco "HELP!"',
    marco_call: 'say priya "Hello, 911? There is a man hanging off the bank!"',
    marco_fire: fireIn(40),
    marco_saved: 'enter ff firefighter 40 82; fly ff 44 34 1; tilt marco 0; fall marco 42 72 1 & fall ff 46 72 1; burst hearts 43 66 4',
    photo_op: 'enter mayor mayor 110 72; walk mayor 46 73 1.2; emote mayor camera & emote marco hearts',

    // ── pigeons ──
    poop: 'float pigeon 15 11 6; drop poo 31 43 84 10 & say car "SPLAT"',
    poop_rally: 'enter mayor mayor -8 72; walk mayor 36 80 1.2; hide mayor; drive car 112 88 1.4',
    pigeons_follow: 'float pigeon 30 60 10',
    cake_attack: rally('pigeon', 'cake', 'mayor'),
    pigeon_head: rally('mayor', 'pigeon'),

    // ── the campaign car ──
    car_fountain: 'roll car 112 88 2',
    sal_finds: 'cut "The plaza fountain" fountain car phone',
    tow: 'cut "The plaza fountain" tow car',
    tow_slow: 'cut "The plaza fountain" tow car',
    fountain_filmed: 'cut "Channel 6, live" tv fountain',
    mayor_walks: 'enter mayor mayor -8 72; walk mayor 56 73 1.8',
    mayor_slips: 'walk mayor 62 78 0.5; fly mayor 64 64 0.35; spin mayor & fall mayor 66 78 0.4; burst camera 66 70 8',

    // ── gridlock ──
    balloon_wire: 'float balloon 93 60 12; float pigeon 15 11 8 & hide pigeons',
    balloon_lines: 'burst zap 52 46 8 & fx flash; emote trafficbox zap',
    gridlock: 'crowd car 2 98 88 6; say crowd1 "HONK!" & say crowd4 "HOOONK!"',
    gridlock_blame: 'cut "Evening rush hour" traffic car car',

    // ── news van ──
    van_tip: vanIn,
    van_tip_slow: vanIn,
    van: vanIn,
    van_slow: vanIn,
    van_snag: 'shake van & cls #banner-deco gone; burst collision 50 40 1 & say van "CRACK"',

    // ── fireworks and the armored truck ──
    truck_snag: 'enter hal truck -12 87; drive hal 48 87 1.1; shake hal & cls #banner-deco gone; spawn crates fireworks 48 87 & burst fireworks 48 84 6 & drive hal 114 87 1.2',
    curb: 'spawn crates fireworks 34 74 & emote crates fireworks',
    soaked: 'burst droplet 48 86 8 & emote crates droplet',
    hal_coffee: 'enter halm worker 50 76; walk halm 20 70 1.2; hide halm',
    hal_rex: 'enter rex dog 110 74; run rex @crates 0.7; run rex -8 74 1 & enter halm worker 50 76; run halm -8 76 1.3',
    hal_cleans: 'enter halm worker 50 76; walk halm @crates 0.6; fly crates 112 74 1 & walk halm 112 76 1',
    bang: 'enter armored lorry -14 87; drive armored @crates 1.2; fx flash & burst fireworks 48 84 14 & burst collision 48 82 3 & fx shake; hide crates',
    curb_bang: 'enter armored lorry -14 87; drive armored 34 80 1.2; fx flash & burst fireworks 34 76 14 & burst collision 34 76 3 & fx shake; hide crates',
    curb_ok: 'fly crates 112 74 1',
    cash: 'burst money @armored 16; drop money 8 96 90 30',
    frenzy: 'crowd people 8 92 78 9; say crowd0 "MINE!" & say crowd5 "FREE MONEY!"',
    cancel: 'cut "City Hall" fireworks closed',

    // ── bakery and cake ──
    bakery_open: 'emote bakery croissant',
    salty: 'emote bakery salt & burst croissant 86 55 4',
    salt_trend: tv('salt', 'croissant'),
    bakery_closes: 'emote bakery closed',
    cake: 'cut "Off to the rally" cake truck',
    no_cake: rally('cake', 'closed'),
    spit: rally('mayor', 'cake', 'splash'),
    spit_viral: 'cut "Everywhere on Earth" globe splash',
    cake_bill: tv('cake', 'money'),

    // ── the rally and the vote ──
    rally: rally('mayor', 'mic', 'people'),
    polls: 'cut "8 p.m.: the polls close" ballot',
    lose: 'cut "Election night" ballot mayor',
    gus_wins: 'cut "Election night" crown gus',
    narrow: 'cut "Election night" ballot mayor',
    landslide: 'cut "Election night" trophy mayor',
    reelected: 'cut "Election night" ballot mayor',

    // ── the observatory ──
    ruiz_shift: observatory('scientist', 'phone'),
    signal: observatory('satellite', 'star'),
    contact: observatory('alien', 'star'),
    ruiz_nothing: observatory('scientist'),
  },
};
