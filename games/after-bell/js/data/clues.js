/* The 1989 case file. Six clues: three dug out of the library archive (free time), three recovered from the spring side places.
   Each clue sets flag `clue_<id>`. How many you hold changes the plaque scene at graduation. */
export const CLUES = [
  { id: 'band', src: 'archive', title: 'Band Roster, 1989',
    text: 'Marching band, front row: "Scott Pruitt, trumpet III. Ellis Abernathy, trumpet I. Walter Dunbar, clarinet." Someone has drawn three stars next to the names.' },
  { id: 'clipping', src: 'archive', title: 'Newspaper Clipping',
    text: 'Harlow Falls Courier, October 1989: a student fell from the old clock tower after the Big Game. The school\'s statement is two lines long. It does not name him.' },
  { id: 'memo', src: 'archive', title: 'Maintenance Memo',
    text: 'September 1989, from the principal\'s office: "Tower rail inspection postponed again. Budget." Initialed: R. Whitlock. It is the third memo in the folder with the same sentence.' },
  { id: 'stacks', src: 'stacks', title: 'The Struck Page',
    text: 'A yearbook-staff proof from 1989 with a page headed "In Memory of Scott Pruitt". Across it, in red: "NOT APPROVED. Do not print." The red pen is the Final Draft\'s.' },
  { id: 'deep', src: 'deep', title: 'The Lost & Found Ledger',
    text: 'Locker-room office, 1989: "Retainer, one. Glove, left, one. Bobcat head, foam, one. Owner: S.P. Held for pickup." The pickup column is empty.' },
  { id: 'studio', src: 'studio', title: 'The Mural Sketch',
    text: 'A pencil sketch kept for thirty-three years: the clock tower, and a boy in a bobcat suit waving from the rail. In the corner: "S.P. Ring it for all of us. -R.H." (Hale was in his class.)' },
];
export const clueFlag = (c) => 'clue_' + c.id;
export const cluesFound = (s) => CLUES.filter((c) => s.flags[clueFlag(c)]);
export const nextDig = (s) => CLUES.find((c) => c.src === 'archive' && !s.flags[clueFlag(c)]) || null;
