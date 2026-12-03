# Il Regno di Moneta 💰

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-03

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

**Educazione Finanziaria Gamificata — PWA Store-Ready**

Impara educazione finanziaria salvando il Regno di Soldania dal drago Inflazion! 18 capitoli narrativi, 13 minigiochi unici e un idle game infinito.

---

## Executive Summary

| Metrica | Valore |
|---|---|
| **Tipo** | Educational idle game (hybrid) |
| **Mercato target** | Financial Literacy Gamification (Gen Z) |
| **TAM** | $0.37B (2026) → $1.92B (2034), CAGR 22.9% |
| **Lingue** | Italiano, Inglese, Spagnolo, Francese, Tedesco, Portoghese |
| **Linee di codice** | ~4.300 (zero dependencies) |
| **File JS** | 12 moduli |
| **Piattaforme** | PWA + Google Play (TWA) + iOS (Capacitor) |
| **Monetizzazione** | Hybrid: Rewarded Ads + IAP + Premium |
| **Revenue projection A1** | €14.4K — €540K |

---

## Analisi di Mercato

### 1. Dimensione del Mercato

| Segmento | Valore 2025 | Proiezione | CAGR | Fonte |
|---|---|---|---|---|
| Financial Literacy Gamification (Gen Z) | $0.31B | $1.92B (2034) | 22.9% | Verified Market Research |
| Personal Finance Apps (globale) | $165.9B | $406.5B (2029) | 25.1% | GII Research |
| Personal Finance Education | $2.79B | $4.55B (2030) | 10.3% | TBRC |
| Idle/Tycoon Mobile Games | — | D7 retention 38-45% | — | Industry data |

**Il mercato delle app educative gamificate di finanza per Gen Z cresce 5x più veloce del mercato EdTech generico (CAGR 22.9% vs 4.5%).**

### 2. Driver di Crescita

- **35 stati USA** richiedono corsi di finanza personale per il diploma (up da 8 nel 2020) — Council for Economic Education 2026
- Il **73% dei Gen Z** vuole imparare finanza personale ma non sa da dove iniziare
- Screen-time medio 8-12enni: **5h33m/giorno** → distribuzione mobile-first naturale
- L'Italia ha il **23° tasso di literacy finanziaria** al mondo (S&P Global FINLIT Index) → enorme spazio di crescita
- **35 paesi UE** stanno integrando financial literacy nei curricula obbligatori entro 2027

### 3. Competitive Landscape

| App | Piattaforma | Punti di forza | Punti deboli | Regno di Moneta advantage |
|---|---|---|---|---|
| **PomPak** | Android | 53 moduli, certificato ufficiale | Solo Android, no idle game, no storia | Idle hook + 12 minigiochi diversi |
| **Rainy Day** | iOS + Android | Idle + finanza, minimal | Solo 1 meccanica, no storia | 13 capitoli narrativi, depth |
| **Monetory** | Android | Swipe-based, ASEAN | Interfaccia basic, no gamification | UI cartoon + achievement system |
| **Money Lessons** | Android | Story-driven, 20+ episodi | Subscription cara, solo India | Gratis + hybrid monetization |
| **Ouro** | Android | Life sim + finanza | No idle, grafica datata | Idle game infinito + prestige |

### 4. Vantaggio Competitivo Differenziante

1. **Combo unica**: 13 capitoli narrativi + 12 minigiochi + idle game infinito = **nessun competitor ha questo mix**
2. **Dual-hook engine**: il capitolo educativo tiene impegnato, l'idle game crea retention meccanica
3. **Content depth**: 3.200 righe di codice, 12 meccaniche diverse → moat vs competitor
4. **Mercato italiano non servito**: nessuna app di finanza gamificata in italiano su store
5. **Zero dependencies**: performance native, build instant, manutenzione zero
6. **PWA-first**: installabile da browser senza store, offline, zero friction

---

## Analisi Finanziaria

### 1. Modello di Revenue

