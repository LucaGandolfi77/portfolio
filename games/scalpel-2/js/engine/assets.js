/* ═══════════════════════════════════════════════════════════════
   SCALPEL-2 — Asset Loader
   Preloads the Blender-generated art so the first operation never
   flashes a half-drawn organ. Missing files are tolerated: every
   renderer keeps a procedural fallback.
   ═══════════════════════════════════════════════════════════════ */

var S2 = S2 || {};

S2.Assets = (function() {
  'use strict';

  var ROOT = 'assets/generated/';

  var MANIFEST = {
    organs: {
      appendix: ROOT + 'organs/appendix.webp',
      esophagus: ROOT + 'organs/esophagus.webp',
      heart: ROOT + 'organs/heart.webp',
      brain: ROOT + 'organs/brain.webp',
      alien_lungs: ROOT + 'organs/alien_lungs.webp',
      bones: ROOT + 'organs/bones.webp',
      airway: ROOT + 'organs/airway.webp',
      bloodstream: ROOT + 'organs/bloodstream.webp',
      uterus: ROOT + 'organs/uterus.webp',
      hip: ROOT + 'organs/hip.webp',
      chest: ROOT + 'organs/chest.webp',
      knee: ROOT + 'organs/knee.webp',
      kidney: ROOT + 'organs/kidney.webp',
      gallbladder: ROOT + 'organs/gallbladder.webp'
    },
    instruments: {
      scalpel: ROOT + 'instruments/scalpel.webp',
      sutures: ROOT + 'instruments/sutures.webp',
      endoscope: ROOT + 'instruments/endoscope.webp',
      forceps: ROOT + 'instruments/forceps.webp',
      defib: ROOT + 'instruments/defib.webp',
      clamps: ROOT + 'instruments/clamps.webp',
      laser: ROOT + 'instruments/laser.webp',
      retractor: ROOT + 'instruments/retractor.webp',
      bonesaw: ROOT + 'instruments/bonesaw.webp',
      castapp: ROOT + 'instruments/castapp.webp',
      epiinject: ROOT + 'instruments/epiinject.webp',
      antihist: ROOT + 'instruments/antihist.webp',
      ultrasound: ROOT + 'instruments/ultrasound.webp',
      hyperbaric: ROOT + 'instruments/hyperbaric.webp',
      fetalmon: ROOT + 'instruments/fetalmon.webp',
      csection: ROOT + 'instruments/csection.webp'
    },
    backgrounds: {
      field: ROOT + 'bg/field.webp',
      menu: ROOT + 'bg/menu.webp'
    }
  };

  var cache = {};
  var loading = null;
  var progress = 0;
  var listeners = [];

  function key(group, id) {
    return group + ':' + id;
  }

  function loadImage(path) {
    return new Promise(function(resolve) {
      var img = new Image();
      img.decoding = 'async';
      img.onload = function() { resolve(img); };
      img.onerror = function() {
        console.warn('[Assets] Missing asset:', path);
        resolve(null);
      };
      img.src = path;
    });
  }

  function flatten() {
    var items = [];
    var groups = ['organs', 'instruments', 'backgrounds'];
    for (var g = 0; g < groups.length; g++) {
      var group = groups[g];
      var map = MANIFEST[group];
      for (var id in map) {
        if (map.hasOwnProperty(id)) {
          items.push({ group: group, id: id, path: map[id] });
        }
      }
    }
    return items;
  }

  function emit() {
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](progress); } catch (e) { /* noop */ }
    }
  }

  function onProgress(callback) {
    if (typeof callback === 'function') listeners.push(callback);
  }

  function load() {
    if (loading) return loading;

    var items = flatten();
    var done = 0;
    progress = 0;
    emit();

    loading = Promise.all(items.map(function(item) {
      return loadImage(item.path).then(function(img) {
        cache[key(item.group, item.id)] = img;
        done++;
        progress = done / items.length;
        emit();
        return img;
      });
    })).then(function() {
      console.log('[Assets] Loaded ' + done + '/' + items.length + ' images');
      progress = 1;
      emit();
      return cache;
    });

    return loading;
  }

  function get(group, id) {
    return cache[key(group, id)] || null;
  }

  function organ(id) {
    return get('organs', id);
  }

  function instrument(id) {
    return get('instruments', id);
  }

  function background(id) {
    return get('backgrounds', id);
  }

  function getProgress() {
    return progress;
  }

  return {
    MANIFEST: MANIFEST,
    load: load,
    onProgress: onProgress,
    get: get,
    organ: organ,
    instrument: instrument,
    background: background,
    getProgress: getProgress
  };

})();

window.S2 = window.S2 || {};
window.S2.Assets = S2.Assets;
