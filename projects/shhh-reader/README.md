# SHHH — Leggi in silenzio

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

> Il primo lettore che ha bisogno di silenzio. Il rumore punisce la lettura.

**SHHH** è un lettore offline-first che usa il microfono del dispositivo per monitorare il rumore ambientale. Quando l'ambiente supera la soglia impostata, SHHH **blocca o sfoca il contenuto** — costringendo l'utente a cercare il silenzio prima di poter continuare a leggere.

## Caratteristiche

- **Lettura offline-first**: PDF, ePub, TXT, MD, HTML
- **Monitoraggio acustico in tempo reale** (RMS → dB) — 100% on-device
- **Due modalità**: Soglia (blocco totale) e Dissolvenza (trasparenza progressiva)
- **Browser integrato** con blocco del rumore
- **Streak e statistiche** della sessione silenziosa
- **Nessun account, nessun server, nessun dato inviato**
- **100% offline** dopo l'installazione

## Avvio rapido

```bash
# Serve locale
npx serve . -l 8080
# oppure
npm run serve
```

## Pubblicazione

- **Google Play**: TWA via Bubblewrap (`bubblewrap.json` presente)
- **App Store**: wrapper Capacitor (proposto)
- **Web PWA**: manifest + service worker

## Licenza

MIT
