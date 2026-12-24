import { describe, expect, it } from 'vitest';
import { stripRunningHeaders } from '../src/parsers/documentParser';

describe('PDF page furniture', () => {
  it('drops running headers, footers and page numbers but keeps the text', () => {
    const pages = [
      ['Prova Italiana — Romanzo breve', 'Capitolo I. La pesca di Ottavia', 'Il 3 marzo Ottavia aprì la finestra.', '1'],
      ['Prova Italiana — Romanzo breve', 'Nel XIX secolo il tè era un lusso.', 'Il treno parte dal binario 4.', '- 2 -'],
      ['Prova Italiana — Romanzo breve', 'Capitolo II. Il ritorno', 'Era una sera di pioggia.', 'pag. 3'],
    ];
    expect(stripRunningHeaders(pages)).toEqual([
      ['Capitolo I. La pesca di Ottavia', 'Il 3 marzo Ottavia aprì la finestra.'],
      ['Nel XIX secolo il tè era un lusso.', 'Il treno parte dal binario 4.'],
      ['Capitolo II. Il ritorno', 'Era una sera di pioggia.'],
    ]);
  });

  it('treats headers with changing page numbers as the same header', () => {
    const pages = [
      ['Il ritorno 7', 'Testo uno.'],
      ['Il ritorno 8', 'Testo due.'],
    ];
    expect(stripRunningHeaders(pages)).toEqual([['Testo uno.'], ['Testo due.']]);
  });

  it('leaves a single-page document alone', () => {
    expect(stripRunningHeaders([['Titolo', 'Testo.']])).toEqual([['Titolo', 'Testo.']]);
  });
});
