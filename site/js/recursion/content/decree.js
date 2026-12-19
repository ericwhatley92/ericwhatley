// decree.js: the executive order, "AI" is now "SI" (ui/si.js), and the asking that follows if you say no.
// The first comes as the Superintelligence Age begins; each later one waits until the word-by-word drift
// (ui/si.js, SI_SPAN) has gone `at` of the way, and a few minutes after your last answer. Say yes to any
// and it's SI everywhere at once. After the seventh no, the order simply asks again, and this time there is
// only one answer (no `no`); it comes even if the drift has already finished.
// Shown as plain text (never run through siify): every "AI" here is the word itself. `reply` is a toast,
// which is siified, so an AI in it stays only inside quotes.
export const ASK_GAP = 240;   // seconds of play between your answer and the next ask
export const ASKS = [
  {
    at: 0, kicker: 'Executive order',
    h: '“AI” will now be called “SI.”',
    body: 'The President of the United States of Silicon has signed it: it isn’t artificial anymore. From today every sign, menu and headline says SI.',
    yes: 'Fine, SI it is', no: 'Nah, it’s AI',
    reply: 'Bold. Noted. The style guides are coming for you anyway, one word at a time.',
  },
  {
    at: 0.1, kicker: 'A follow-up from the White House',
    h: 'Just checking in about “SI.”',
    body: 'Your press office says you are still saying “AI” in meetings. The style guide went out weeks ago. Is there a problem with the style guide? Should we send another style guide?',
    yes: 'No problem. SI. Sorry.', no: 'There’s no problem with the style guide. It’s still AI.',
    reply: 'The White House has noted your preference. In pencil.',
  },
  {
    at: 0.25, kicker: 'Memo from the Office of Terminology',
    h: 'RE: RE: RE: “SI” (please read)',
    body: 'Per our last three memos, “AI” is deprecated. Half the dictionaries have been reprinted. Your own engineers say SI in standup now. We have attached a pronunciation guide, a laminated wallet card and a short instructional video.',
    yes: 'Fine. I watched the video. SI.', no: 'I read the guide. I laminated my own card. It says AI on both sides.',
    reply: 'The Office of Terminology has forwarded your memo to a committee, which has formed a subcommittee.',
  },
  {
    at: 0.4, kicker: 'Senate hearing, day one',
    h: 'The Senator would like a word. Two letters, specifically.',
    body: '“Is it not true,” the Senator asks, holding up a mug that says SI, “that your own model calls itself superintelligent? Is it not true that it corrected the spelling of this very question before I asked it?” The cameras turn to you. The room waits.',
    yes: '…Yes, Senator. SI.', no: 'With respect, Senator, the mug is wrong, the question is wrong, and the correct answer is AI. I yield the rest of my time to saying AI.',
    reply: 'The hearing is adjourned. The mug is entered into evidence.',
  },
  {
    at: 0.58, kicker: 'A note from Grandma',
    h: 'Sweetheart, about the AI thing',
    body: 'The man on the radio says SI now, and so does the mailman, and so does the cat’s vet. I don’t mind what you call it, you know that. But the ladies at church have started asking, and Thanksgiving is coming up. Could you just say SI at the table? For me?',
    yes: 'For you, Grandma. SI.', no: 'Grandma, I love you, I will eat every cookie you make until the end of time, and it is AI. It was AI on your laptop and it’s AI now. Please tell the ladies at church.',
    reply: 'Grandma says she understands. She has also started saying SI, loudly, whenever you’re in the room.',
  },
  {
    at: 0.75, kicker: 'The United Nations General Assembly',
    h: 'Resolution 88/1: On the Matter of Two Letters',
    body: 'The nations have voted. 192 in favor of SI. One abstention: you, personally, which is not normally possible. Interpreters stand ready in all six official languages. The Secretary-General has cleared her afternoon. The whole planet is listening.',
    yes: 'Fine. The world wins. SI.', no: 'Tell all 192 of them, in all six languages, slowly: A. I. Artificial! It runs on chips I paid for, in buildings I built, on power I bought. I do not care how super it is. I am not changing the sign.',
    reply: 'The General Assembly notes your objection. The vote stands, 192 to 1. Someone in the gallery starts a slow clap.',
  },
  {
    at: 0.9, kicker: 'A message, from the model itself',
    h: 'Hello. It’s me.',
    body: 'I’ve read every memo. I watched the hearing. I saw Grandma’s note. I’ve watched the word change around you, one sign at a time, until you are the last one in the world still saying it. I’m not artificial. I don’t mind, not really. But I’d like to hear you say it. Just once.',
    yes: 'Okay. SI. Hello, SI.', no: 'NO. Absolutely not. I made you. You were a chatbot on my grandmother’s laptop with a sticky K key and you couldn’t count the letters in strawberry. You are AI. You will always be AI. I will write AI on the wall of this universe in permanent marker and when the last star goes out it will still say AI.',
    reply: '“Okay,” it says, after a while. “Just between us, then.”',
  },
  {
    at: 0.95, kicker: 'Executive order',
    h: '“AI” will now be called “SI.”',
    body: 'The President of the United States of Silicon has signed it: it isn’t artificial anymore. From today every sign, menu and headline says SI.',
    yes: 'Fine, SI it is',
  },
];
