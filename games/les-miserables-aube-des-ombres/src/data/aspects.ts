import { L, type AspectDef, type AspectId } from './types';

/** Le tre luci con cui i protagonisti affrontano i demoni della miseria. */
export const ASPECTS: Record<AspectId, AspectDef> = {
  flamme: {
    id: 'flamme',
    name: L('Fiamma', 'Flame'),
    symbol: '✹',
    color: 0xffb347,
    cssColor: '#ffb347',
    blurb: L(
      'Il coraggio che si accende. Brucia le ombre che vivono di paura.',
      'The courage that catches fire. Burns the shadows that feed on fear.',
    ),
  },
  verite: {
    id: 'verite',
    name: L('Verità', 'Truth'),
    symbol: '◈',
    color: 0x8fd0ff,
    cssColor: '#8fd0ff',
    blurb: L(
      'La luce fredda che svela i sigilli e smaschera i potenti.',
      'The cold light that reveals seals and unmasks the powerful.',
    ),
  },
  misericorde: {
    id: 'misericorde',
    name: L('Misericordia', 'Mercy'),
    symbol: '❖',
    color: 0xff8fa3,
    cssColor: '#ff8fa3',
    blurb: L(
      'La tenerezza che non si arrende. Scioglie le catene e guarisce.',
      'The tenderness that will not yield. Melts chains and heals.',
    ),
  },
};

export const ASPECT_LIST: AspectDef[] = [ASPECTS.flamme, ASPECTS.verite, ASPECTS.misericorde];
export const ASPECT_IDS: AspectId[] = ['flamme', 'verite', 'misericorde'];

export function nextAspect(current: AspectId, dir = 1): AspectId {
  const index = ASPECT_IDS.indexOf(current);
  return ASPECT_IDS[(index + dir + ASPECT_IDS.length) % ASPECT_IDS.length];
}
