# Identità dei quartieri

Ogni zona di Borgo dispone di una palette, tre scene locali e una firma sonora. Via Cavour ha una propria area sonora all’interno del centro. Le definizioni sono in `src/data/districtIdentities.ts`.

## Scene e attività

Le scene vengono collocate su terreno libero, lontano da strade, corsi d’acqua e arredi esistenti. I personaggi vicini assumono ruoli coerenti con la scena. I mercati, gli aperitivi, gli spettacoli, la pesca e le attività agricole seguono orari locali. Pioggia e stagione influenzano le attività all’aperto. Gli skateboarder e le lucciole si animano quando il movimento ridotto è disattivato.

Piazza Duomo ospita pellegrini, candele e artisti. Piazza Garibaldi presenta cassette di prodotti, biciclette e tavolini. Via Cavour mostra insegne di bottega. Alla stazione si trovano valigie e una postazione taxi. Il Teatro Magnani presenta locandine e musicisti. Lo Stirone ospita pescatori vicino alla riva e piccoli reperti. Le Azalee presenta skateboard e ciclomotori. Lo stadio ospita sciarpe e segnaletica sportiva. L’Istituto Agrario presenta orti, serre e trattori. Il Bosco dei Pioppi ospita funghi e lucciole notturne. I cortili residenziali presentano panni stesi e giocattoli. A est, **Coduro** (la frazione lungo la Via Emilia verso Parma, dove OpenStreetMap pone le fermate «FIDENZA Coduro») ha botteghe, biciclette e tavolini; in fondo a Via Coduro, **Casella** (Casella Vecchia e Casella Nuova) ha orti, trattori e filari.

## I bar di Piazza Garibaldi

Attorno all’Obelisco si affacciano cinque bar, definiti (tranne il Caffè Nuovo) in `src/data/squareBars.ts`: **Dolce Vita** sul lato est, **La Strega** all’angolo sud-est (aperto dalle 16 alle 24, infusi di erbe), **Caffè dell’Obelisco** e **Bar Meridiana** sotto i portici a ovest. La porta si trova 2,3 m davanti al punto di facciata indicato e deve restare su terreno libero: `tests/squareBars.test.ts` lo verifica sui contorni degli edifici. Ogni bar ha dehors, interno, degustazione, timbro e un abitante che lo frequenta; il timbro «Giro della Piazza» richiede tutti e cinque.

## Audio

Il paesaggio sonoro sfuma tra le tre identità più vicine. Timbro, ritmo e rumore filtrato sono sintetizzati sul dispositivo e rispettano il volume di gioco. In stazione, se il sistema dispone di una voce locale nella lingua selezionata, possono essere riprodotti brevi annunci. In sua assenza rimangono i segnali sonori ferroviari. Gli annunci sono ambientali e non modificano gli orari dei treni.

## Prestazioni

Le scene statiche usano geometrie aggregate. Solo le scene entro 135 metri sono visibili e fino a dodici visitatori sono animati contemporaneamente entro 52 metri. Le collisioni degli arredi vicini vengono aggiunte alla simulazione. La funzione `districtSites` verifica il terreno durante la costruzione del mondo.
