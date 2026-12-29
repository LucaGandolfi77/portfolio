/* ===================================================
   Audio Editor PWA — Bootstrap SoundTouch
   soundtouchjs v0.3.0 è un modulo ES: questo script
   classico lo importa dinamicamente ed espone le classi
   come globali (window.SoundTouch / window.SimpleFilter).
   window.__soundTouchReady permette al controller di
   attendere il caricamento prima del primo playback/export.
   =================================================== */
window.__soundTouchReady = import('./vendor/soundtouch.min.js')
  .then((ST) => {
    window.SoundTouch = {
      SoundTouch: ST.SoundTouch,
      SimpleFilter: ST.SimpleFilter,
    };
    return window.SoundTouch;
  })
  .catch((err) => {
    console.error('SoundTouch load failed:', err);
    throw err;
  });
