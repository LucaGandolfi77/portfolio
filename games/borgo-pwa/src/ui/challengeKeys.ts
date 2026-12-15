export function challengeFor(id: string, kind: string) {
  if (id === 'tasting-giacomazzi' || id === 'tasting-scarlet') return id;
  if (id === 'tasting-stazione') return 'newspaper';
  if (id === 'tasting-centro') return 'centro';
  if (id === 'tasting-taverna') return 'taverna';
  return kind === 'tasting' ? 'espresso' : kind;
}

