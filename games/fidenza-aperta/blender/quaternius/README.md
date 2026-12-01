# Quaternius: i file sorgente dei personaggi

`../build_people.py` legge da questa cartella i pacchetti gratuiti di
[Quaternius](https://quaternius.com), con licenza CC0 1.0 (pubblico dominio).
Non sono nel repository perché pesano circa 10 MB. Si scaricano gratis da
itch.io ("No thanks, just take me to the downloads"):

- **Universal Base Characters [Standard]**,
  <https://quaternius.itch.io/universal-base-characters> (zip da 122 MB):
  - `Base Characters/Godot - UE/Superhero_Male_FullBody.gltf` e `.bin`;
  - `Base Characters/Godot - UE/Superhero_Female_FullBody.gltf` e `.bin`;
  - `Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)/*.gltf` e `*.bin`,
    da copiare in `hair/`.
- **Universal Animation Library [Standard]**,
  <https://quaternius.itch.io/universal-animation-library> (zip da 15 MB):
  - `Unreal-Godot/UAL1_Standard.glb`.

Le texture non servono: il gioco colora i personaggi con una tavolozza.

```
quaternius/
  Superhero_Male_FullBody.gltf    Superhero_Male_FullBody.bin
  Superhero_Female_FullBody.gltf  Superhero_Female_FullBody.bin
  UAL1_Standard.glb
  hair/Hair_*.gltf  hair/Hair_*.bin  hair/Eyebrows_*.gltf  hair/Eyebrows_*.bin
```
