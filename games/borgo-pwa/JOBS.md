# Piccoli lavori del borgo

I dodici mestieri sono facoltativi. Dal diario apri **Bacheca dei mestieri**, scegli una postazione e seguila sulla mappa. Avvicinati alla bacheca nel mondo e usa il comando del turno. Puoi interrompere un turno senza spendere gettoni.

- Cameriere, barista, fornaio, fioraio e giardiniere preparano ordini o sequenze di lavoro al banco. Il cameriere consegna anche il vassoio al tavolo corretto.
- Postino, tassista, fattorino e guida percorrono una mappa a tappe con i pulsanti direzionali, le frecce o WASD.
- Il fotografo usa la modalità Cartolina per inquadrare l’ingresso del Teatro Magnani dalla postazione.
- Il giornalista sceglie domande e verifiche per l’intervista.
- Il musicista ascolta e ripete due frasi musicali.

Ogni turno completato assegna gettoni. Gli errori riducono il compenso di al massimo quattro gettoni. Puoi ripetere i turni. Il saldo comprende anche i gettoni già previsti per incarichi, posta e luoghi scoperti.

In casa, la scheda Bottega vende abiti, finiture e ricordi da esporre sulla libreria. Gli abiti acquistati compaiono nell’Armadio. Le finiture si applicano ai mezzi selezionati nel Garage. Saldo, acquisti e turni completati vengono salvati nel profilo.

Il catalogo dei mestieri è in `src/jobs/catalog.ts`, i banchi in `src/jobs/workbench.ts` e la logica dei turni in `src/jobs/play.ts`. Le postazioni vengono posizionate vicino ai luoghi del catalogo verificando le collisioni.
