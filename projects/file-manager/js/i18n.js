// Italian and English strings. "a|b" = singular|plural, chosen by {n}.
export const STRINGS = {
  it: {
    appName: 'File', home: 'Home', browse: 'Sfoglia', recents: 'Recenti', favourites: 'Preferiti', trash: 'Cestino',
    favFolders: 'Cartelle preferite', places: 'Posizioni', sidebar: 'Barra laterale', sections: 'Sezioni', path: 'Percorso',
    import: 'Importa', settings: 'Impostazioni', back: 'Indietro', new: 'Nuovo', add: 'Aggiungi', select: 'Seleziona', done: 'Fine',
    moreOptions: 'Altre opzioni', search: 'Cerca', searchPh: 'Cerca per nome o contenuto', clearSearch: 'Annulla ricerca', selActions: 'Azioni sulla selezione',
    searchResults: 'Risultati', searching: 'Ricerca…', noResults: 'Nessun risultato', noResultsHint: 'Prova con un’altra parola. La ricerca guarda nomi e contenuto dei file di testo.',
    nResults: '{n} risultato|{n} risultati', items: '{n} elemento|{n} elementi', nSelected: '{n} selezionato|{n} selezionati',
    sortBy: 'Ordina per', 'sort.name': 'Nome', 'sort.date': 'Data', 'sort.size': 'Dimensione', 'sort.kind': 'Tipo',
    ascending: 'Ordine crescente', descending: 'Ordine decrescente', grid: 'Griglia', list: 'Elenco', viewAs: 'Vista', viewGrid: 'Vista a griglia', viewList: 'Vista a elenco',
    folder: 'Cartella', favourite: 'preferito', deleted: 'Eliminato',
    'kind.code': 'Codice', 'kind.text': 'Testo', 'kind.markdown': 'Markdown', 'kind.csv': 'Tabella CSV', 'kind.image': 'Immagine', 'kind.pdf': 'PDF',
    'kind.audio': 'Audio', 'kind.video': 'Video', 'kind.archive': 'Archivio ZIP', 'kind.binarchive': 'Archivio', 'kind.file': 'File',
    actionsFor: 'Azioni per {name}', open: 'Apri', showInFolder: 'Mostra nella cartella', share: 'Condividi', shareZip: 'Condividi come ZIP',
    download: 'Scarica', downloadZip: 'Scarica come ZIP', rename: 'Rinomina', moveEllipsis: 'Sposta…', copyEllipsis: 'Copia in…', duplicate: 'Duplica',
    fav: 'Aggiungi ai preferiti', unfav: 'Togli dai preferiti', info: 'Informazioni', delete: 'Elimina', restore: 'Ripristina',
    deleteForever: 'Elimina definitivamente', move: 'Sposta', copy: 'Copia',
    importFiles: 'Importa file', importFolder: 'Importa cartella', newFolder: 'Nuova cartella', newText: 'Nuovo file di testo', newNote: 'Nuova nota Markdown',
    pasteN: 'Incolla {n} elemento|Incolla {n} elementi', selectAll: 'Seleziona tutto', exportFolderZip: 'Esporta cartella come ZIP', emptyTrash: 'Svuota cestino',
    backupNow: 'Fai un backup', shortcuts: 'Scorciatoie da tastiera',
    folderName: 'Nome della cartella', fileName: 'Nome del file', untitledFolder: 'Nuova cartella', untitledText: 'Senza titolo', untitledNote: 'Nota', create: 'Crea',
    folderCreated: 'Cartella creata', renamed: 'Rinominato', duplicated: 'Duplicato', changeExtTitle: 'Cambiare estensione?',
    changeExtText: 'Da “.{from}” a “.{to}”: il file potrebbe aprirsi in un altro modo.', useNew: 'Usa la nuova',
    addedFav: 'Aggiunto ai preferiti|Aggiunti ai preferiti', removedFav: 'Tolto dai preferiti|Tolti dai preferiti',
    movedToTrash: 'Spostato nel cestino|{n} elementi spostati nel cestino', restored: 'Ripristinato|{n} elementi ripristinati', restoredTo: '“{name}” ripristinato in {where}',
    deleteForeverTitle: 'Eliminare definitivamente {n} elemento?|Eliminare definitivamente {n} elementi?', deleteForeverText: 'Non si potrà annullare.',
    deletedForever: 'Eliminato definitivamente', emptyTrashTitle2: 'Svuotare il cestino ({n} elemento)?|Svuotare il cestino ({n} elementi)?', trashEmptied: 'Cestino svuotato',
    trashNote: 'Gli elementi nel cestino occupano ancora spazio finché non li elimini.',
    moveTo: 'Sposta {n} elemento in…|Sposta {n} elementi in…', copyTo: 'Copia {n} elemento in…|Copia {n} elementi in…',
    moved: 'Spostato|{n} elementi spostati', copied: 'Copiato|{n} elementi copiati', cutN: 'Tagliato: incolla dove vuoi spostarlo|{n} elementi tagliati: incolla dove vuoi spostarli',
    copiedN: 'Copiato: incolla dove vuoi|{n} elementi copiati: incolla dove vuoi',
    importing: 'Importazione', importProgress: '{done} di {total}', imported: '{n} file importato|{n} file importati', renamedN: '{n} rinominato per evitare doppioni|{n} rinominati per evitare doppioni',
    failedN: '{n} non riuscito|{n} non riusciti', importStopped: 'importazione interrotta',
    storageFullTitle: 'Spazio esaurito', storageFullText: 'Il browser non concede altro spazio a questa app. Sono stati importati {done} file su {total}; quelli già importati sono integri. Libera spazio svuotando il cestino o eliminando file grandi.',
    dropHere: 'Rilascia per importare', archiveName: 'File', nothingToExport: 'Niente da esportare', makingZip: 'Creo lo ZIP',
    makingBackup: 'Preparo il backup', backupFileName: 'backup-file', backupDone: 'Backup pronto: conservalo fuori dal browser (File, iCloud, computer).',
    backupTitle: 'Backup', backupNagTitle: 'Fai una copia di sicurezza', backupNagNever: 'Il browser può cancellare i dati dei siti se lo spazio scarseggia. Esporta un backup ZIP ogni tanto.',
    backupNagOld: 'Ultimo backup {when}. Il browser può cancellare i dati dei siti se lo spazio scarseggia.', later: 'Più tardi',
    lastBackup: 'Ultimo backup {when}.', noBackupYet: 'Nessun backup ancora. Il backup è un file ZIP con tutti i file e i preferiti.',
    restoreBackup: 'Ripristina da backup', restoreTitle: 'Ripristinare il backup?', restoreText: '{n} file del {date} verranno aggiunti alla Home. I file esistenti non vengono toccati: i doppioni sono rinominati.',
    restoring: 'Ripristino', restoredN: '{n} file ripristinato|{n} file ripristinati', restoredOld: 'Backup versione precedente',
    extracting: 'Estrazione', extracted: '{n} file estratto|{n} file estratti', skippedN: '{n} saltato|{n} saltati',
    emptyHomeTitle: 'I tuoi file, offline', emptyHomeText: 'Importa documenti, foto, PDF, codice o musica. Restano in questo browser, sul tuo dispositivo.',
    emptyFolder: 'Cartella vuota', emptyFolderText: 'Importa file qui o crea una sottocartella.',
    emptyRecents: 'Niente di recente', emptyRecentsText: 'I file che apri compaiono qui.',
    emptyFavs: 'Nessun preferito', emptyFavsText: 'Tieni premuto un file o usa “…” e scegli “Aggiungi ai preferiti”.',
    emptyTrashTitle: 'Il cestino è vuoto', emptyTrashTitleText: 'Gli elementi eliminati restano qui finché non svuoti il cestino.',
    privacyShort: 'Nessun account, nessun server: i file non lasciano il dispositivo.',
    selectHint: 'Modalità selezione: tocca gli elementi per selezionarli.',
    name: 'Nome', kindLabel: 'Tipo', size: 'Dimensione', where: 'Posizione', modified: 'Modificato', added: 'Aggiunto',
    language: 'Lingua', theme: 'Tema', glass: 'Vetro', auto: 'Auto', light: 'Chiaro', dark: 'Scuro', glassFull: 'Pieno', glassLess: 'Ridotto',
    storage: 'Spazio', usageLine: '{size} · {n} file', usageDetail: '{size} in {n} file e {f} cartelle (cestino: {trash}).',
    quotaLine: 'Il browser concede ancora circa {avail} a questo sito (tutte le app del portfolio insieme usano {site}).',
    persistOn: 'Archiviazione persistente attiva: il browser non cancellerà i file da solo.', persistOff: 'Archiviazione non persistente: se lo spazio scarseggia il browser potrebbe cancellare i dati. Fai backup regolari.',
    persistAsk: 'Chiedi archiviazione persistente', persistDenied: 'Il browser ha rifiutato. Su iPhone aiuta aggiungere l’app alla schermata Home. Fai backup regolari.',
    legacyTitle: 'Dati della versione precedente', legacyText: '{n} file sono stati copiati dalla versione 0.1.0 (mancanti: {missing}). La vecchia copia è ancora conservata e occupa spazio.',
    legacyRemove: 'Rimuovi vecchia copia', legacyRemoveTitle: 'Rimuovere la vecchia copia?', legacyRemoveText: 'Controlla prima che i tuoi file siano tutti qui. Verranno rimossi solo i dati salvati dalla versione 0.1.0.',
    legacyRemoved: 'Vecchia copia rimossa',
    privacyTitle: 'Privacy e limiti', privacyText: 'Tutto resta in questo browser: nessun account, nessun server, nessun tracciamento. Una web app non può vedere i file del tuo iPhone o del computer: lavora solo su copie dei file che scegli tu con “Importa”. Per riportarli fuori usa Condividi, Scarica o il backup ZIP.',
    backToPortfolio: 'Torna al portfolio',
    migrating: 'Aggiorno i tuoi file', migratedTitle: 'File aggiornati', migratedText: '{n} file della versione precedente sono ora qui. La vecchia copia resta salvata finché non la rimuovi dalle Impostazioni.',
    migratedMissing: '{n} file non sono stati trovati nella vecchia memoria: {list}',
    'k.search': 'Cerca', 'k.move': 'Muovi tra gli elementi', 'k.open': 'Apri', 'k.up': 'Cartella superiore', 'k.selectAll': 'Seleziona tutto', 'k.range': 'Seleziona un intervallo',
    'k.clip': 'Copia, taglia, incolla', 'k.dup': 'Duplica', 'k.rename': 'Rinomina', 'k.delete': 'Sposta nel cestino', 'k.newFolder': 'Nuova cartella', 'k.import': 'Importa file',
    'k.save': 'Salva (editor)', 'k.prevNext': 'File precedente / successivo (anteprima)', 'k.close': 'Chiudi, annulla selezione', 'k.help': 'Questo aiuto',
    close: 'Chiudi', cancel: 'Annulla', ok: 'OK', undo: 'Annulla', redo: 'Ripeti', save: 'Salva', discard: 'Non salvare', edit: 'Modifica', tools: 'Strumenti',
    unsaved: 'modifiche non salvate', unsavedTitle: 'Modifiche non salvate', unsavedText: 'Salvare le modifiche a “{name}”?', saved: 'Salvato',
    editing: 'Modifica di {name}', preview: 'Anteprima', source: 'Sorgente', table: 'Tabella', wrap: 'A capo automatico', smaller: 'Testo più piccolo', larger: 'Testo più grande',
    copyText: 'Copia testo', textCopied: 'Testo copiato', htmlSandbox: 'Anteprima protetta: script, moduli e risorse esterne sono disattivati.',
    csvInfo: '{rows} righe · {cols} colonne · separatore “{sep}”', csvTruncated: 'mostrate le prime {n}', tooLargePreview: 'File molto grande: mostro solo il primo MB (limite {size}).',
    previous: 'Precedente', next: 'Successivo', zoomIn: 'Ingrandisci', zoomOut: 'Riduci', fit: 'Adatta', prevPage: 'Pagina precedente', nextPage: 'Pagina successiva',
    pageN: 'Pagina {n}', findInPdf: 'Cerca nel PDF', noMatches: 'Nessuna corrispondenza', previousMatch: 'Corrispondenza precedente', nextMatch: 'Corrispondenza successiva',
    loadingPdf: 'Apro il PDF…', resumedPage: 'Ripreso da pagina {n}',
    zipInfo: '{n} file · {size} non compressi', zipUnsupported: 'alcune voci non sono leggibili', zipCannot: 'non leggibile', andMore: 'e altri {n}', extractAll: 'Estrai tutto',
    noPreview: 'Anteprima non disponibile per questo tipo di file.', openAsText: 'Apri come testo',
    'err.generic': 'Qualcosa è andato storto', 'err.exists': 'Esiste già un elemento chiamato “{name}”', 'err.nameEmpty': 'Il nome non può essere vuoto',
    'err.nameLong': 'Il nome è troppo lungo', 'err.nameChars': 'Il nome non può contenere / o \\', 'err.missing': 'Elemento non trovato', 'err.into-self': 'Non puoi spostare una cartella dentro sé stessa',
    'err.no-parent': 'La cartella di destinazione non esiste più', 'err.no-content': 'Il contenuto di questo file non è più disponibile.', 'err.read': 'Impossibile leggere il file: forse è stato spostato o non è più disponibile.', 'err.noContentTitle': 'Contenuto mancante',
    'err.quota': 'Spazio esaurito: libera spazio e riprova', 'err.zip-too-large': 'Troppo grande per uno ZIP (limite 4 GB)', 'err.zip-invalid': 'Questo file ZIP non è leggibile',
    'err.zip-encrypted': 'ZIP protetto da password: non supportato', 'err.zip-deflate': 'Questo browser non sa decomprimere lo ZIP', 'err.zip-method': 'Metodo di compressione non supportato',
    'err.idb-blocked': 'Chiudi le altre schede di questa app e ricarica', 'err.no-idb': 'Questo browser non permette di salvare file', 'err.bad-backup': 'File di backup non valido', 'err.badBackup': 'File di backup non valido o danneggiato',
    'err.migrate-verify': 'Verifica della migrazione non riuscita', 'err.migration': 'Aggiornamento dei vecchi file non completato: riprovo al prossimo avvio. La vecchia copia è intatta.',
    'err.noStorageTitle': 'Archiviazione non disponibile', 'err.noStorage': 'Il browser non permette di salvare dati (forse navigazione privata). Prova in una finestra normale.',
    'err.cannotOpen': 'Questo file non si può mostrare.', 'err.clipboard': 'Appunti non disponibili', 'err.saveFailed': 'Salvataggio non riuscito', 'err.mediaFormat': 'Formato non supportato da questo browser.',
    'err.pdfEngine': 'Il lettore PDF non è disponibile.', 'err.pdfBroken': 'Il PDF sembra danneggiato.', 'err.pdfPassword': 'PDF protetto da password: non supportato.',
  },
  en: {
    appName: 'Files', home: 'Home', browse: 'Browse', recents: 'Recents', favourites: 'Favourites', trash: 'Trash',
    favFolders: 'Favourite folders', places: 'Places', sidebar: 'Sidebar', sections: 'Sections', path: 'Path',
    import: 'Import', settings: 'Settings', back: 'Back', new: 'New', add: 'Add', select: 'Select', done: 'Done',
    moreOptions: 'More options', search: 'Search', searchPh: 'Search names and contents', clearSearch: 'Cancel search', selActions: 'Selection actions',
    searchResults: 'Results', searching: 'Searching…', noResults: 'No results', noResultsHint: 'Try another word. Search looks at names and at the contents of text files.',
    nResults: '{n} result|{n} results', items: '{n} item|{n} items', nSelected: '{n} selected|{n} selected',
    sortBy: 'Sort by', 'sort.name': 'Name', 'sort.date': 'Date', 'sort.size': 'Size', 'sort.kind': 'Kind',
    ascending: 'Ascending order', descending: 'Descending order', grid: 'Grid', list: 'List', viewAs: 'View', viewGrid: 'View as grid', viewList: 'View as list',
    folder: 'Folder', favourite: 'favourite', deleted: 'Deleted',
    'kind.code': 'Code', 'kind.text': 'Text', 'kind.markdown': 'Markdown', 'kind.csv': 'CSV table', 'kind.image': 'Image', 'kind.pdf': 'PDF',
    'kind.audio': 'Audio', 'kind.video': 'Video', 'kind.archive': 'ZIP archive', 'kind.binarchive': 'Archive', 'kind.file': 'File',
    actionsFor: 'Actions for {name}', open: 'Open', showInFolder: 'Show in folder', share: 'Share', shareZip: 'Share as ZIP',
    download: 'Download', downloadZip: 'Download as ZIP', rename: 'Rename', moveEllipsis: 'Move…', copyEllipsis: 'Copy to…', duplicate: 'Duplicate',
    fav: 'Add to favourites', unfav: 'Remove from favourites', info: 'Get info', delete: 'Delete', restore: 'Restore',
    deleteForever: 'Delete permanently', move: 'Move', copy: 'Copy',
    importFiles: 'Import files', importFolder: 'Import folder', newFolder: 'New folder', newText: 'New text file', newNote: 'New Markdown note',
    pasteN: 'Paste {n} item|Paste {n} items', selectAll: 'Select all', exportFolderZip: 'Export folder as ZIP', emptyTrash: 'Empty trash',
    backupNow: 'Back up now', shortcuts: 'Keyboard shortcuts',
    folderName: 'Folder name', fileName: 'File name', untitledFolder: 'New folder', untitledText: 'Untitled', untitledNote: 'Note', create: 'Create',
    folderCreated: 'Folder created', renamed: 'Renamed', duplicated: 'Duplicated', changeExtTitle: 'Change extension?',
    changeExtText: 'From “.{from}” to “.{to}”: the file may open differently.', useNew: 'Use new',
    addedFav: 'Added to favourites|Added to favourites', removedFav: 'Removed from favourites|Removed from favourites',
    movedToTrash: 'Moved to trash|{n} items moved to trash', restored: 'Restored|{n} items restored', restoredTo: '“{name}” restored to {where}',
    deleteForeverTitle: 'Delete {n} item permanently?|Delete {n} items permanently?', deleteForeverText: 'This cannot be undone.',
    deletedForever: 'Deleted permanently', emptyTrashTitle2: 'Empty the trash ({n} item)?|Empty the trash ({n} items)?', trashEmptied: 'Trash emptied',
    trashNote: 'Items in the trash still use space until you delete them.',
    moveTo: 'Move {n} item to…|Move {n} items to…', copyTo: 'Copy {n} item to…|Copy {n} items to…',
    moved: 'Moved|{n} items moved', copied: 'Copied|{n} items copied', cutN: 'Cut: paste where you want to move it|{n} items cut: paste where you want to move them',
    copiedN: 'Copied: paste anywhere|{n} items copied: paste anywhere',
    importing: 'Importing', importProgress: '{done} of {total}', imported: '{n} file imported|{n} files imported', renamedN: '{n} renamed to avoid duplicates|{n} renamed to avoid duplicates',
    failedN: '{n} failed|{n} failed', importStopped: 'import stopped',
    storageFullTitle: 'Storage full', storageFullText: 'The browser will not give this app more space. {done} of {total} files were imported; those are complete. Free space by emptying the trash or deleting large files.',
    dropHere: 'Drop to import', archiveName: 'Files', nothingToExport: 'Nothing to export', makingZip: 'Making the ZIP',
    makingBackup: 'Preparing backup', backupFileName: 'files-backup', backupDone: 'Backup ready: keep it outside the browser (Files, iCloud, a computer).',
    backupTitle: 'Backup', backupNagTitle: 'Make a safety copy', backupNagNever: 'Browsers may clear site data when space runs low. Export a ZIP backup now and then.',
    backupNagOld: 'Last backup {when}. Browsers may clear site data when space runs low.', later: 'Later',
    lastBackup: 'Last backup {when}.', noBackupYet: 'No backup yet. A backup is one ZIP file with all files and favourites.',
    restoreBackup: 'Restore from backup', restoreTitle: 'Restore this backup?', restoreText: '{n} files from {date} will be added to Home. Existing files are not touched: duplicates are renamed.',
    restoring: 'Restoring', restoredN: '{n} file restored|{n} files restored', restoredOld: 'Previous version backup',
    extracting: 'Extracting', extracted: '{n} file extracted|{n} files extracted', skippedN: '{n} skipped|{n} skipped',
    emptyHomeTitle: 'Your files, offline', emptyHomeText: 'Import documents, photos, PDFs, code or music. They stay in this browser, on your device.',
    emptyFolder: 'Empty folder', emptyFolderText: 'Import files here or create a subfolder.',
    emptyRecents: 'Nothing recent', emptyRecentsText: 'Files you open show up here.',
    emptyFavs: 'No favourites', emptyFavsText: 'Long-press a file or use “…” and choose “Add to favourites”.',
    emptyTrashTitle: 'Trash is empty', emptyTrashTitleText: 'Deleted items stay here until you empty the trash.',
    privacyShort: 'No account, no server: files never leave your device.',
    selectHint: 'Selection mode: tap items to select them.',
    name: 'Name', kindLabel: 'Kind', size: 'Size', where: 'Where', modified: 'Modified', added: 'Added',
    language: 'Language', theme: 'Theme', glass: 'Glass', auto: 'Auto', light: 'Light', dark: 'Dark', glassFull: 'Full', glassLess: 'Less',
    storage: 'Storage', usageLine: '{size} · {n} files', usageDetail: '{size} in {n} files and {f} folders (trash: {trash}).',
    quotaLine: 'The browser still allows about {avail} for this site (all portfolio apps together use {site}).',
    persistOn: 'Persistent storage is on: the browser will not clear these files on its own.', persistOff: 'Storage is not persistent: if space runs low the browser may clear data. Back up regularly.',
    persistAsk: 'Ask for persistent storage', persistDenied: 'The browser declined. On iPhone, adding the app to the Home Screen helps. Back up regularly.',
    legacyTitle: 'Data from the previous version', legacyText: '{n} files were copied from version 0.1.0 (missing: {missing}). The old copy is still kept and uses space.',
    legacyRemove: 'Remove old copy', legacyRemoveTitle: 'Remove the old copy?', legacyRemoveText: 'First check that all your files are here. Only data saved by version 0.1.0 is removed.',
    legacyRemoved: 'Old copy removed',
    privacyTitle: 'Privacy and limits', privacyText: 'Everything stays in this browser: no account, no server, no tracking. A web app cannot see the files on your iPhone or computer: it works only on copies of files you choose with “Import”. To take them back out use Share, Download or the ZIP backup.',
    backToPortfolio: 'Back to portfolio',
    migrating: 'Updating your files', migratedTitle: 'Files updated', migratedText: '{n} files from the previous version are now here. The old copy stays saved until you remove it in Settings.',
    migratedMissing: '{n} files were not found in the old storage: {list}',
    'k.search': 'Search', 'k.move': 'Move between items', 'k.open': 'Open', 'k.up': 'Enclosing folder', 'k.selectAll': 'Select all', 'k.range': 'Select a range',
    'k.clip': 'Copy, cut, paste', 'k.dup': 'Duplicate', 'k.rename': 'Rename', 'k.delete': 'Move to trash', 'k.newFolder': 'New folder', 'k.import': 'Import files',
    'k.save': 'Save (editor)', 'k.prevNext': 'Previous / next file (preview)', 'k.close': 'Close, clear selection', 'k.help': 'This help',
    close: 'Close', cancel: 'Cancel', ok: 'OK', undo: 'Undo', redo: 'Redo', save: 'Save', discard: 'Don’t save', edit: 'Edit', tools: 'Tools',
    unsaved: 'unsaved changes', unsavedTitle: 'Unsaved changes', unsavedText: 'Save your changes to “{name}”?', saved: 'Saved',
    editing: 'Editing {name}', preview: 'Preview', source: 'Source', table: 'Table', wrap: 'Wrap lines', smaller: 'Smaller text', larger: 'Larger text',
    copyText: 'Copy text', textCopied: 'Text copied', htmlSandbox: 'Safe preview: scripts, forms and external resources are disabled.',
    csvInfo: '{rows} rows · {cols} columns · separator “{sep}”', csvTruncated: 'showing the first {n}', tooLargePreview: 'Very large file: showing the first MB only (limit {size}).',
    previous: 'Previous', next: 'Next', zoomIn: 'Zoom in', zoomOut: 'Zoom out', fit: 'Fit', prevPage: 'Previous page', nextPage: 'Next page',
    pageN: 'Page {n}', findInPdf: 'Find in PDF', noMatches: 'No matches', previousMatch: 'Previous match', nextMatch: 'Next match',
    loadingPdf: 'Opening the PDF…', resumedPage: 'Resumed at page {n}',
    zipInfo: '{n} files · {size} uncompressed', zipUnsupported: 'some entries cannot be read', zipCannot: 'cannot be read', andMore: 'and {n} more', extractAll: 'Extract all',
    noPreview: 'No preview for this kind of file.', openAsText: 'Open as text',
    'err.generic': 'Something went wrong', 'err.exists': 'An item named “{name}” already exists', 'err.nameEmpty': 'The name cannot be empty',
    'err.nameLong': 'The name is too long', 'err.nameChars': 'The name cannot contain / or \\', 'err.missing': 'Item not found', 'err.into-self': 'A folder cannot be moved into itself',
    'err.no-parent': 'The destination folder no longer exists', 'err.no-content': 'The contents of this file are no longer available.', 'err.read': 'The file could not be read: it may have moved or is no longer available.', 'err.noContentTitle': 'Contents missing',
    'err.quota': 'Storage full: free some space and try again', 'err.zip-too-large': 'Too large for a ZIP (4 GB limit)', 'err.zip-invalid': 'This ZIP file cannot be read',
    'err.zip-encrypted': 'Password-protected ZIP: not supported', 'err.zip-deflate': 'This browser cannot decompress the ZIP', 'err.zip-method': 'Unsupported compression method',
    'err.idb-blocked': 'Close other tabs of this app and reload', 'err.no-idb': 'This browser does not allow saving files', 'err.bad-backup': 'Not a valid backup file', 'err.badBackup': 'Backup file invalid or damaged',
    'err.migrate-verify': 'Migration check failed', 'err.migration': 'Updating the old files did not finish: I will retry at the next start. The old copy is intact.',
    'err.noStorageTitle': 'Storage unavailable', 'err.noStorage': 'The browser does not allow saving data (private browsing?). Try a normal window.',
    'err.cannotOpen': 'This file cannot be shown.', 'err.clipboard': 'Clipboard unavailable', 'err.saveFailed': 'Saving failed', 'err.mediaFormat': 'This browser does not support the format.',
    'err.pdfEngine': 'The PDF reader is not available.', 'err.pdfBroken': 'The PDF seems damaged.', 'err.pdfPassword': 'Password-protected PDF: not supported.',
  },
};

