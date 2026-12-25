# Ago & Fieno

Apri index.html in un browser moderno. Trascina un dito o il mouse sul pagliaio, poi tocca l’ago quando compare il messaggio. Il cronometro parte alla prima interazione sul prato o con la calamita. Il record dei cinque livelli resta sul dispositivo se lo spazio di archiviazione locale è disponibile.

Per rigenerare la grafica dalla cartella del gioco con Blender 5.3 e libwebp

```sh
blender -b -t 4 -P render.py
cwebp -q 92 prato.png -o prato.webp
```
