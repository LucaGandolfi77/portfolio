/* The cast and the Social Links. Dialogue format (used by every scene in the game):
     ['tank', 'text', 'mood?']      a line spoken by a character id ('me' = the player, '' = narration)
     { c: [['Choice text', points, ['tank','reply']], ...] }   choices; points go to the link in that scene
   Ranks: 1 = met. Rank 2..5 unlock when the link's points pass THRESH and the stat requirement is met; the scene plays at the next hangout. */
export const THRESH = [0, 0, 3, 8, 14, 21];       // points needed to be ready for rank 2..5 (index = rank)
export const ARCANA = ['varsity', 'brainiac', 'artsy', 'popular', 'newcomer', 'custodian', 'teacher'];

export const CAST = {
  me:     { name: 'You', color: '#f5b800' },
  scrap:  { name: 'Scrap', color: '#e8863a', role: 'guide' },
  coach:  { name: 'Coach Hollis', color: '#a8482f' },
  brock:  { name: 'Brock Sullivan', color: '#6a7a52' },
  vivian: { name: 'Vivian Locke', color: '#8c2f4a' },
  dunbar: { name: 'Principal Dunbar', color: '#3a4560' },
  crane:  { name: 'Everett Crane', short: 'Everett', color: '#2ea89b' },
  theo:   { name: 'Theo Park', short: 'Theo', color: '#2f7a4a' },
  dani:   { name: 'Dani Okafor', short: 'Dani', color: '#1f6f8a' },
  hale:   { name: 'Mr. Hale', short: 'Hale', color: '#8c5a3a' },
  mom:    { name: 'Mom', color: '#c9a77a' },
  bell:   { name: 'The Last Bell', short: 'Bell', color: '#f7b500' },
  tank:   { name: 'Marcus "Tank" Reyes', short: 'Tank', color: '#2f6fd6', ally: true },
  priya:  { name: 'Priya Raman', short: 'Priya', color: '#7b4bb8', ally: true },
  raven:  { name: 'Jo "Raven" Castellano', short: 'Raven', color: '#444a5c', ally: true },
  amara:  { name: 'Amara Diallo', short: 'Amara', color: '#2f9e6a', ally: true },
  bea:    { name: 'Beatrix "Bea" Lindqvist', short: 'Bea', color: '#e0508c' },
  abe:    { name: 'Mr. Abernathy', short: 'Abe', color: '#a58b3a' },
  ortega: { name: 'Ms. Ortega', short: 'Ortega', color: '#c4553a' },
};

