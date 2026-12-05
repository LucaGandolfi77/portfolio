/* Edgar Lee Masters' Spoon River Anthology (1915, public domain) —
 * 23 interconnected Oak Hill Cemetery monuments grouped into 4 hillside districts,
 * with Richard Bone's conventional stone inscriptions contrasted against each soul's true voice.
 */

export const DISTRICTS = [
  { id: 'gate', name: 'The Hill Gate & Old Row', color: '#e6b86a', desc: 'Where the iron archway opens onto Oak Hill and the stonecutter lies.' },
  { id: 'grove', name: "Lovers' & Dreamers' Grove", color: '#8cc59e', desc: 'Willows, prairie weeds, and whispering pines along the western slope.' },
  { id: 'terrace', name: 'The Marble Terrace', color: '#a8b8e0', desc: 'Obelisks, hidden lineages, and the town’s stern moralists.' },
  { id: 'crest', name: 'The River Crest', color: '#d89b7a', desc: 'High ground overlooking the quiet waters of Spoon River.' },
];

export const THREADS = [
  {
    id: 'mcgee-marriage',
    title: 'The Haunting of the McGees',
    members: ['ollie-mcgee', 'fletcher-mcgee'],
    summary: 'Husband and wife lie side by side, each blaming the other for a face carved by silent cruelty.',
  },
  {
    id: 'irony-in-marble',
    title: 'An Urn and an Unmarked Stone',
    members: ['chase-henry', 'judge-somers'],
    summary: 'The town drunkard rests under marble and a flowering weed while the erudite judge lies unmarked beside him.',
  },
  {
    id: 'minerva-tragedy',
    title: 'The Fall of Minerva Jones',
    members: ['minerva-jones', 'doctor-meyers', 'mrs-meyers'],
    summary: 'Three graves tell the tragic chain from a mocked village poetess to a ruined physician and his unforgiving wife.',
  },
  {
    id: 'greene-secret',
    title: 'The Secret of Hamilton Greene',
    members: ['hamilton-greene', 'elsa-wertman'],
    summary: 'A proud statesman praises his noble pedigree while his true mother weeps quietly behind the obelisk.',
  },
  {
    id: 'pantier-chemistry',
    title: 'Oxygen and Hydrogen',
    members: ['trainor-the-druggist', 'benjamin-pantier', 'mrs-benjamin-pantier'],
    summary: 'The town druggist observes how two decent souls compounded into mutual ruin—and a loyal dog named Nig.',
  },
  {
    id: 'false-chronicles',
    title: 'False Chronicles of the Stones',
    members: ['richard-bone', 'knowlt-hoheimer', 'george-gray'],
    summary: 'The stonecutter chiseled whatever the living paid for—"Pro Patria" and a furled sail—while the dead confess the truth.',
  },
  {
    id: 'heart-of-spoon-river',
    title: 'Music of the Illinois Prairie',
    members: ['the-hill', 'anne-rutledge', 'fiddler-jones', 'lucinda-matlock', 'hare-drummer'],
    summary: 'Voices that loved life, laughter, autumn cider, and the enduring republic rising from the prairie dust.',
  },
];