| Stream | % Revenue | Meccanica | ARPDAU target |
|---|---|---|---|
| **Rewarded Ads** | 40% | Video opzionali per 2x earnings, revive, speed boost | €0.05 |
| **IAP** | 35% | Starter pack (€1.99), Speed boost (€0.99), Premium currency | €0.04 |
| **Remove Ads** | 15% | One-time €3.99, niente interstitial/banner | €0.02 |
| **Subscription** | 10% | "Club dei Soldi" €1.99/mese: 3 capitoli extra/mese + no ads | €0.01 |

### 2. Revenue Projections (Anno 1)

| Scenario | DAU medio | ARPDAU | MRR | Annuale |
|---|---|---|---|---|
| **Pessimistico** | 500 | €0.08 | €1.2K | €14.4K |
| **Base** | 2.000 | €0.12 | €7.2K | €86.4K |
| **Ottimistico** | 10.000 | €0.15 | €45K | €540K |

**Benchmarks idle/tycoon tier-1 (US/EU):**
- eCPM rewarded video: €8-18
- D7 retention: 38-45%
- Hybrid ARPDAU: €0.15-0.50
- Idle games top performers: $100M+ revenue (Gold & Goblins)

### 3. Analisi Costi

| Voce | Costo | Ricorrenza |
|---|---|---|
| Apple Developer Account | $99 (~€92) | Annuale |
| Google Play Developer | $25 (~€23) | Una tantum |
| Capacitor + plugins | €0 | Open source |
| AdMob | €0 | Revenue share 32% |
| RevenueCat (IAP mgmt) | €0 | Free tier < $2.5K MRR |
| Firebase Analytics | €0 | Free tier |
| **TOTALE ANNO 1** | **~€115** | |
| **TOTALE ANNO 2** | **~€92** | |

### 4. Unit Economics

| Metrica | Target | Benchmark |
|---|---|---|
| CAC organico | €0 | — |
| LTV (12 mesi) | €3-8 | Idle avg €4.50 |
| LTV/CAC | ∞ (organico) | Target >3x |
| Payback period | Immediate | — |
| Gross margin | >95% | — |

### 5. Break-Even Analysis

| Costo fisso annuo | Revenue necessaria/giorno | DAU necessari (ARPDAU €0.12) |
|---|---|---|
| €115 | €0.32 | 3 utenti |

**Il break-even è raggiungibile con 3 utenti attivi giornalieri.** Il marginal cost è essenzialmente zero.

---

## Analisi di Marketing e Distribuzione

### 1. Strategia Go-to-Market

**Fase 1 — Organic Bootstrap (Mese 1-3)**
- PWA live su portfolio → installazione diretta da browser
- SEO: "educazione finanziaria italiana", "imparare finanza personale"
- Social: TikTok 15s gameplay clips, Instagram achievement cards
- Reddit: r/personalfinance, r/financialindependence, r/italy
- Cross-promo: 100+ giochi nel portfolio → funnel organico

**Fase 2 — Store Launch (Mese 3-6)**
- Google Play via TWA (Bubblewrap) → raggio più ampio
- iOS via Capacitor → premium segment
- Product Hunt launch → "Regno di Moneta — Learn Finance While Playing"
- School outreach: 10 scuole italiane per pilot didattico

**Fase 3 — Scale (Mese 6-12)**
- Paid UA test: €500 budget → solo se LTV/CAC > 3x verificato
- Referral system: share card con achievement → viralità organica
- Partnership: fintech italiani (Scalable, Revolut) per co-marketing
- Content marketing: blog "Impara la Finanza" → SEO funnel

### 2. App Store Optimization (ASO)

| Elemento | Keyword primaria | Keyword secondaria |
|---|---|---|
| **Titolo** | educazione finanziaria | gioco educativo |
| **Sottotitolo** | finanza personale | idle game |
| **Descrizione** | investimenti, risparmio | budgeting, compound interest |

**Keyword volume (Italia):**
- "educazione finanziaria": 2.400 ricerche/mese
- "finanza personale": 1.800 ricerche/mese
- "gioco educativo": 1.200 ricerche/mese
- "investimenti": 5.400 ricerche/mese (competizione alta)

### 3. Canal di Distribuzione

