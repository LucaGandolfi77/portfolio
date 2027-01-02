/**
 * Who waits beside a grave. The anthology gives every voice a name, so the figure follows it; a hooded shade stands
 * for the graves of many, of nobody known, of children, and where Masters leaves the speaker open.
 */
export const WOMEN = new Set(`ollie-mcgee serepta-mason amanda-barker constance-hately mrs-benjamin-pantier emily-sparks
daisy-fraser minerva-jones mrs-meyers lydia-puckett sarah-brown flossie-cabanis julia-miller dorcas-gustine
margaret-fuller-slack lois-spears aner-clute nellie-clark louise-smith dora-williams mrs-williams nancy-knapp
russian-sonia pauline-barrett mrs-charles-bliss mrs-george-reece eugenia-todd mary-mcneely georgine-sand-miner
ida-chicken elsa-wertman mrs-sibley amelia-garrick widow-mcfarlane rosie-roberts mrs-purkapile mrs-kessler
lillian-stewart hortense-robbins ida-frickey mrs-merritt elizabeth-childers edith-conant caroline-branson
anne-rutledge mabel-osborne rebecca-wasson hannah-armstrong lucinda-matlock jennie-m-grew marie-bateson
faith-matheny zilpha-marsh lydia-humphrey`.split(/\s+/));

export const SHADES = new Set(`the-hill the-unknown many-soldiers the-spooniad epilogue william-and-emily
johnnie-sayre charlie-french tennessee-claflin-shope`.split(/\s+/));

export const spiritOf = id => (SHADES.has(id) ? 'spirit' : WOMEN.has(id) ? 'spirit_woman' : 'spirit_man');

/** The ten figures shared by all the graves. */
export const SPIRIT_POOL = ['spirit_man', 'spirit_woman', 'spirit_man', 'spirit_woman', 'spirit', 'spirit_man',
  'spirit_woman', 'spirit_man', 'spirit_woman', 'spirit_man'];
