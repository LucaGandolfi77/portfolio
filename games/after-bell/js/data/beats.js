/* Main-story beats. Each fires once, on its date (or later, as soon as `when` is true), at the slot given:
   slot 'start' = before the first slot of the day, otherwise a slot name, or 'any' = first slot after the date.
   fx is applied after the scene. Effect keys are handled by sim.applyEffects. */
import { THRESH } from './cast.js';
const L = (who, text, mood) => (mood ? [who, text, mood] : [who, text]);
const C = (...opts) => ({ c: opts });
void THRESH;

export const BEATS = [
  { id: 'plus_open', when: (s) => (s.plus || 0) > 0, date: '2026-09-08', slot: 'start', title: 'Second Year', fx: [], scene: [
    L('scrap', 'Okay. Do not panic. The Afterhours rewound. It does that when somebody finishes it properly. Same school, same locker, same terrible tater tots.', 'happy'),
    L('scrap', 'But look: you still remember. The yearbook pages, the friends, the way a warm room sounds. That is what a second year is for.'),
    L('scrap', 'Be warned. The Reruns remember too, and they got stronger over the summer. They would like a rematch.'),
  ] },
  { id: 'first_day', date: '2026-09-08', slot: 'start', title: 'First Day', fx: [{ meet: 'ortega' }, { flag: 'started' }], scene: [
    L('', 'Tuesday, September 8. Lone Pine High, Harlow Falls, Ohio. Population: 11,204. Your new locker sticks.'),
    L('mom', 'Text from Mom: "Dad\'s new job is only a year. You can survive a year! Smile! Eat lunch! Love you!!"'),
    L('ortega', 'You must be our new transfer. Ms. Ortega, homeroom, English and Drama. Take any seat. Except the one by the window, that is mine.', 'happy'),
    L('me', 'Is it?'),
    L('ortega', 'No. But I like to watch new kids decide.'),
    L('', 'Four classes, one pop quiz and a very confusing tater-tot situation later, the last bell rings.'),
  ] },
  { id: 'lost_found', date: '2026-09-08', slot: 'after', title: 'Lost & Found', fx: [{ flag: 'afterhours' }, { unlock: 'gym' }, { go: 'gym' }], scene: [
    L('', 'The Lost & Found is a cardboard box behind the gym. Inside: one left glove, a retainer, and a foam bobcat head that blinks.'),
    L('scrap', 'FINALLY. Hey. HEY. You can see me? Nobody sees me! Okay, okay, do not scream. I am Scrap. Retired mascot. Long story.', 'happy'),
    L('me', 'Your head is talking.'),
    L('scrap', 'Technically it is my whole body. Listen, kid. When the last bell rings, a second school wakes up behind this one. The Afterhours. It is built out of what people cannot say out loud.'),
    L('scrap', 'The gym is the loudest one right now. Somebody in it is hurting, and the place is eating them alive. You can see it, I can tell. You are a wildcard.'),
    L('me', 'I am a transfer student.'),
    L('scrap', 'Same thing, with paperwork. Come on, there is a door behind the trophy case. Do not touch the trophies.'),
    L('', 'The trophy case slides open. Behind it, the gym hallway stretches into something bigger, brighter, and wrong.'),
  ] },
  { id: 'after_first_run', when: (s) => s.flags.gym_f1, slot: 'any', date: '2026-09-08', title: 'Out of the Woods', fx: [{ stat: { guts: 2 } }], scene: [
    L('', 'You stumble out through the trophy case. The gym is quiet, and the clock says it has only been four minutes.'),
    L('scrap', 'That was not bad! Five seconds ago you were crying in a locker. Okay, two seconds. Shake it off.'),
    L('scrap', 'Rules: the Afterhours takes time. Time at school is limited. Spend wisely, study, make friends, grow. Friends are what make Echoes strong.'),
    L('me', 'Echoes?'),
    L('scrap', 'The lines people never said. You can ask them to fight with you. We call that signing their yearbook. Next time, I will show you.'),
  ] },
  { id: 'tank_meet', date: '2026-09-09', slot: 'after', title: 'Number 52', fx: [{ meet: 'tank' }], scene: [
    L('', 'The empty gym after practice. A big kid is sitting under a cracked scoreboard.'),
    L('tank', 'You are the new kid, right? Marcus. Everybody calls me Tank. Do not ask why, it is a long story about a go-kart.', 'happy'),
    L('me', 'I will ask next time.'),
    L('tank', 'Deal. Come to practice sometime. We could use somebody who runs away from tackles that fast.'),
    L('', 'He grins. But he rubs his forehead when he thinks you are not looking.'),
  ] },
  { id: 'tank_join', when: (s) => s.flags.gym_f1 && s.links.tank, date: '2026-09-11', slot: 'after', title: 'Awake', fx: [{ join: 'tank' }, { flag: 'tank_in' }], scene: [
    L('', 'You find Tank in the gym again, but the lights are weird. The Afterhours is leaking into the real one.'),
    L('tank', 'Do you see that? The bleachers are... breathing. Tell me I have a concussion. Tell me I have a normal concussion.', 'worried'),
    L('scrap', 'You do not. You have an Echo. A big one. Sign here.'),
    L('tank', 'My name? On a... yearbook? ...Fine. I could use a team that hits back.', 'happy'),
    L('', 'Tank joins your party. His Echo, "Sir Rally", answers.'),
  ] },
  { id: 'raven_meet', date: '2026-09-14', slot: 'evening', title: 'Static Cling', fx: [{ meet: 'raven' }], scene: LINK_RAVEN_INTRO(),
  },
  { id: 'abe_meet', date: '2026-09-15', slot: 'evening', title: 'Mop and Bucket', fx: [{ meet: 'abe' }, { flag: 'boiler' }], scene: [
    L('', 'The east stairwell. A tall man is mopping to a rhythm only he can hear.'),
    L('abe', 'Careful, kid, floor is wet. Ellis Abernathy. Everybody says Abe. You have got the look of somebody who has been somewhere they should not.', 'happy'),
    L('me', 'You... know?'),
    L('abe', 'Thirty years in this building. I know what the walls hum. Come find me in the boiler room after dark. I got something that might help your... collection.'),
    L('scrap', 'He can SEE me. Nobody can see me. Okay. I like him.'),
  ] },
  { id: 'raven_join', when: (s) => s.flags.gym_f2 && s.links.raven, date: '2026-09-17', slot: 'evening', title: 'The Zine', fx: [{ join: 'raven' }], scene: [
    L('raven', 'I did not tell you everything. In the gym there is a room I cannot get into alone. A box. It is full of my old drawings. I think someone took them.', 'worried'),
    L('raven', 'Not Coach. The place. It borrowed them.'),
    L('scrap', 'It does that. Echo, sign here, kid. Do not sneeze on the pen.'),
    L('raven', 'Sign. Wow. This is going in the zine.', 'happy'),
    L('', 'Raven joins your party. Her Echo, "Cut-and-Paste Kid", cackles.'),
  ] },
  { id: 'gym_deadline', date: '2026-09-21', slot: 'start', title: 'Deadline', fx: [{ flag: 'gym_deadline' }], scene: [
    L('scrap', 'Bad news. The Gym is going to collapse on October 3rd. When the gym falls, so does Coach. I do not mean "retires". I mean he forgets he is a person.'),
    L('tank', 'The Homecoming game is the sixth. If he cracks, there will be no game.'),
    L('scrap', 'So we get to the heart of it before Saturday, October 3rd. Boss door, bottom floor. Sign his yearbook before the bell tolls.'),
  ] },
  { id: 'gym_clear', when: (s) => s.flags.gym_boss, slot: 'any', date: '2026-09-08', title: 'Curtain Call: The Gym', fx: [{ stat: { guts: 3, kindness: 2 } }, { money: 80 }, { unlock: 'cafe' }, { flag: 'gym_done' }], scene: [
    L('coach', 'I did not... I only wanted them to win. I did not want anyone hurt. I just did not know how to stop the clock.', 'sad'),
    L('tank', 'Coach. Just say it. "Take care of your head." Say it out loud.'),
    L('coach', '...Take care of your head, son. And take the six weeks.'),
    L('scrap', 'Curtain call. The Gym sleeps. Someone will wake up in the real world tomorrow and be a little less afraid.'),
    L('', 'A yearbook page flutters free: "Page 12 - The Gym". Your first signature.'),
  ] },
  { id: 'cafe_open', date: '2026-10-05', slot: 'start', when: (s) => s.flags.gym_done, title: 'Table for One', fx: [{ meet: 'priya' }, { meet: 'amara' }, { flag: 'cafe_deadline' }], scene: [
    L('', 'Monday. The cafeteria has a new seating chart nobody voted on. Seniors in the middle, everybody else in the margins.'),
    L('priya', 'It is called "the Table." Brock Sullivan\'s table. I wrote a petition. Eleven signatures. Four of them are mine.', 'angry'),
    L('amara', 'In my country, the elders eat first. Here the loud ones eat first. It is the same, only with more ketchup.', 'happy'),
    L('scrap', 'Another Afterhours. The Cafeteria. Deadline: Saturday, November 7th. I can feel it from here. It smells like tater tots and fear.'),
  ] },
  { id: 'homecoming_game', date: '2026-10-09', slot: 'evening', title: 'Homecoming Game', fx: [{ stat: { charm: 2 } }, { flag: 'hc_game' }], scene: [
    L('', 'Friday night lights. Lone Pine vs. Cardinal Ridge. The band is loud, the bleachers are packed, the hot chocolate is surprisingly good.'),
    L('bea', 'You came! You are the best! Hold my pom-poms, I have to throw a girl into the sky!', 'happy'),
    L('tank', 'First game in my life I am watching from the stands. It is... a lot. Everybody is so far away.', 'worried'),
    C(['Sit with me. I will explain it.', 1, L('tank', 'Ha. You do not know the rules. Okay. Rule one: scream.')], ['Next year you are on that field.', 1, L('tank', 'Maybe. Maybe a different one.')]),
    L('', 'Lone Pine wins in overtime, 24 to 21. Everybody pours onto the field. For a moment nobody is in the margins.'),
  ] },
  { id: 'homecoming_dance', date: '2026-10-10', slot: 'evening', title: 'Homecoming Dance', fx: [{ flag: 'hc_dance' }], scene: [
    L('', 'The gym looks different with a disco ball and no scoreboard. Streamers in school-bus yellow and navy.'),
    L('bea', 'Everybody is here! Even Priya! And Raven! In a DRESS! A black dress, but still!', 'happy'),
    L('', 'You get to pick who to dance with.'),
    { dance: true },
  ] },
  { id: 'cafe_f1_join', when: (s) => s.flags.cafe_f1 && s.links.priya, date: '2026-10-08', slot: 'any', title: 'Debate', fx: [{ join: 'priya' }], scene: [
    L('priya', 'I am here to argue. If I fight, my arguments do not stop at the first loss. Scrap, was your yearbook a binding contract?', 'happy'),
    L('scrap', 'It is... informal.'),
    L('priya', 'Sign it. I am amending my notes.'),
    L('', 'Priya joins your party. Her Echo, "Footnote Fury", unrolls a scroll of citations.'),
  ] },
  { id: 'cafe_clear', when: (s) => s.flags.cafe_boss, slot: 'any', date: '2026-10-05', title: 'Curtain Call: The Cafeteria', fx: [{ stat: { charm: 2, kindness: 3 } }, { money: 100 }, { flag: 'cafe_done' }], scene: [
    L('brock', 'Do you think I like being the guy at the head of the table? My dad lost the farm. Every day I walk in here and pretend we still own the field.', 'sad'),
    L('amara', 'You can have less of a table and more of a bench. Benches are good. Everybody fits.', 'happy'),
    L('brock', '...I could use a bench.'),
    L('scrap', 'Curtain call. The Cafeteria sleeps. Tomorrow someone will sit down at the wrong table and it will be fine.'),
  ] },
  { id: 'halloween', date: '2026-10-31', slot: 'evening', title: 'Halloween', fx: [{ flag: 'halloween' }], scene: [
    L('', 'Saturday night. The whole town is in costume. Raven is a very convincing "tax auditor". Bea is a mermaid, obviously.'),
    L('scrap', 'Fun fact: the Afterhours is extra wiggly on Halloween. Enemies are stronger, treasure is better. Do not tell the principal.'),
    L('abe', 'Fun fact two: I handed out full-size candy bars in 1991 and it is still the best thing I have ever done.', 'happy'),
  ] },
  { id: 'aud_open', date: '2026-11-09', slot: 'start', when: (s) => s.flags.cafe_done, title: 'The Last Curtain', fx: [{ flag: 'aud_deadline' }, { unlock: 'aud' }], scene: [
    L('ortega', 'Cast list is up. Vivian Locke is our Margaret. She has been in the auditorium since five a.m., and last night the lights stayed on.', 'worried'),
    L('scrap', 'The Auditorium. It woke up last night. Vivian is not a bad person, she is just so afraid of an empty seat that she has built a theater around herself.'),
    L('scrap', 'Deadline: Saturday, December 5th. Opening night.'),
  ] },
  { id: 'amara_join', when: (s) => s.flags.aud_f1 && s.links.amara, date: '2026-11-12', slot: 'any', title: 'Open Goal', fx: [{ join: 'amara' }], scene: [
    L('amara', 'I followed you. Do not be mad. I was curious. There is a stage full of... pigeons? Are the pigeons of this place also on a stick?', 'happy'),
    L('scrap', 'Sign here, Amara. Do not feed the Echoes.'),
    L('amara', 'Jërejëf. I will also fight. In my village we say: when the drum calls, you dance.'),
    L('', 'Amara joins your party. Her Echo, "Griot", hums a drum line.'),
  ] },
  { id: 'aud_clear', when: (s) => s.flags.aud_boss, slot: 'any', date: '2026-11-09', title: 'Curtain Call: The Auditorium', fx: [{ stat: { charm: 3, cool: 2 } }, { money: 120 }, { flag: 'aud_done' }, { unlock: 'field' }], scene: [
    L('vivian', 'Everyone claps for the performance. If I stop performing, who is left? An empty seat. A stage with nobody on it.', 'sad'),
    L('ortega', 'Vivian. I am here. I am clapping, and you have not done anything yet.'),
    L('vivian', '...That is the strangest applause I have ever heard.', 'happy'),
    L('scrap', 'Curtain call. The Auditorium sleeps. It is going to be a good show.'),
  ] },
  { id: 'thanksgiving', date: '2026-11-26', slot: 'afternoon', title: 'Thanksgiving', fx: [{ flag: 'thanksgiving' }], scene: [
    L('', 'The whole town smells like roasted turkey and cinnamon. Mom set the table for four. Dad is on the phone with his boss, on silent, politely.'),
    L('mom', 'You made friends! I can tell, you have that glow. Tell me about them. All of them.', 'happy'),
    L('', 'You tell her about Tank, and Priya, and Raven, and the cafeteria. You leave out the part with the talking bobcat head.'),
    { feast: true },
  ] },
  { id: 'field_open', date: '2026-12-07', slot: 'start', when: (s) => s.flags.aud_done, title: 'Under the Lights', fx: [{ flag: 'field_deadline' }, { unlock: 'field' }], scene: [
    L('abe', 'I need to tell you about the Big Game. 1989. Everyone you have met is part of the same song. The field is the last verse.', 'worried'),
    L('scrap', 'The Football Field. This one is the oldest. Principal Dunbar has been sleeping in his office. The stadium lights have not turned off in a week.'),
    L('scrap', 'Deadline: Friday, December 18th. The last day before winter break. If we fail... the whole school replays that night forever.'),
  ] },
  { id: 'winter_formal', date: '2026-12-12', slot: 'evening', title: 'Winter Formal', fx: [{ flag: 'winter_formal' }], scene: [
    L('', 'Snow outside. Fairy lights inside. The gym has a coat check, and somebody brought a fog machine.'),
    L('bea', 'Everybody is so pretty! This is the best night of the year! Do not cry! I am crying!', 'happy'),
    { dance: true },
  ] },
  { id: 'field_clear', when: (s) => s.flags.field_boss, slot: 'any', date: '2026-12-07', title: 'Curtain Call: The Big Game', fx: [{ flag: 'field_done' }], scene: [
    L('dunbar', 'I let go of his hand. He was falling, and I let go. Thirty-three years I have been holding the clock, so it would never get to that moment again.', 'sad'),
    L('abe', 'Walter. The band kept playing. We never stopped.', 'happy'),
    L('dunbar', 'Ellis? ...You still have the trumpet.'),
    L('abe', 'And you still have the clarinet. It is in the third drawer of your desk. I put it there myself.'),
    L('', 'The stadium lights flicker. All together, the Afterhours exhales. The doors close. Sunrise leaks in at the edges of the world.'),
  ] },
  { id: 'last_day', date: '2026-12-18', slot: 'evening', when: (s) => s.flags.field_done, title: 'Winter Break', fx: [{ flag: 'fall_done' }, { stat: { kindness: 1, cool: 1 } }, { money: 40 }, { skip: '2027-01-04' }], scene: [
    L('', 'Friday, December 18th. The last bell of the year. Then, for the first time all year, no second school wakes up behind the first one.'),
    L('scrap', 'The Afterhours is quiet. I think... I think I am retired. Again.'),
    L('', 'Snow is falling on the Lone Pine parking lot. Everybody you care about is somewhere in it.'),
    L('mom', 'Text from Mom: "Two weeks off! Cocoa! Pajamas! Do NOT study!!"', 'happy'),
    L('', 'Winter break goes by in a blur of cocoa, leftover pie and long walks in the snow. You sleep late. You text everybody.'),
    L('scrap', 'Hey. Kid. Last night of break. ...Did you hear that? ...No. Never mind. Wind.'),
    L('', 'Somewhere across town, very faintly, a bell rings thirteen times.'),
  ] },

  /* ---------------- spring semester ---------------- */
  { id: 'spring_open', date: '2027-01-04', slot: 'start', title: 'Second Semester', fx: [{ flag: 'bell_heard' }], scene: [
    L('', 'Monday, January 4th. Second semester. The parking lot is a glacier and your locker still sticks.'),
    L('ortega', 'Welcome back, everyone. Spring semester means auditions, midterms and spring fever. I will handle the first two. The third one is on you.', 'happy'),
    L('', 'At 3:33 in the afternoon, the big clock over the main entrance ticks once. Nobody else even looks up.'),
    L('scrap', 'You heard that, right? That is not an Afterhours bell. That is older. Much older.'),
    L('me', 'That clock is broken. It has said 3:33 since I got here.'),
    L('scrap', 'Since 1989, to be exact. Do not ask me how I know that. I do not know how I know that.'),
  ] },
  { id: 'tower_open', date: '2027-02-08', slot: 'start', when: (s) => s.flags.field_done, title: 'The Bell', fx: [{ flag: 'tower_deadline' }, { unlock: 'tower' }], scene: [
    L('', 'Monday, February 8th. For five weeks the bell has grown louder. This morning the big clock over the main entrance finally moved: one minute forward.'),
    L('abe', 'Walter told me about it once, years ago, on the worst night of his life. The old clock tower. Nobody has climbed it since the Big Game of 1989.', 'worried'),
    L('abe', 'There was a boy that night. He wore the bobcat suit. He climbed up to ring the bell for the win, and the old rail gave way.'),
    L('me', 'Scrap... is that...'),
    L('scrap', 'I do not remember. That is the problem. I remember the foam. I remember the noise. I do not remember my name.'),
    L('scrap', 'But the Tower has been waiting for me. This is not a deadline, kid. It is a door. The last one.'),
    L('scrap', 'Climb it before the bell stops ringing, or it will ring this whole school into graduation without one single goodbye. Deadline: Thursday, June 3rd. The day before the ceremony.'),
  ] },
  { id: 'valentines', date: '2027-02-14', slot: 'afternoon', title: 'Candy-Grams', fx: [{ flag: 'valentines' }], scene: [
    L('', 'Sunday, February 14th. Bea is running the student-council candy-gram booth at Maple Mall, and she has recruited every volunteer in Harlow Falls.'),
    L('bea', 'Pink carnations, one dollar! Red carnations, two! Anonymous notes are FREE! Who do you want to surprise?', 'happy'),
    { val: true },
  ] },
  { id: 'tower_mid', when: (s) => s.flags.tower_f2, date: '2027-02-08', slot: 'any', title: 'A Name', fx: [{ flag: 'scotty' }, { stat: { kindness: 1 } }], scene: (s) => [
    L('', 'You catch Scrap staring at the clock over the entrance. He has not made a single joke in an hour.'),
    ...(s.flags.clue_stacks || s.flags.clue_band ? [L('me', 'Scott Pruitt. Third trumpet. It was on the page.'), L('scrap', 'You knew before I did. ...Thanks for not saying it first.')] : []),
    L('scrap', 'Scotty. Scott Pruitt. Junior. Third trumpet in the band, and the mascot on game nights because nobody else would wear the head.'),
    L('scrap', 'I remember the rail. I remember somebody grabbing my hand. I remember them letting go. And then I remember a lot of quiet.'),
    L('me', 'Principal Dunbar let go.'),
    L('scrap', 'Walter was seventeen. I never blamed him. I just never got to say it.'),
    L('scrap', 'That is what I am, kid. I am a thing somebody did not say. Let us climb up there and say it.'),
  ] },
  { id: 'spring_break', date: '2027-03-22', slot: 'start', title: 'Spring Break', fx: [{ stat: { charm: 1, cool: 1 } }, { flag: 'spring_break' }], scene: [
    L('', 'Monday, March 22nd. No bells, no homework, no Afterhours alarm. Bea has already texted everybody a countdown.'),
    L('bea', 'Lake Erie, three days, one minivan, zero responsibilities! Who is riding shotgun?', 'happy'),
    { trip: true },
    L('', 'You skip rocks, burn marshmallows and lose a very serious argument about the best pizza topping.'),
  ] },
  { id: 'battle_bands', date: '2027-04-17', slot: 'evening', title: 'Battle of the Bands', fx: [{ flag: 'bands' }], scene: [
    L('', 'Saturday, April 17th. The Lone Pine gym has been a concert hall for exactly one night a year since 1994, and tonight it smells like fog juice and nacho cheese.'),
    L('bea', 'Ladies and gentlemen and everybody else! Our last act of the night is a one-person band with a borrowed guitar and absolutely no fear!', 'happy'),
    L('raven', 'I made the poster. I spelled your name right this time. Do not make it weird.'),
    L('scrap', 'Okay, kid. Listen to the drums, not your nerves. Four lanes. Tap the notes when they hit the line. D, F, J, K, or poke the pads.'),
    { gig: true },
  ] },
  { id: 'prom', date: '2027-05-07', slot: 'evening', title: 'Prom', fx: [{ flag: 'prom' }], scene: [
    L('', 'Friday, May 7th. The gym is a ballroom tonight: string lights, a rented fog machine and a chocolate fountain that is absolutely not working.'),
    L('bea', 'Prom! The one! The only! If anybody cries, they cry on my sleeve!', 'happy'),
    { dance: true },
    L('', 'At midnight the DJ plays the one song nobody can resist. The whole gym sings it badly, together.'),
  ] },
  { id: 'tower_clear', when: (s) => s.flags.tower_boss, date: '2027-02-08', slot: 'any', title: 'Curtain Call: The Bell', fx: [{ stat: { guts: 2, kindness: 2, charm: 1 } }, { money: 150 }, { flag: 'tower_done' }], scene: [
    L('bell', 'Stay. Please. If you leave, I stop. If I stop, nobody remembers.', 'sad'),
    L('scrap', 'Scotty remembers. I remember. And look who is here: everybody. Everybody remembers.'),
    L('', 'High above, the old clock face finally moves. 3:33 becomes 3:34.'),
    L('scrap', 'Walter. If you can hear this. It was not your hand. It was the rail. I was never angry.'),
    L('', 'Somewhere across the school, a clarinet plays three soft notes. A trumpet answers.'),
    L('scrap', 'That is it. That is all I wanted to say.'),
    L('', 'The bell rings once, warm and low. It sounds like goodbye, and like a promise to come back.'),
  ] },

  /* ---------------- spring side places: Everett's suggestion boxes ---------------- */
  { id: 'crane_intro', date: '2027-01-18', slot: 'after', title: 'New Face', fx: [{ flag: 'crane_met' }], scene: [
    L('', 'Monday, January 18th. A new sign outside the library: "SAY IT TO THE BOX. WE WILL CARRY IT." Under it stands a smiling junior in a navy blazer, with a lanyard and a very clean handshake.'),
    L('crane', 'Everett Crane. Peer mediator. I transferred last week from Cleveland, so I am officially the only person here who has not heard anything about anybody.', 'happy'),
    L('crane', 'You must be the one people say is easy to talk to. Honestly? That is the best thing anyone can say about a person.'),
    L('me', 'What is the box?'),
    L('crane', 'A suggestion box. For the things you cannot say. You write it down, you drop it in, and it is not yours to carry anymore. No names, no judgment.'),
    L('scrap', 'Kid. That box hums. I have been in the Afterhours since 1989 and that sound is new.', 'worried'),
    C(['Sounds nice, actually.', 0, ['crane', 'It is. Try it any time. Nobody should carry everything by themselves.']],
      ['What happens to the notes?', 1, ['crane', 'They are taken care of. That is the whole point. Do not worry about them.']]),
    L('', 'He is kind, and he is sincere, and the hair on your arms is standing up anyway.'),
  ] },
  { id: 'stacks_open', date: '2027-01-25', slot: 'start', title: 'Overdue', fx: [{ flag: 'stacks_deadline' }, { unlock: 'stacks' }], scene: [
    L('', 'Monday, January 25th. A new door has grown in the back of the library, between Fiction and Reference.'),
    L('priya', 'Theo Park has not said a word in debate for two weeks. He put something in Everett\'s box. Since then he writes the same sentence over and over, at three in the morning.', 'worried'),
    L('priya', 'He is the only person I have ever lost to by half a point. I want to beat him fairly. I cannot do that if he is not there.'),
    L('scrap', 'A new wing of the Afterhours, built out of everything Theo never turned in. It will not end the world if we are late. It will end his year. Deadline: Friday, February 26th.'),
    L('', 'Somewhere inside, a typewriter is hammering.'),
  ] },
  { id: 'stacks_clear', when: (s) => s.flags.stacks_boss, date: '2027-01-25', slot: 'any', title: 'Curtain Call: The Stacks', fx: [{ flag: 'clue_stacks' }, { stat: { smarts: 2, kindness: 1 } }, { money: 120 }, { link: { priya: 3 } }, { item: 'glasses' }], scene: [
    L('theo', 'Every draft was wrong. Every one. If I turn in something that is not perfect, then all I was is a number on a ranking.', 'sad'),
    L('priya', 'Theo. I have lost to you eleven times. You were never a number. You were the one person who made me better.'),
    L('theo', '...You kept count?'),
    L('priya', 'Obviously.'),
    L('theo', 'I did not write the last page. I did not know what to say. So I said nothing.'),
    L('me', 'A first draft is allowed to be bad.'),
    L('theo', 'I guess that is why it is called a draft.'),
    L('', 'On the floor of the Restricted Section lies a single yellowed page, struck through in red: "In Memory of Scott Pruitt." Do not print.'),
    L('scrap', 'Pruitt. ...Pruitt. That is a name, kid. That is a name that I know like my own hand.'),
    L('', 'Outside the library window, Everett Crane is watching the door with a clipboard against his chest. When he sees you, he smiles. It does not reach his eyes.'),
    L('crane', 'Theo is better already. You see? That is what the boxes are for. I just wish he had put the words in himself.', 'worried'),
  ] },
  { id: 'deep_open', date: '2027-03-01', slot: 'start', title: 'Lap Count', fx: [{ flag: 'deep_deadline' }, { unlock: 'deep' }], scene: [
    L('', 'Monday, March 1st. The pool smells like chlorine and something deeper, like a cold basement. Somebody has chalked a lap count on the tiles. It stops at 4,000.'),
    L('amara', 'Dani Okafor swims every morning at five, and every night at nine. She got the letter from the college in California. Since then she has not got out of the water.', 'worried'),
    L('amara', 'Leaving. I know what that word weighs. I carried it on a plane.'),
    L('scrap', 'The Deep End has opened under the Natatorium. It goes down a lot farther than a pool should. Deadline: Friday, April 2nd. Bring your best breaststroke.'),
  ] },
  { id: 'deep_clear', when: (s) => s.flags.deep_boss, date: '2027-03-01', slot: 'any', title: 'Curtain Call: The Deep End', fx: [{ flag: 'clue_deep' }, { stat: { guts: 2, kindness: 2 } }, { money: 130 }, { link: { amara: 3 } }, { item: 'highTops' }], scene: [
    L('dani', 'If I get out of the water, I have to decide. If I decide, I leave. If I leave, I am not the girl who is always here anymore.', 'sad'),
    L('amara', 'I left a house with a goat and a noisy mother. I am still the girl from Dakar. I am also the girl in this pool. Both can float.'),
    L('dani', 'Both can float.'),
    L('amara', 'Write the letter. Say yes, or say no. But say it with your own mouth.'),
    L('dani', 'I want to say yes. I am just scared that nobody will be here to see me do it.'),
    L('me', 'We will be at the shallow end. Loudly.'),
    L('', 'In the locker-room office, behind a cracked fire extinguisher, a water-stained ledger from 1989 is open to a single line. The pickup column is empty.'),
    L('scrap', 'S.P. S.P. ...Kid, I think that is my retainer. I think that is MY RETAINER.', 'surprised'),
    L('crane', 'Another one saved! You are very good at this. I only wish they would trust the box instead of needing a hero.', 'worried'),
  ] },
  { id: 'studio_open', date: '2027-04-05', slot: 'start', title: 'Blank Space', fx: [{ flag: 'studio_deadline' }, { unlock: 'studio' }], scene: [
    L('', 'Monday, April 5th. The art-room door has no paint on it, which is wrong. Every other door in the school has been painted by somebody.'),
    L('raven', 'Mr. Hale has not made a single mark in three weeks. He put a note in the box. He said it was about a painting he never finished.', 'worried'),
    L('raven', 'He taught me everything. He is also the only adult who ever told me my work was good, and then showed me why.'),
    L('scrap', 'The Studio. It is the biggest of the three, and it is empty. White walls, white floor, white everything. Deadline: Friday, May 7th. Bring a very bright pencil.'),
  ] },
  { id: 'studio_clear', when: (s) => s.flags.studio_boss, date: '2027-04-05', slot: 'any', title: 'Curtain Call: The Studio', fx: [{ flag: 'clue_studio' }, { stat: { cool: 2, charm: 1, kindness: 1 } }, { money: 140 }, { link: { raven: 3 } }, { item: 'charm' }], scene: [
    L('hale', 'Thirty-three years ago, a friend asked me to paint the clock tower with him on it. I said later. Next week. When it is better.', 'sad'),
    L('hale', 'He fell the night after the Big Game. I never finished it. If I never paint again, I never have to see that blank space.'),
    L('raven', 'You told me a finished bad painting beats a perfect one in your head.'),
    L('hale', 'I say a lot of things. Apparently I should listen.'),
    L('raven', 'Then let us finish it. Together. We can start tonight.'),
    L('hale', 'Scotty wanted to see the whole school from the rail. That was all. He just wanted to see it all at once.'),
    L('scrap', 'Scotty. ...Scotty. I wanted to see the whole school at once.'),
    L('', 'A pencil sketch, kept for thirty-three years, flutters free: the clock tower, and a boy in a bobcat suit waving from the rail. "S.P. Ring it for all of us."'),
  ] },
  { id: 'crane_final', when: (s) => s.flags.crane_met, date: '2027-05-10', slot: 'after', title: 'The Box', fx: [{ flag: 'crane_done' }], scene: [
    L('', 'Monday, May 10th. The library is empty. Everett Crane is sitting beside his suggestion box, with a hand flat on its lid.'),
    L('crane', 'You have been following me for four months. You think I am the bad guy.', 'sad'),
    L('me', 'I do not think you are a bad guy.'),
    L('crane', 'My sister was the best student this school ever had. She never complained. She never asked for anything. She carried everything quietly, for years, and she was fine, everybody said so. Until she was not.'),
    L('crane', 'I wanted to build something that would take it from people before it got heavy. The box is supposed to take it away.'),
    L('scrap', 'It does take it away, kid. That is the problem. It takes the words and it keeps them. The people go quiet. It is not carrying anything. It is hoarding.', 'worried'),
    L('crane', '...What do I do, then? Tell me what to do, and I will do it.'),
    { crane: true },
  ] },

  /* ---------------- chapters for the friends who are not in the party ---------------- */
  { id: 'bea_ch', when: (s) => (s.links.bea?.rank || 0) >= 4, date: '2027-03-15', slot: 'any', title: 'Campaign Trail', fx: [{ flag: 'bea_ch' }, { stat: { charm: 2 } }], scene: [
    L('bea', 'Okay. Do not laugh. I am running for State Student Council President. The whole state. Ohio is a lot of schools.', 'happy'),
    L('bea', 'I have a speech. It has jokes. It has a pie chart. It has absolutely nothing true in it, and I think that is the problem.'),
    L('me', 'What is the true part?'),
    L('bea', 'That I am sure about everything because if I am not, somebody has to notice. And I am so tired of being the one who notices first.'),
    L('me', 'Say that.'),
    L('bea', '...On a stage? To the whole state?'),
    L('me', 'To me first.'),
    L('bea', 'I am not sure about everything. I am sure about you. And about whales. Whales are always in there.'),
    L('', 'She laughs, and then, for the first time all year, Bea sits down without being asked.'),
  ] },
  { id: 'ortega_ch', when: (s) => (s.links.ortega?.rank || 0) >= 4, date: '2027-04-12', slot: 'any', title: 'Understudy', fx: [{ flag: 'ortega_ch' }, { stat: { smarts: 1, charm: 1 } }], scene: [
    L('ortega', 'I have applied to direct at the Playhouse in Columbus. Three hundred applicants. I have to send a tape of me working with real actors.', 'worried'),
    L('ortega', 'You are not an actor. You are better: you are honest. Would you read a scene with me?'),
    L('me', 'Okay. Which one?'),
    L('ortega', 'Margaret, act three. The speech where she finally says no one is coming to save her, and then does not need them to.'),
    L('', 'You read the other part. Halfway through, Ms. Ortega stops looking at the page.'),
    L('ortega', 'I auditioned for that part once. I was told I was too much. So I became a teacher. Which is how I get to be too much on purpose, every day, for thirty students.'),
    L('ortega', 'Thank you. Whatever happens in Columbus: I have already done the thing I wanted to do.'),
  ] },
  { id: 'abe_ch', when: (s) => (s.links.abe?.rank || 0) >= 4, date: '2027-04-26', slot: 'any', title: 'Record Player', fx: [{ flag: 'abe_ch' }, { stat: { kindness: 2 } }, { item: 'mixtape', n: 2 }], scene: [
    L('abe', 'You never asked why the Remix Booth has a record player stuck on the side. Nobody does. It looks like a mistake.', 'happy'),
    L('abe', 'It is a boom box. Scotty\'s. He left it in the band room the afternoon before the game. I never could throw it out. So I built the Booth around it.'),
    L('me', 'That is why it works.'),
    L('abe', 'It works because every single thing you put in it is a thing somebody could not throw out. Echoes. Memories. Cassettes.'),
    L('abe', 'Thirty-three years I have been waiting for somebody to ask. You did not even ask. You just kept coming down here.'),
    L('', 'He presses play. Out of a scratched boom box comes a trumpet, a little flat, a lot hopeful. It is a recording of a boy tuning up.'),
    L('abe', 'That is Scotty on a Friday. Keep it. I think he would like to be heard by somebody new.'),
  ] },
  { id: 'graduation', date: '2027-06-04', slot: 'after', when: (s) => s.flags.tower_done, title: 'Graduation', fx: [{ finish: true }], scene: (s) => graduationScene(s) },
];

