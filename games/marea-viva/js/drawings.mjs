// Original line art. Paths live in a 100 × 100 drawing space.
const path = (d,fill='none',w=2.5,cls='') => `<path class="${cls}" d="${d}" fill="${fill}" stroke-width="${w}"/>`;
const dot = (x,y,r,c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="none"/>`;
const black='#19171b', paper='#fffef9';
function pilot(mono) {
  const scarf=mono?black:'#de5536', skin=mono?paper:'#ffe2ae', hair=mono?black:'#62373a';
  return path('M17 93Q8 80 20 62L10 67Q14 39 22 30L15 31Q39 7 67 15Q91 19 90 61L82 57L91 83Z',hair)
    +path('M18 96Q20 76 41 74L62 73Q83 77 86 96',mono?paper:'#24747b')
    +path('M22 48Q24 22 56 24Q84 25 80 55Q79 70 54 80Q34 77 27 60Q15 62 17 51Q18 47 22 48',skin)
    +path('M21 57L15 37L24 25L10 27L34 11L31 5L52 11L71 6L68 13Q89 16 92 44L76 32L79 42L55 26L60 38L46 30L30 53L32 39Z',hair,2)
    +path('M26 27L41 17L35 25L52 17M68 19L80 27', 'none',1.8,'shine')
    +`<g class="blink">${[39,66].map(x=>path(`M${x-6} 49q6 -5 12 -2`,black,2)+dot(x,52,5,black)+dot(x+1,50,1.7,paper)).join('')}</g>`
    +path('M54 55l-2 4 3 1M48 66q6 5 13 -1M27 58l-2 4m6 -4 -2 5m44 -4 -2 4m6 -5 -2 4','none',1.4)
    +path('M32 77Q15 64 3 74L14 79L5 87Q24 81 36 87',scarf,2,'ribbon')
    +path('M29 70Q50 84 73 70L70 83L39 91Z',scarf)
    + (mono?path('M22 88l8 -6m-5 10 8 -7m-3 10 8 -7m32 4 6 -6m-2 9 5 -5','none',1.2):
      path('M15 34Q8 24 31 16Q51 2 73 18L86 29Q44 21 15 34Z','#df9637')+path('M61 18Q71 2 87 5Q79 20 61 18Z','#90c250'));
}
function companion(mono) {
  const coat=mono?paper:'#ffb958';
  return path('M23 45Q7 35 9 11L38 27Q50 22 61 27L92 10Q91 39 79 46Q98 78 53 89Q4 84 23 45Z',coat)
    +path('M15 21L31 32L22 38ZM85 21L70 32L79 39Z',mono?black:'#de6644')
    +path('M20 60Q31 54 50 68Q66 55 83 60Q81 83 51 85Q25 82 20 60Z',paper,1)
    +`<g class="blink">${dot(35,51,6,black)+dot(65,51,6,black)+dot(37,49,2,paper)+dot(67,49,2,paper)}</g>`
    +path('M46 63L54 63L50 67ZM50 67q-5 7 -10 3M50 67q5 7 10 3M27 64L6 60M27 69L8 73M73 64L95 60M73 69L92 74',black,1.8)
    +path('M39 32L48 39L59 29L50 49Z',mono?black:paper,1);
}
const ink=[
 path('M12 12L70 7L89 24L86 89L19 94ZM70 7L68 28L89 24',paper)+path('M23 25L60 18L57 50L26 53ZM65 37L80 34L78 77L61 81ZM27 60L53 56L52 83L29 85Z',black)+path('M29 40L42 26L37 39L50 30M67 59L75 46M34 77L46 64','none',2,'shine'),
 pilot(true),companion(true),
 path('M10 55Q47 6 91 45Q56 92 10 55Z',paper,4)+dot(51,50,19,black)+dot(57,43,6,paper)+path('M8 41L32 26M15 27L49 16M61 21L93 30M21 74L38 80M30 82L58 87'),
 path('M14 87L23 43L68 15L86 34L54 77Z',paper)+path('M14 87L43 56M59 21L80 42M29 45L51 32M32 48L42 42M53 69L66 48')+dot(43,56,6,black),
 path('M13 21Q54 1 88 23L91 62L70 70L81 90L47 76L9 68Z',paper,4)+path('M28 34L37 57L48 29L56 56L69 27M73 45L72 52',black,4),
 path('M5 46L34 39L23 12L50 30L73 5L67 37L95 32L74 57L92 81L58 70L44 96L37 70L9 82L24 58Z',black)+path('M32 48L50 46L59 29L55 50L70 49L47 65L49 54Z',paper,1)
];
const wind=[
 path('M8 30L82 15L94 71L18 86Z','#fff2c8')+path('M8 30L54 56L82 15M18 86L41 49M94 71L64 47')+dot(53,53,11,'#cc4631')+path('M47 54l5 4 7 -10','none',2,'shine'),
 companion(false),pilot(false),
 path('M13 79Q8 20 88 12Q87 85 13 79Z','#90bc4e')+path('M7 90L76 24M35 64L32 42M49 51L66 54M59 40L59 28'),
 path('M19 54Q19 27 40 22Q50 6 60 22Q84 22 81 54L90 67L11 69Z','#f1a634')+dot(50,76,10,'#b95d29')+path('M18 54L81 51M32 44Q31 36 40 32','none',4,'shine'),
 path('M8 57Q45 13 93 47L49 64Z','#e56143')+path('M23 53L48 64L76 50L65 81L36 85Z','#ffde89')+path('M49 63L52 13L78 21L52 32','#63c7c0'),
 path('M10 54Q1 39 31 35Q40 6 56 31Q83 13 76 43Q104 55 73 65Q74 91 51 75Q25 94 27 66Q6 72 10 54Z','#fff6db')+dot(49,52,14,'#ffc237')+dot(45,48,5,'#fff')
];
export function drawing(manga,index) {
  const art=(manga?ink:wind)[index];
  return `<span aria-hidden="true" class="model drawn"><svg viewBox="0 0 100 100" stroke="${manga?black:'#513638'}" stroke-linejoin="round" stroke-linecap="round">${manga?'<g opacity=".23" transform="translate(-2 1)">'+art+'</g>':''}${art}</svg></span>`;
}