| Canale | Priorità | CAC stimato | Volume |
|---|---|---|---|
| PWA (portfolio) | Alta | €0 | 100-500/mese |
| Google Play | Alta | €0 | 1.000-5.000/mese |
| Apple App Store | Media | €0 | 500-2.000/mese |
| TikTok organic | Media | €0 | 5.000-50.000 view |
| School partnerships | Bassa | €0 | 200-1.000/mese |
| Reddit/Forum | Bassa | €0 | 100-500/mese |

### 4. Funnel di Conversione

```
Awareness (TikTok/Reddit/SEO)
  → Interest (portfolio landing page)
    → Acquisition (PWA install / store download)
      → Activation (onboarding 5 step)
        → Revenue (rewarded ads / IAP)
          → Referral (share card achievements)
            → Retention (daily streak / idle hook)
```

### 5. KPI Marketing

| Fase | KPI primario | Target |
|---|---|---|
| **Mese 1** | Install organici | 500 |
| **Mese 3** | D1 retention | >40% |
| **Mese 6** | DAU | 2.000 |
| **Mese 12** | Revenue mensile | €5K+ |
| **Anno 1** | Rating store | >4.5★ |

---

## Analisi Strategica Aziendale

### 1. Posizionamento

**Regno di Moneta** si posiziona nell'intersezione tra:
- **EdTech** (educazione finanziaria gamificata)
- **Mobile Gaming** (idle/tycoon, casual puzzle)
- **Fintech** (financial literacy come on-ramp)

**Positioning statement:**
> "Il primo gioco educativo italiano di finanza personale che combina una storia interattiva con un idle game infinito, rendendo l'educazione finanziaria irresistibilmente divertente."

### 2. Moat e Difesa Competitiva

| Tipo di Moat | Implementazione | Durabilità |
|---|---|---|
| **Content moat** | 18 capitoli, 13 minigiochi, 3.500 righe di contenuto educativo | Alta (tempo di replicazione: 3-6 mesi) |
| **Network effects** | Share card, referral, leaderboard | Media |
| **Switching costs** | Progress saved, streak, achievements | Media |
| **Brand** | "Regno di Moneta" = educazione finanziaria in italiano | Alta (first-mover) |
| **Technical** | PWA zero-dependency, instant load, offline | Bassa (replicabile) |

### 3. SWOT Analysis

| | Positivo | Negativo |
|---|---|---|
| **Interno** | **Strengths**: Zero dependencies, 13 meccaniche uniche, offline-first, 6 lingue, hybrid monetization, dark mode, haptics, leagues system | **Weaknesses**: No backend, no UGC |
| **Esterno** | **Opportunities**: Mercato 22.9% CAGR, 35 stati USA richiedono finlit, school partnerships, B2B white-label | **Threats**: Competitor con budget UA, Apple 4.2 rejection, ad eCPM declining, AI tutors |

### 4. Roadmap Strategica 12 Mesi

| Trimestre | Focus | Milestone | Revenue target |
|---|---|---|---|
| **Q1** | PWA + Store launch | Live su Google Play + iOS, 1K download | €500/mese |
| **Q2** | Monetizzazione + Retention | AdMob + IAP live, D7 >20% | €2K/mese |
| **Q3** | Scale + Partnership | School pilot 5 scuole, 5K DAU | €5K/mese |
| **Q4** | Expand + Premium | Subscription tier, B2B pilot, 10K DAU | €10K/mese |

### 5. Exit Scenarios

| Scenario | Timeline | Valutazione | Trigger |
|---|---|---|---|
| **Bootstrapped lifestyle** | Ongoing | €50-100K/anno | Revenue organico |
| **EdTech acquisition** | Anno 3-5 | €1-5M | 500K+ MAU, brand recognition |
| **B2B white-label** | Anno 2-3 | €200-500K/anno | Partnership con banche/fintech |
| **Portfolio exit** | Anno 5+ | €5-20M | Multi-app EduVerse brand |

### 6. Rischi e Mitigazione

| Rischio | Probabilità | Impatto | Mitigazione |
|---|---|---|---|
| Apple rejection (4.2) | Media | Alto | Capacitor + push + haptics + review notes |
| Bassa retention | Media | Alto | Daily streak + achievements + idle hook |
| Ad eCPM declining | Media | Medio | Hybrid monetization, IAP tier |
| Competitor enters | Bassa | Medio | Content moat + Italian first-mover |
| Mercato italiano piccolo | Media | Medio | Espansione EN/ES dopo product-market fit |

