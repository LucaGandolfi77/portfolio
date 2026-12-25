# Ago & Fieno

<!-- versioning:start -->
**Versione:** `2.0.0`<br>
**Stato:** Stable<br>
**Ultimo aggiornamento:** 2026-12-25

## Stato del progetto

Versione stabile e giocabile.

## Versione corrente

`2.0.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Apri index.html in un browser moderno. Tocca o trascina un singolo filo per gesto. Cerca il riflesso dell’ago dorato e toccalo. Il record dei cinque livelli resta sul dispositivo se lo spazio di archiviazione locale è disponibile.

Per rigenerare la grafica dalla cartella del gioco con Blender 5.3 e libwebp

```sh
blender -b -t 4 -P render.py
cwebp -q 95 prato.png -o prato.webp
```
