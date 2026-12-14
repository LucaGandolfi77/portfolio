import { mail } from '../game/mail';
import { topics, type Topic } from '../game/memories';
import type { Language } from '../data/types';
import type { Life } from '../game/life';

const art: Record<Topic, [string, string, string]> = {
  cat: [
    '#145b58',
    '#e58b50',
    `<path d="M75 143Q48 115 61 88L58 53 81 69Q92 65 104 69L128 53 125 89Q137 111 112 143Z"/>
  <path d="M113 137C179 154 133 65 159 84" fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round"/>
  <path d="M72 92l12 3m17 0 12-3M90 105h6" stroke="#173634" stroke-width="4"/>`
  ],
  bread: [
    '#8e3d30',
    '#efb64f',
    `<path d="M29 135Q20 114 43 90Q92 44 156 85Q189 109 173 135Z"/>
  <path d="M58 84l16 22m13-33 16 24m14-25 16 23" stroke="#984b31" stroke-width="6" stroke-linecap="round"/>
  <path d="M73 56q-10-10 0-19m23 17q-10-10 0-19m23 21q-10-10 0-19" fill="none" stroke="#fff1cd" stroke-width="3"/>`
  ],
  train: [
    '#28465e',
    '#d86847',
    `<path d="M42 139l116-4-25-16H67Z" fill="#faf0cc"/>
  <rect x="54" y="46" width="92" height="80" rx="15"/>
  <path d="M64 63h32v29H64zm40 0h32v29h-32z" fill="#21364b"/>
  <g fill="#fff1cd"><circle cx="76" cy="109" r="6"/><circle cx="124" cy="109" r="6"/></g>`
  ],
  bike: [
    '#426653',
    '#d84c2d',
    `<g fill="none" stroke-width="5">
  <g stroke="#fff0ce"><circle cx="55" cy="111" r="28"/><circle cx="146" cy="111" r="28"/></g>
  <path stroke="currentColor" d="M55 111l28-38 19 38H55m47 0 26-38H83L70 56H56m90 55-26-61h18"/></g>`
  ],
  song: [
    '#563758',
    '#f3ac4a',
    `<path d="M67 111V54l73-15v59h-9V59L76 70v41Z"/>
  <ellipse cx="58" cy="112" rx="18" ry="13"/><ellipse cx="122" cy="99" rx="18" ry="13"/>
  <path d="M154 65q19 15 0 31m10-43q33 28 0 56" stroke="#fff1cd" stroke-width="4" fill="none"/>`
  ]
};

function escapeXml(s: string) {
  return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export function postcard(id: Topic, lang: Language) {
  const [ink, accent, motif] = art[id];
  const item = mail[id];
  const rows = [''];
  for (const word of item.message[lang].split(' ')) {
    if (rows.at(-1)!.length + word.length > 33) rows.push(word);
    else rows[rows.length - 1] += (rows.at(-1) ? ' ' : '') + word;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 640 360">
  <rect width="640" height="360" fill="#fff1cf"/>
  <rect x="10" y="10" width="620" height="340" stroke="${ink}" fill="none"/>
  <rect x="22" y="22" width="208" height="316" fill="${ink}"/>
  <circle cx="126" cy="163" r="88" fill="#fff1cf" opacity=".14"/>
  <g transform="translate(26 73)" color="${accent}" fill="currentColor">${motif}</g>
  <g font-family="Georgia,serif" text-anchor="middle" fill="#fff1cf">
    <text x="126" y="58" font-size="15" letter-spacing="3">FIDENZA</text>
    <text x="126" y="302" font-size="15" letter-spacing="3">N° 0${topics.indexOf(id) + 1}</text>
  </g>
  <g fill="${ink}" font-family="Georgia,serif">
    <text x="253" y="59" font-size="14" letter-spacing="3">BORGO SAN DONNINO</text>
    <path d="M253 74h350" stroke="${ink}"/>
    <text x="253" y="110" font-size="26" font-weight="bold">${escapeXml(item.title[lang])}</text>
    ${rows.map((row, i) => `<text x="253" y="${146 + i * 25}" font-size="19">${escapeXml(row)}</text>`).join('')}
    <text x="598" y="310" text-anchor="end" font-size="22" font-style="italic">${id === 'train' ? (lang === 'it' ? 'La viaggiatrice' : 'The traveller') : item.recipient[0].toUpperCase() + item.recipient.slice(1)}</text>
  </g></svg>`;
}

export function renderMail(section: HTMLDetailsElement, l: Life, lang: Language, refresh: () => void) {
  const it = lang === 'it';
  const para = (text: string) => {
    const p = document.createElement('p');
    p.textContent = text;
    section.append(p);
  };
  if (!topics.some((id) => l.mailbox[id])) {
    para(
      it
        ? 'Ascolta una voce sul tuo conto. Per iniziare, accarezza Rame e parla con Ada.'
        : 'Listen for a story about you. Try petting Copper and talking to Ada.'
    );
  }
  for (const id of topics) {
    const stage = l.mailbox[id];
    if (!stage) continue;
    const letter = mail[id];
    const heading = document.createElement('strong');
    heading.textContent = letter.title[lang];
    section.append(heading);
    if (stage === 'sent') {
      const link = document.createElement('a');
      link.href = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(postcard(id, lang));
      link.download = 'borgo-' + id + '-' + lang + '.svg';
      link.className = 'town-letter';
      const image = document.createElement('img');
      image.src = link.href;
      image.alt = letter.message[lang];
      link.append(image, it ? 'Scarica la cartolina' : 'Download postcard');
      section.append(link);
    } else {
      para((stage === 'clue' ? letter.hint : letter.found)[lang]);
      const follow = document.createElement('button');
      follow.className = 'borgo-chip';
      follow.type = 'button';
      const selected = l.tracked === 'mail-' + id;
      follow.textContent = selected
        ? it
          ? 'Smetti di seguire'
          : 'Stop tracking'
        : it
          ? 'Segui'
          : 'Track';
      follow.onclick = () => {
        l.task = null;
        l.tracked = selected ? null : `mail-${id}`;
        refresh();
      };
      section.append(follow);
    }
  }
}
