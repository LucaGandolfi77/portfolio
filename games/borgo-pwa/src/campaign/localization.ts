import { encounterOutcome } from './encounterActions';
import { episodes } from './campaign';
import { encounters } from './encounters';
import type { Language, Localized } from '../data/types';

const dictionary:Record<string,string>={};
const steps:Record<string,string[]>={
 '01':['Collect the tape “Do not broadcast” from Sara. Filippo watches the counter.','Bring the tape to the Magnani. You can also carry it on foot.','The microphone is live. What do you broadcast?'],
 '02':['Collect the piano on wheels. Every bump adds a note.','Deliver the piano to the theatre by vehicle or on foot.','Play the four notes of Tomorrow’s Ticket.'],
 '03':['Interview a commuter about the old theme. Record their voice.','Collect a second voice at the market.','Ask permission before publishing. How should the voices be presented?'],
 '04':['Beppe organises a ride with the cycling choir.','Reach the station with the choir. A bike is recommended.','Repeat the choir’s rhythm to record it.'],
 '05':['Lidia shows you the theatre programme from 1986.','Frame the Magnani Theatre and take a photo.','Compare the photo with the programme. Viola’s name appears on the back.'],
 '06':['Use a time mirror and reach the theatre in the 1980s.','Listen to the 1986 rehearsal outside the Magnani.','Follow the melody to Piazza Garibaldi.','Return to the present through a time mirror.'],
 '07':['Conduct the four notes of the rehearsal.','Ada interrupts the performance. Whose story will you hear first?'],
 '08':['A storm interrupts the broadcast. Record the voice of the Scarlet.','Bring the recording under the arcades and collect the chorus.','Rebuild the signal with the four notes.'],
 '09':['Viola gives you the offer for the last broadcast hour.','Play the studio theme.','The rehearsal has a mistake. How do you present it?'],
 '10':['Find the technician between the arcade and the wheel on Via Emanuelli.','Test the mixer with four keys.','The technician found the mixer. Which sound will you keep?'],
 '11':['Choose transport for the crew.','Accompany the crew to Via Emanuelli. You can also walk.','Choose who opens the show.'],
 '12':['Coordinate the stage and wheel with the audience.','Who gets the last hour of Radio Borgo?']
};
const choices=[
 'A greeting to the square','Only the four notes','Two voices together','One voice at a time',
 'Talk to Ada','Listen to Viola first','Improvise a joke','Follow the script',
 'The wheel’s bell','Filippo’s croak','Group bus','Scooter relay','Sara and Beppe','Ada and Filippo',
 'Open square','The contract','Side B'
];
const originalChoices=['Un saluto alla piazza','Solo le quattro note','Due voci insieme','Una voce alla volta',
 'Parla con Ada','Ascolta prima Viola','Improvvisa una battuta','Segui la scaletta','Il campanello della ruota',
 'Il gracidio di Filippo','Bus di gruppo','Staffetta di motorini','Sara e Beppe','Ada e Filippo','Piazza aperta','Il contratto','Lato B'];
