import { epochNames, type AlternateEpoch } from '../game/epochs';
import type { Localized } from './types';
const l=(it:string,en:string):Localized=>({it,en});
export interface HistoryNote { title:Localized; text:Localized }
export interface HistoricalEra {
  name:Localized; date:Localized; radius:number; houses:number; style:AlternateEpoch;
  description:Localized; notes:HistoryNote[];
}
const note=(title:Localized,text:Localized):HistoryNote=>({title,text});
export const historicalEras:Record<AlternateEpoch,HistoricalEra>={
  bronze:{
    name:epochNames.bronze,date:l('Età del Bronzo medio','Middle Bronze Age'),radius:42,houses:8,style:'bronze',
    description:l('Un villaggio su pali ispirato alle terramare della pianura.','A stilt village inspired by the terramare settlements of the plain.'),
    notes:[
      note(l('Castione Marchesi','Castione Marchesi'),l('Nel territorio fidentino è attestata la terramara di Castione Marchesi, dell’età del Bronzo. Questo villaggio è una ricostruzione immaginata.','The Bronze Age terramara of Castione Marchesi is documented in the Fidenza area. This village is an imagined reconstruction.')),
      note(l('Le palafitte','Stilt houses'),l('Pali, legno e passerelle permettono di immaginare la vita in un ambiente umido. Le forme e la disposizione qui sono ipotetiche.','Posts, timber and walkways suggest life in a wet environment. Their shapes and layout here are hypothetical.')),
      note(l('Lavorare l’argilla','Working clay'),l('Recipienti d’argilla e attività artigianali accompagnavano la vita quotidiana. Osserva le forme ricostruite accanto alle passerelle.','Clay vessels and crafts were part of daily life. Look at the reconstructed forms beside the walkways.'))
    ]
  },
  iron:{
    name:epochNames.iron,date:l('Età del Ferro','Iron Age'),radius:55,houses:12,style:'iron',
    description:l('Un piccolo abitato di pianura, fra scambi e influenze culturali.','A small plain settlement shaped by exchange and cultural contacts.'),
    notes:[
      note(l('Case Nuove di Siccomonte','Case Nuove di Siccomonte'),l('Gli scavi nel territorio documentano un villaggio etrusco dell’età del Ferro con contatti liguri e di cultura celtica. Qui ne immaginiamo un ambiente evocativo.','Excavations in the area document an Etruscan Iron Age village with Ligurian and Celtic cultural contacts. This setting is an evocation.')),
      note(l('Scambi','Exchange'),l('Oggetti e tecniche circolavano fra comunità diverse. Il mercato rappresentato è una scelta narrativa.','Objects and techniques circulated between communities. The market shown here is a narrative choice.')),
      note(l('Prima di Fidentia','Before Fidentia'),l('Gli insediamenti precedenti alla città romana non formavano ancora la Fidenza di oggi.','Settlements preceding the Roman town were distinct from present-day Fidenza.'))
    ]
  },
  roman:{
    name:epochNames.roman,date:l('Età imperiale romana','Roman imperial period'),radius:74,houses:20,style:'roman',
    description:l('Fidentia lungo la Via Emilia, con botteghe, cortili e il passaggio sullo Stirone.','Fidentia on the Via Emilia, with shops, courtyards and a crossing over the Stirone.'),
    notes:[
      note(l('La Via Emilia','The Via Emilia'),l('La città romana si sviluppò lungo la Via Emilia, presso il passaggio dello Stirone. L’assetto qui rappresentato è schematico.','Roman Fidentia developed along the Via Emilia near the Stirone crossing. This layout is schematic.')),
      note(l('Il ponte','The bridge'),l('Resti strutturali del ponte romano sono documentati presso l’attuale centro. Il ponte qui è una ricostruzione evocativa.','Structural remains of the Roman bridge are documented near the present centre. This bridge is an evocative reconstruction.')),
      note(l('La memoria di Donnino','Donnino’s memory'),l('Secondo la tradizione cristiana Donnino subì il martirio presso lo Stirone. Il racconto tramandato non offre una cronaca archeologica certa di ogni dettaglio.','Christian tradition places Donnino’s martyrdom near the Stirone. The received account does not establish every detail archaeologically.'))
    ]
  },
  donnino:{
    name:epochNames.donnino,date:l('Tradizione tardoantica e primo borgo','Late antique tradition and early settlement'),radius:46,houses:9,style:'donnino',
    description:l('Un racconto della memoria di San Donnino e delle origini del borgo.','A story of Saint Donnino’s memory and the beginnings of the borough.'),
    notes:[
      note(l('Il viaggio di Donnino','Donnino’s journey'),l('La tradizione racconta che Donnino, al servizio di Massimiano, si convertì e partì verso la Gallia. Le fonti agiografiche presentano varianti.','Tradition says Donnino served Maximian, converted and set out toward Gaul. Hagiographic accounts vary.')),
      note(l('Le rive dello Stirone','The banks of the Stirone'),l('Il racconto colloca qui il martirio di Donnino. La memoria religiosa si intreccia con la storia del luogo.','The tradition places Donnino’s martyrdom here. Religious memory is intertwined with local history.')),
      note(l('Il nome del borgo','The borough’s name'),l('Una chiesa dedicata a San Donnino esisteva nel X secolo. Il nome Borgo San Donnino compare in un documento del 923.','A church dedicated to Saint Donnino existed in the tenth century. Borgo San Donnino appears in a document from 923.'))
    ]
  },
  medieval:{
    name:epochNames.medieval,date:l('Medioevo romanico','Romanesque Middle Ages'),radius:62,houses:15,style:'medieval',
    description:l('Il borgo dei pellegrini, delle botteghe e della Via Francigena.','The borough of pilgrims, workshops and the Via Francigena.'),
    notes:[
      note(l('La Cattedrale','The cathedral'),l('La cattedrale romanica si sviluppò attraverso interventi successivi. La facciata narra episodi della vita di Donnino.','The Romanesque cathedral developed through successive works. Its façade depicts episodes from Donnino’s life.')),
      note(l('Pellegrini','Pilgrims'),l('Il borgo era una tappa lungo la Via Francigena. Il piccolo ospizio qui rappresentato è immaginario.','The borough was a stop on the Via Francigena. The small pilgrim shelter shown here is fictional.')),
      note(l('Una porta fortificata','A fortified gate'),l('La Porta di San Donnino conserva la memoria delle antiche fortificazioni. Il borgo medievale aveva dimensioni molto diverse da oggi.','The Porta di San Donnino recalls the old fortifications. The medieval borough was much smaller than today.'))
    ]
  },
  ottocento:{
    name:epochNames.ottocento,date:l('Fine XIX secolo','Late 19th century'),radius:84,houses:30,style:'ottocento',
    description:l('Il centro ottocentesco fra portici, carrozze e illuminazione a gas.','The nineteenth-century centre of arcades, carriages and gas lamps.'),
    notes:[
      note(l('Il Teatro Magnani','The Magnani Theatre'),l('Il teatro fu edificato a partire dal 1812 su progetto di Nicola Bettoli. Il paesaggio qui è una reinterpretazione.','The theatre was built starting in 1812 to a design by Nicola Bettoli. This landscape is an interpretation.')),
      note(l('Il Palazzo comunale','The town hall'),l('Nel 1875 la facciata del Palazzo comunale fu rifatta in stile neogotico su progetto di Girolamo Magnani.','In 1875 the town hall façade was reworked in neo-Gothic style by Girolamo Magnani.')),
      note(l('La città cambia','A changing city'),l('La ferrovia e le nuove infrastrutture accompagnarono le trasformazioni della città moderna.','Railways and new infrastructure accompanied the transformation of the modern town.'))
    ]
  },
  fifties:{
    name:epochNames.fifties,date:l('1955 circa','Around 1955'),radius:92,houses:35,style:'fifties',
    description:l('Botteghe, biciclette e facciate della ricostruzione.','Shops, bicycles and façades of the postwar years.'),
    notes:[
      note(l('La piazza del dopoguerra','The postwar square'),l('Una piazza immaginata negli anni della ricostruzione, con arredi e insegne d’epoca.','An imagined postwar square with period furnishings and shop signs.')),
      note(l('La bicicletta','The bicycle'),l('La bicicletta accompagna gli spostamenti quotidiani nella scena ricostruita.','Bicycles accompany everyday journeys in this reconstructed scene.')),
      note(l('Le botteghe','The shops'),l('Vetrine e insegne dipinte raccontano un commercio di quartiere immaginario.','Painted signs and shop windows depict fictional neighbourhood commerce.'))
    ]
  },
  seventies:{
    name:epochNames.seventies,date:l('1975 circa','Around 1975'),radius:96,houses:38,style:'seventies',
    description:l('Cinema, motorini e manifesti colorati nel centro immaginato.','Cinemas, mopeds and colourful posters in an imagined centre.'),
    notes:[
      note(l('Il cinema','The cinema'),l('Le locandine di questa sala sono originali e inventate per il gioco.','The posters in this cinema are original fictional designs for the game.')),
      note(l('Il distributore','The vending machine'),l('Un distributore di fantasia richiama gli oggetti quotidiani del decennio.','A fictional vending machine recalls everyday objects of the decade.')),
      note(l('Le strade','The streets'),l('Motorini e auto dalle forme squadrate aiutano a distinguere questa scena dalla città contemporanea.','Boxy cars and mopeds distinguish this scene from the contemporary town.'))
    ]
  },
  nineties:{
    name:epochNames.nineties,date:l('1995 circa','Around 1995'),radius:100,houses:40,style:'nineties',
    description:l('Videoteche, fumetterie e telefoni pubblici.','Video rental shops, comic stores and public telephones.'),
    notes:[
      note(l('La videoteca','The video shop'),l('Le custodie delle videocassette evocano il noleggio domestico degli anni Novanta.','Video cassette cases evoke home rentals in the 1990s.')),
      note(l('La fumetteria','The comic shop'),l('Le copertine esposte sono disegni immaginari creati per questa scena.','The covers on display are fictional designs created for this scene.')),
      note(l('Telefonare','Making a call'),l('La cabina ricorda il ruolo dei telefoni pubblici nella vita quotidiana.','The phone booth recalls the everyday role of public telephones.'))
    ]
  },
  future:{
    name:epochNames.future,date:l('Futuro immaginario','Imagined future'),radius:110,houses:28,style:'future',
    description:l('Una Fidenza possibile, con giardini pensili e strutture luminose.','A possible Fidenza with rooftop gardens and luminous structures.'),
    notes:[
      note(l('Una città verde','A greener city'),l('Questa visione del futuro immagina edifici con terrazze verdi e spazi pedonali.','This future vision imagines green terraces and pedestrian spaces.')),
      note(l('La piazza solare','The solar square'),l('Le strutture fotovoltaiche sono una proposta di fantasia per il borgo.','The solar structures are a fictional proposal for the borough.')),
      note(l('Le possibilità','Possibilities'),l('Il futuro resta aperto. Questo panorama è una delle possibili interpretazioni del gioco.','The future remains open. This panorama is one possible interpretation.'))
    ]
  }
};
export const historyNoteIds=Object.keys(historicalEras).flatMap(id=>[0,1,2].map(n=>id+'-'+n));
