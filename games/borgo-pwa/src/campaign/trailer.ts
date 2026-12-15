import type { Shot } from './CinematicDirector';
import { fairRoadPose } from '../data/fairground';
const fair=fairRoadPose(228);
export const trailerShots:Shot[] = [
  {title:'BORGO SAN DONNINO',subtitle:'Una città. Una radio. Una cassetta del 1986.',duration:3,frame:'wide'},
  {title:'FUORI ONDA',subtitle:'Sara: «Bravo. Hai capito il paese.»',duration:4,frame:'detail'},
  {title:'FAI UN GIRO',subtitle:'Segui la musica, attraversa le epoche, scegli chi avrà il microfono.',duration:5,frame:'side'},
  {title:'BORGO SAN DONNINO · FUORI ONDA',subtitle:'La tua prossima serata è in diretta.',duration:3,frame:'wide'}
];
export { recordCanvas, recordingCrop, type RecordingAudio, type RecordingFormat, type RecordingOptions } from './recording';

// A directed location reel. Gameplay capture is available separately.
export const narrativeTrailer:Shot[]=[
  {title:'L’ultima frequenza',subtitle:'Radio Borgo: «Questa potrebbe essere la nostra ultima diretta.»',duration:10,
    view:{x:-267.4,z:2.4,nx:-.997,nz:-.075,height:5,distance:23}},
  {title:'Una cassetta',subtitle:'Sara ha trovato un nastro del 1986.',duration:10,frame:'detail'},
  {title:'Fai un giro',subtitle:'Beppe: «Ti avevo detto a destra. L’altra destra.»',duration:10,
    view:{x:-13.4,z:26,nx:.65,nz:.76,height:4,distance:15}},
  {title:'Il Magnani · 1986',subtitle:'Una prova di allora ritorna nel presente.',duration:10,era:'eighties',
    view:{x:-95,z:70.9,nx:.832,nz:.555,height:5,distance:25}},
  {title:'Il teatro oggi',subtitle:'La stessa piazza custodisce un’altra storia.',duration:10,
    view:{x:-95,z:70.9,nx:.832,nz:.555,height:5,distance:25}},
  {title:'La festa',subtitle:'La ruota gira. La piazza risponde alla radio.',duration:10,
    view:{x:fair.x,z:fair.z,nx:Math.sin(fair.angle),nz:Math.cos(fair.angle),height:5,distance:20,fair:true}},
  {title:'Borgo San Donnino · Fuori Onda',subtitle:'Filippo: «Siamo ancora in diretta?»',duration:10,frame:'wide'},
  {title:'Fuori Onda',subtitle:'Una storia da percorrere a modo tuo.',duration:5,frame:'detail'}
];
