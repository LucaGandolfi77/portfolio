# Distribuzione di Dunk Deck (titolo provvisorio)

Stato al 22 dicembre 2026. Questo non è un parere legale. Le regole degli store cambiano spesso: ricontrolla i link prima di pubblicare.

**Nulla è stato creato, firmato, caricato o inviato.** Account, firme e invii restano decisioni tue.

---

## 1. Oggi: PWA installabile (già pronta)

- **Indirizzo**: `https://lucagandolfi77.github.io/portfolio/games/court-clash/`
- **Installazione**:
  - Android/Chrome: menu → "Installa app".
  - iPhone/Safari: Condividi → "Aggiungi a Home".
- **Offline**: il service worker mette in cache tutto il gioco alla prima visita (codice, stile, icone). Non scarica nulla da altri domini.
- **Manifest**: nome, icone 192/512, icona maskable, icona SVG, orientamento verticale, scorciatoie (Gioca, Lega).
- **Costo**: zero (GitHub Pages).

---

## 2. Android (Google Play)

| Opzione | Come | Pro | Contro |
|---|---|---|---|
| **TWA** (Trusted Web Activity) con Bubblewrap | Il pacchetto Android apre la PWA a schermo intero. Nel repo c'è già `scripts/build-twa.sh` per altre 3 app: si aggiunge una riga `nome\|id-pacchetto\|games/court-clash`. | Un solo codice; gli aggiornamenti arrivano dal sito. | Serve `assetlinks.json` sul dominio. Con GitHub Pages su un sotto-percorso va messo alla radice del sito utente: è fattibile, ma va verificato. |
| **Capacitor** | Copia i file web dentro un'app nativa (come fa già `games/arrowmatic`). | Funziona offline dal primo avvio e non dipende dal dominio. | Ogni aggiornamento richiede un nuovo invio allo store. |

**Consiglio:** Capacitor. Il gioco è statico e già offline, quindi l'app nativa è autosufficiente e la revisione è più semplice.

**Requisiti e costi** (pagine lette il 22/12/2026):

