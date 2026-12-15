# Vita degli abitanti

I profili dei cittadini simulati sono in `src/content/residents.json`. Il file è incluso nel bundle: la simulazione funziona senza servizi esterni. Per aggiungere un cittadino, copia un profilo, assegna un `id` unico e aggiorna casa, interessi, amici e routine. Gli ID di casa, bar e destinazioni devono esistere in `places`; le coordinate sono nel piano X/Z del mondo. Scegli una posizione pedonale libera collegata ai percorsi in `src/data/walks.json`.

Le azioni disponibili sono `buyNewspaper`, `drinkCoffee`, `walkDog`, `meetFriends`, `work` e `rest`. Le routine vanno ordinate per ora nel formato `HH:MM`. Se manca `place`, il cittadino usa il bar preferito per il caffè e la casa per le altre azioni. Per i bar indica `opens` e `closes` in ore; per i ripari usa `shelter: true`. I modelli disponibili sono `citizen1` fino a `citizen4`. `dog: true` accompagna il cittadino durante `walkDog`.

Il sistema aggiorna energia, socialità e desiderio di caffè. Può cambiare destinazione per la pioggia o quando il bar è chiuso. Gli incontri con amici aumentano la relazione e lasciano un ricordo; parlando con un cittadino puoi sentirne la presentazione o un ricordo recente. I personaggi della storia conservano le proprie routine e possono essere riconosciuti dai cittadini simulati.

Vicino al giocatore la simulazione avanza ogni minuto di gioco; oltre 85 metri avanza a gruppi di cinque minuti. I modelli lontani non vengono disegnati. Le informazioni della simulazione sono salvate nello stato della partita; i salvataggi precedenti inizializzano i nuovi cittadini. Dopo un salto di tempo vengono recuperate al massimo 24 ore di simulazione.