function LINK_RAVEN_INTRO() {
  return [
    L('', 'The art room, after hours. A girl in a black hoodie is stapling a zine, eyes on you before you open the door.'),
    L('raven', 'Jo. Everybody says Raven. You were in the gym on Tuesday, in the place that is not the gym.', 'surprised'),
    L('me', 'You saw that?'),
    L('raven', 'I see lots of things. I have been writing about the Afterhours for a year. Nobody has believed me. Not even me.'),
    L('raven', 'Come back when you want to hear the rest.'),
  ];
}

/* Epilogue lines for the friends you grew close to (rank 4 or more). The ending that plays depends on how many there are. */
export const EPILOGUE = {
  tank: 'Tank hugs you hard enough to lift you off the ground. "Next fall, new teammate. Do not pretend you will not come."',
  priya: 'Priya hands you a bound folder. "Notes on winning any argument. Chapter one: bring snacks."',
  raven: 'Raven slips you a zine. The cover is the two of you in the Afterhours. The title: "Signed."',
  amara: 'Amara drums softly on the railing. "Jërejëf. We will meet again. That is a promise from a griot."',
  bea: 'Bea cries, laughs and cries again, in that order, then throws confetti at you. "BEST. YEAR. EVER."',
  abe: 'Mr. Abernathy tips his cap. "The boiler room stays open. Come back and tell me about the next place."',
  ortega: 'Ms. Ortega says, "I always knew where you were sitting. Not by the window."',
};
export const ENDING_TRUE = [
  L('scrap', 'Hey. HEY. Turn around.'),
  L('', 'Scrap is sitting on the stage, bobcat head under one arm like always, but he looks solid. Warm. He is holding a pen.'),
  L('scrap', 'I thought I would fade out. Turns out a mascot only fades if nobody is cheering.'),
  L('', 'Every friend you made has signed the yearbook. The last page says: "Signed by everyone. Class of 2027."'),
  L('scrap', 'See you in the fall, kid. Bring the retainer. I will bring the foam.'),
];
export const ENDING_GRAD = [
  L('scrap', 'Hey. Last one. Do not look. ...Okay, you looked.'),
  L('scrap', 'Thanks, kid. I was a thing nobody said, and now somebody has said it. That is a good way to retire.'),
  L('', 'The bobcat head winks once. Then there is only a left glove and a retainer on the stage. You keep the retainer, for luck.'),
];
export const ENDING_QUIET = [
  L('scrap', 'Hey. Kid. You did it. Nobody saw it coming, least of all me.'),
  L('', 'The bleachers are full, and you are mostly alone in them. You kept to yourself all year, and it showed: the yearbook has a lot of empty pages.'),
  L('scrap', 'It is not too late, you know. A signature is just a name and a pen. Ask somebody.'),
  L('', 'He holds out the pen. You hold out the yearbook. Somewhere, somebody is already walking over.'),
];
export const CRANE_LINES = {
  ally: 'In the back row, Everett Crane waves. Next to him stands the suggestion box. It has a new sign: "WRITE IT. SAY IT. KEEP IT." Last month it turned into the school\'s first open-mic night.',
  foe: 'Everett Crane\'s locker is empty. On the door, a note: "I took the boxes down. You were right that nobody should hold other people\'s words. I am sorry. - E."',
  none: 'A suggestion box sits unopened by the library door, and nobody can remember who put it there.',
};
export const SIDE_LINES = {
  stacks_boss: 'Theo Park gives the valedictory speech. It is a first draft, and it is wonderful. Priya cheers louder than anyone, and beats him by half a point at the after-party.',
  deep_boss: 'Dani Okafor dives in front of the whole school, then climbs out and says, "California, yes." Amara drums the bleachers like the end of a long race.',
  studio_boss: 'Mr. Hale unveils the finished mural on the back wall of the art room: the clock tower, and a boy in a bobcat suit waving from the rail. Raven\'s name is under it, next to his.',
};
export const CHAPTER_LINES = {
  bea_ch: 'Bea won her state election by a landslide, with a speech that began: "I am not sure about everything." The crowd stood up anyway.',
  ortega_ch: 'Ms. Ortega got the letter from the Playhouse in Columbus. She read it out loud in homeroom, quietly, and then asked everybody not to make it weird.',
  abe_ch: 'Mr. Abernathy plays the scratched cassette of a boy tuning a trumpet over the PA, once, at the end of the ceremony. Nobody asks why. Everybody listens.',
};
export const PLAQUE = [
  'On the Bell Tower stairs there is a new brass plaque. IN MEMORY OF SCOTT PRUITT, CLASS OF 1990. HE WANTED TO RING THE BELL FOR EVERYONE.',
  'The school board finally read the three 1989 memos about the tower rail, out loud, in a public meeting. The tower is closed for repairs and open for visitors.',
];
export function graduationScene(s) {
  const lines = [
    L('', 'Friday, June 4th. Graduation day. The bleachers are full and the sun is out. Nobody tells the clock over the entrance that it says 3:34 now.'),
    L('ortega', 'Seniors, you made it. Everyone else: you are one year closer. Do not look so nervous, there is cake.', 'happy'),
  ];
  const bonds = ['tank', 'priya', 'raven', 'amara', 'bea', 'abe', 'ortega'].filter((id) => (s.links[id]?.rank || 0) >= 4);
  for (const id of bonds) lines.push(L('', EPILOGUE[id]));
  for (const k of Object.keys(CHAPTER_LINES)) if (s.flags[k]) lines.push(L('', CHAPTER_LINES[k]));
  for (const k of Object.keys(SIDE_LINES)) if (s.flags[k]) lines.push(L('', SIDE_LINES[k]));
  if (s.flags.crane_met) lines.push(L('', s.flags.crane_ally ? CRANE_LINES.ally : s.flags.crane_foe ? CRANE_LINES.foe : CRANE_LINES.none));
  const clues = ['band', 'clipping', 'memo', 'stacks', 'deep', 'studio'].filter((c) => s.flags['clue_' + c]).length;
  if (clues >= 4) lines.push(L('', PLAQUE[0])); if (clues >= 6) lines.push(L('', PLAQUE[1]));
  const trueEnd = s.flags.tower_boss && bonds.length >= 4, quiet = !trueEnd && ['tank', 'priya', 'raven', 'amara', 'bea', 'abe', 'ortega'].filter((id) => (s.links[id]?.rank || 0) >= 3).length < 2;
  return lines.concat(trueEnd ? ENDING_TRUE : quiet ? ENDING_QUIET : ENDING_GRAD);
}