originalChoices.forEach((v,i)=>dictionary[v]=choices[i]);
for(const ep of episodes)ep.steps.forEach((s,i)=>{if(steps[ep.id]?.[i])dictionary[s.text]=steps[ep.id][i];});
const ui:Record<string,string>={
 'Fuori Onda · telefono':'Fuori Onda · phone',
 'Campagna · scegli episodio':'Campaign · choose episode',
 'Radio e trascrizioni':'Radio and transcripts','Notizie e messaggi':'News and messages',
 'Incontri del quartiere':'Neighbourhood encounters','Ricordi della campagna':'Campaign keepsakes',
 'Anteprima trailer':'Trailer preview','Richiesta settimanale':'Weekly request','Intervista in diretta':'Live interview',
 'Chiudi':'Close','Conferma obiettivo':'Confirm objective','Consegna a piedi':'Deliver on foot',
 'Apri fotocamera':'Open camera','Suona la sigla':'Play the theme','Conferma salto temporale':'Confirm time jump',
 'Chiedi un passaggio alla troupe':'Ask the crew for a ride','Silenzio':'Silence',
 'Riproduci teaser':'Play teaser','Registra teaser':'Record teaser','Anteprima trailer narrativo':'Preview narrative trailer',
 'Registra trailer narrativo':'Record narrative trailer','Registra gameplay · 45 s':'Record gameplay · 45 s',
 'Episodi · Fuori Onda':'Episodes · Fuori Onda','Scegli un episodio disponibile. Le missioni restano sospendibili dal telefono.':'Choose an available episode. You can pause the story at any time.',
 'Radio Borgo ha ricevuto una cassetta del 1986. Il primo invito parte dallo Scarlet.':'Radio Borgo received a tape from 1986. The first invitation starts at the Scarlet.',
 'Tutti gli episodi sono conclusi. Ritrovi le scelte nell’archivio.':'All episodes are complete. Find your choices in the archive.',
 'Ripeti la sequenza 1 · 3 · 5 · 3. Usa i pulsanti o i tasti 1–5.':'Repeat 1 · 3 · 5 · 3 using the buttons or keys 1–5.'
};
Object.assign(dictionary,ui);
for(const e of encounters){
  dictionary[e.title] = ({
    coro:'The choir’s note',pacchi:'Parcels under the arcades',verso:'A call at the platform',filippo:'Filippo on air',
    piano:'Street rehearsal',banco:'The runaway stall',atlante:'The Stirone call',skate:'The music video',
    cori:'Two choirs',anatre:'The duck parade',sentiero:'The evening trail',festa:'The winner'
  })[e.id];
}
export function translateCampaign(text:string,lang:Language){return lang==='it'?text:(dictionary[text]??text);}
export function campaignLine(text:string):Localized{return {it:text,en:translateCampaign(text,'en')};}

