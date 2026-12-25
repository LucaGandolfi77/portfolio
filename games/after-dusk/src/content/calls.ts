import type { CallDef } from '../sim/world';
import { calls1 } from './calls1';
import { calls2 } from './calls2';
import { calls3 } from './calls3';
import { calls4 } from './calls4';
import { calls5 } from './calls5';
export const CALLS: Record<string, CallDef> = { ...calls1, ...calls2, ...calls3, ...calls4, ...calls5 };
