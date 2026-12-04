export const STRINGS = {
  it: {
    title: 'Aura Camera', intro: 'Inquadra una persona: la sua sagoma si accende su un’aurora. Tutto resta sul telefono.',
    start: 'Accendi la camera', loading: 'Carico il modello…', flip: 'Cambia camera', color: 'Colore',
    dots: 'Puntini LED', shot: 'Scatta', glow: 'Intensità dell’aura', nobody: 'Nessuna persona inquadrata',
    lagoon: 'Laguna', emerald: 'Smeraldo', electric: 'Elettrico', violet: 'Viola', cycle: 'Cangiante',
    errDenied: 'Permesso fotocamera negato. Abilitalo nelle impostazioni del browser e riprova.',
    errCamera: 'Fotocamera non disponibile. Serve HTTPS e una camera libera.',
    errModel: 'Non riesco a caricare il modello. Al primo avvio serve la rete.',
    errGL: 'Questo browser non supporta WebGL.'
  },
  en: {
    title: 'Aura Camera', intro: 'Point at a person: their outline lights up over an aurora. Everything stays on your phone.',
    start: 'Start camera', loading: 'Loading the model…', flip: 'Switch camera', color: 'Colour',
    dots: 'LED dots', shot: 'Snap', glow: 'Aura intensity', nobody: 'No one in frame',
    lagoon: 'Lagoon', emerald: 'Emerald', electric: 'Electric', violet: 'Violet', cycle: 'Shifting',
    errDenied: 'Camera permission denied. Allow it in your browser settings and try again.',
    errCamera: 'Camera unavailable. HTTPS and a free camera are required.',
    errModel: 'Could not load the model. The first start needs a connection.',
    errGL: 'This browser does not support WebGL.'
  }
};
export const pickLang = (language) => (String(language).toLowerCase().startsWith('it') ? 'it' : 'en');