Object.assign(dictionary,{
 'Teaser di 15 secondi, montaggio narrativo di 75 secondi o ripresa libera di 45 secondi. I video esportano immagini, didascalie e il mix audio del gioco quando disponibile.':'A 15-second teaser, 75-second narrative reel or 45-second gameplay capture. Exports include captions and the game mix when available.',
 'Formato video':'Video format','Scegli il formato del video. Il verticale ritaglia il centro dell’inquadratura.':'Choose the video format. Portrait crops the centre of the frame.',
 'Orizzontale · 16:9':'Landscape · 16:9','Verticale · 9:16':'Portrait · 9:16',
 'Sara: «Bravo. Hai capito il paese.»':'Sara: “Well done. You understand this town.”',
 'C01 · Tazzina':'C01 · Espresso cup','C01 · Scarlet':'C01 · Scarlet','C01 · La cassetta':'C01 · The tape','C01 · Partenza':'C01 · Departure',
 'C02 · Il nastro':'C02 · The tape','C02 · Magnani':'C02 · Magnani','C03 · La fotografia':'C03 · The photograph','C03 · La firma':'C03 · The signature',
 'C04 · La prova':'C04 · The rehearsal','C05 · Per favore':'C05 · Please','C05 · Ada':'C05 · Ada','C05 · Una cassetta vuota':'C05 · An empty tape',
 'C06 · Offerta':'C06 · The offer','C06 · Tutto Liscio':'C06 · All Smooth','C07 · La ruota':'C07 · The wheel','C07 · Filippo':'C07 · Filippo',
 'C08 · In onda':'C08 · On air','C08 · A casa':'C08 · At home','C08 · Piazza aperta':'C08 · Open square',
 'C08 · Il contratto':'C08 · The contract','C08 · Lato B':'C08 · Side B',
 'L’ultima frequenza':'The last frequency','Una cassetta':'A cassette','Fai un giro':'Take a spin',
 'Il Magnani · 1986':'The Magnani · 1986','Il teatro oggi':'The theatre today','La festa':'The fair','Fuori Onda':'Off Air',
 'Un incontro ti aspetta. Apri il telefono per i dettagli.':'An encounter is waiting. Open the phone for details.',
 '[Radio disturbata] Tre note e un gracidio.':'[Radio static] Three notes and a croak.',
 'Sara: «È la prima volta che prende così bene.»':'Sara: “It has never come through this clearly before.”',
 'Sul nastro è scritto «Non mandare in onda». Sara indica il motocarro.':'The tape reads “Do not broadcast”. Sara points to the delivery trike.',
 'Sara abbassa il volume. Sul nastro si legge 1986.':'Sara turns down the volume. The tape reads 1986.',
 'Il microfono resta acceso. Dalla piazza arriva una risposta.':'The microphone stays live. An answer comes from the square.',
 'Lidia accosta il programma alla facciata del teatro.':'Lidia holds the programme against the theatre façade.',
 'Sul retro della fotografia compare il nome Viola.':'The name Viola appears on the back of the photograph.',
 'Il clic del registratore riporta il teatro al presente.':'The recorder clicks and the theatre returns to the present.',
 'Una voce chiede di fermare il nastro.':'A voice asks for the tape to be stopped.',
 'Viola: «Tutti dicono che quella sera ho spento la radio.»':'Viola: “Everyone says I switched off the radio that night.”',
 'Ada: «L’ho chiesto io.»':'Ada: “I asked her to.”',
 '«Se vuoi sapere come finiva la canzone, portami un caffè.»':'“If you want to know how the song ended, bring me a coffee.”',
 'Viola appoggia il contratto sul tavolo.':'Viola places the contract on the table.',
 '«Una radio costa. Anche quando tace.»':'“A radio costs money. Even when it is silent.”',
 'Le luci della ruota si accendono.':'The Ferris wheel lights up.',
 'Il tecnico controlla il mixer. Le luci della ruota si accendono.':'The technician checks the mixer. The Ferris wheel lights up.',
 '«Il gracidio è in perfetto tempo.»':'“That croak is right on the beat.”',
 'Il mixer tace. Il pubblico continua a cantare.':'The mixer falls silent. The audience keeps singing.',
 'Il microfono passa ai quartieri. La piazza risponde con un coro.':'The microphone passes to the neighbourhoods. The square answers in song.',
 'Viola saluta la troupe. La nuova programmazione lascia spazio alle voci locali.':'Viola greets the crew. The new schedule makes room for local voices.',
 'La troupe prepara un nastro indipendente. L’ultima nota resta nell’archivio.':'The crew makes an independent tape. The last note remains in the archive.',
 'La radio della cucina riprende la sigla. Filippo: «Siamo ancora in diretta?»':'The kitchen radio plays the theme again. Filippo: “Are we still live?”',
 'Una città. Una radio. Una cassetta del 1986.':'One town. One radio. One cassette from 1986.',
 'Segui la musica, attraversa le epoche, scegli chi avrà il microfono.':'Follow the music, cross the eras, choose who gets the microphone.',
 'La tua prossima serata è in diretta.':'Your next evening is live.',
 'Radio Borgo: «Questa potrebbe essere la nostra ultima diretta.»':'Radio Borgo: “This could be our last live broadcast.”',
 'Sara ha trovato un nastro del 1986.':'Sara found a tape from 1986.',
 'Beppe: «Ti avevo detto a destra. L’altra destra.»':'Beppe: “I said right. The other right.”',
 'Una prova di allora ritorna nel presente.':'A rehearsal from the past returns to the present.',
 'La stessa piazza custodisce un’altra storia.':'The same square holds another story.',
 'La ruota gira. La piazza risponde alla radio.':'The wheel turns. The square answers the radio.',
 'Filippo: «Siamo ancora in diretta?»':'Filippo: “Are we still live?”',
 'Una storia da percorrere a modo tuo.':'A story to explore your way.'
});