let lang = 'it';

export function setLang(pref) {
  let l = pref && pref !== 'auto' ? pref : null;
  if (!l) { try { l = localStorage.getItem('site_lang'); } catch { l = null; } }
  if (l !== 'it' && l !== 'en') l = /^it\b/i.test(navigator.language || '') ? 'it' : 'en';
  lang = l;
  document.documentElement.lang = lang;
}
export function getLang() { return lang; }

export function t(key, vars) {
  let s = STRINGS[lang][key] ?? STRINGS.en[key];
  if (s == null) return key;
  if (s.includes('|')) { const [one, other] = s.split('|'); s = vars && vars.n === 1 ? one : other; }
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? (typeof vars[k] === 'number' ? vars[k].toLocaleString(lang) : vars[k]) : m));
  return s;
}

export function applyStatic(root = document) {
  for (const n of root.querySelectorAll('[data-i18n]')) n.textContent = t(n.dataset.i18n);
  for (const n of root.querySelectorAll('[data-i18n-aria]')) n.setAttribute('aria-label', t(n.dataset.i18nAria));
  for (const n of root.querySelectorAll('[data-i18n-ph]')) n.setAttribute('placeholder', t(n.dataset.i18nPh));
}

export function relTime(ms) {
  const diff = (ms - Date.now()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  const abs = Math.abs(diff);
  if (abs < 60) return rtf.format(Math.round(diff), 'second');
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), 'day');
  if (abs < 86400 * 365) return rtf.format(Math.round(diff / (86400 * 30)), 'month');
  return rtf.format(Math.round(diff / (86400 * 365)), 'year');
}