export const MONUMENTS = [
  {
    id: 'the-hill',
    name: 'The Hill',
    epithet: 'Oak Hill Cemetery — Prologue',
    stoneInscription: 'OAK HILL CEMETERY · SPOON RIVER, ILLINOIS · EST. 1848',
    district: 'gate',
    model: 'hill_arch',
    x: 0,
    z: 22.5,
    rotY: 0,
    radius: 2.3,
    connections: ['fiddler-jones', 'hod-putt', 'richard-bone'],
    poem: `Where are Elmer, Herman, Bert, Tom and Charley,
The weak of will, the strong of arm, the clown, the boozer, the fighter?
All, all are sleeping on the hill.
One passed in a fever,
One was burned in a mine,
One was killed in a brawl,
One died in a jail,
One fell from a bridge toiling for children and wife—
All, all are sleeping, sleeping, sleeping on the hill.

Where are Ella, Kate, Mag, Lizzie and Edith,
The tender heart, the simple soul, the loud, the proud, the happy one?—
All, all are sleeping on the hill.
One died in shameful child-birth,
One of a thwarted love,
One at the hands of a brute in a brothel,
One of a broken pride, in the search for heart's desire;
One after life in far-away London and Paris
Was brought to her little space by Ella and Kate and Mag—
All, all are sleeping, sleeping, sleeping on the hill.

Where are Uncle Isaac and Aunt Emily,
And old Towny Kincaid and Sevigne Houghton,
And Major Walker who had talked
With venerable men of the revolution?—
All, all are sleeping on the hill.
They brought them dead sons from the war,
And daughters whom life had crushed,
And their children fatherless, crying—
All, all are sleeping, sleeping, sleeping on the hill.

Where is Old Fiddler Jones
Who played with life all his ninety years,
Braving the sleet with bared breast,
Drinking, rioting, thinking neither of wife nor kin,
Nor gold, nor love, nor heaven?
Lo! he babbles of the fish-frys of long ago,
Of the horse-races of long ago at Clary's Grove,
Of what Abe Lincoln said
One time at Springfield.`,
  },
  {
    id: 'hod-putt',
    name: 'Hod Putt',
    epithet: 'The First Epitaph on the Hill',
    stoneInscription: 'HOD PUTT · AT REST BESIDE OLD BILL PIERSOL',
    district: 'gate',
    model: 'headstone_arch',
    x: -7.8,
    z: 16.5,
    rotY: 0.28,
    radius: 1.0,
    connections: ['the-hill', 'chase-henry'],
    poem: `Here I lie close to the grave
Of Old Bill Piersol,
Who grew rich trading with the Indians, and who
Afterwards took the bankrupt law
And emerged from it richer than ever.
Myself grown tired of toil and poverty
And beholding how Old Bill and others grew in wealth,
Robbed a traveler one night near Proctor's Grove,
Killing him unwittingly while doing so,
For the which I was tried and hanged.
That was my way of going into bankruptcy.`,
  },
  {
    id: 'richard-bone',
    name: 'Richard Bone',
    epithet: 'The Village Stonecutter',
    stoneInscription: 'RICHARD BONE · MASTER MASON & STONECUTTER',
    district: 'gate',
    model: 'poet_pedestal',
    x: 8.2,
    z: 16.2,
    rotY: -0.35,
    radius: 1.05,
    connections: ['the-hill', 'knowlt-hoheimer', 'george-gray'],
    poem: `When I first came to Spoon River
I did not know whether what they told me
Was true or false.
They would bring me the epitaph
And stand around the shop while I worked
And say "He was so kind," "He was wonderful,"
"She was the sweetest woman," "He was a consistent Christian."
And I chiseled for them whatever they wished,
All in ignorance of its truth.
But later, as I lived among the people here,
I knew how near to the life
Were the epitaphs that were ordered for them when they died.
But still I chiseled whatever they paid me to chisel
And made myself party to the false chronicles
Of the stones,
Even as the historian does who writes
Without knowing the truth,
Or because he is influenced to hide it.`,
  },
  {
    id: 'ollie-mcgee',
    name: 'Ollie McGee',
    epithet: 'Wife of Fletcher McGee',
    stoneInscription: 'OLLIE McGEE · DEVOTED WIFE · GONE TO PEACE',
    district: 'gate',
    model: 'headstone_gothic',
    x: -12.6,
    z: 10.2,
    rotY: 0.42,
    radius: 1.0,
    connections: ['fletcher-mcgee'],
    poem: `Have you seen walking through the village
A man with downcast eyes and haggard face?
That is my husband who, by secret cruelty
Never to be told, robbed me of my youth and my beauty;
Till at last, wrinkled and with yellow teeth,
And with broken pride and shameful humility,
I sank into the grave.
But what think you gnaws at my husband's heart?
The face of what I was, the face of what he made me!
These are driving him to the place where I lie.
In death, therefore, I am avenged.`,
  },
  {
    id: 'fletcher-mcgee',
    name: 'Fletcher McGee',
    epithet: 'Husband of Ollie McGee',
    stoneInscription: 'FLETCHER McGEE · REUNITED IN ETERNITY',
    district: 'gate',
    model: 'headstone_arch',
    x: -8.6,
    z: 9.4,
    rotY: 0.25,
    radius: 1.0,
    connections: ['ollie-mcgee'],
    poem: `She took my strength by minutes,
She took my life by hours,
She drained me like a fevered moon
That saps the spinning world.
The days went by like shadows,
The minutes wheeled like stars.
She took the pity from my heart,
And made it into smiles.

She was a hunk of sculptor's clay,
My secret thoughts were fingers:
They flew behind her pensive brow
And lined it deep with pain.
They set the lips, and sagged the cheeks,
And drooped the eyes with sorrow.
My soul had entered in the clay,
Fighting like seven devils.
It was not mine, it was not hers;
She held it, but its struggles
Modeled a face she hated,
And a face I feared to see.

I beat the windows, shook the bolts.
I hid me in a corner—
And then she died and haunted me,
And hunted me for life.`,
  },
  {
    id: 'doc-hill',
    name: 'Doc Hill',
    epithet: 'Beneath the Great Oak Tree',
    stoneInscription: 'DR. HILL · BELOVED PHYSICIAN OF THE POOR',
    district: 'gate',
    model: 'headstone_arch',
    x: 10.8,
    z: 9.6,
    rotY: -0.45,
    radius: 1.0,
    connections: ['doctor-meyers', 'the-hill'],
    poem: `I went up and down the streets
Here and there by day and night,
Through all hours of the night caring for the poor who were sick.
Do you know why?
My wife hated me, my son went to the dogs.
And I turned to the people and poured out my love to them.
Sweet it was to see the crowds about the lawns on the day of my funeral,
And hear them murmur their love and sorrow.
But oh, dear God, my soul trembled, scarcely able
To hold to the railing of the new life
When I saw Em Stanton behind the oak tree
At the grave,
Hiding herself, and her grief!`,
  },
  {
    id: 'anne-rutledge',
    name: 'Anne Rutledge',
    epithet: 'Beloved of Abraham Lincoln',
    stoneInscription: 'ANNE RUTLEDGE · 1813 – 1835 · SLEEPING BENEATH THE WEEDS',
    district: 'grove',
    model: 'poet_pedestal',
    x: -16.8,
    z: 1.4,
    rotY: 0.65,
    radius: 1.05,
    connections: ['lucinda-matlock', 'fiddler-jones'],
    poem: `Out of me unworthy and unknown
The vibrations of deathless music;
"With malice toward none, with charity for all."
Out of me the forgiveness of millions toward millions,
And the beneficent face of a nation
Shining with justice and truth.
I am Anne Rutledge who sleep beneath these weeds,
Beloved in life of Abraham Lincoln,
Wedded to him, not through union,
But through separation.
Bloom forever, O Republic,
From the dust of my bosom!`,
  },
  {
    id: 'fiddler-jones',
    name: 'Fiddler Jones',
    epithet: 'Ninety Years of Music & Clover',
    stoneInscription: 'OLD FIDDLER JONES · FORTY ACRES & A BROKEN FIDDLE',
    district: 'grove',
    model: 'fiddle_stone',
    x: -9.8,
    z: -2.4,
    rotY: 0.35,
    radius: 1.0,
    connections: ['the-hill', 'anne-rutledge', 'hare-drummer'],
    poem: `The earth keeps some vibration going
There in your heart, and that is you.
And if the people find you can fiddle,
Why, fiddle you must, for all your life.
What do you see, a harvest of clover?
Or a meadow to walk through to the river?
The wind's in the corn; you rub your hands
For beeves hereafter ready for market;
Or else you hear the rustle of skirts
Like the girls when dancing at Little Grove.
To Cooney Potter a pillar of dust
Or whirling leaves meant ruinous drouth;
They looked to me like Red-Head Sammy
Stepping it off, to "Toor-a-Loor."
How could I till my forty acres
Not to speak of getting more,
With a medley of horns, bassoons and piccolos
Stirred in my brain by crows and robins
And the creak of a wind-mill—only these?
And I never started to plow in my life
That some one did not stop in the road
And take me away to a dance or picnic.
I ended up with forty acres;
I ended up with a broken fiddle—
And a broken laugh, and a thousand memories,
And not a single regret.`,
  },
  {
    id: 'lucinda-matlock',
    name: 'Lucinda Matlock',
    epithet: 'Pioneer of Ninety-Six Years',
    stoneInscription: 'LUCINDA MATLOCK · AGED 96 YEARS · IN SWEET REPOSE',
    district: 'grove',
    model: 'headstone_arch',
    x: -18.6,
    z: -7.2,
    rotY: 0.72,
    radius: 1.0,
    connections: ['anne-rutledge', 'hare-drummer'],
    poem: `I went to the dances at Chandlerville,
And played snap-out at Winchester.
One time we changed partners,
Driving home in the moonlight of middle June,
And then I found Davis.
We were married and lived together for seventy years,
Enjoying, working, raising the twelve children,
Eight of whom we lost
Ere I had reached the age of sixty.
I spun, I wove, I kept the house, I nursed the sick,
I made the garden, and for holiday
Rambled over the fields where sang the larks,
And by Spoon River gathering many a shell,
And many a flower and medicinal weed—
Shouting to the wooded hills, singing to the green valleys.
At ninety-six I had lived enough, that is all,
And passed to a sweet repose.
What is this I hear of sorrow and weariness,
Anger, discontent and drooping hopes?
Degenerate sons and daughters,
Life is too strong for you—
It takes life to love Life.`,
  },
  {
    id: 'petit-the-poet',
    name: 'Petit, the Poet',
    epithet: 'Beneath the Roaring Pines',
    stoneInscription: 'PETIT · POET OF SPOON RIVER',
    district: 'grove',
    model: 'poet_pedestal',
    x: -22.5,
    z: -14.2,
    rotY: 0.85,
    radius: 1.05,
    connections: ['minerva-jones', 'george-gray'],
    poem: `Seeds in a dry pod, tick, tick, tick,
Tick, tick, tick, like mites in a quarrel—
Faint iambics that the full breeze wakens—
But the pine tree makes a symphony thereof.
Triolets, villanelles, rondels, rondeaus,
Ballades by the score with the same old thought:
The snows and the roses of yesterday are vanished;
And what is love but a rose that fades?
Life all around me here in the village:
Tragedy, comedy, valor and truth,
Courage, constancy, heroism, failure—
All in the loom, and oh what patterns!
Woodlands, meadows, streams and rivers—
Blind to all of it all my life long.
Triolets, villanelles, rondels, rondeaus,
Seeds in a dry pod, tick, tick, tick,
Tick, tick, tick, what little iambics,
While Homer and Whitman roared in the pines?`,
  },
  {
    id: 'hare-drummer',
    name: 'Hare Drummer',
    epithet: 'Comrade of Autumn Woods',
    stoneInscription: 'HARE DRUMMER · REMEMBERED IN AUTUMN',
    district: 'grove',
    model: 'headstone_arch',
    x: -13.2,
    z: -14.6,
    rotY: 0.48,
    radius: 1.0,
    connections: ['fiddler-jones', 'lucinda-matlock'],
    poem: `Do the boys and girls still go to Siever's
For cider, after school, in late September?
Or gather hazel nuts among the thickets
On Aaron Hatfield's farm when the frosts begin?
For many times with the laughing girls and boys
Played I along the road and over the hills
When the sun was low and the air was cool,
Stopping to club the walnut tree
Standing leafless against a flaming west.
Now, the smell of autumn smoke,
And the dropping acorns,
And the echoes about the vales
Bring dreams of life.
They hover over me.
They question me:
Where are those laughing comrades?
How many are with me, how many
In the old orchards along the way to Siever's,
And in the woods that overlook
The quiet water?`,
  },
  {
    id: 'chase-henry',
    name: 'Chase Henry',
    epithet: 'Marble Block & Flowering Weed',
    stoneInscription: 'CHASE HENRY · IN HONORABLE GROUND BESIDE BANKER NICHOLAS',
    district: 'terrace',
    model: 'urn_weed',
    x: 11.4,
    z: 1.4,
    rotY: -0.52,
    radius: 1.1,
    connections: ['judge-somers', 'hod-putt'],
    poem: `In life I was the town drunkard;
When I died the priest denied me burial
In holy ground.
The which redounded to my good fortune.
For the Protestants bought this lot,
And buried my body here,
Close to the grave of the banker Nicholas,
And of his wife Priscilla.
Take note, ye prudent and pious souls,
Of the cross-currents in life,
Which bring honor to the dead, who lived in shame.`,
  },
  {
    id: 'judge-somers',
    name: 'Judge Somers',
    epithet: 'The Unmarked Stone',
    stoneInscription: '[ AN UNMARKED, WEATHERED SLAB HALF-BURIED IN MOSS ]',
    district: 'terrace',
    model: 'unmarked_stone',
    x: 15.2,
    z: 2.0,
    rotY: -0.62,
    radius: 0.95,
    connections: ['chase-henry', 'hamilton-greene'],
    poem: `How does it happen, tell me,
That I who was most erudite of lawyers,
Who knew Blackstone and Coke
Almost by heart, who made the greatest speech
The court-house ever heard, and wrote
A brief that won the praise of Justice Breese—
How does it happen, tell me,
That I lie here unmarked, forgotten,
While Chase Henry, the town drunkard,
Has a marble block, topped by an urn,
Wherein Nature, in a mood ironical,
Has sown a flowering weed?`,
  },
  {
    id: 'minerva-jones',
    name: 'Minerva Jones',
    epithet: 'The Village Poetess',
    stoneInscription: 'MINERVA JONES · SLEEPING IN SILENCE',
    district: 'terrace',
    model: 'headstone_gothic',
    x: 20.4,
    z: -4.2,
    rotY: -0.82,
    radius: 1.0,
    connections: ['doctor-meyers', 'mrs-meyers', 'petit-the-poet'],
    poem: `I am Minerva, the village poetess,
Hooted at, jeered at by the Yahoos of the street
For my heavy body, cock-eye, and rolling walk,
And all the more when "Butch" Weldy
Captured me after a brutal hunt.
He left me to my fate with Doctor Meyers;
And I sank into death, growing numb from the feet up,
Like one stepping deeper and deeper into a stream of ice.
Will some one go to the village newspaper,
And gather into a book the verses I wrote?—
I thirsted so for love! I hungered so for life!`,
  },
  {
    id: 'doctor-meyers',
    name: 'Doctor Meyers',
    epithet: 'Physician of Spoon River',
    stoneInscription: 'DOCTOR MEYERS · PHYSICIAN & SURGEON',
    district: 'terrace',
    model: 'obelisk',
    x: 14.4,
    z: -8.2,
    rotY: -0.45,
    radius: 1.15,
    connections: ['minerva-jones', 'mrs-meyers', 'doc-hill'],
    poem: `I was good-hearted, easy Doctor Meyers.
I was healthy, happy, in comfortable fortune,
Blest with a congenial mate, my children raised,
All wedded, doing well in the world.
And then one night, Minerva, the poetess,
Came to me in her trouble, crying.
I tried to help her out—she died—
They indicted me, the newspapers disgraced me,
My wife perished of a broken heart,
And pneumonia finished me.`,
  },
  {
    id: 'mrs-meyers',
    name: 'Mrs. Meyers',
    epithet: 'Wife of Doctor Meyers',
    stoneInscription: 'MRS. MEYERS · FAITHFUL TO THE LAW DIVINE',
    district: 'terrace',
    model: 'headstone_arch',
    x: 18.2,
    z: -9.0,
    rotY: -0.58,
    radius: 1.0,
    connections: ['doctor-meyers', 'minerva-jones'],
    poem: `He protested all his life long
The newspapers lied about him villainously;
That he was not at fault for Minerva's fall,
But only tried to help her.
Poor soul so sunk in sin he could not see
That even trying to help her, as he called it,
He had broken the law human and divine.`,
  },
  {
    id: 'hamilton-greene',
    name: 'Hamilton Greene',
    epithet: 'Judge & Member of Congress',
    stoneInscription: 'HON. HAMILTON GREENE · JUDGE · CONGRESSMAN · LEADER IN THE STATE',
    district: 'terrace',
    model: 'obelisk',
    x: 9.8,
    z: -13.6,
    rotY: -0.35,
    radius: 1.15,
    connections: ['elsa-wertman', 'judge-somers'],
    poem: `I was the only child of Frances Harris of Virginia
And Thomas Greene of Kentucky,
Of valiant and honorable blood both.
To them I owe all that I became,
Judge, member of Congress, leader in the State.
From my mother I inherited
Vivacity, fancy, language;
From my father will, judgment, logic.
All honor to them.
For what service I was to the people!`,
  },
  {
    id: 'elsa-wertman',
    name: 'Elsa Wertman',
    epithet: 'Behind the Congressman’s Obelisk',
    stoneInscription: 'ELSA WERTMAN · BELOVED WIFE OF GUS WERTMAN',
    district: 'terrace',
    model: 'headstone_arch',
    x: 14.8,
    z: -16.2,
    rotY: -0.55,
    radius: 1.0,
    connections: ['hamilton-greene'],
    poem: `I was a peasant girl from Germany,
Blue-eyed, rosy, happy and strong.
And the first place I worked was at Thomas Greene's.
On a summer's day when she was away
He stole into the kitchen and took me
Right in his arms and kissed me on my throat,
I turning my head. Then neither of us
Seemed to know what happened.
And I cried for what would become of me.
And I cried and cried as my secret began to show.
One day Mrs. Greene said she understood,
And would make no trouble for me,
And, being childless, would adopt it.
(He had given her a farm to be still.)
So she hid in the house and sent out rumors,
As if it were going to happen to her.
And all went well and the child was born—They were so kind to me.
Later I married Gus Wertman, and years passed.
But—at political rallies when sitters-by thought I was crying
At the eloquence of Hamilton Greene—
That was not it.
No! I wanted to say:
That's my son! That's my son!`,
  },
  {
    id: 'trainor-the-druggist',
    name: 'Trainor, the Druggist',
    epithet: 'A Mixer of Chemicals',
    stoneInscription: 'TRAINOR · APOTHECARY & DRUGGIST · LIVED UNWEDDED',
    district: 'crest',
    model: 'headstone_arch',
    x: -4.8,
    z: -11.4,
    rotY: 0.18,
    radius: 1.0,
    connections: ['benjamin-pantier', 'mrs-benjamin-pantier'],
    poem: `Only the chemist can tell, and not always the chemist,
What will result from compounding
Fluids or solids. And who can tell
How men and women will interact
On each other, or what children will result?
There were Benjamin Pantier and his wife,
Good in themselves, but evil toward each other;
He oxygen, she hydrogen,
Their son, a devastating fire.
I, Trainor, the druggist, a mixer of chemicals,
Killed while making an experiment,
Lived unwedded.`,
  },
  {
    id: 'benjamin-pantier',
    name: 'Benjamin Pantier',
    epithet: 'Attorney at Law & His Dog Nig',
    stoneInscription: 'BENJAMIN PANTIER · ATTORNEY AT LAW · AND NIG, HIS DOG',
    district: 'crest',
    model: 'headstone_gothic',
    x: -2.2,
    z: -17.4,
    rotY: 0.22,
    radius: 1.0,
    connections: ['mrs-benjamin-pantier', 'trainor-the-druggist'],
    poem: `Together in this grave lie Benjamin Pantier, attorney at law,
And Nig, his dog, constant companion, solace and friend.
Down the gray road, friends, children, men and women,
Passing one by one out of life, left me till I was alone.
With Nig for partner, bed-fellow, comrade in drink.
In the morning of life I knew aspiration and saw glory.
Then she, who survives me, snared my soul
With a snare which bled me to death,
Till I, once strong of will, lay broken, indifferent,
Living with Nig in a room back of a dingy office.
Under my jaw-bone is snuggled the bony nose of Nig—
Our story is lost in silence.
Go by, mad world!`,
  },
  {
    id: 'mrs-benjamin-pantier',
    name: 'Mrs. Benjamin Pantier',
    epithet: 'A Lady of Delicate Tastes',
    stoneInscription: 'MRS. BENJAMIN PANTIER · A LADY OF REFINEMENT',
    district: 'crest',
    model: 'headstone_arch',
    x: 2.6,
    z: -17.4,
    rotY: -0.35,
    radius: 1.0,
    connections: ['benjamin-pantier', 'trainor-the-druggist'],
    poem: `I know that he told that I snared his soul
With a snare which bled him to death.
And all the men loved him,
And most of the women pitied him.
But suppose you are really a lady, and have delicate tastes,
And loathe the smell of whiskey and onions.
And the rhythm of Wordsworth's "Ode" runs in your ears,
While he goes about from morning till night
Repeating bits of that common thing;
"Oh, why should the spirit of mortal be proud?"
And then, suppose:
You are a woman well endowed,
And the only man with whom the law and morality
Permit you to have the marital relation
Is the very man that fills you with disgust
Every time you think of it—while you think of it
Every time you see him?
That's why I drove him away from home
To live with his dog in a dingy room
Back of his office.`,
  },
  {
    id: 'knowlt-hoheimer',
    name: 'Knowlt Hoheimer',
    epithet: 'Fallen at Missionary Ridge',
    stoneInscription: 'KNOWLT HOHEIMER · PRO PATRIA · MISSIONARY RIDGE',
    district: 'crest',
    model: 'angel_pedestal',
    x: 5.4,
    z: -22.2,
    rotY: -0.25,
    radius: 1.15,
    connections: ['richard-bone', 'george-gray'],
    poem: `I was the first fruits of the battle of Missionary Ridge.
When I felt the bullet enter my heart
I wished I had staid at home and gone to jail
For stealing the hogs of Curl Trenary,
Instead of running away and joining the army.
Rather a thousand times the county jail
Than to lie under this marble figure with wings,
And this granite pedestal
Bearing the words, "Pro Patria."
What do they mean, anyway?`,
  },
  {
    id: 'george-gray',
    name: 'George Gray',
    epithet: 'The Boat with a Furled Sail',
    stoneInscription: 'GEORGE GRAY · AT REST IN THE HARBOR',
    district: 'crest',
    model: 'boat_monument',
    x: -3.8,
    z: -23.0,
    rotY: 0.14,
    radius: 1.25,
    connections: ['richard-bone', 'petit-the-poet', 'knowlt-hoheimer'],
    poem: `I have studied many times
The marble which was chiseled for me—
A boat with a furled sail at rest in a harbor.
In truth it pictures not my destination,
But my life.
For love was offered me and I shrank from its disillusionment;
Sorrow knocked at my door, but I was afraid;
Ambition called to me, but I dreaded the chances.
Yet all the while I hungered for meaning in my life.
And now I know that we must lift the sail
And catch the winds of destiny,
Wherever they drive the boat.
To put meaning in one's life may end in madness,
But life without meaning is the torture
Of restlessness and vague desire—
It is a boat longing for the sea and yet afraid.`,
  },
];

export const MONUMENT_BY_ID = Object.fromEntries(MONUMENTS.map(m => [m.id, m]));
export const DISTRICT_BY_ID = Object.fromEntries(DISTRICTS.map(d => [d.id, d]));