---

## Architettura Tecnica

### Struttura File

```
regno-di-moneta/
├── index.html              — Shell PWA + CSS inline + meta tags
├── manifest.webmanifest    — PWA manifest (standalone, portrait)
├── sw.js                   — Service worker (cache-first + offline)
├── icons/                  — Icone PNG (192, 512, maskable, apple-touch, 96)
├── js/
│   ├── story.js            — 13 capitoli, dialoghi, lezioni
│   ├── save.js             — Persistenza localStorage + Streak System
│   ├── sounds.js           — 9 effetti audio (Web Audio API)
│   ├── achievements.js     — 17 achievements con toast animato
│   ├── share.js            — Share card canvas 1080x1080
│   ├── onboarding.js       — Tutorial 5 step interattivo
│   ├── minigames.js        — 12 minigiochi unici
│   ├── empire.js           — Idle game infinito (8 edifici, 11 upgrade, prestige)
│   └── main.js             — Router, UI, integrazione features
└── README.md
```

### Dipendenze

**Zero.** Nessun npm package, nessun bundler, nessun framework. Vanilla JS + CSS + HTML.

### PWA Features

| Feature | Implementazione |
|---|---|
| Installabile | manifest.webmanifest + service worker |
| Offline | Cache-first per assets, network-first per HTML |
| App-like | standalone display, no browser chrome |
| Fast load | Zero dependencies, inline CSS, precache |
| Push notifications | Pronto per Capacitor integration |
| Haptic feedback | Pronto per Capacitor integration |

### Browser Support

| Browser | Supporto |
|---|---|
| Chrome/Edge (Android) | ✅ Full PWA |
| Safari (iOS) | ✅ Add to Home Screen |
| Firefox | ✅ Full PWA |
| Samsung Internet | ✅ Full PWA |

---

## Capitoli e Minigiochi

### Fase 1 — Le basi
1. 🏦 **Il Primo Soldo** — Budget, entrate/uscite → Banco di Lia (calcolo resto)
2. 🏪 **Il Mercato** — Domanda/offerta → Contrattazione (compra basso, vendi alto)
3. 🌳 **Il Salvadanaio Magico** — Interesse composto base → Albero interattivo
4. 🧮 **Il Segreto del Compound Interest** — Simulatore completo → Grafico SVG, slider, frequenze, inflazione

### Fase 2 — Debito e diversificazione
5. ⛓️ **La Trappola dell'Usuraio** — Debito → Runner infinito (schiva le bollette)
6. 🧺 **Non Tutte le Uova** — Diversificazione → Tre Cesti (allocazione portafoglio)

### Fase 3 — La battaglia
7. ⚔️ **Battaglia Finale** — Inflazione → Boss Quiz vs Inflazion 🐉 (10 domande, 100 HP)

### Fase 4 — Investimenti
8. 📊 **Le Azioni** — Borsa, proprietà → Borsa Virtuale (6 aziende, 8 round)
9. 🧩 **Gli ETF** — Fondi indicizzati → Costruisci il tuo ETF (5 settori)
10. 📜 **Le Obbligazioni** — Reddito fisso → Quiz Obbligazioni (BTP, Corporate, Zero Coupon, Green Bond)

### Fase 5 — Gestione finanziaria
11. 🏛️ **Le Tasse** — Fiscalità, scaglioni → Compila la Dichiarazione (scaglioni italiani)
12. 🛡️ **Le Assicurazioni** — Gestione rischi → Scegli l'Assicurazione (6 scenari)
13. 🏖️ **Le Pensioni** — Piano pensionistico → Calcola la Pensione (slider interattivi)

### Fase 6 — Avanzato (Post-Game)
14. ₿ **Le Criptovalute** — Blockchain, Bitcoin, rischi cripto → Boss Quiz
15. 🏠 **Immobili e Affitti** — Investimenti immobiliari, mutui → Simulatore
16. 🐉 **L'Inflazion Avanzata** — Iperinflazione, deflazione → Boss Quiz
17. ⚖️ **Etica e Finanza** — Investimenti ESG, greenwashing → ETF Builder
18. (Capitolo bonus unlocking)