import { programmes, spots } from './broadcast';
const radioEnglish=[
 [
  'Radio Borgo: traffic is flowing, tortelli are cooking.',
  'A van is looking for parking. Parking is looking for a van.',
  'A musical request from the square. The conductor also asks for a coffee.',
  'To whoever left a bike under the arcades: ring the bell.',
  'Filippo Scarlius reminds us that the Scarlet has an excellent view of the puddles.',
  'The shops are waiting. Bring a story if you have one.',
  'This is Radio Borgo. The next turn is yours to discover.',
  'Today’s bulletin ends with a greeting to everyone heading home.'
 ],[
  'Side B: a four-note melody over an imaginary bass line.',
  'A listener remembers the theatre in 1986.',
  'The next dedication is for everyone who collects tapes.',
  'A piano is crossing town on a delivery trike.',
  'Ada invites us to leave room for silence.',
  'A tandem is an excellent percussion instrument.',
  'The theme returns in the key of coffee.',
  'Side B says goodbye. Go ahead and turn the tape over.'
 ],[
  'Open line: whose voice would you like to hear in the square?',
  'A caller suggests a concert at the next market.',
  'Filippo is calling from his favourite leaf.',
  'A caller from the station recognised the theme.',
  'Beppe is taking notes. He promises to read them before publishing this time.',
  'Viola reminds us that even radios have bills.',
  'Sara says hello to everyone listening on the move.',
  'The line stays open until the last note.'
 ]
];
Object.values(programmes).forEach((p,i)=>p.lines.forEach((line,j)=>dictionary[line]=radioEnglish[i][j]));
const spotEnglish=[
 'Caffè Scarlet: one espresso, two chats and a greeting from Filippo.',
 'Forno Giacomazzi: crisp bread meets your aperitivo.',
 'Nina’s newsstand: today’s paper, folded just the way you like it.',
 'Borgo Bicycles: even the bell deserves a beautiful day.',
 'Marta’s flowers: a bouquet for every balcony.',
 'Borgo Cinema: tonight you choose the ending.',
 'Centro Garage: find the colour of your next trip.',
 'San Donnino Fair: the wheel keeps turning, the celebration continues.'
];
spots.forEach((line,i)=>dictionary[line]=spotEnglish[i]);


Object.assign(dictionary,{
 'Microfono di quartiere':'Neighbourhood microphone',
 'Studio itinerante':'Mobile studio',
 'Archivio indipendente':'Independent archive',
 'Il microfono pubblico raccoglie le richieste dei quartieri.':'The public microphone collects requests from the neighbourhoods.',
 'La troupe di Viola trasmette dalla postazione mobile.':'Viola’s crew broadcasts from the mobile studio.',
 'Il carrello conserva le copie indipendenti di Radio Borgo.':'The cart holds independent copies of Radio Borgo.',
 'Ascolta Radio Borgo':'Listen to Radio Borgo',
 'Parti con il coro':'Set off with the choir',
 'Intervista al vincitore':'Interview the winner',
 'Beppe sale sul tandem. Segui le tappe fino alla stazione.':'Beppe climbs onto the tandem. Follow the checkpoints to the station.',
 'Puoi raccogliere l’intervista al vincitore alla stazione.':'You can interview the winner at the station.',
 'Per gareggiare, raggiungi Piazza Garibaldi sul tandem e apri il telefono.':'To race, ride the tandem to Piazza Garibaldi and open the phone.',
 'Il coro festeggia la vittoria.':'The choir celebrates the victory.',
 'Il vincitore ti aspetta per l’intervista.':'The winner is waiting for your interview.',
 'C02 · Il mercato':'C02 · The market',
 'Il saluto del mercato accompagna la cassetta fino al Magnani.':'The market sends the tape on its way to the Magnani.',
 'Coro · Stazione':'Choir · Station','Coro · Registrazione':'Choir · Recording',
 'Il coro ripete la sigla per la radio.':'The choir repeats the theme for the radio.',
 'C05 · Viola':'C05 · Viola','C06 · La battuta':'C06 · The joke',
 'Viola: «Quella sera ho spento il microfono per una promessa.»':'Viola: “I switched off the microphone that night to keep a promise.”',
 'Ada: «Confermo. L’ho chiesto io.»':'Ada: “That’s right. I asked her.”',
 '«Il prossimo finale possiamo scriverlo insieme.»':'“We can write the next ending together.”',
 'Viola ride: «Finalmente un errore che sembra una conversazione.»':'Viola laughs: “An error that finally sounds like a conversation.”',
 'Il coro di Beppe ha vinto il giro in tandem.':'Beppe’s choir won the tandem ride.',
 'Il vincitore del giro racconta la sua pedalata alla radio.':'The ride winner tells their story on the radio.',
 'Il mercato ha salutato la troupe durante il viaggio al Magnani.':'The market waved to the crew on their way to the Magnani.',
 'Beppe: «Abbiamo vinto il giro! Anche il campanello è in anticipo.»':'Beppe: “We won the ride! Even the bell is ahead of time.”',
 'Beppe: «Il vincitore ci racconta la sua pedalata.»':'Beppe: “The winner is telling us about the ride.”'
});
const encounterEnglish:Record<string,readonly [string,string]>={
 coro:['The choir starts on your theme.','The bell sets the choir’s tempo.'],
 pacchi:['The parcels have the right labels again.','The shopkeeper recognises both deliveries.'],
 verso:['The call is identified in the recording.','The traveller explains where the call came from.'],
 filippo:['Filippo approves of your live croak.','Filippo thanks his new presenter.'],
 piano:['The pianist finds your accompaniment.','The audience gathers around the piano.'],
 banco:['The stall stops before the slope.','The market stops the runaway stall.'],
 atlante:['The atlas helps identify the call.','The Stirone photograph becomes a keepsake.'],
 skate:['The group gets a ground-level shot.','The group prepares a balcony shot.'],
 cori:['The stands follow your tempo.','The stands answer each other without overlap.'],
 anatre:['The ducks cross and the tractor starts again.','The line of ducks is photographed.'],
 sentiero:['The audience finds the lit path.','The sounds guide the audience out of the woods.'],
 festa:['The winner is found among the rides.','Filippo recognises the live croak.']
};
for(const e of encounters)for(let i=0;i<2;i++)dictionary[encounterOutcome(e.id,i)]=encounterEnglish[e.id][i];


