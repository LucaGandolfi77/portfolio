/* Sankey Studio — palettes, presets, defaults and bilingual strings */

export const PALETTES = {
  category: ['#4e79a7', '#f28e2c', '#e15759', '#76b7b2', '#59a14f', '#edc949', '#af7aa1', '#ff9da7', '#9c755f', '#bab0ab'],
  aurora: ['#00e0ff', '#4ea8ff', '#8b6cff', '#ff5d9e', '#ffd166', '#a9ff8a', '#7ee0d0', '#ff9f6b'],
  ocean: ['#08306b', '#08519c', '#2171b5', '#4292c6', '#6baed6', '#9ecae1', '#c6dbef'],
  candy: ['#ff6b9d', '#ffd166', '#7dffb0', '#7aa5ff', '#c792ea', '#ff8f6b', '#5eead4', '#ffabf0'],
  forest: ['#00441b', '#006d2c', '#238b45', '#41ab5d', '#74c476', '#a1d99b', '#c7e9c0'],
  custom: null
};

export const ALIGNMENTS = ['justify', 'left', 'right', 'center'];

export const DEFAULT_SETTINGS = Object.freeze({
  nodeWidth: 24,
  nodePadding: 18,
  height: 460,
  align: 0,
  scheme: 'category',
  nodeColor: '#00e0ff',
  linkColor: '#7aa5ff',
  showValues: true,
  showLinks: true,
  focus: true
});

export const PRESETS = {
  basic: `Stipendio,Spese fisse,1200
Stipendio,Affitto,700
Stipendio,Risparmi,300
PartitaIVA,Spese fisse,400
PartitaIVA,Risparmi,250
Spese fisse,Cibo,650
Spese fisse,Tempo libero,300
Spese fisse,Bollette,350
Spese fisse,Imprevisti,300
Affitto,Casa,700
Risparmi,Fondo emergenza,550`,
  energia: `Primaria,Generazione elettrica,3200
Primaria,Residenziale,2400
Primaria,Perdite,600
Generazione elettrica,Elettricità,2100
Generazione elettrica,Perdite rete,1100
Elettricità,Industria,900
Elettricità,Case,800
Elettricità,Illuminazione,400
Residenziale,Riscaldamento,1400
Residenziale,Acqua calda,600
Residenziale,Elettrodomestici,400`,
  budget: `Vendite,Prodotti,6000
Vendite,Servizi,3000
Sovvenzioni,Progetti,1500
Prodotti,Costi materiali,3500
Prodotti,Stipendi,2500
Servizi,Stipendi,1800
Servizi,Cloud,1200
Progetti,Stipendi,900
Progetti,Allestimenti,600
Stipendi,Tasse,1700
Stipendi,Netto dipendenti,3500
Costi materiali,Fornitori,3500
Cloud,Hosting,1200
Allestimenti,Attrezzature,600`,
  app: `Utenti,Registrati,120000
Visite organiche,Attivi giornalieri,60000
Registrati,Attivi giornalieri,85000
Registrati,Inattivi,35000
Attivi giornalieri,Premium,14000
Attivi giornalieri,Annunci,131000
Premium,Ricavi,14000
Annunci,Ricavi,131000`
};

