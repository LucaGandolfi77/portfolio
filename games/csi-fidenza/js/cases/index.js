/* Elenco dei casi, nell'ordine della storia. */
import forma from './case1-forma.js';

export const CASES = [forma];
export function caseById(id) { return CASES.find((c) => c.id === id); }
