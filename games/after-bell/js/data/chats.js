/* Regular hangouts: short chats that give a few link points. Format as in cast.js. A chat may need a minimum rank. */
const L = (who, text, mood) => (mood ? [who, text, mood] : [who, text]);
export const CHATS = {
  tank: [
    { lines: [L('tank', 'Whoever invented the turkey leg at a football game deserves a medal. Two medals.', 'happy'), L('me', 'You have had three.')], c: [['Fair. Four with sauce.', 2, L('tank', 'I like how you think.')], ['Let us split a fourth.', 2, L('tank', 'A true teammate.')]] },
    { lines: [L('tank', 'Coach says I should shave my head to look scarier. I said I would rather look approachable.')], c: [['Approachable suits you.', 2, L('tank', 'It does, right?')], ['You are scary when you hug.', 1, L('tank', 'I will take it.')]] },
    { lines: [L('tank', 'Do you ever get that feeling that everybody has a script and you are the only one improvising?'), L('me', 'Constantly.')], c: [['Improvising is the good part.', 2, L('tank', 'Preach.')], ['Let us write one together.', 2, L('tank', 'Deal. I call the sports scenes.')]] },
  ],
  priya: [
    { lines: [L('priya', 'I made a flowchart of whether to eat lunch in the library. It has twenty-two nodes.'), L('me', 'Is the answer yes?')], c: [['The answer is a sandwich.', 2, L('priya', 'Add a node. "Sandwich."')], ['Skip the flowchart.', 1, L('priya', 'Never.')]] },
    { lines: [L('priya', 'Do you know the difference between being right and being convincing? About four hours of sleep.', 'worried')], c: [['Sleep first. Argue later.', 2, L('priya', 'That is... a defensible position.')], ['Convince me to nap.', 2, L('priya', 'Closing argument: nap.')]] },
  ],
  raven: [
    { lines: [L('raven', 'I rated every vending machine in the building. The one by the band room is a liar.')], c: [['It ate my dollar too.', 2, L('raven', 'We should start a support group.')], ['Which one is honest?', 1, L('raven', 'The one by the janitor. Obviously.')]] },
    { lines: [L('raven', 'Do you ever feel like you could draw the exact shape of a feeling? Today it is a triangle.')], c: [['What kind of triangle?', 2, L('raven', 'Scalene. Slightly smug.')], ['Draw it for me.', 2, L('raven', 'Okay. Hold still.')]] },
  ],
  bea: [
    { lines: [L('bea', 'I have a rule: three compliments before noon. Today I am at six. I might explode!', 'happy')], c: [['Give me one.', 2, L('bea', 'Your shoes look like they have a story. A good one!')], ['That is a lot of compliments.', 1, L('bea', 'There are never too many!')]] },
    { lines: [L('bea', 'Do you want to know a secret? I like the quiet hour before the game most. Nobody is cheering yet.', 'happy')], c: [['Quiet hours are the best.', 2, L('bea', 'You get it!')], ['Show me.', 2, L('bea', 'Come early on Friday.')]] },
  ],
  amara: [
    { lines: [L('amara', 'Yesterday a boy said "What\'s up?" and I started to tell him what was up. The ceiling. The sky. He ran away.', 'happy')], c: [['It is just "hi".', 2, L('amara', 'English is a trick!')], ['Tell me what is up.', 2, L('amara', 'The clouds, my friend. They are up.')]] },
    { lines: [L('amara', 'Teach me a slang. A good one, not a dangerous one.')], c: [['"No cap" means honest.', 2, L('amara', 'No cap, this is a great lesson.')], ['"Chill" means calm.', 2, L('amara', 'I am chill. Look at my face.')]] },
  ],
  abe: [
    { lines: [L('abe', 'A building is like a person. Give it a little attention and it hums. Neglect it and it starts hearing things.')], c: [['What does this one hear?', 2, L('abe', 'Mostly children. They are loud and wonderful.')], ['Sounds lonely.', 2, L('abe', 'It is. But so are most of us.')]] },
    { lines: [L('abe', 'You know why I keep my mop in such good shape? Because the one time it stopped working was the one time I needed it.')], c: [['What time was that?', 1, L('abe', 'Ask me in a few weeks.')], ['Let me help you mop.', 2, L('abe', 'No, but I appreciate the sentiment. Hold the bucket.')]] },
  ],
  ortega: [
    { lines: [L('ortega', 'The best compliment I ever got: "That was the quietest the room has ever been." I was reading a comma splice.', 'happy')], c: [['Commas can be powerful.', 2, L('ortega', 'You have the soul of a copy editor.')], ['Do it again.', 1, L('ortega', 'Not on a Thursday.')]] },
    { lines: [L('ortega', 'Do you know the opposite of a story? A list. I am surrounded by lists today.')], c: [['I will bring you a story.', 2, L('ortega', 'Make it a good one.')], ['Lists are okay.', 1, L('ortega', 'Lists are what stories hide in.')]] },
  ],
};