- **Registrazione al Play Console**: "US$25 one-time registration fee", una tantum ([support.google.com/googleplay/android-developer/answer/6112435](https://support.google.com/googleplay/android-developer/answer/6112435)).
- **Account personali creati dopo il 13/11/2023**: prima della produzione serve un test chiuso con **almeno 12 tester** attivi per **almeno 14 giorni** consecutivi. Poi c'è di solito una revisione di circa 7 giorni ([answer/14151465](https://support.google.com/googleplay/android-developer/answer/14151465)).
- **Classificazione IARC**: obbligatoria per tutte le app ("All apps must have a content rating from the IARC"). Il questionario va ricompilato a ogni cambio di contenuto ([answer/9898843](https://support.google.com/googleplay/android-developer/answer/9898843)).
- **Firma**: serve una chiave di upload. È consigliata la "Play App Signing".

## 3. iOS (App Store)

| Opzione | Come | Note |
|---|---|---|
| **Capacitor** (consigliato) | `npx cap add ios`, poi si compila in Xcode. | Servono un Mac con Xcode e l'Apple Developer Program. |
| Solo PWA | Installazione da Safari, senza store. | Gratis, ma meno visibile. |

**Requisiti e costi:**

- **Apple Developer Program**: "$99 annual membership", annuale ([developer.apple.com/programs](https://developer.apple.com/programs/)).
- **Linee guida da rileggere prima dell'invio** ([App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/), aggiornate al 16/10/2026):
  - **4.2, funzionalità minima**: le app che sono solo un sito impacchettato rischiano il rifiuto. Il gioco è completo e offline, ma non ho letto il testo della 4.2 in questa sessione: va verificato.
  - **2.3.8**: icone e screenshot devono rispettare il rating 4+ anche se l'app ha un rating più alto.
  - **2.3.6**: rispondere con onestà al questionario sull'età.

---

## 4. Pronostici con monete di gioco: classificazione per età e regole

Il gioco permette di puntare **monete di gioco**, che hanno queste caratteristiche:
- si guadagnano solo giocando;
- non si comprano;
- non sono convertibili;
- non danno premi.

Per gli store è comunque **gioco d'azzardo simulato**.

### Cosa dicono le fonti

**Apple — Linee guida 5.3** ([link](https://developer.apple.com/app-store/review/guidelines/)):
- Riguarda il gioco con soldi veri: licenze, lotterie, divieto di comprare crediti per giocate reali.
- Nel testo letto non c'è un divieto per le scommesse solo virtuali.
- La 1.4.5 chiede di non spingere gli utenti a "bets, challenges" pericolosi, ma è scritta per il danno fisico.

**Apple — Classificazione per età** ([Age ratings values and definitions](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions/)):
- "Simulated Gambling" fa parte delle attività basate sul caso.
- Dal riassunto letto, l'uso *poco frequente* porta a **13+** e quello *frequente* a **18+**.
- ⚠️ Ho letto un riassunto della pagina, non il testo parola per parola: verifica in App Store Connect come viene definito "frequente".

**Google Play — Real-Money Gambling, Games, and Contests** ([answer/9877032](https://support.google.com/googleplay/android-developer/answer/9877032)):
- Vieta in generale il gioco con soldi veri, salvo licenza.
- La regola "App must not provide simulated gambling content" compare nella sezione sulle **pubblicità di gioco d'azzardo**. Dunk Deck non ha pubblicità.

**Google Play — Famiglie** ([answer/9893335](https://support.google.com/googleplay/android-developer/answer/9893335)):
- Tra le violazioni elenca "Apps that include real or simulated gambling".
- Quindi **con i pronostici attivi il gioco non può rivolgersi ai bambini**: il pubblico dichiarato deve essere 13+ o più alto.

**PEGI**, usato da IARC in Europa ([pegi.info](https://pegi.info/what-do-the-labels-mean)):
- Dal riassunto letto, la simulazione di gioco d'azzardo porta a **PEGI 18**.
- ⚠️ Anche qui ho letto un riassunto: va verificato sulla pagina.

### Confronto tra le due versioni

| | **Con pronostici** (`FEATURES.STAKING = true`, attuale) | **Senza pronostici** (`STAKING = false`) |
|---|---|---|
| Apple | 13+ se poco frequente, 18+ se frequente (da verificare) | Probabilmente 4+ (nessun contenuto sensibile) |
| Google Play / IARC (Europa) | Probabile **PEGI 18** | Probabile PEGI 3 |
| Programma Famiglie / bambini | Escluso | Possibile, se gli altri requisiti sono rispettati |
| Pubblico raggiungibile | Ridotto | Ampio |
| Progressione | Completa | Identica (vedi `docs/ECONOMIA.md`) |

**Consiglio:**
- Mantieni la PWA web com'è, con i pronostici attivi ma spegnibili.
- Per gli store pubblica una **build senza pronostici**: cambia `js/config.js` in `export const FEATURES = { STAKING: false };`. La Lega Ombra resta visibile come campionato da seguire, con probabilità e replay ma senza puntate.
- Se vuoi i pronostici anche negli store, dichiarali con onestà nel questionario e accetta un rating 18+ (PEGI 18 in Europa).

---

## 5. Icone e screenshot per gli store

> Le misure qui sotto sono indicative e vengono da conoscenze generali, non da pagine lette oggi: verificale nelle guide di Play Console e App Store Connect.

| Risorsa | Formato richiesto | Dove si trova |
|---|---|---|
| Icona app | 512×512 PNG (Play); 1024×1024 PNG senza trasparenza (App Store) | `icons/icon.svg`, da esportare a 1024 con sfondo pieno |
| Icona adattiva Android | primo piano più sfondo | `icons/icon-maskable.svg` (area sicura all'80%) |
| Screenshot telefono | Play: almeno 2, da 320 a 3840 px, rapporto ≤ 2:1. App Store: 6,9" (1320×2868) o 6,5" (1284×2778). | `docs/store/` contiene esempi a 1290×2796, fatti con Playwright |
| Grafica in evidenza (Play) | 1024×500 | da creare: logo più campo al tramonto |

Gli screenshot devono essere adatti a un pubblico 4+ (Apple 2.3.8), quindi niente schermate di puntate in primo piano.

---

## 6. Bozza di informativa privacy

> **Dunk Deck — Informativa privacy** (bozza, da completare con nome e contatto del titolare)
>
> Dunk Deck non raccoglie, non invia e non vende dati personali.
> - I progressi (monete di gioco, coppe, carte, impostazioni) sono salvati solo sul tuo dispositivo, nella memoria locale del browser o dell'app. Puoi cancellarli in qualsiasi momento da Impostazioni → "Cancella salvataggio".
> - Non ci sono account, pubblicità, statistiche d'uso, tracciamento o servizi di terze parti.
> - Il gioco non richiede permessi (posizione, contatti, fotocamera, microfono).
> - Le monete di gioco non hanno valore reale: non si comprano, non si vendono e non si convertono in denaro o premi.
> - Contatto: [nome / email del titolare]. Ultimo aggiornamento: [data].

Negli store servono anche:
- **Google**: il modulo "Data safety". Risposta: nessun dato raccolto né condiviso.
- **Apple**: la "Privacy Nutrition Label". Risposta: "Data Not Collected".
- L'URL pubblico dell'informativa. Può essere una pagina nel repo, ad esempio `games/court-clash/privacy.html`, ancora da creare.

---

## 7. Costi e account necessari

| Voce | Costo | Note |
|---|---|---|
| GitHub Pages (PWA) | 0 | Già attivo. |
| Google Play Console | 25 US$ una tantum | Account personale: test chiuso con 12 tester per 14 giorni. Verifica dell'identità e di un dispositivo Android. |
| Apple Developer Program | 99 US$ all'anno | Serve un Mac con Xcode per compilare e inviare. |
| Dominio proprio (facoltativo) | circa 10-15 €/anno | Semplifica TWA e `assetlinks.json`. |
| Ricerca sui marchi del titolo | 0 se fatta da te su EUIPO/USPTO; avvocato a parte | Va fatta **prima** di scegliere il titolo definitivo. |

---

## 8. Checklist prima dell'invio (da fare tu)

1. Scegli il titolo definitivo e fai la ricerca sui marchi.
2. Decidi la versione da pubblicare sugli store: con o senza pronostici.
3. Pubblica l'informativa privacy.
4. Crea gli account developer. Io non li ho creati.
5. Crea il progetto Capacitor, imposta la firma e compila.
6. Compila con onestà i questionari sull'età (Apple, IARC).
7. Per Play: test chiuso con 12 tester per 14 giorni, poi la richiesta di produzione.
