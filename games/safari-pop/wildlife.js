// The indices are permanent album keys, including the original twelve.
export const animals=[
 ['Volpe',0xff783b],['Coniglio',0xffdbda],['Orso',0xa86442],['Cerbiatto',0xd78f55],
 ['Tigre',0xffa02e],['Panda',0xfff8ea],['Leone',0xffc448],['Koala',0x9caab5],
 ['Volpe artica',0xe6f8ff],['Lepre',0xffffff],['Orso polare',0xfffae4],['Pinguino',0x203855],
 ['Riccio',0xba7852,'spines'],['Scoiattolo',0xd35d2c,'tuft tail'],
 ['Fenicottero',0xff82ae,'bird crest long'],['Tartaruga',0x63ac55,'shell'],
 ['Foca',0xa6bed5,'seal'],['Tricheco',0xaf7964,'seal tusks'],
 ['Elefante',0x99a3c4,'trunk'],['Giraffa',0xffbd4e,'long spots knobs'],
 ['Zebra',0xfff9ea,'stripes mane'],['Rinoceronte',0x818eaa,'horn'],
 ['Ghepardo',0xffb744,'cat spots'],['Gazzella',0xd89853,'long horns'],
 ['Tucano',0x233349,'bird bill'],['Ara',0xfa463b,'bird crest wings'],
 ['Bradipo',0xaf8160,'mask'],['Giaguaro',0xf48f26,'spots mask'],
 ['Raganella',0x68d745,'frog'],['Scimmia',0x864528,'round tail'],
 ['Fennec',0xffcf81,'bigears'],['Dromedario',0xc6894c,'long hump'],
 ['Suricato',0xe1b276,'mask long'],['Scorpione',0x884968,'claws sting'],
 ['Gerbillo',0xebbf8d,'round'],['Iguana',0x89b04d,'reptile spines'],
 ['Pesce pagliaccio',0xff6623,'fish bands'],['Polpo',0xba68cf,'octo'],
 ['Granchio',0xfc5140,'claws'],['Pesce palla',0xffcc34,'fish spikes'],
 ['Medusa',0xff9af5,'jelly'],['Squalo',0x4c8ebf,'fish fin'],
 ['Maialino',0xffa1a1,'pig'],['Mucca',0xfffaf3,'patch knobs'],
 ['Pecora',0xfff5dd,'wool'],['Pulcino',0xffdd42,'bird tuft'],
 ['Cavallo',0x9a4826,'mane'],['Anatra',0x338768,'bird bill bands'],
 ['Gufo',0x9466af,'bird mask tuft'],['Pipistrello',0x58497f,'cat bat'],
 ['Procione',0x8493a3,'mask tail'],['Lupo',0x687a9e,'cat tuft'],
 ['Tasso',0x434a61,'blaze'],['Puzzola',0x302a49,'blaze tail'],
 ['Stambecco',0x94664c,'horns'],['Marmotta',0xa67754,'teeth'],
 ['Aquila',0xfaf5e8,'bird wings'],['Lince',0xefad66,'cat tuft spots'],
 ['Yak',0x5d3633,'wool knobs'],['Panda rosso',0xcd4b21,'mask cat tail']
];
export const habitats=[
 ['Prato Turchese',0,[0,1,2,3,12,13]],
 ['Baia del Sole',85,[4,5,6,7,14,15]],
 ['Lago Polare',165,[8,9,10,11,16,17]],
 ['Savana d’ambra',120,[18,19,20,21,22,23]],
 ['Giungla di giada',160,[24,25,26,27,28,29]],
 ['Dune di rame',190,[30,31,32,33,34,35]],
 ['Reef di corallo',220,[36,37,38,39,40,41]],
 ['Fattoria felice',0,[42,43,44,45,46,47]],
 ['Bosco lunare',250,[48,49,50,51,52,53]],
 ['Cime di quarzo',285,[54,55,56,57,58,59]]
];
export const names=animals.map(a=>a[0]);
export const regions=habitats.map(h=>h[0]);
