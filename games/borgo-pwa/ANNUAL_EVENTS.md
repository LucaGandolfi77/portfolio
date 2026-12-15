# Calendario del borgo

Il calendario contiene dodici appuntamenti in italiano e inglese. I dati si trovano in `src/content/events.json`. Ogni voce indica il giorno del ciclo, la data narrativa, la piazza, le coordinate X/Z, gli orari, il tema e le note della musica.

Il gioco rappresenta l’anno con dodici giorni di gioco. Le date narrative in `src/simulation/AnnualCalendar.ts` danno a ciascun giorno un punto di riferimento nel calendario italiano. Il giorno con indice 6 rappresenta settembre e non ha un evento principale. Il 31 dicembre ospita il mercato natalizio di giorno e il Capodanno la sera. Il ciclo riparte dopo febbraio.

Nel diario trovi gli eventi in arrivo. Dall’agenda di casa puoi attendere l’inizio di un appuntamento. Il tempo avanza e il giocatore rimane nella posizione corrente. La radio annuncia l’appuntamento successivo o quello in corso.

Durante un evento vengono costruiti gli allestimenti del tema, con bancarelle, sedute, luci, palchi o un campo di calcetto. Per gli eventi pedonali le auto devono aggirare l’area. I cittadini simulati possono raggiungere la festa in base alla personalità e ai bisogni. Le luminarie restano visibili nel periodo natalizio e a Capodanno parte uno spettacolo di fuochi vicino alla piazza.

Per modificare un appuntamento, scegli un tema supportato da `EventTheme` e mantieni unico l’ID. Gli orari sono espressi in ore e l’intervallo termina prima dell’ora `end`. Usa coordinate pedonali vicine a uno spazio aperto. Il sistema cerca una posizione libera entro 24 metri. La data narrativa e il ciclo vanno aggiornati insieme quando si cambia la distribuzione annuale.