// Where and when each link can be found: days of the week and slots (school days: after/evening; free days: morning/afternoon/evening)
export const LINKS = {
  tank: { arcana: 'varsity', days: [1, 2, 3, 4, 5, 6], slots: ['after', 'afternoon'], likes: ['pie', 'mixtape'], stat: 'guts',
    perks: { 2: 'followup', 3: 'endure', 4: 'tough', 5: 'evolve' }, reqs: { 3: { guts: 2 }, 4: { guts: 3 }, 5: { guts: 4 } } },
  priya: { arcana: 'brainiac', days: [1, 2, 3, 4, 5, 6], slots: ['after', 'afternoon'], likes: ['sticker'], stat: 'smarts',
    perks: { 2: 'scan', 3: 'hypeplus', 4: 'cheapsp', 5: 'evolve' }, reqs: { 3: { smarts: 2 }, 4: { smarts: 3 }, 5: { smarts: 4 } } },
  raven: { arcana: 'artsy', days: [2, 3, 4, 5, 6, 0], slots: ['evening', 'afternoon'], likes: ['mixtape'], stat: 'cool',
    perks: { 2: 'inkcheap', 3: 'ambushhype', 4: 'darkguard', 5: 'evolve' }, reqs: { 3: { cool: 2 }, 4: { cool: 3 }, 5: { cool: 4 } } },
  bea: { arcana: 'popular', days: [1, 2, 3, 4, 5, 0], slots: ['after', 'afternoon', 'morning'], likes: ['bracelet'], stat: 'charm',
    perks: { 2: 'discount', 3: 'talk', 4: 'moneyplus', 5: 'cheer' }, reqs: { 3: { charm: 2 }, 4: { charm: 3 }, 5: { charm: 4 } } },
  amara: { arcana: 'newcomer', days: [1, 2, 3, 4, 5, 6, 0], slots: ['after', 'afternoon', 'morning'], likes: ['bracelet', 'sticker'], stat: 'kindness',
    perks: { 2: 'snack', 3: 'healplus', 4: 'swift', 5: 'evolve' }, reqs: { 3: { kindness: 2 }, 4: { kindness: 3 }, 5: { kindness: 4 } } },
  abe: { arcana: 'custodian', days: [1, 2, 3, 4, 5], slots: ['evening', 'after'], likes: ['pie', 'mixtape'], stat: 'kindness',
    perks: { 2: 'mix3', 3: 'mixxp', 4: 'preview', 5: 'mix4' }, reqs: { 3: { kindness: 2 }, 4: { smarts: 2 }, 5: { kindness: 3 } } },
  ortega: { arcana: 'teacher', days: [1, 2, 3, 4, 5], slots: ['after'], likes: ['pie', 'bracelet'], stat: 'smarts',
    perks: { 2: 'sp10', 3: 'encoresp', 4: 'cheapitems', 5: 'sp10b' }, reqs: { 3: { smarts: 2 }, 4: { charm: 2 }, 5: { smarts: 4 } } },
};
export const PERK_TEXT = {
  followup: 'Tank sometimes follows up when you hit a weakness.', endure: 'Tank survives one knockout per battle on 1 HP.', tough: 'Tank takes less damage while guarding.', evolve: 'Their Echo evolves into its final form.',
  scan: 'Priya scans every enemy at the start of battle.', hypeplus: 'Hype builds faster.', cheapsp: 'Priya\'s skills cost 20% less SP.',
  inkcheap: 'Ink skills cost less SP.', ambushhype: 'Ambushes start with a Hype boost.', darkguard: 'Raven resists Ink and Glow.',
  discount: 'Shops give a 10% discount.', talk: 'Pep Talks succeed more often.', moneyplus: 'Battles pay more cash.', cheer: 'After each battle, the party recovers some SP.',
  snack: 'Amara shares a snack: the party heals a little after each battle.', healplus: 'Healing items work better.', swift: 'Amara acts faster.',
  mix3: 'Remix: inherit up to 3 skills.', mixxp: 'Remix: the result gets bonus levels.', preview: 'Remix: preview the result before confirming.', mix4: 'Remix: inherit up to 4 skills.',
  sp10: 'Everyone has 10 more SP.', encoresp: 'An Encore restores a little SP.', cheapitems: 'Items heal 25% more.', sp10b: 'Everyone has 10 more SP.',
};

const L = (who, text, mood) => (mood ? [who, text, mood] : [who, text]);
const C = (...opts) => ({ c: opts });

