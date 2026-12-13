/* Story lines that live outside the scene data (special events, boss speech, the Remix Booth). Kept here so they can be translated. */
export const EVENT_REPLY = {
  dance: 'Best night of the semester. Thank you for asking.', feast: 'This is the nicest table I have ever sat at.',
  val: 'Nobody has ever sent me a carnation. I am going to press it in a book.', trip: 'Best seat on the bus. And you saved it for me.',
};
export const GIG_REPLY = {
  S: [['bea', 'THE CROWD IS ON ITS FEET. I think I just heard the bleachers cry!', 'happy'], ['raven', 'Okay. That was not weird. That was legendary.', 'happy'], ['', 'The judges hold up four tens and one very confused seven. You win Battle of the Bands, and a pair of headphones the size of a pizza.']],
  A: [['bea', 'THE CROWD IS ON ITS FEET. I think I just heard the bleachers cry!', 'happy'], ['', 'You win Battle of the Bands by two points. Somebody in the back is still chanting your name.']],
  B: [['bea', 'Close call, but the crowd decided! You win!', 'happy'], ['', 'The trophy is made of spray-painted cardboard, and it is the best trophy you have ever held.']],
  C: [['bea', 'Okay! That was brave! Brave is good! The Overdue Notices won, but you got the biggest cheer!', 'happy'], ['', 'You do not win. But somebody asks for your autograph on a nacho tray.']],
  D: [['raven', 'We do not talk about the second chorus. But I am proud of you for finishing.'], ['', 'You do not win. The snack bar gives you a free pretzel out of pity.']],
};
export const BOSS_SAY = { stacks: ['Theo Park', 'Another draft. Another. Another.'], deep: ['Dani Okafor', 'Do not look down. Do not look back. Do not leave.'], studio: ['Mr. Hale', 'If I never paint anything, nobody can say it is wrong.'], gym: ['Coach Hollis', 'Two minutes left. Nobody leaves until the clock hits zero.'], cafe: ['Brock', 'This is MY table. Find another one.'], aud: ['Vivian', 'Places, everyone. You are late, darling.'], field: ['Principal Dunbar', 'The big game never ends. Run it back. From the top.'], daily: ['Hall Monitor', 'Walking feet! Hall pass? ...No pass. Detention!'], tower: ['The Last Bell', 'You came all this way to say goodbye? Nobody has to say goodbye. Stay.'] };
export const CRANE_REPLY = {
  ally: [['me', 'Open it. Give everyone their words back. And let them choose what to say, out loud, to whoever they want.'], ['crane', 'That sounds... a lot scarier than a box.', 'worried'], ['me', 'It is. That is how you know it is working.'], ['crane', 'Okay. Okay. Help me carry the first one down the hall.', 'happy'], ['', 'Notes drift out of the lid like paper birds, and fly home to the people who wrote them.']],
  foe: [['me', 'Break it. Nobody gets to keep other people\'s words.'], ['crane', 'But they were hurting...', 'sad'], ['me', 'They were hurting and you made it quiet. Quiet is not the same as better.'], ['', 'The lid cracks. A hundred folded notes burst out and scatter across the library, and Everett just sits there, watching them go.']],
};
export const CLUE_INTRO = 'You spend the afternoon in the library basement, among water-stained boxes and a very patient dehumidifier.';
export const CLUE_LINES = (c) => [['', CLUE_INTRO], ['', c.text]];
export const REMIX_LINE = 'Mr. Abernathy sets down his mop. "Two in, one out. Do not ask me how it works."';
export const EXTRA_STORY = [...CRANE_REPLY.ally.map((l) => l[1]), ...CRANE_REPLY.foe.map((l) => l[1]), CLUE_INTRO, ...Object.values(EVENT_REPLY), ...Object.values(GIG_REPLY).flat().map((l) => l[1]), ...Object.values(BOSS_SAY).map((b) => b[1]), REMIX_LINE];