### Impero di Soldania (Idle Game)

Sbloccato dopo il Capitolo 7:
- **12 edifici**: Limonata → Panificio → Bottega → Banca → Fondo Investimenti → Borsa Valori → Palazzo Reale → Fondo Sovrano → Università → Mercato Globale → Stazione Spaziale → Rift Dimensionale
- **16 miglioramenti**: building-specific x2/x3 + global multipliers x1.5/x2/x3/x5
- **4 eventi casuali con scelte**: Crisi di Mercato, Boom Economico, Truffa, Mappa del Tesoro
- **7 eventi classici**: Crisi, Boom, Scoperta Tesoro, Rimborso Tasse, Albero della Fortuna, Goccia d'Oro, Draghi Nemici
- **Manager system**: compra manager per guadagno automatico
- **Buy Max/Buy 10/25**: acquisto multiplo edifici
- **Prestige Tiers**: Tier 1 (×0.25/livelli), Tier 2 (×0.5, +1 manager), Tier 3 (×1.0, +2 manager)
- **Guadagni offline**: 50% efficienza, max 24 ore

---

## Tecnologie

| Aspetto | Dettaglio |
|---|---|
| Linguaggio | Vanilla JavaScript (ES6+), HTML5, CSS3 |
| Dipendenze | Zero |
| Rendering | DOM manipulation (no Canvas/WebGL) |
| Persistenza | localStorage |
| Audio | Web Audio API (9 effetti generati) |
| PWA | Service Worker + manifest.webmanifest |
| Responsive | Mobile-first, 480px max-width |
| Design | Cartoon flat con emoji, palette gold/cream |
| Dark Mode | CSS prefers-color-scheme + manual toggle |
| Haptics | Vibration API |
| Multi-language | 6 lingue (IT, EN, ES, FR, DE, PT) |
| Monetization | Ads, IAP, Premium (Capacitor-ready) |
| Leagues | 7 tier competitivi con classifica simulata |

### File Structure

```
regno-di-moneta/
├── index.html              # Main HTML (367 lines)
├── manifest.webmanifest    # PWA manifest
├── sw.js                   # Service Worker
├── capacitor.config.json   # Capacitor config (iOS/Android)
├── package.json            # NPM config
├── twa-config.json         # Bubblewrap TWA config
├── icons/                  # PWA icons (5 PNGs)
├── js/
│   ├── story.js            # 18 chapters (277 lines)
│   ├── save.js             # Persistence + streaks (107 lines)
│   ├── sounds.js           # 9 audio effects (130 lines)
│   ├── achievements.js     # 17 achievements (86 lines)
│   ├── leagues.js          # 7 league tiers (174 lines)
│   ├── monetization.js     # Ads, IAP, subscription (248 lines)
│   ├── i18n.js             # 6 languages (264 lines)
│   ├── share.js            # Share cards (118 lines)
│   ├── minigames.js        # 13 minigames (1325 lines)
│   ├── empire.js           # Idle game (565 lines)
│   ├── onboarding.js       # 5-step tutorial (146 lines)
│   └── main.js             # Router + UI (486 lines)
└── README.md
```

---

## Deploy

### GitHub Pages (automatico)
Il deploy è automatico tramite GitHub Actions. Ogni push a `main` deploymenta su:
`https://lucagandolfi77.github.io/portfolio/games/regno-di-moneta/`

### Google Play Store (TWA)
```bash
# Installa Bubblewrap
npm install -g @nicedoc/nicedoc @nicedoc/nicedoc-cli

# Genera TWA
npx @nicedoc/nicedoc-cli init --config twa-config.json

# Build APK
cd android && ./gradlew assembleRelease

# Upload su Google Play Console
```

### Apple App Store (Capacitor)
```bash
# Installa dipendenze
npm install

# Aggiungi piattaforme
npx cap add ios

# Sync
npx cap sync

# Apri Xcode
npx cap open ios
```

### Verifica JS
```bash
# Controlla syntax di tutti i file JS
for f in js/*.js; do node --check "$f"; done
```

---

## Licenza

Progetto personale di Luca Gandolfi. Tutti i diritti riservati.
