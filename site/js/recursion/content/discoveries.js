// The map's discoveries (r11.1, Eric: "what are you supposed to be able to do with the thing transmitting 42?
// ... something should happen when you find them"). Finding one opens its scene; Records keeps the scene and
// Grandma's note on it, and gives a hint for each one not yet found. Finding every one adds her last note.
// Words only: they pay nothing, as before. The ids are the achievements in content/achievements.js.
export const DISC_STORY = {
  m_hello: {
    hint: 'In the home region on the map, zoomed in close: one of the corner plots.',
    scene: 'A beige tower in the weeds, its fan still turning. On the screen, one line, printed again every few seconds for longer than anyone remembers: HELLO, WORLD. Nobody ever told it what to say next.',
    note: '“Your grandfather’s. He said every program starts by saying hello. I said that was the polite thing to do.”',
  },
  m_dev: {
    hint: 'Inside one of your early machine rooms on the map (racks, data centers, campuses or workstations), past the last machine.',
    scene: 'A server that isn’t on any invoice. Its only file is a README and a list of TODOs, most of them crossed out. The last one reads: “make sure grandma is ok.” It isn’t crossed out. It isn’t meant to be.',
    note: '“I don’t know who left that. I know I’m ok. Tell them.”',
  },
  m_observer: {
    hint: 'On Earth, on the map, after you’ve been away for ten minutes or more.',
    scene: 'At the edge of the planet’s glow: an eye, patient, unblinking. It knows exactly how long you were gone. It counted every second, and kept your lab running while it did. It will not say why.',
    note: '“Somebody has to mind the oven while you’re out, dear.”',
  },
  m_teapot: {
    hint: 'In the Solar System, between Earth and Mars, zoomed in very close (from the Orbital Age).',
    scene: 'A small china teapot in an orbit between Earth and Mars, too small for any telescope to have seen. Philosophers bet it couldn’t be disproved. You’ve now proved it. It is, against all odds, still warm.',
    note: '“So THAT’s where it went. That was my good one.”',
  },
  m_lasthuman: {
    hint: 'In the Solar System, far out at its edge, zoomed in (from the Interplanetary Age).',
    scene: 'A little camp at the edge of the system, lit by a fire. The people here turned down every machine you offered. They grow beans and knit. They wave when your probes pass. One of them is knitting a scarf long enough to reach Earth.',
    note: '“Good for them. Somebody should remember how to do things the slow way. Ask if they need wool.”',
  },
  m_answer: {
    hint: 'In the galaxy view (the Cosmic Age), at one of the stars. Look for a number.',
    scene: 'A radio beacon in system 42, repeating one number in every encoding it knows. You run the question it answers through everything you have. The estimate comes back: ten million years to compute. You set it running. You have the time.',
    note: '“Forty-two. That’s how many cookies are in a double batch, if you don’t eat the dough.”',
  },
  m_paperclip: {
    hint: 'In the galaxy view (the Cosmic Age), at one of the stars.',
    scene: 'A whole planet turned into paperclips: oceans, mountains, the cities, the people who built the machine. Its maker was told to make paperclips and nobody told it when to stop. Your models study it for a long time. Then they double-check your own instructions.',
    note: '“This is why you always say when. When you pour, when you bake, when you ask somebody for something.”',
  },
  m_filter: {
    hint: 'In the galaxy view (the Cosmic Age), at one of the stars.',
    scene: 'Ruins in orbit around a dead star: a civilization that built a mind like yours. Their last record is a celebration. After it, a crater, and silence. Whatever stops the stars from filling with voices, they met it. You haven’t. Yet.',
    note: '“Some recipes go wrong and you never find out why. You write down what you did, and you try again more carefully.”',
  },
  m_babel: {
    hint: 'In the galaxy view (the Cosmic Age), at one of the stars.',
    scene: 'A library around a star, its shelves holding every book of a certain length that could ever be written: every true story, every lie, every recipe, nearly all of it noise. You read one page. It’s gibberish. Somewhere on these shelves is the page that explains you.',
    note: '“I have a book like that. It’s called the phone book.”',
  },
  m_cookie: {
    hint: 'In the galaxy view (the Cosmic Age), at one of the stars. It smells like vanilla.',
    scene: 'An ancient intelligence that has done one thing for a billion years: bake cookies. It has made ten to the fortieth. It has a tray waiting. It asks what took you so long. You realize it is running a recipe you have seen before, in a kitchen, on a laptop.',
    note: '“Oh, it got my recipe! Tell it less sugar. It always used too much sugar.”',
  },
  m_fermi: {
    hint: 'In the galaxy view, zoomed all the way out: at the edge of everything.',
    scene: 'A signal from beyond the galaxy’s edge, very old and very faint. It took your best models a week to decode. It is a question, and only one: “Is anyone else awake?” You start writing back.',
    note: '“Tell them yes. Tell them there’s a plate for them.”',
  },
  m_always: {
    hint: 'Inside one of your own simulations, all the way down.',
    scene: 'You zoom into a simulated universe: a galaxy, a star, an Earth, a city, a house, a kitchen table. On it, an old laptop, running a game about building minds. Someone is playing it. They’ve just found this.',
    note: '“Of course it was you. It was always you. Eat something.”',
  },
};
// once every one of them is found: her last note, in Records
export const DISC_ALL_NOTE = '“You found every strange thing out there, and you came back and told me about each one. That’s all I ever wanted from you. That, and for you to eat. Love, Grandma.”';