export const STR = {
  it: {
    skip: 'Vai al contenuto',
    title: 'Generatore Sankey',
    tagline: 'Diagrammi di flusso dal vivo: scrivi sorgente, destinazione, valore e scegli lo stile. Tocca un nodo per isolare i suoi flussi.',
    kicker: 'Dati → Flussi → Export',
    footerNote: 'Tutto resta sul dispositivo',
    footerMeta: 'Locale · offline · PWA',
    noscriptTitle: 'JavaScript richiesto',
    noscriptText: 'Il generatore Sankey usa JavaScript per disegnare il grafico e calcolare il layout.',
    renderBtn: 'Aggiorna grafico',
    exportGroup: 'Esporta',
    exportPngAria: 'Esporta PNG',
    exportJpgAria: 'Esporta JPG',
    exportSvgAria: 'Esporta SVG',
    dataTitle: 'Dati',
    dataSubBefore: 'Una relazione per riga:',
    dataFormat: 'sorgente,destinazione,valore',
    dataSubAfter: 'Numeri positivi, nomi liberi.',
    dataInputAria: 'Righe sorgente, destinazione, valore',
    examples: 'Esempi',
    presetBasic: 'Esempio base',
    presetEnergia: '⚡ Energia',
    presetBudget: '💰 Budget mensile',
    presetApp: "📱 Flussi di un'app",
    presetCustom: '✏️ (tieni il mio testo)',
    layout: 'Layout',
    nodeWidth: 'Spessore nodi',
    nodePadding: 'Distanza nodi',
    height: 'Altezza',
    align: 'Allineamento',
    alignJustify: 'giustificato',
    alignLeft: 'sinistra',
    alignRight: 'destra',
    alignCenter: 'centro',
    style: 'Stile',
    palette: 'Palette',
    paletteCategory: 'Arcobaleno',
    paletteAurora: 'Aurora',
    paletteOcean: 'Oceano',
    paletteCandy: 'Caramella',
    paletteForest: 'Foresta',
    paletteCustom: 'Personalizzata',
    nodeColor: 'Nodi',
    linkColor: 'Flussi',
    autoColor: '🎲 palette casuale',
    labels: 'Etichette',
    showValues: 'Valori nodi',
    showLinkValues: 'Valori flussi',
    focusToggle: 'Focus al tocco',
    resetBtn: '↺ Ripristina esempio',
    resetTitle: 'Ripristina esempio',
    resetConfirm: 'Ripristinare i dati di esempio e le impostazioni predefinite?',
    resetDone: 'Workspace ripristinato',
    previewTitle: 'Anteprima',
    nodeOne: 'nodo',
    nodeMany: 'nodi',
    flowOne: 'flusso',
    flowMany: 'flussi',
    emptyTitle: 'Nessun flusso da mostrare',
    emptyHint: 'Aggiungi righe valide nel pannello Dati.',
    previewHint: 'Tocca un nodo per evidenziare i suoi flussi (ri-tocca per annullare). Scorri se il grafico è più largo dello schermo.',
    chartAria: 'Diagramma Sankey con {nodes} nodi e {links} flussi',
    tipIn: 'entra',
    tipOut: 'esce',
    focusIsolated: '{name} isolato',
    focusCleared: 'Focus rimosso',
    errLib: 'Libreria grafica non caricata. Ricarica la pagina.',
    errParts: 'Riga {line}: servono sorgente, destinazione, valore',
    errValue: 'Riga {line}: valore non positivo ({value})',
    errSelf: 'Riga {line}: ciclo sullo stesso nodo ({name}) ignorato',
    toastPalette: 'Palette: {name}',
    toastPreparing: 'Preparo l’immagine…',
    toastImageSaved: 'Immagine salvata',
    toastSvgSaved: 'SVG salvato',
    toastShared: 'Condiviso',
    toastExportFailed: 'Export non riuscito (prova SVG)',
    toastExportEmpty: 'Aggiungi prima dei dati validi',
    cancel: 'Annulla',
    confirm: 'Conferma'
  },
  en: {
    skip: 'Skip to content',
    title: 'Sankey Generator',
    tagline: 'Live flow diagrams: write source, target, value and pick a style. Tap a node to isolate its flows.',
    kicker: 'Data → Flows → Export',
    footerNote: 'Everything stays on this device',
    footerMeta: 'Local · offline · PWA',
    noscriptTitle: 'JavaScript is required',
    noscriptText: 'Sankey Studio uses JavaScript to draw the chart and compute the layout.',
    renderBtn: 'Refresh chart',
    exportGroup: 'Export',
    exportPngAria: 'Export PNG',
    exportJpgAria: 'Export JPG',
    exportSvgAria: 'Export SVG',
    dataTitle: 'Data',
    dataSubBefore: 'One relation per line:',
    dataFormat: 'source,target,value',
    dataSubAfter: 'Positive numbers, free-form names.',
    dataInputAria: 'Source, target, value rows',
    examples: 'Examples',
    presetBasic: 'Basic example',
    presetEnergia: '⚡ Energy',
    presetBudget: '💰 Monthly budget',
    presetApp: '📱 App flows',
    presetCustom: '✏️ (keep my text)',
    layout: 'Layout',
    nodeWidth: 'Node width',
    nodePadding: 'Node padding',
    height: 'Height',
    align: 'Alignment',
    alignJustify: 'justify',
    alignLeft: 'left',
    alignRight: 'right',
    alignCenter: 'center',
    style: 'Style',
    palette: 'Palette',
    paletteCategory: 'Rainbow',
    paletteAurora: 'Aurora',
    paletteOcean: 'Ocean',
    paletteCandy: 'Candy',
    paletteForest: 'Forest',
    paletteCustom: 'Custom',
    nodeColor: 'Nodes',
    linkColor: 'Flows',
    autoColor: '🎲 random palette',
    labels: 'Labels',
    showValues: 'Node values',
    showLinkValues: 'Flow values',
    focusToggle: 'Tap focus',
    resetBtn: '↺ Reset example',
    resetTitle: 'Reset example',
    resetConfirm: 'Restore the example data and default settings?',
    resetDone: 'Workspace restored',
    previewTitle: 'Preview',
    nodeOne: 'node',
    nodeMany: 'nodes',
    flowOne: 'flow',
    flowMany: 'flows',
    emptyTitle: 'No flows to show',
    emptyHint: 'Add valid rows in the Data panel.',
    previewHint: 'Tap a node to highlight its flows (tap again to cancel). Scroll if the chart is wider than the screen.',
    chartAria: 'Sankey diagram with {nodes} nodes and {links} flows',
    tipIn: 'in',
    tipOut: 'out',
    focusIsolated: '{name} isolated',
    focusCleared: 'Focus cleared',
    errLib: 'Chart library failed to load. Reload the page.',
    errParts: 'Line {line}: source, target and value are required',
    errValue: 'Line {line}: value is not positive ({value})',
    errSelf: 'Line {line}: self-loop on ({name}) ignored',
    toastPalette: 'Palette: {name}',
    toastPreparing: 'Preparing image…',
    toastImageSaved: 'Image saved',
    toastSvgSaved: 'SVG saved',
    toastShared: 'Shared',
    toastExportFailed: 'Export failed (try SVG)',
    toastExportEmpty: 'Add valid data first',
    cancel: 'Cancel',
    confirm: 'Confirm'
  }
};