// Scenes per link. intro = rank 1 (meeting); ranks[2..5] = rank-up scenes. Each scene: { title, lines }.
export const LINK_SCENES = {
  tank: {
    2: { title: 'Two-a-Days', lines: [
      L('tank', 'Rookie! You showed up. Most new kids watch practice from the bleachers with a smoothie.', 'happy'),
      L('me', 'I like my bleachers with fewer cleats flying at them.'),
      L('tank', 'Ha! Listen. I got dizzy during drills yesterday. Just for a second. Coach says walk it off, so I walked it off.', 'worried'),
      C(['Maybe you should tell the trainer.', 2, L('tank', 'Yeah. Yeah, maybe. Do not tell anybody, okay?')], ['Walk it off. Sounds tough.', 0, L('tank', 'That is what I figured. Thanks, I think.')]),
    ] },
    3: { title: 'Film Room', lines: [
      L('tank', 'My whole life I have been the guy who hits things. If I cannot play, what am I?', 'sad'),
      L('me', 'The guy who made me laugh in the cafeteria line on a Tuesday.'),
      L('tank', '...That is a pretty weak scholarship essay, rookie.'),
      C(['But it counts.', 2, L('tank', 'Okay. It counts.')], ['Then write a better one. I will proofread.', 2, L('tank', 'Priya is going to hear about this.')]),
      L('tank', 'Tomorrow I am going to the trainer. Come stand next to me so I do not run.', 'happy'),
    ] },
    4: { title: 'Fourth Quarter', lines: [
      L('tank', 'Trainer says six weeks, no contact. Coach says the program cannot spare me.', 'angry'),
      L('tank', 'Thing is... in the Afterhours I did not feel the dizziness at all. Is that weird?'),
      C(['It is the one place nobody keeps score.', 2, L('tank', 'Maybe that is why I keep ending up there.')], ['Do not push it, big guy.', 2, L('tank', 'Copy that, Captain Cautious.')]),
      L('tank', 'I am going to sit this one out. Just watch. Lead from the sideline.', 'happy'),
    ] },
    5: { title: 'Senior Night', lines: [
      L('tank', 'I got the letter. Smaller school, academic scholarship, a spot on the coaching staff.', 'happy'),
      L('tank', 'You know what Coach said when I told him? "Good. Take care of your head." First time he ever said anything like that.'),
      C(['I am proud of you.', 3, L('tank', 'Do not cry. If you cry, I cry, and then we have a whole situation.')], ['Told you you were more than a linebacker.', 3, L('tank', 'Yeah. Yeah, you did.')]),
      L('tank', 'Whatever is coming, rookie, I have got your back. Literally. That is what linebackers do.', 'happy'),
    ] },
    intro: { title: 'Number 52', lines: [
      L('', 'The gym after practice: a big kid in a football jersey is sitting alone, staring at a cracked scoreboard.'),
      L('tank', 'You are the new kid, right? I am Marcus. Everybody calls me Tank. Do not ask why, it is a long story about a go-kart.', 'happy'),
      L('me', 'I will ask next time.'),
      L('tank', 'Deal. Come to practice sometime. We could use somebody who runs away from tackles that fast.'),
    ] },
  },
  priya: {
    2: { title: 'Rebuttal', lines: [
      L('priya', 'You are listening to my practice speech. Do not nod, it throws me off. Actually nod. No. Pick one.', 'happy'),
      L('me', 'I will do a neutral, supportive blink.'),
      L('priya', 'Perfect. Resolved: schools should start later. Obviously yes. I have slides.'),
      C(['I would vote yes on sleep alone.', 2, L('priya', 'Ha! Thank you. Persuasion through exhaustion. I will take it.')], ['Slides? On a speech?', 1, L('priya', 'Slides are armor.')]),
    ] },
    3: { title: 'Ghost Writer', lines: [
      L('priya', 'Three people asked me to "look over" their essays this week. By "look over" they mean "write".', 'sad'),
      L('priya', 'I say yes because if I say no they will find out I am not actually the genius they think I am.'),
      C(['A genius could say no.', 2, L('priya', 'That... is annoyingly correct.')], ['I will say no for you. Watch.', 2, L('priya', 'You are a terrible influence. Do it again.')]),
      L('priya', 'Fine. From now on: office hours. Thursdays. First come, first served, nobody writes anything.', 'happy'),
    ] },
    4: { title: 'Sudden Death', lines: [
      L('priya', 'Regionals in two weeks and I keep freezing mid-sentence. In the Afterhours my brain works perfectly. Why?', 'worried'),
      L('me', 'Because nobody is grading you there.'),
      L('priya', 'Everybody is always grading me. Mostly me.'),
      C(['Then I will grade you. You are a 10.', 2, L('priya', 'You cannot give a 10 on a first draft. It is a 9.4.')], ['Practice on me until it is boring.', 2, L('priya', 'Boring is the goal. Boring means I am not scared.')]),
    ] },
    5: { title: 'Closing Argument', lines: [
      L('priya', 'I lost in the semifinal. And the sky did not fall. I got hungry afterwards, and ate three tacos.', 'happy'),
      L('priya', 'Do you know what I realized? I do not want to win. I want to be heard.'),
      C(['I hear you.', 3, L('priya', 'Pass it on. Loudly. I will cite you.')], ['Then say it louder.', 3, L('priya', 'Aye. Motion carried.')]),
      L('priya', 'Whatever comes next, I vote we figure it out together. Seconded?', 'happy'),
    ] },
    intro: { title: 'Point of Order', lines: [
      L('', 'The library: a girl with six highlighters is arguing, politely, with a vending machine receipt.'),
      L('priya', 'Priya Raman. Debate captain. You are the transfer student. You sat in the wrong seat in Chemistry, and the wrong seat in Calculus.', 'happy'),
      L('me', 'You keep track of my seats?'),
      L('priya', 'I keep track of everything. It is a curse. Anyway: welcome. Try not to sit in the wrong place in Calculus again.'),
    ] },
  },
  raven: {
    2: { title: 'Cut and Paste', lines: [
      L('raven', 'This is the zine. Static Cling, issue nine. Print run: eleven. Do not fold it, it has feelings.'),
      L('raven', 'Page four is about the janitor who can hear the building think. I made it up. Probably.', 'happy'),
      C(['I love the layout.', 2, L('raven', 'Do not flatter me. ...Say it again.')], ['Eleven copies is a good start.', 1, L('raven', 'Twelve with yours.')]),
    ] },
    3: { title: 'Dark Room', lines: [
      L('raven', 'People think the black clothes are because I am sad. I am not sad. I am efficient. Black goes with everything.', 'happy'),
      L('raven', 'Okay, sometimes sad. But mostly efficient.'),
      C(['You can be both.', 2, L('raven', 'That is the nicest way anybody has called me both.')], ['Black does look good on you.', 1, L('raven', 'Obviously.')]),
      L('raven', 'Here. A sketch of you. Do not make it weird.'),
    ] },
    4: { title: 'Mural', lines: [
      L('raven', 'Ms. Ortega wants a mural for the back wall. A real one. With my name under it.', 'surprised'),
      L('raven', 'What if everybody walks past and sees... me?'),
      C(['They will see the wall. The wall is great.', 2, L('raven', 'The wall is great. I can live with that.')], ['I will hold the ladder.', 2, L('raven', 'Do not let go of the ladder. That is the whole job.')]),
    ] },
    5: { title: 'Unveiling', lines: [
      L('raven', 'Forty-one people stopped to look. One cried. One asked who did it.', 'happy'),
      L('raven', 'I said: a friend. I did not say my name. But I thought it very loudly.'),
      C(['Next time, say it out loud.', 3, L('raven', 'Next time. That is a deal.')], ['I knew you could.', 3, L('raven', 'You did not know. But thank you for acting like it.')]),
      L('raven', 'Whatever is under the school, I am not scared of the dark. I make things in it.', 'happy'),
    ] },
    intro: { title: 'Static Cling', lines: [
      L('', 'The art room, after hours. A girl in a black hoodie is stapling a zine, eyes on you before you even open the door.'),
      L('raven', 'Jo. Everybody says Raven. You were in the gym on Tuesday, in the place that is not the gym.', 'surprised'),
      L('me', 'You saw that?'),
      L('raven', 'I see lots of things. Come back when you want to hear the rest.'),
    ] },
  },
  bea: {
    2: { title: 'Pep Squad', lines: [
      L('bea', 'Hi! You are the new kid! I am Bea. Do you want a pom-pom? Everybody wants a pom-pom.', 'happy'),
      L('me', 'I would love a pom-pom.'),
      L('bea', 'See! I knew you were a yes person. Walk with me, I have fourteen things to do in nine minutes.'),
      C(['Can I help?', 2, L('bea', 'Nobody ever asks that. Hold this banner.')], ['Sounds exhausting.', 1, L('bea', 'It is the best kind of exhausting!')]),
    ] },
    3: { title: 'Fake Smile', lines: [
      L('bea', 'Oh, hey! I am totally fine. Totally, totally fine. Smile, smile, smile.', 'sad'),
      L('bea', '...Sorry. It has been a long week. Mom picked up another shift. I have been making dinner for my brothers.'),
      C(['You do not have to smile for me.', 2, L('bea', 'Okay. Okay. I am going to sit down for a second.')], ['Let me take a shift with the banners.', 2, L('bea', 'You are... very nice. It is confusing.')]),
    ] },
    4: { title: 'Halftime', lines: [
      L('bea', 'I want to be a marine biologist. Out loud, for the first time. I have never told anyone in the squad.', 'happy'),
      L('bea', 'They think I am a cheerleader who likes the beach.'),
      C(['You are a cheerleader who studies the beach.', 2, L('bea', 'I am going to put that on my college essay.')], ['I will quiz you on whales.', 2, L('bea', 'Okay. Whales! Ask me about whales!')]),
    ] },
    5: { title: 'Homecoming Queen', lines: [
      L('bea', 'They voted for me. And you know what I said in my speech?', 'happy'),
      L('bea', 'I said: be the weird thing you are. And then I did the splits. Both can be true.'),
      C(['That was the best speech.', 3, L('bea', 'Obviously. I had help.')], ['Whales were in there somewhere, right?', 3, L('bea', 'Whales are always in there.')]),
    ] },
    intro: { title: 'Pep Rally', lines: [
      L('', 'The hallway outside the gym: streamers, glitter, and a girl in a letter jacket organizing four things at once.'),
      L('bea', 'Beatrix Lindqvist, captain, everybody calls me Bea! You are the new kid. You are going to LOVE it here!', 'happy'),
      L('me', 'You seem really sure.'),
      L('bea', 'I am sure about everything. It is my one skill! Welcome to Lone Pine!'),
    ] },
  },
  amara: {
    2: { title: 'Lunch Table', lines: [
      L('amara', 'In America, the sandwiches are so big. So big! At home, a sandwich is a conversation. Here it is a lifestyle.', 'happy'),
      L('me', 'You sat by yourself yesterday.'),
      L('amara', 'I am used to waiting. People come when they are ready. You are early.'),
      C(['Can I sit?', 2, L('amara', 'Please. Today is a good day to start.')], ['I will bring a sandwich conversation.', 2, L('amara', 'That is a joke and it is funny. I am keeping you.')]),
    ] },
    3: { title: 'Phone Call Home', lines: [
      L('amara', 'It is morning in Dakar. My mother is up early. I called, and I cried a little, and then I laughed because she told me the neighbor\'s goat ate my school shoes.', 'sad'),
      L('amara', 'I miss the noise. Here it is so quiet it is loud.'),
      C(['Teach me a word in Wolof.', 2, L('amara', '"Jërejëf." It means thank you. Say it again, more throat!')], ['I will be your noise.', 2, L('amara', 'Then we need a speaker.')]),
    ] },
    4: { title: 'Open Goal', lines: [
      L('amara', 'Coach asked me to try out for the girls\' soccer team. In America you call it soccer. It is the same ball.', 'happy'),
      L('amara', 'I said yes in English and I am scared in three languages.'),
      C(['Three languages of scared sounds powerful.', 2, L('amara', 'Yes! It is a superpower!')], ['I will be at every game.', 2, L('amara', 'Then I will not miss the open goal.')]),
    ] },
    5: { title: 'Two Homes', lines: [
      L('amara', 'I scored in the second half. Everybody was screaming my name. They had learned how to say it right.', 'happy'),
      L('amara', 'I think I can have two homes. The big one in my chest, and this one with sandwiches.'),
      C(['Both are real.', 3, L('amara', 'Both are real. Jërejëf, friend.')], ['I will visit you in Dakar one day.', 3, L('amara', 'Then you will meet the goat.')]),
    ] },
    intro: { title: 'New in Town', lines: [
      L('', 'The cafeteria at lunch. A girl with a bright headwrap is carefully photographing a corn dog.'),
      L('amara', 'Hello! I am Amara. I am new, like you. I am the exchange student, from Senegal. Why is the corn dog on a stick? Is it for security?', 'happy'),
      L('me', 'It is for... dignity.'),
      L('amara', 'That makes perfect sense. We will be great friends.'),
    ] },
  },
  abe: {
    2: { title: 'Boiler Room Blues', lines: [
      L('abe', 'You like it down here, kid? Most students think the boiler room is where the school keeps its secrets.', 'happy'),
      L('abe', 'That is nonsense. The secrets are in the cafeteria. This is where we keep the heat.'),
      C(['What is that big machine with the record player?', 2, L('abe', 'Ah. That is the Remix Booth. Thirty years in the making. Pull up a stool.')], ['I like the quiet.', 1, L('abe', 'So do I. It is a terrible habit.')]),
    ] },
    3: { title: 'Thirty Years of Keys', lines: [
      L('abe', 'I have a key to every door in this building and not one to the front door of my own house. Funny how that works.', 'sad'),
      L('abe', 'I used to play trumpet. Marching band, class of 1989. We were the best band in the state. That night, the Big Game...'),
      C(['What happened?', 2, L('abe', 'Everybody loves a quiet janitor until he starts talking about the past. Another time.')], ['You do not have to say.', 2, L('abe', 'Thanks, kid. Bring a pie next time and I might.')]),
    ] },
    4: { title: 'Class of 1989', lines: [
      L('abe', 'There was a boy named Dunbar. Skinny kid, clarinet, scared of everything. He lost the one thing that mattered under those stadium lights.', 'sad'),
      L('abe', 'He has been replaying that night ever since. And so has this school.'),
      C(['The Afterhours is his?', 2, L('abe', 'It is everybody\'s. But it started with his.')], ['What did he lose?', 2, L('abe', 'Not what. Who. His best friend. Mine too.')]),
    ] },
    5: { title: 'Last Chord', lines: [
      L('abe', 'Take this. It is my old trumpet mute. It is not magic. It just helps you play quieter when the room is loud.', 'happy'),
      L('abe', 'You find Dunbar under those lights, you tell him that the band kept playing. Twenty years later, they are still playing.'),
      C(['I will tell him.', 3, L('abe', 'Thank you, kid.')], ['You tell him. Come with us.', 3, L('abe', 'Maybe. Maybe it is time.')]),
    ] },
    intro: { title: 'Mop and Bucket', lines: [
      L('', 'The east stairwell: a tall man in work boots is humming a jazzy tune while mopping in perfect rhythm.'),
      L('abe', 'Careful, kid, floor is wet. Ellis Abernathy. Everybody says Abe. You have got the look of somebody who has been somewhere they should not.', 'happy'),
      L('me', 'You... know?'),
      L('abe', 'Thirty years in this building. I know what the walls hum. Come find me in the boiler room after dark.'),
    ] },
  },
  ortega: {
    2: { title: 'Office Hours', lines: [
      L('ortega', 'Your essay on "the place you do not belong" was the most honest thing I read all week.', 'happy'),
      L('ortega', 'Do you know what the secret to a good story is? Somebody wants something and cannot have it. Everything else is just scenery.'),
      C(['I want to belong here.', 2, L('ortega', 'Then start by writing yourself a part.')], ['I just want a good grade.', 1, L('ortega', 'Honest. Also fine. Also boring.')]),
    ] },
    3: { title: 'Table Read', lines: [
      L('ortega', 'The fall play is "The Last Curtain." Vivian is the lead. She is the best actress I have taught and the loneliest.', 'worried'),
      L('ortega', 'I wish somebody would just clap for her without it being a performance.'),
      C(['I will clap.', 2, L('ortega', 'Not for the show. For her.')], ['Maybe she needs someone to tell her she can stop.', 2, L('ortega', 'Yes. Exactly that.')]),
    ] },
    4: { title: 'Dress Rehearsal', lines: [
      L('ortega', 'I used to want to be an actress. I was told I was too tall, too loud, and too much. So I teach, which is a different way to be loud.', 'happy'),
      C(['You are exactly enough.', 2, L('ortega', 'Do not make a teacher cry before second period.')], ['You are my favorite teacher.', 2, L('ortega', 'Do not tell the other teachers. They have egos.')]),
    ] },
    5: { title: 'Curtain Call', lines: [
      L('ortega', 'I wrote you a recommendation letter. I do not usually let students read them. This one, you can.', 'happy'),
      L('ortega', '"Some people walk into a room and take up space. This student walks in and makes space." That is the whole letter. It is enough.'),
      C(['Thank you, Ms. Ortega.', 3, L('ortega', 'Go on. You have got a stage to get to.')]),
    ] },
    intro: { title: 'Homeroom', lines: [
      L('', 'Room 14: a teacher with a fistful of colored chalk is writing a sentence on the board, then erasing it, then writing it again, bigger.'),
      L('ortega', 'You must be our new transfer. Ms. Ortega. English and Drama. Welcome to the one class where you are allowed to be dramatic.', 'happy'),
      L('me', 'I will try to contain myself.'),
      L('ortega', 'Please do not. That is the whole assignment.'),
    ] },
  },
};
