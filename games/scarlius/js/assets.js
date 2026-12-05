(function () {
  'use strict';
  var SC = window.SCARLIUS = (window.SCARLIUS || {});

  SC.ASSETS = {
    rooms: {
      sala: { bg: 'assets/rooms/sala_bg.webp', fg: 'assets/rooms/sala_fg.webp' },
      bancone: { bg: 'assets/rooms/bancone_bg.webp', fg: 'assets/rooms/bancone_fg.webp' },
      bagno: { bg: 'assets/rooms/bagno_bg.webp', fg: 'assets/rooms/bagno_fg.webp' },
      playa: { bg: 'assets/rooms/playa_bg.webp', fg: 'assets/rooms/playa_fg.webp' }
    },
    chars: {
      thomas: { clips: ['idle', 'talk', 'react', 'signature'], frames: 4 },
      luca: { clips: ['idle', 'talk', 'react', 'signature'], frames: 4 },
      davide: { clips: ['idle', 'talk', 'react', 'signature'], frames: 4 },
      ercole: { clips: ['idle', 'talk', 'react', 'signature'], frames: 4 }
    },
    portraits: {
      thomas: ['neutral', 'happy', 'annoyed', 'shock'],
      luca: ['neutral', 'happy', 'annoyed', 'shock'],
      davide: ['neutral', 'happy', 'annoyed', 'shock'],
      ercole: ['neutral', 'happy', 'annoyed', 'shock']
    },
    props: ['glass', 'key', 'inferno', 'keg', 'bottle', 'ball', 'deck']
  };

  SC.ASSET_TEXTURES = {};

  SC.assetKey = function (kind, a, b, c) {
    if (kind === 'room') return 'room_' + a + '_' + b;
    if (kind === 'char') return 'char_' + a + '_' + b + '_' + c;
    if (kind === 'portrait') return 'portrait_' + a + '_' + b;
    if (kind === 'prop') return 'prop_' + a;
    return kind;
  };

  SC.assetList = function () {
    var out = [];
    var id, clip, i, mood;
    for (id in SC.ASSETS.rooms) {
      out.push({ key: 'room_' + id + '_bg', url: SC.ASSETS.rooms[id].bg });
      out.push({ key: 'room_' + id + '_fg', url: SC.ASSETS.rooms[id].fg });
    }
    for (id in SC.ASSETS.chars) {
      var def = SC.ASSETS.chars[id];
      for (i = 0; i < def.clips.length; i++) {
        clip = def.clips[i];
        for (var f = 0; f < def.frames; f++) {
          out.push({ key: 'char_' + id + '_' + clip + '_' + f, url: 'assets/chars/' + id + '/' + clip + '_' + f + '.webp' });
        }
      }
    }
    for (id in SC.ASSETS.portraits) {
      for (i = 0; i < SC.ASSETS.portraits[id].length; i++) {
        mood = SC.ASSETS.portraits[id][i];
        out.push({ key: 'portrait_' + id + '_' + mood, url: 'assets/portraits/' + id + '_' + mood + '.webp' });
      }
    }
    for (i = 0; i < SC.ASSETS.props.length; i++) {
      id = SC.ASSETS.props[i];
      out.push({ key: 'prop_' + id, url: 'assets/props/' + id + '.webp' });
    }
    return out;
  };

  SC.hasTexture = function (scene, key) {
    return !!(scene && scene.textures && scene.textures.exists(key));
  };

  SC.anim = function (charId, clip) {
    return 'anim_' + charId + '_' + clip;
  };
})();
