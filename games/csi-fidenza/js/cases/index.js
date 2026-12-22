/* Elenco dei casi, nell'ordine della campagna. */
import forma from './case1-forma.js';
import lettere from './case2-lettere.js';
import fienile from './case3-fienile.js';
import nebbia from './case4-nebbia.js';

export const CASES = [forma, lettere, fienile, nebbia];

export function caseById(id) {
  return CASES.find((c) => c.id === id) || null;
}