Object.assign(dictionary,{
 'Radio Borgo: il microfono di oggi passa al mercato. Le dediche arrivano da tutti i quartieri.':'Radio Borgo: today’s microphone goes to the market. Dedications are coming in from every neighbourhood.',
 'Radio Borgo: lo studio itinerante di Viola riparte dalla stazione con una nuova programmazione.':'Radio Borgo: Viola’s mobile studio leaves the station with a new programme.',
 'Radio Borgo: l’archivio indipendente dello Scarlet presenta un nuovo nastro della troupe.':'Radio Borgo: the Scarlet’s independent archive presents a new tape from the crew.',
 'Viola ricorda la battuta improvvisata durante la prova di studio.':'Viola recalls the joke improvised during the studio rehearsal.',
 'La prova di studio è andata in onda seguendo la scaletta di Viola.':'The studio rehearsal aired following Viola’s script.'
});
const encounterTextEnglish:Record<string,readonly [string,string,string]>={
 coro:['The choir needs its opening note.','Suggest the theme','Imitate the bell'],
 pacchi:['Two parcels have mixed-up labels.','Read the addresses','Ask the shopkeeper'],
 verso:['A traveller recorded a mysterious call.','Compare the recording','Ask the traveller'],
 filippo:['Filippo needs a presenter for his show.','Imitate the croak','Introduce Filippo'],
 piano:['A pianist wants to rehearse in front of an audience.','Accompany the pianist','Invite the audience'],
 banco:['The wind is pushing a stall on wheels.','Stop it on foot','Alert the market'],
 atlante:['The recorder picked up a mysterious call.','Consult the atlas','Take a nature photo'],
 skate:['A group needs someone to shoot their music video.','Film from the ground','Suggest the balcony'],
 cori:['The two stands are drowning each other out.','Conduct in time','Alternate the stands'],
 anatre:['A tractor is waiting for a line of ducks to cross.','Clear the way','Photograph the ducks'],
 sentiero:['Spectators are looking for the woodland path.','Point out the lights','Follow the sounds'],
 festa:['Filippo must announce the fair winner.','Find them among the rides','Imitate the croak']
};
for(const e of encounters){
  const [text,...choices]=encounterTextEnglish[e.id];
  dictionary[e.text]=text;
  e.choices.forEach((c,i)=>dictionary[c]=choices[i]);
}
dictionary['Suggerisci la sigla']='Suggest the theme';
dictionary['Cita la campana']='Imitate the bell';
