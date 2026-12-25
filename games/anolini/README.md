# Casa Anolini

<!-- versioning:start -->
**Versione:** `1.1.0`<br>
**Stato:** Stable<br>
**Ultimo aggiornamento:** 2026-12-25

## Stato del progetto

Versione stabile e giocabile offline.

## Versione corrente

`1.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Dalla radice del portfolio avvia `python3 -m http.server 8000 --bind 127.0.0.1` e apri http://127.0.0.1:8000/games/anolini/. Per installare usa il menu del browser su localhost o HTTPS. Dopo il primo caricamento completo il gioco funziona offline.

## Gesti touch

1. Disegna tre giri sulla farina. Ogni mezzo giro completa un movimento.
2. Trascina il mattarello su e giù per sei passate.
3. Tieni premuto ogni cerchio finché compare il ripieno.
4. Scorri dal bordo inferiore verso l’alto per piegare la sfoglia, poi tocca le sei gobbette per tagliare.
5. Trascina il vassoio nel brodo e rilascia. Quando la lancetta entra nella zona verde, scorri verso l’alto sulla pentola per scolare.

Il pulsante centrale consente di giocare anche con la tastiera. La partita si salva sul dispositivo. Ricaricando durante la cottura si riparte prima di versare gli anolini.

## Grafica

Da questa cartella, con Blender 5.3 e libwebp, rigenera i render Cycles e le icone con

```sh
blender -b -t 6 -P render.py
dwebp art/anolino.webp -o art/512.png
dwebp art/anolino.webp -resize 192 192 -o art/192.png
```

La build del portfolio assegna alla cache la versione e il commit del gioco.
