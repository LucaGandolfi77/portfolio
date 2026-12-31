/* Python Lab — UI, local memory and Pyodide worker client. */
(function () {
  'use strict';

  var Core = window.PyLabCore;
  var Memory = window.PyLabMemory;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ------------------------------------------------------------------ i18n */

  var I18N = {
    en: {
      skip: 'Skip to content',
      pageTitle: 'Python Lab — Python in the browser with memory',
      h1Text: 'Write Python, keep what you learn.',
      packages: 'Packages',
      memory: 'Memory',
      restore: 'Restore',
      skipRestore: 'Skip',
      mobileTabsLabel: 'Editor and console',
      editorTab: 'Editor',
      consoleTab: 'Console',
      memoryTitle: 'Memory space',
      memorySub: 'Local, private, persistent',
      close: 'Close',
      memoryTabsLabel: 'Memory sections',
      tabFiles: 'Files',
      tabSnippets: 'Memories',
      tabHistory: 'History',
      newFile: 'New file',
      upload: 'Upload',
      filesEmpty: 'No files yet. Create one or upload a text file.',
      memoryUsageLabel: 'Memory used',
      export: 'Export',
      import: 'Import',
      clearAll: 'Clear',
      saveSnippet: 'Save as memory',
      searchSnippets: 'Search memories…',
      snippetsEmpty: 'No memories yet. Save a snippet from the editor.',
      searchHistory: 'Search history…',
      historyEmpty: 'History is empty. Run some code and it will show up here.',
      saved: 'Saved',
      download: 'Download',
      rename: 'Rename',
      delete: 'Delete',
      runShortcut: 'Run (Ctrl/Cmd+Enter)',
      run: 'Run',
      stopTitle: 'Stop execution',
      stop: 'Stop',
      editorLabel: 'Code editor',
      editorPlaceholder: '# Write your Python code here…',
      binaryTitle: 'Binary file',
      binaryText: "This file isn't text and can't be edited here. You can download it or use it from Python.",
      emptyEditorTitle: 'No file open',
      emptyEditorText: 'Create a file in Memory to start writing.',
      editorHint: 'Tab indents · Ctrl/Cmd+Enter runs · Ctrl/Cmd+S saves',
      consoleTitle: 'Console',
      consoleSub: 'Python REPL · live output',
      copyConsole: 'Copy output',
      clearConsole: 'Clear console',
      consoleInput: 'Python command',
      consolePlaceholder: 'Write Python, pip install …, help…',
      packagesTitle: 'Packages',
      packagesSub: 'Installed in the runtime and remembered for next time.',
      installPackage: 'Install a package',
      install: 'Install',
      packagesHint: 'Pure Python wheels from PyPI and Pyodide prebuilt binaries work. You can also use pip from the console.',
      installedTitle: 'Installed',
      copyFreeze: 'Copy freeze',
      savedTitle: 'Remembered',
      restoreAll: 'Restore all',
      savedEmpty: 'No saved packages. Install something and we will remember it.',
      cancel: 'Cancel',
      create: 'Create',
      save: 'Save',
      confirm: 'Confirm',
      savingState: 'Saving…',
      dirtyState: 'Unsaved changes',
      errorState: 'Not saved',
      bootingDownloading: 'Downloading Python…',
      bootingMicropip: 'Loading micropip…',
      bootingWorkspace: 'Preparing workspace…',
      booting: 'Starting Python…',
      statusWorking: 'Running…',
      statusError: 'Runtime unavailable',
      statusReady: 'Python {py} · {n} packages',
      welcome: 'Python {py} on WebAssembly (Pyodide {runtime}) — ready in {secs}s',
      welcomeRestart: 'Runtime restarted — Python {py} ready in {secs}s',
      tipEditor: 'Write in the editor and press Ctrl/Cmd+Enter. Files stay in Memory.',
      tipConsole: 'In the console: pip install numpy, help, clear. ↑↓ for history.',
      tipMemory: 'Memory: files, memories and history stay on this device, even offline.',
      bootError: 'Could not start the Python runtime.',
      retry: 'Retry',
      runtimeNotReady: 'Python is still starting. Try again in a moment.',
      stopped: 'Execution stopped.',
      restarting: 'Restarting the runtime…',
      blockCancelled: '(block cancelled)',
      runError: 'Execution error:',
      pipUsage: 'Usage: pip install <package> | uninstall <package> | list | freeze | show <package> | restore',
      pipHelpTitle: 'pip (micropip) quick reference:',
      pipNoSpecs: 'Usage: pip install <package> [package2==version ...] [-q]',
      pipCollecting: 'Collecting {spec}',
      pipSuccess: 'Successfully installed {list}',
      pipMatplotlib: 'matplotlib ready — figures will render inline.',
      pipNoMatching: 'ERROR: No matching distribution found for {names}. Only pure-Python wheels from PyPI and Pyodide pre-built binaries are supported.',
      pipError: 'ERROR: {message}',
      pipUninstallUsage: 'Usage: pip uninstall <package> [-y]',
      pipUninstallSuccess: 'Successfully uninstalled {names}',
      pipUninstallWarn: "WARNING: Skipping '{name}' (not installed, or cannot be removed in this sandbox).",
      pipListHeader: 'Package              Version',
      pipListRule: '-------------------- -------',
      pipListCount: '({n} packages)',
      pipUnknown: "Unknown pip command '{cmd}'. Try: install | uninstall | list | freeze | show | restore",
      pipNotFound: 'WARNING: Package(s) not found: {name}',
      pipRestoreUsage: 'Nothing to restore. Use: pip install <pkg>',
      nothingRestore: 'Nothing to restore — no saved packages.',
      restoring: 'Restoring {n} package(s)…',
      restoreBanner: '{count} saved package(s) are not installed yet: {list}',
      restoreBannerConsole: 'Found {count} previously installed package(s): {list}',
      restoreHint: "Type 'restore' to reinstall them now, or 'skip' to continue without.",
      restoreSkipped: "OK — skipped. Your saved package list is kept; run 'restore' anytime.",
      restoreDone: 'Packages restored.',
      restoreFailed: 'Some packages could not be restored.',
      opencodeTitle: 'OpenCode — open-source AI coding agent for the terminal.',
      opencodeNative: "It's a native binary, so it can't run in this WASM sandbox.",
      opencodeFastest: 'Fastest local install ({platform}):',
      opencodeMore: 'More install options: ',
      opencodeInstalls: 'OpenCode installs on your real machine — not inside this WebAssembly sandbox.',
      opencodeDetected: 'Detected platform: {platform}',
      opencodeValid: "✓ That's a valid OpenCode install command — ready to copy, plus alternatives:",
      opencodeValidAlt: '✓ Valid OpenCode install method. Recommended for {platform}:',
      opencodeArch: 'Arch Linux stable repo also has it: sudo pacman -S opencode',
      opencodeWsl: 'Tip: WSL gives the best experience — ',
      opencodeDocs: 'Full install docs: ',
      platformMacos: 'macOS',
      platformLinux: 'Linux',
      platformWindows: 'Windows',
      platformUnknown: 'this device',
      copied: 'Copied',
      copyFailed: 'Copy failed',
      helpTitle: 'Python Lab — quick reference:',
      helpLine1: '  pip install numpy pandas requests==2.31.0   install packages',
      helpLine2: '  pip uninstall numpy | pip list | pip freeze | pip show X',
      helpLine3: '  %pip install X            Jupyter-style alias',
      helpLine4: '  help | clear             this help, wipe the console',
      helpLine5: '  python -V                interpreter version',
      helpLine6: "  restore | skip           answer the package-restore prompt",
      helpTip1: '  • print() streams live; multi-line blocks run when complete (Esc cancels)',
      helpTip2: '  • matplotlib figures render inline automatically',
      helpTip3: '  • top-level await works: await micropip.install("rich")',
      helpTip4: '  • Stop restarts the runtime: save what matters in files or memories',
      helpTip5: '  • install opencode      native CLI install commands (copy-paste)',
      newFileTitle: 'New file',
      newFileName: 'File name',
      newFilePlaceholder: 'e.g. analysis.py',
      renameTitle: 'Rename file',
      renameLabel: 'New name',
      newFileTemplate: '# New file\n',
      snippetDialogTitle: 'Save as memory',
      snippetTitleLabel: 'Title',
      snippetTitlePlaceholder: 'e.g. Read a CSV',
      snippetNoteLabel: 'Note (optional)',
      snippetNotePlaceholder: 'What is it for?',
      defaultSnippetTitle: 'Untitled memory',
      unsavedSnippetTitle: 'From history',
      snippetLabel: 'Memory',
      snippetMeta: 'Memory · {time}',
      fileMeta: '{lines} · {size} · {time}',
      binaryMeta: 'Binary file · {size} · {time}',
      lineCount: '{n} lines',
      noFileTitle: 'No file',
      noFileMeta: '—',
      snippetRunLabel: 'Memory: {title}',
      historyRunLabel: 'History',
      open: 'Open',
      execute: 'Run',
      duplicate: 'Duplicate',
      saveToMemory: 'Save',
      copySuffix: '(copy)',
      deleteFileTitle: 'Delete file?',
      deleteFileMessage: 'Delete "{name}" from Memory? This cannot be undone.',
      deleteSnippetTitle: 'Delete memory?',
      deleteSnippetMessage: 'Delete "{title}"?',
      overwriteFileTitle: 'Replace file?',
      overwriteFileMessage: 'A file named "{name}" already exists. Replace it?',
      clearMemoryTitle: 'Clear all memory?',
      clearMemoryMessage: 'This removes files, memories, history and saved packages from this device. Continue?',
      clearMemoryConfirm: 'Clear everything',
      clearHistoryTitle: 'Clear history?',
      clearHistoryMessage: 'Remove every command from history?',
      clearHistoryConfirm: 'Clear history',
      importConfirmTitle: 'Import memory?',
      importConfirmMessage: 'Importing replaces the current files, memories, history and saved packages. Continue?',
      importConfirm: 'Import',
      exported: 'Memory exported',
      imported: 'Memory imported',
      importInvalid: 'Invalid or unsupported memory file',
      importErrors: 'Invalid memory file ({errors})',
      memoryCleared: 'Memory cleared',
      fileCreated: 'File created',
      fileDeleted: 'File deleted',
      fileRenamed: 'File renamed',
      fileUploaded: 'File uploaded',
      fileExists: 'A file with this name already exists',
      invalidName: 'Invalid file name',
      fileTooLarge: 'File is too large for Memory',
      memoryFull: 'Memory is full: changes are not saved',
      skippedFiles: 'Not saved (file too large): {list}',
      snippetSaved: 'Memory saved',
      snippetDeleted: 'Memory deleted',
      packageRemoved: 'Package forgotten',
      noCode: 'Nothing to run yet',
      runtimeBusy: 'Python is already running',
      memoryUnavailable: 'Memory storage is unavailable in this browser',
      plotAlt: 'matplotlib figure',
      saveSnippetNeedsCode: 'Open a text file or a memory first',
      historyEmptyFiltered: 'No commands match your search.',
      snippetsEmptyFiltered: 'No memories match your search.',
      defaultMain: '# Welcome to Python Lab\n# Write here and press Ctrl/Cmd+Enter to run.\n# Files in this folder stay on your device.\n\nname = "Python Lab"\nprint(f"Hello from {name}!")\n'
    },
    it: {
      skip: 'Vai al contenuto',
      pageTitle: 'Python Lab — Python nel browser con memoria',
      h1Text: 'Scrivi Python, salva ciò che impari.',
      packages: 'Pacchetti',
      memory: 'Memoria',
      restore: 'Ripristina',
      skipRestore: 'Salta',
      mobileTabsLabel: 'Editor e console',
      editorTab: 'Editor',
      consoleTab: 'Console',
      memoryTitle: 'Spazio di memoria',
      memorySub: 'Locale, privato, persistente',
      close: 'Chiudi',
      memoryTabsLabel: 'Sezioni della memoria',
      tabFiles: 'File',
      tabSnippets: 'Ricordi',
      tabHistory: 'Cronologia',
      newFile: 'Nuovo file',
      upload: 'Carica',
      filesEmpty: 'Nessun file. Creane uno o carica un file di testo.',
      memoryUsageLabel: 'Memoria usata',
      export: 'Esporta',
      import: 'Importa',
      clearAll: 'Svuota',
      saveSnippet: 'Salva come ricordo',
      searchSnippets: 'Cerca un ricordo…',
      snippetsEmpty: "Nessun ricordo ancora. Salva un frammento dall'editor.",
      searchHistory: 'Cerca nella cronologia…',
      historyEmpty: 'La cronologia è vuota. Esegui del codice e lo troverai qui.',
      saved: 'Salvato',
      download: 'Scarica',
      rename: 'Rinomina',
      delete: 'Elimina',
      runShortcut: 'Esegui (Ctrl/Cmd+Invio)',
      run: 'Esegui',
      stopTitle: 'Interrompi esecuzione',
      stop: 'Interrompi',
      editorLabel: 'Editor del codice',
      editorPlaceholder: '# Scrivi qui il tuo codice Python…',
      binaryTitle: 'File binario',
      binaryText: "Questo file non è testo e non può essere modificato nell'editor. Puoi scaricarlo o usarlo da Python.",
      emptyEditorTitle: 'Nessun file aperto',
      emptyEditorText: 'Crea un file nella memoria per iniziare a scrivere.',
      editorHint: 'Tab indenta · Ctrl/Cmd+Invio esegue · Ctrl/Cmd+S salva',
      consoleTitle: 'Console',
      consoleSub: 'REPL Python · output live',
      copyConsole: 'Copia output',
      clearConsole: 'Pulisci console',
      consoleInput: 'Comando Python',
      consolePlaceholder: 'Scrivi Python, pip install …, help…',
      packagesTitle: 'Pacchetti',
      packagesSub: 'Installati nel runtime e ricordati per il prossimo avvio.',
      installPackage: 'Installa un pacchetto',
      install: 'Installa',
      packagesHint: 'Funzionano i wheel puri di PyPI e i binari precompilati di Pyodide. Puoi usare anche pip dalla console.',
      installedTitle: 'Installati',
      copyFreeze: 'Copia freeze',
      savedTitle: 'Ricordati',
      restoreAll: 'Ripristina',
      savedEmpty: 'Nessun pacchetto salvato. Installa qualcosa e lo ricorderemo.',
      cancel: 'Annulla',
      create: 'Crea',
      save: 'Salva',
      confirm: 'Conferma',
      savingState: 'Salvataggio…',
      dirtyState: 'Modifiche non salvate',
      errorState: 'Non salvato',
      bootingDownloading: 'Scarico Python…',
      bootingMicropip: 'Carico micropip…',
      bootingWorkspace: 'Preparo il workspace…',
      booting: 'Avvio Python…',
      statusWorking: 'Esecuzione…',
      statusError: 'Runtime non disponibile',
      statusReady: 'Python {py} · {n} pacchetti',
      welcome: 'Python {py} su WebAssembly (Pyodide {runtime}) — pronto in {secs}s',
      welcomeRestart: 'Runtime riavviato — Python {py} pronto in {secs}s',
      tipEditor: "Scrivi nell'editor e premi Ctrl/Cmd+Invio. I file restano nella Memoria.",
      tipConsole: 'In console: pip install numpy, help, clear. ↑↓ per la cronologia.',
      tipMemory: 'Memoria: file, ricordi e cronologia restano sul dispositivo, anche offline.',
      bootError: 'Non è stato possibile avviare il runtime Python.',
      retry: 'Riprova',
      runtimeNotReady: 'Python si sta ancora avviando. Riprova tra un momento.',
      stopped: 'Esecuzione interrotta.',
      restarting: 'Riavvio del runtime…',
      blockCancelled: '(blocco annullato)',
      runError: 'Errore di esecuzione:',
      pipUsage: 'Uso: pip install <pacchetto> | uninstall <pacchetto> | list | freeze | show <pacchetto> | restore',
      pipHelpTitle: 'pip (micropip) — riferimento rapido:',
      pipNoSpecs: 'Uso: pip install <pacchetto> [pacchetto2==versione ...] [-q]',
      pipCollecting: 'Collecting {spec}',
      pipSuccess: 'Installati con successo: {list}',
      pipMatplotlib: 'matplotlib pronto — i grafici verranno mostrati inline.',
      pipNoMatching: 'ERRORE: nessuna distribuzione trovata per {names}. Sono supportati solo wheel puri di PyPI e binari precompilati di Pyodide.',
      pipError: 'ERRORE: {message}',
      pipUninstallUsage: 'Uso: pip uninstall <pacchetto> [-y]',
      pipUninstallSuccess: 'Disinstallati con successo: {names}',
      pipUninstallWarn: "ATTENZIONE: '{name}' saltato (non installato o non rimovibile in questa sandbox).",
      pipListHeader: 'Pacchetto            Versione',
      pipListRule: '-------------------- -------',
      pipListCount: '({n} pacchetti)',
      pipUnknown: "Comando pip sconosciuto: '{cmd}'. Prova: install | uninstall | list | freeze | show | restore",
      pipNotFound: 'ATTENZIONE: pacchetto non trovato: {name}',
      pipRestoreUsage: 'Niente da ripristinare. Usa: pip install <pacchetto>',
      nothingRestore: 'Niente da ripristinare — nessun pacchetto salvato.',
      restoring: 'Ripristino di {n} pacchetto/i…',
      restoreBanner: '{count} pacchetto/i salvato/i non è/sono ancora installato/i: {list}',
      restoreBannerConsole: 'Trovati {count} pacchetti installati in precedenza: {list}',
      restoreHint: "Scrivi 'restore' per reinstallarli ora, oppure 'skip' per continuare senza.",
      restoreSkipped: "OK — saltato. L'elenco dei pacchetti salvati resta; scrivi 'restore' quando vuoi.",
      restoreDone: 'Pacchetti ripristinati.',
      restoreFailed: 'Alcuni pacchetti non sono stati ripristinati.',
      opencodeTitle: 'OpenCode — agente di coding AI open source per il terminale.',
      opencodeNative: 'È un binario nativo, quindi non può girare in questa sandbox WebAssembly.',
      opencodeFastest: 'Installazione locale più veloce ({platform}):',
      opencodeMore: 'Altre opzioni di installazione: ',
      opencodeInstalls: 'OpenCode si installa sulla macchina vera — non dentro questa sandbox WebAssembly.',
      opencodeDetected: 'Piattaforma rilevata: {platform}',
      opencodeValid: '✓ Comando di installazione OpenCode valido — pronto da copiare, con alternative:',
      opencodeValidAlt: '✓ Metodo di installazione OpenCode valido. Consigliato per {platform}:',
      opencodeArch: 'Il repository stabile di Arch Linux lo ha: sudo pacman -S opencode',
      opencodeWsl: 'Consiglio: WSL offre la migliore esperienza — ',
      opencodeDocs: 'Documentazione completa: ',
      platformMacos: 'macOS',
      platformLinux: 'Linux',
      platformWindows: 'Windows',
      platformUnknown: 'questo dispositivo',
      copied: 'Copiato',
      copyFailed: 'Copia non riuscita',
      helpTitle: 'Python Lab — riferimento rapido:',
      helpLine1: '  pip install numpy pandas requests==2.31.0   installa pacchetti',
      helpLine2: '  pip uninstall numpy | pip list | pip freeze | pip show X',
      helpLine3: '  %pip install X            alias in stile Jupyter',
      helpLine4: '  help | clear             questo aiuto, pulisci la console',
      helpLine5: '  python -V                versione interprete',
      helpLine6: '  restore | skip           rispondi al ripristino pacchetti',
      helpTip1: '  • print() va in streaming; i blocchi multi-riga partono quando sono completi (Esc annulla)',
      helpTip2: '  • i grafici matplotlib vengono mostrati inline automaticamente',
      helpTip3: '  • top-level await funziona: await micropip.install("rich")',
      helpTip4: '  • Interrompi riavvia il runtime: salva ciò che conta in file o ricordi',
      helpTip5: '  • install opencode      comandi di installazione nativi (copia-incolla)',
      newFileTitle: 'Nuovo file',
      newFileName: 'Nome del file',
      newFilePlaceholder: 'es. analisi.py',
      renameTitle: 'Rinomina file',
      renameLabel: 'Nuovo nome',
      newFileTemplate: '# Nuovo file\n',
      snippetDialogTitle: 'Salva come ricordo',
      snippetTitleLabel: 'Titolo',
      snippetTitlePlaceholder: 'es. Leggere un CSV',
      snippetNoteLabel: 'Nota (facoltativa)',
      snippetNotePlaceholder: 'A cosa serve?',
      defaultSnippetTitle: 'Ricordo senza titolo',
      unsavedSnippetTitle: 'Dalla cronologia',
      snippetLabel: 'Ricordo',
      snippetMeta: 'Ricordo · {time}',
      fileMeta: '{lines} · {size} · {time}',
      binaryMeta: 'File binario · {size} · {time}',
      lineCount: '{n} righe',
      noFileTitle: 'Nessun file',
      noFileMeta: '—',
      snippetRunLabel: 'Ricordo: {title}',
      historyRunLabel: 'Cronologia',
      open: 'Apri',
      execute: 'Esegui',
      duplicate: 'Duplica',
      saveToMemory: 'Salva',
      copySuffix: '(copia)',
      deleteFileTitle: 'Eliminare il file?',
      deleteFileMessage: 'Eliminare "{name}" dalla Memoria? Non si può annullare.',
      deleteSnippetTitle: 'Eliminare il ricordo?',
      deleteSnippetMessage: 'Eliminare "{title}"?',
      overwriteFileTitle: 'Sostituire il file?',
      overwriteFileMessage: 'Esiste già un file chiamato "{name}". Sostituirlo?',
      clearMemoryTitle: 'Svuotare tutta la memoria?',
      clearMemoryMessage: 'Questo rimuove file, ricordi, cronologia e pacchetti salvati da questo dispositivo. Continuare?',
      clearMemoryConfirm: 'Svuota tutto',
      clearHistoryTitle: 'Svuotare la cronologia?',
      clearHistoryMessage: 'Rimuovere tutti i comandi dalla cronologia?',
      clearHistoryConfirm: 'Svuota cronologia',
      importConfirmTitle: 'Importare la memoria?',
      importConfirmMessage: 'Importando sostituirai file, ricordi, cronologia e pacchetti salvati attuali. Continuare?',
      importConfirm: 'Importa',
      exported: 'Memoria esportata',
      imported: 'Memoria importata',
      importInvalid: 'File di memoria non valido o non supportato',
      importErrors: 'File di memoria non valido ({errors})',
      memoryCleared: 'Memoria svuotata',
      fileCreated: 'File creato',
      fileDeleted: 'File eliminato',
      fileRenamed: 'File rinominato',
      fileUploaded: 'File caricato',
      fileExists: 'Esiste già un file con questo nome',
      invalidName: 'Nome del file non valido',
      fileTooLarge: 'Il file è troppo grande per la Memoria',
      memoryFull: 'Memoria piena: le modifiche non vengono salvate',
      skippedFiles: 'Non salvati (troppo grandi): {list}',
      snippetSaved: 'Ricordo salvato',
      snippetDeleted: 'Ricordo eliminato',
      packageRemoved: 'Pacchetto dimenticato',
      noCode: 'Non c’è ancora niente da eseguire',
      runtimeBusy: 'Python è già in esecuzione',
      memoryUnavailable: 'La memoria non è disponibile in questo browser',
      plotAlt: 'grafico matplotlib',
      saveSnippetNeedsCode: 'Apri prima un file di testo o un ricordo',
      historyEmptyFiltered: 'Nessun comando corrisponde alla ricerca.',
      snippetsEmptyFiltered: 'Nessun ricordo corrisponde alla ricerca.',
      defaultMain: '# Benvenuto in Python Lab\n# Scrivi qui e premi Ctrl/Cmd+Invio per eseguire.\n# I file in questa cartella restano sul tuo dispositivo.\n\nnome = "Python Lab"\nprint(f"Ciao da {nome}!")\n'
    }
  };

  function t(key, vars) {
    var dict = I18N[state.lang] || I18N.en;
    var str = Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : (I18N.en[key] || key);
    if (vars) {
      Object.keys(vars).forEach(function (k) {
        str = str.replace(new RegExp('\\{' + k + '\\}', 'g'), String(vars[k]));
      });
    }
    return str;
  }

  /* ----------------------------------------------------------------- state */

  var state = {
    lang: 'en',
    memoryOk: false,
    files: [],
    snippets: [],
    history: [],
    packages: [],
    settings: Object.assign({}, Memory.DEFAULT_SETTINGS),
    selectedFile: null,
    editorMode: 'file',
    activeSnippetId: null,
    editorDirty: false,
    editorTimer: null,
    activeMemoryTab: 'files',
    memoryOpen: false,
    mobileView: 'editor',
    buffer: [],
    histIdx: -1,
    runtime: {
      phase: 'booting',
      phaseDetail: 'downloading',
      busy: false,
      pyVersion: '',
      pyodideVersion: Core.PYODIDE_VERSION,
      installed: [],
      error: null
    },
    restorePending: false,
    bootToken: 0
  };

  var store = null;
  var runtime = null;
  var els = {};
  var inputDialogResolve = null;
  var toastTimer = null;
  var lastFocused = null;

  /* ------------------------------------------------------------------- dom */

  function cacheEls() {
    [
      'runtime-status', 'runtime-dot', 'runtime-text', 'py-version-label',
      'btn-packages', 'btn-memory', 'memory-badge', 'restore-banner', 'restore-text', 'btn-restore', 'btn-skip-restore',
      'drawer-backdrop', 'memory-panel', 'btn-close-memory', 'tab-files', 'tab-snippets', 'tab-history',
      'files-count', 'snippets-count', 'history-count', 'memory-files', 'memory-snippets', 'memory-history',
      'btn-new-file', 'btn-upload', 'file-upload', 'file-list', 'files-empty', 'memory-usage', 'memory-usage-fill',
      'btn-export', 'btn-import', 'memory-import-input', 'btn-clear-memory', 'btn-save-snippet', 'snippet-search',
      'snippet-list', 'snippets-empty', 'history-search', 'history-list', 'btn-clear-history', 'history-empty',
      'btn-download-file', 'btn-rename-file', 'btn-delete-file', 'btn-run', 'btn-stop', 'file-name-label', 'file-meta',
      'save-state', 'save-state-text', 'editor-wrap', 'editor', 'editor-gutter', 'editor-lines', 'binary-state',
      'btn-binary-download', 'empty-state', 'btn-empty-new', 'terminal', 'console-form', 'prompt', 'cmd-input',
      'btn-console-run', 'btn-console-stop', 'btn-copy-console', 'btn-clear-console', 'packages-dialog', 'packages-close', 'pkg-form',
      'pkg-input', 'btn-pkg-install', 'pkg-installed-list', 'pkg-installed-count', 'btn-freeze-copy',
      'saved-pkg-list', 'saved-pkgs-empty', 'btn-restore-packages', 'input-dialog', 'input-form', 'input-title',
      'input-text', 'input-label-wrap', 'input-label', 'input-field', 'input-second-wrap', 'input-second-label',
      'input-second', 'input-cancel', 'input-close', 'input-confirm', 'py-toast'
    ].forEach(function (id) {
      els[id] = document.getElementById(id);
    });
    els.workspace = $('.py-workspace');
    els.mobileTabs = $$('.py-mobile-tab');
    els.memoryTabs = $$('.py-memory-tab');
    els.memoryViews = { files: els['memory-files'], snippets: els['memory-snippets'], history: els['memory-history'] };
  }

  function applyStaticI18n() {
    document.documentElement.lang = state.lang;
    document.title = t('pageTitle');
    $$('[data-i18n]').forEach(function (el) { el.textContent = t(el.dataset.i18n); });
    $$('[data-i18n-placeholder]').forEach(function (el) { el.setAttribute('placeholder', t(el.dataset.i18nPlaceholder)); });
    $$('[data-i18n-aria]').forEach(function (el) { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    $$('[data-i18n-title]').forEach(function (el) { el.setAttribute('title', t(el.dataset.i18nTitle)); });
    els['editor'].setAttribute('placeholder', t('editorPlaceholder'));
  }

  function toast(message) {
    if (!message) return;
    if (window.ProjectShell && typeof window.ProjectShell.toast === 'function') {
      window.ProjectShell.toast(message);
      return;
    }
    els['py-toast'].textContent = message;
    els['py-toast'].classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els['py-toast'].classList.remove('is-visible'); }, 2200);
  }

  function icon(id, cls) {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'py-ico' + (cls ? ' ' + cls : ''));
    svg.setAttribute('aria-hidden', 'true');
    var use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#' + id);
    svg.appendChild(use);
    return svg;
  }

  function formatTime(ts) {
    if (!ts) return '';
    try {
      return new Intl.DateTimeFormat(state.lang === 'it' ? 'it-IT' : 'en-GB', {
        day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
      }).format(new Date(ts));
    } catch (e) {
      return new Date(ts).toLocaleString();
    }
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  async function confirmAction(opts) {
    if (window.ProjectShell && typeof window.ProjectShell.confirm === 'function') {
      return window.ProjectShell.confirm(opts);
    }
    return window.confirm(opts.message || opts.title || '');
  }

  /* ------------------------------------------------------------- input UI */

  function openInputDialog(opts) {
    return new Promise(function (resolve) {
      inputDialogResolve = resolve;
      els['input-title'].textContent = opts.title || '';
      els['input-text'].textContent = opts.text || '';
      els['input-text'].hidden = !opts.text;
      els['input-label'].textContent = opts.label || '';
      els['input-field'].value = opts.value || '';
      els['input-field'].placeholder = opts.placeholder || '';
      els['input-field'].required = opts.required !== false;
      els['input-second-wrap'].hidden = !opts.secondaryLabel;
      els['input-second-label'].textContent = opts.secondaryLabel || '';
      els['input-second'].value = opts.secondaryValue || '';
      els['input-second'].placeholder = opts.secondaryPlaceholder || '';
      els['input-confirm'].textContent = opts.confirmText || t('confirm');
      els['input-cancel'].textContent = t('cancel');
      if (!els['input-dialog'].open) els['input-dialog'].showModal();
      setTimeout(function () {
        els['input-field'].focus();
        els['input-field'].select();
      }, 30);
    });
  }

  function settleInputDialog(result) {
    if (!inputDialogResolve) return;
    var resolve = inputDialogResolve;
    inputDialogResolve = null;
    if (els['input-dialog'].open) els['input-dialog'].close();
    resolve(result);
  }

  function initInputDialog() {
    els['input-form'].addEventListener('submit', function (e) {
      e.preventDefault();
      var value = els['input-field'].value.trim();
      if (els['input-field'].required && !value) {
        els['input-field'].focus();
        return;
      }
      settleInputDialog({
        value: value,
        secondary: els['input-second-wrap'].hidden ? '' : els['input-second'].value.trim()
      });
    });
    els['input-cancel'].addEventListener('click', function () { settleInputDialog(null); });
    els['input-close'].addEventListener('click', function () { settleInputDialog(null); });
    els['input-dialog'].addEventListener('close', function () {
      if (inputDialogResolve) {
        var resolve = inputDialogResolve;
        inputDialogResolve = null;
        resolve(null);
      }
    });
  }

  /* --------------------------------------------------------------- memory */

  function sortFiles(files) {
    return files.slice().sort(function (a, b) { return a.path.localeCompare(b.path); });
  }

  function seedMainFile() {
    return Memory.fileFromText('main.py', t('defaultMain'));
  }

  function examples(lang) {
    var it = lang === 'it';
    return [
      {
        id: 'example-hello',
        title: it ? 'Ciao, Python' : 'Hello, Python',
        note: it ? 'Variabili, cicli e una funzione.' : 'Variables, loops and a function.',
        code: it
          ? 'nome = "Python Lab"\nfor i in range(3):\n    print(f"{i}: ciao da {nome}")\n\ndef saluta(chi):\n    return f"Ciao, {chi}!"\n\nprint(saluta("memoria"))\n'
          : 'name = "Python Lab"\nfor i in range(3):\n    print(f"{i}: hello from {name}")\n\ndef greet(who):\n    return f"Hello, {who}!"\n\nprint(greet("memory"))\n'
      },
      {
        id: 'example-file',
        title: it ? 'Scrivere e leggere un file' : 'Write and read a file',
        note: it ? 'Usa lo workspace persistente /workspace.' : 'Uses the persistent /workspace folder.',
        code: it
          ? 'from pathlib import Path\n\np = Path("note.txt")\np.write_text("Ricordati di me.\\n", encoding="utf-8")\nprint("File scritto:", p)\nprint(p.read_text(encoding="utf-8"))\n'
          : 'from pathlib import Path\n\np = Path("note.txt")\np.write_text("Remember me.\\n", encoding="utf-8")\nprint("Written:", p)\nprint(p.read_text(encoding="utf-8"))\n'
      },
      {
        id: 'example-plot',
        title: it ? 'Grafico inline' : 'Inline chart',
        note: it ? 'Richiede matplotlib: pip install matplotlib.' : 'Requires matplotlib: pip install matplotlib.',
        code: 'try:\n    import matplotlib.pyplot as plt\nexcept ImportError:\n    print("' + (it ? 'Installa matplotlib: pip install matplotlib' : 'Install matplotlib: pip install matplotlib') + '")\nelse:\n    xs = list(range(12))\n    ys = [x * x for x in xs]\n    plt.figure(figsize=(5, 3))\n    plt.plot(xs, ys, marker="o")\n    plt.title("' + (it ? 'Il quadrato dei numeri' : 'Squares of numbers') + '")\n    plt.xlabel("x")\n    plt.ylabel("x²")\n    plt.grid(alpha=.3)\n    plt.show()\n'
      },
      {
        id: 'example-package',
        title: it ? 'Installare un pacchetto' : 'Install a package',
        note: it ? 'Top-level await con micropip.' : 'Top-level await with micropip.',
        code: 'import micropip\nawait micropip.install("cowsay")\nimport cowsay\nprint(cowsay.get_output_string("cow", "' + (it ? 'Ciao dalla memoria!' : 'Hello from memory!') + '"))\n'
      }
    ].map(function (sn) {
      var now = Date.now();
      return { id: sn.id, title: sn.title, note: sn.note, code: sn.code, createdAt: now, updatedAt: now };
    });
  }

  async function initMemory() {
    store = new Memory.MemoryStore();
    try {
      await store.open();
      state.memoryOk = true;
    } catch (err) {
      state.memoryOk = false;
      toast(t('memoryUnavailable'));
      return;
    }

    var data = await store.getAll();

    // One-time migration from the old pages/main/python.html keys.
    if (!data.meta.migratedFromLegacy) {
      var legacyHist = [];
      var legacyPkgs = [];
      try {
        var rawHist = localStorage.getItem('py_hist');
        if (rawHist) legacyHist = JSON.parse(rawHist);
        var rawPkgs = localStorage.getItem('pkgs_user');
        if (rawPkgs) legacyPkgs = JSON.parse(rawPkgs);
      } catch (e) { /* ignore broken legacy data */ }
      var changed = false;
      if ((!data.history.length) && Array.isArray(legacyHist) && legacyHist.length) {
        data.history = Memory.cleanHistory(legacyHist);
        await store.setKV('history', data.history);
        changed = true;
      }
      if ((!data.packages.length) && Array.isArray(legacyPkgs) && legacyPkgs.length) {
        data.packages = Memory.cleanPackages(legacyPkgs);
        await store.setKV('packages', data.packages);
        changed = true;
      }
      var meta = Object.assign({}, data.meta || {}, { migratedFromLegacy: true });
      await store.setKV('meta', meta);
      data.meta = meta;
      if (changed) { /* values already copied */ }
    }

    var settings = Memory.cleanSettings(data.settings);
    var snippets = data.snippets || [];
    if (!settings.examplesSeeded) {
      var ex = examples(state.lang);
      var existingTitles = {};
      snippets.forEach(function (sn) { existingTitles[sn.id] = true; });
      for (var i = 0; i < ex.length; i += 1) {
        if (!existingTitles[ex[i].id]) {
          await store.putSnippet(ex[i]);
          snippets.push(ex[i]);
        }
      }
      settings.examplesSeeded = true;
      await store.setKV('settings', settings);
      snippets = await store.getSnippets();
    }

    var files = data.files || [];
    if (!settings.workspaceSeeded) {
      if (!files.length) {
        var seed = seedMainFile();
        await store.putFile(seed);
        files = [seed];
      }
      settings.workspaceSeeded = true;
      await store.setKV('settings', settings);
    }

    state.files = sortFiles(files);
    state.snippets = snippets;
    state.history = data.history || [];
    state.packages = data.packages || [];
    state.settings = settings;
    state.selectedFile = chooseSelectedFile(settings.selectedFile);
    state.mobileView = settings.mobileView === 'console' ? 'console' : 'editor';
    if (state.settings.selectedFile !== state.selectedFile) {
      state.settings.selectedFile = state.selectedFile;
      persistSettings();
    }

    loadFileIntoEditor(state.selectedFile, { silent: true });
  }

  function chooseSelectedFile(preferred) {
    if (preferred) {
      var hit = state.files.find(function (f) { return f.path === preferred; });
      if (hit) return hit.path;
    }
    var text = state.files.find(function (f) { return f.encoding !== 'base64'; });
    if (text) return text.path;
    return state.files.length ? state.files[0].path : null;
  }

  async function persistSettings() {
    if (!store || !state.memoryOk) return;
    try { await store.setKV('settings', Memory.cleanSettings(state.settings)); } catch (e) { /* storage error surfaced elsewhere */ }
  }

  function replaceStateFile(file) {
    var found = false;
    state.files = sortFiles(state.files.map(function (f) {
      if (f.path === file.path) { found = true; return file; }
      return f;
    }).concat(found ? [] : [file]));
  }

  /* ---------------------------------------------------------------- editor */

  function selectedFileObj() {
    return state.files.find(function (f) { return f.path === state.selectedFile; }) || null;
  }

  function activeSnippetObj() {
    return state.snippets.find(function (sn) { return sn.id === state.activeSnippetId; }) || null;
  }

  function editorModeInfo() {
    if (state.editorMode === 'snippet') {
      var sn = activeSnippetObj();
      if (sn) return { mode: 'snippet', snippet: sn, text: sn.code, binary: false };
      return { mode: 'snippet', snippet: null, text: '', binary: false };
    }
    var file = selectedFileObj();
    if (!file) return { mode: 'file', file: null, text: '', binary: false };
    return { mode: 'file', file: file, text: Memory.fileText(file), binary: file.encoding === 'base64' };
  }

  function loadFileIntoEditor(path, opts) {
    state.editorMode = 'file';
    state.activeSnippetId = null;
    state.selectedFile = path;
    var file = selectedFileObj();
    els['editor'].value = file && file.encoding !== 'base64' ? Memory.fileText(file) : '';
    state.editorDirty = false;
    clearTimeout(state.editorTimer);
    updateGutter();
    updateEditorChrome();
    setSaveState('saved');
    renderFiles();
    renderSnippets();
    if (!opts || !opts.silent) {
      state.settings.selectedFile = path;
      persistSettings();
    }
    if (!opts || !opts.keepFocus) {
      els['editor'].scrollTop = 0;
      els['editor'].scrollLeft = 0;
      els['editor-gutter'].scrollTop = 0;
    }
  }

  function loadSnippetIntoEditor(id) {
    var sn = state.snippets.find(function (s) { return s.id === id; });
    if (!sn) return;
    state.editorMode = 'snippet';
    state.activeSnippetId = id;
    els['editor'].value = sn.code;
    state.editorDirty = false;
    clearTimeout(state.editorTimer);
    updateGutter();
    updateEditorChrome();
    setSaveState('saved');
    renderFiles();
    renderSnippets();
    els['editor'].scrollTop = 0;
    els['editor-gutter'].scrollTop = 0;
  }

  async function openFile(path) {
    if (!(await flushEditor())) return;
    loadFileIntoEditor(path);
    if (isMobileMemoryMode()) {
      closeMemory(false);
      setMobileView('editor', true);
    }
  }

  async function openSnippet(id) {
    if (!(await flushEditor())) return;
    loadSnippetIntoEditor(id);
    if (isMobileMemoryMode()) {
      closeMemory(false);
      setMobileView('editor', true);
    }
  }

  function updateGutter() {
    var value = els['editor'].value;
    var count = value.split('\n').length;
    var nums = '';
    for (var i = 1; i <= count; i += 1) nums += (i > 1 ? '\n' : '') + i;
    els['editor-gutter'].textContent = nums;
    els['editor-lines'].textContent = t('lineCount', { n: count });
  }

  function setSaveState(kind) {
    els['save-state'].dataset.state = kind;
    var key = kind === 'saved' ? 'saved' : kind === 'saving' ? 'savingState' : kind === 'dirty' ? 'dirtyState' : 'errorState';
    els['save-state-text'].textContent = t(key);
  }

  function updateEditorChrome() {
    var info = editorModeInfo();
    var hasContent = !!(info.snippet || info.file) && !info.binary;
    els['empty-state'].hidden = !(info.mode === 'file' && !info.file);
    els['binary-state'].hidden = !(info.mode === 'file' && info.file && info.binary);
    els['editor-wrap'].hidden = !hasContent;
    els['save-state'].hidden = !hasContent;
    els['btn-run'].disabled = !hasContent || state.runtime.phase !== 'ready' || state.runtime.busy || !els['editor'].value.trim();
    els['btn-run'].hidden = state.runtime.busy;
    els['btn-stop'].hidden = !state.runtime.busy;
    els['btn-stop'].disabled = !state.runtime.busy;
    els['btn-download-file'].disabled = !(info.snippet || info.file);
    els['btn-binary-download'].disabled = !(info.file && info.binary);
    els['btn-rename-file'].disabled = !(info.mode === 'file' && info.file) || state.runtime.busy;
    els['btn-delete-file'].disabled = !(info.mode === 'file' && info.file) || state.runtime.busy;
    els['editor'].readOnly = state.runtime.busy;

    var file = info.file;
    var sn = info.snippet;
    if (sn) {
      els['file-name-label'].textContent = sn.title;
      els['file-meta'].textContent = t('snippetMeta', { time: formatTime(sn.updatedAt) });
    } else if (file) {
      var lines = info.text ? info.text.split('\n').length : 0;
      els['file-name-label'].textContent = file.path;
      if (info.binary) {
        els['file-meta'].textContent = t('binaryMeta', { size: Core.formatBytes(file.size, state.lang), time: formatTime(file.updatedAt) });
      } else {
        els['file-meta'].textContent = t('fileMeta', {
          lines: t('lineCount', { n: lines }),
          size: Core.formatBytes(file.size, state.lang),
          time: formatTime(file.updatedAt)
        });
      }
    } else {
      els['file-name-label'].textContent = t('noFileTitle');
      els['file-meta'].textContent = t('noFileMeta');
    }
    els['file-name-label'].title = els['file-name-label'].textContent;
  }

  async function saveEditorNow() {
    clearTimeout(state.editorTimer);
    state.editorTimer = null;
    if (!state.memoryOk || !store) return false;
    var info = editorModeInfo();
    if (state.editorMode === 'snippet') {
      var sn = info.snippet;
      if (!sn) return false;
      var code = els['editor'].value;
      if (code === sn.code) { state.editorDirty = false; setSaveState('saved'); return true; }
      var updated = Memory.validateSnippet({
        id: sn.id, title: sn.title, note: sn.note, code: code, createdAt: sn.createdAt, updatedAt: Date.now()
      });
      if (!updated) {
        setSaveState('error');
        toast(t('fileTooLarge'));
        return false;
      }
      try {
        var savedSn = await store.putSnippet(updated);
        state.snippets = state.snippets.map(function (s) { return s.id === savedSn.id ? savedSn : s; });
        state.editorDirty = false;
        setSaveState('saved');
        updateEditorChrome();
        renderSnippets();
        renderFiles();
        return true;
      } catch (err) {
        setSaveState('error');
        toast(t('memoryFull'));
        return false;
      }
    }
    var file = info.file;
    if (!file || info.binary) return false;
    var text = els['editor'].value;
    if (text === Memory.fileText(file)) {
      state.editorDirty = false;
      setSaveState('saved');
      return true;
    }
    var candidate = Memory.fileFromText(file.path, text, Date.now());
    var check = Memory.validateFile(candidate);
    if (!check.ok) {
      setSaveState('error');
      toast(t('fileTooLarge'));
      return false;
    }
    try {
      var saved = await store.putFile(check.file);
      replaceStateFile(saved);
      state.selectedFile = saved.path;
      state.editorDirty = false;
      setSaveState('saved');
      updateGutter();
      updateEditorChrome();
      renderFiles();
      return true;
    } catch (err) {
      setSaveState('error');
      toast(t('memoryFull'));
      return false;
    }
  }

  async function flushEditor() {
    if (state.editorDirty) {
      setSaveState('saving');
      return saveEditorNow();
    }
    if (state.editorTimer) {
      clearTimeout(state.editorTimer);
      state.editorTimer = null;
    }
    return true;
  }

  function onEditorInput() {
    if (state.runtime.busy) return;
    state.editorDirty = true;
    updateGutter();
    setSaveState('saving');
    updateEditorChrome();
    clearTimeout(state.editorTimer);
    state.editorTimer = setTimeout(function () {
      state.editorTimer = null;
      saveEditorNow();
    }, 420);
  }

  function applyTabKey(e) {
    var ta = els['editor'];
    var start = ta.selectionStart;
    var end = ta.selectionEnd;
    e.preventDefault();
    if (e.shiftKey) {
      var lineStart = ta.value.lastIndexOf('\n', start - 1) + 1;
      var before = ta.value.slice(lineStart);
      var match = before.match(/^( {1,4}|\t)/);
      if (match) {
        var remove = match[0].length;
        ta.value = ta.value.slice(0, lineStart) + ta.value.slice(lineStart + remove);
        ta.selectionStart = ta.selectionEnd = Math.max(lineStart, start - remove);
        onEditorInput();
      }
      return;
    }
    ta.value = ta.value.slice(0, start) + '    ' + ta.value.slice(end);
    ta.selectionStart = ta.selectionEnd = start + 4;
    onEditorInput();
  }

  /* ----------------------------------------------------------- file actions */

  function fileKind(file) {
    if (file.encoding === 'base64') return 'BIN';
    var ext = (file.path.split('.').pop() || '').toLowerCase();
    if (ext === file.path.toLowerCase()) return 'TXT';
    return ext.slice(0, 4).toUpperCase();
  }

  function renderFiles() {
    if (!els['file-list']) return;
    els['file-list'].textContent = '';
    state.files.forEach(function (file) {
      var li = document.createElement('li');
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'py-file';
      if (state.editorMode === 'file' && state.selectedFile === file.path) btn.setAttribute('aria-current', 'true');
      btn.appendChild(icon('i-file', 'py-file__icon'));
      var text = document.createElement('span');
      text.className = 'py-file__text';
      var name = document.createElement('span');
      name.className = 'py-file__name';
      name.textContent = file.path;
      var meta = document.createElement('span');
      meta.className = 'py-file__meta';
      meta.textContent = Core.formatBytes(file.size, state.lang) + ' · ' + formatTime(file.updatedAt);
      text.appendChild(name);
      text.appendChild(meta);
      btn.appendChild(text);
      var kind = document.createElement('span');
      kind.className = 'py-file__kind';
      kind.textContent = fileKind(file);
      btn.appendChild(kind);
      btn.addEventListener('click', function () { openFile(file.path); });
      li.appendChild(btn);
      els['file-list'].appendChild(li);
    });
    els['files-empty'].hidden = state.files.length > 0;
    els['files-empty'].textContent = t('filesEmpty');
    els['files-count'].textContent = String(state.files.length);
    els['snippets-count'].textContent = String(state.snippets.length);
    els['history-count'].textContent = String(state.history.length);
    els['memory-badge'].textContent = String(state.files.length + state.snippets.length);
    var total = state.files.reduce(function (sum, f) { return sum + (f.size || 0); }, 0);
    els['memory-usage'].textContent = Core.formatBytes(total, state.lang);
    els['memory-usage-fill'].style.width = Math.min(100, (total / Memory.MAX_TOTAL_BYTES) * 100) + '%';
  }

  async function createNewFile() {
    if (state.runtime.busy || !state.memoryOk) return;
    if (!(await flushEditor())) return;
    var res = await openInputDialog({
      title: t('newFileTitle'),
      label: t('newFileName'),
      placeholder: t('newFilePlaceholder'),
      confirmText: t('create')
    });
    if (!res) return;
    var path = Core.normalizeWorkspacePath(res.value);
    if (!path) { toast(t('invalidName')); return; }
    if (state.files.some(function (f) { return f.path === path; })) { toast(t('fileExists')); return; }
    var content = path.toLowerCase().endsWith('.py') ? t('newFileTemplate') : '';
    var file = Memory.fileFromText(path, content, Date.now());
    try {
      await store.putFile(file);
      replaceStateFile(file);
      loadFileIntoEditor(path);
      toast(t('fileCreated'));
      if (isMobileMemoryMode()) { closeMemory(false); setMobileView('editor', true); }
    } catch (err) { toast(t('memoryFull')); }
  }

  async function renameSelectedFile() {
    if (state.runtime.busy || state.editorMode !== 'file' || !state.selectedFile) return;
    if (!(await flushEditor())) return;
    var old = state.selectedFile;
    var file = selectedFileObj();
    if (!file) return;
    var res = await openInputDialog({
      title: t('renameTitle'),
      label: t('renameLabel'),
      value: old,
      confirmText: t('rename')
    });
    if (!res) return;
    var next = Core.normalizeWorkspacePath(res.value);
    if (!next) { toast(t('invalidName')); return; }
    if (next === old) return;
    if (state.files.some(function (f) { return f.path === next; })) { toast(t('fileExists')); return; }
    try {
      var renamed = Object.assign({}, file, { path: next, updatedAt: Date.now() });
      await store.putFile(renamed);
      await store.deleteFile(old);
      state.files = sortFiles(state.files.map(function (f) { return f.path === old ? renamed : f; }));
      state.selectedFile = next;
      state.settings.selectedFile = next;
      await persistSettings();
      renderFiles();
      updateEditorChrome();
      toast(t('fileRenamed'));
    } catch (err) { toast(t('memoryFull')); }
  }

  async function deleteSelectedFile() {
    if (state.runtime.busy || state.editorMode !== 'file' || !state.selectedFile) return;
    var path = state.selectedFile;
    var ok = await confirmAction({
      title: t('deleteFileTitle'),
      message: t('deleteFileMessage', { name: path }),
      confirmText: t('delete'),
      cancelText: t('cancel')
    });
    if (!ok) return;
    try {
      await store.deleteFile(path);
      state.files = state.files.filter(function (f) { return f.path !== path; });
      var next = chooseSelectedFile(null);
      state.selectedFile = next;
      state.settings.selectedFile = next;
      await persistSettings();
      if (next) loadFileIntoEditor(next);
      else {
        els['editor'].value = '';
        state.editorDirty = false;
        updateGutter();
        updateEditorChrome();
        renderFiles();
      }
      toast(t('fileDeleted'));
    } catch (err) { toast(t('memoryFull')); }
  }

  async function handleUploadFiles(fileList) {
    if (state.runtime.busy || !state.memoryOk) return;
    if (!(await flushEditor())) return;
    var list = Array.prototype.slice.call(fileList || []);
    var firstAdded = null;
    for (var i = 0; i < list.length; i += 1) {
      var f = list[i];
      var name = Core.normalizeWorkspacePath(f.webkitRelativePath || f.name || '');
      if (!name) { toast(t('invalidName')); continue; }
      if (f.size > Memory.MAX_FILE_BYTES) { toast(t('fileTooLarge') + ': ' + name); continue; }
      if (state.files.some(function (x) { return x.path === name; })) {
        var replace = await confirmAction({
          title: t('overwriteFileTitle'),
          message: t('overwriteFileMessage', { name: name }),
          confirmText: t('confirm'),
          cancelText: t('cancel')
        });
        if (!replace) continue;
      }
      try {
        var buf = await f.arrayBuffer();
        var bytes = new Uint8Array(buf);
        var text = null;
        var isText = false;
        if (bytes.indexOf(0) === -1) {
          try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); isText = true; } catch (e) { isText = false; }
        }
        var candidate;
        if (isText) {
          candidate = Memory.fileFromText(name, text, Date.now());
        } else {
          var b64 = bytesToBase64(bytes);
          candidate = { path: name, encoding: 'base64', data: b64, size: bytes.length, updatedAt: Date.now() };
        }
        var check = Memory.validateFile(candidate);
        if (!check.ok) { toast(t('fileTooLarge')); continue; }
        var saved = await store.putFile(check.file);
        replaceStateFile(saved);
        if (!firstAdded && saved.encoding !== 'base64') firstAdded = saved.path;
      } catch (err) {
        toast(t('memoryFull'));
      }
    }
    els['file-upload'].value = '';
    renderFiles();
    if (firstAdded) {
      loadFileIntoEditor(firstAdded);
      if (isMobileMemoryMode()) { closeMemory(false); setMobileView('editor', true); }
    }
    if (list.length) toast(t('fileUploaded'));
  }

  function bytesToBase64(bytes) {
    var chunk = 0x8000;
    var parts = [];
    for (var i = 0; i < bytes.length; i += chunk) {
      var sub = bytes.subarray(i, Math.min(bytes.length, i + chunk));
      var s = '';
      for (var j = 0; j < sub.length; j += 1) s += String.fromCharCode(sub[j]);
      parts.push(s);
    }
    return btoa(parts.join(''));
  }

  function base64ToBytes(b64) {
    var binary = atob(String(b64 || '').replace(/\s+/g, ''));
    var out = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
    return out;
  }

  function downloadBlob(filename, blob) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  async function downloadCurrent() {
    if (state.editorDirty && !(await flushEditor())) return;
    var info = editorModeInfo();
    if (info.snippet) {
      downloadBlob(safeDownloadName(info.snippet.title) + '.py', new Blob([info.snippet.code], { type: 'text/x-python' }));
      return;
    }
    var file = info.file;
    if (!file) return;
    var name = file.path.split('/').pop();
    if (file.encoding === 'base64') {
      downloadBlob(name, new Blob([base64ToBytes(file.data)], { type: 'application/octet-stream' }));
    } else {
      downloadBlob(name, new Blob([Memory.fileText(file)], { type: 'text/plain;charset=utf-8' }));
    }
  }

  function safeDownloadName(text) {
    return String(text || 'snippet').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'snippet';
  }

  /* --------------------------------------------------------------- snippets */

  async function promptSaveSnippet(code, defaultTitle) {
    if (!state.memoryOk) return;
    var res = await openInputDialog({
      title: t('snippetDialogTitle'),
      label: t('snippetTitleLabel'),
      value: defaultTitle || '',
      placeholder: t('snippetTitlePlaceholder'),
      secondaryLabel: t('snippetNoteLabel'),
      secondaryPlaceholder: t('snippetNotePlaceholder'),
      confirmText: t('save')
    });
    if (!res) return;
    var now = Date.now();
    var sn = Memory.validateSnippet({
      id: Memory.makeId('snip'),
      title: res.value || t('defaultSnippetTitle'),
      note: res.secondary,
      code: code,
      createdAt: now,
      updatedAt: now
    });
    if (!sn) { toast(t('fileTooLarge')); return; }
    try {
      await store.putSnippet(sn);
      state.snippets = [sn].concat(state.snippets);
      renderSnippets();
      renderFiles();
      toast(t('snippetSaved'));
    } catch (err) { toast(t('memoryFull')); }
  }

  async function saveCurrentAsSnippet() {
    if (state.runtime.busy) return;
    var info = editorModeInfo();
    if (info.binary || !(info.file || info.snippet)) { toast(t('saveSnippetNeedsCode')); return; }
    var code = els['editor'].value;
    if (!code.trim()) { toast(t('noCode')); return; }
    var title = info.snippet ? info.snippet.title + ' ' + t('copySuffix') : info.file.path.split('/').pop().replace(/\.[^.]+$/, '');
    await promptSaveSnippet(code, title);
  }

  async function duplicateSnippet(id) {
    if (state.runtime.busy) return;
    var sn = state.snippets.find(function (s) { return s.id === id; });
    if (!sn) return;
    var now = Date.now();
    var copy = Memory.validateSnippet({
      id: Memory.makeId('snip'),
      title: sn.title + ' ' + t('copySuffix'),
      note: sn.note,
      code: sn.code,
      createdAt: now,
      updatedAt: now
    });
    if (!copy) return;
    try {
      await store.putSnippet(copy);
      state.snippets = [copy].concat(state.snippets);
      renderSnippets();
      renderFiles();
      toast(t('snippetSaved'));
    } catch (err) { toast(t('memoryFull')); }
  }

  async function deleteSnippet(id) {
    if (state.runtime.busy) return;
    var sn = state.snippets.find(function (s) { return s.id === id; });
    if (!sn) return;
    var ok = await confirmAction({
      title: t('deleteSnippetTitle'),
      message: t('deleteSnippetMessage', { title: sn.title }),
      confirmText: t('delete'),
      cancelText: t('cancel')
    });
    if (!ok) return;
    try {
      await store.deleteSnippet(id);
      state.snippets = state.snippets.filter(function (s) { return s.id !== id; });
      if (state.editorMode === 'snippet' && state.activeSnippetId === id) {
        var next = chooseSelectedFile(null);
        if (next) loadFileIntoEditor(next);
        else {
          state.editorMode = 'file';
          state.activeSnippetId = null;
          els['editor'].value = '';
          updateGutter();
          updateEditorChrome();
        }
      }
      renderSnippets();
      renderFiles();
      toast(t('snippetDeleted'));
    } catch (err) { toast(t('memoryFull')); }
  }

  function renderSnippets() {
    if (!els['snippet-list']) return;
    var query = (els['snippet-search'].value || '').trim().toLowerCase();
    var list = state.snippets.slice().sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
    var filtered = list.filter(function (sn) {
      if (!query) return true;
      return (sn.title + '\n' + sn.note + '\n' + sn.code).toLowerCase().indexOf(query) >= 0;
    });
    els['snippet-list'].textContent = '';
    filtered.forEach(function (sn) {
      var li = document.createElement('li');
      li.className = 'py-memory-card' + (state.editorMode === 'snippet' && state.activeSnippetId === sn.id ? ' is-active' : '');
      var title = document.createElement('h3');
      title.className = 'py-memory-card__title';
      title.textContent = sn.title;
      li.appendChild(title);
      if (sn.note) {
        var note = document.createElement('p');
        note.className = 'py-memory-card__note';
        note.textContent = sn.note;
        li.appendChild(note);
      }
      var pre = document.createElement('pre');
      pre.className = 'py-memory-card__pre';
      pre.textContent = sn.code.split('\n').slice(0, 4).join('\n') || ' ';
      li.appendChild(pre);
      var actions = document.createElement('div');
      actions.className = 'py-memory-card__actions';
      actions.appendChild(cardButton(t('open'), false, function () { openSnippet(sn.id); }, state.runtime.busy));
      actions.appendChild(cardButton(t('execute'), false, function () { runSnippet(sn.id); }, state.runtime.busy || state.runtime.phase !== 'ready'));
      actions.appendChild(cardButton(t('duplicate'), false, function () { duplicateSnippet(sn.id); }, state.runtime.busy));
      actions.appendChild(cardButton(t('delete'), true, function () { deleteSnippet(sn.id); }, state.runtime.busy));
      var time = document.createElement('span');
      time.className = 'py-memory-card__time';
      time.textContent = formatTime(sn.updatedAt);
      actions.appendChild(time);
      li.appendChild(actions);
      els['snippet-list'].appendChild(li);
    });
    var empty = filtered.length === 0;
    els['snippets-empty'].hidden = !empty;
    els['snippets-empty'].textContent = query ? t('snippetsEmptyFiltered') : t('snippetsEmpty');
    els['snippets-count'].textContent = String(state.snippets.length);
  }

  function cardButton(label, danger, onClick, disabled) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'py-mini-btn' + (danger ? ' py-mini-btn--danger' : '');
    btn.textContent = label;
    btn.disabled = !!disabled;
    btn.addEventListener('click', onClick);
    return btn;
  }

  async function runSnippet(id) {
    if (state.runtime.busy) return;
    if (!(await flushEditor())) return;
    var sn = state.snippets.find(function (s) { return s.id === id; });
    if (!sn) return;
    if (isMobileGrowth()) setMobileView('console', true);
    await executeCode(sn.code, { label: t('snippetRunLabel', { title: sn.title }), source: 'snippet' });
  }

  /* ---------------------------------------------------------------- history */

  function pushHistory(code) {
    var next = Memory.cleanHistory(state.history.concat([String(code)]));
    state.history = next;
    if (store && state.memoryOk) store.setKV('history', next).catch(function () {});
    renderHistory();
    renderFiles();
  }

  function renderHistory() {
    if (!els['history-list']) return;
    var query = (els['history-search'].value || '').trim().toLowerCase();
    var list = state.history.slice().reverse().filter(function (item) {
      return !query || item.toLowerCase().indexOf(query) >= 0;
    });
    els['history-list'].textContent = '';
    list.forEach(function (item) {
      var li = document.createElement('li');
      li.className = 'py-memory-card';
      var pre = document.createElement('pre');
      pre.className = 'py-memory-card__pre py-memory-card__pre--history';
      pre.textContent = item.length > 280 ? item.slice(0, 280) + '…' : item;
      li.appendChild(pre);
      var actions = document.createElement('div');
      actions.className = 'py-memory-card__actions';
      actions.appendChild(cardButton(t('execute'), false, function () { runHistory(item); }, state.runtime.busy || state.runtime.phase !== 'ready'));
      actions.appendChild(cardButton(t('saveToMemory'), false, function () {
        if (state.runtime.busy) return;
        var first = item.split('\n')[0].trim();
        promptSaveSnippet(item, first ? first.slice(0, 48) : t('unsavedSnippetTitle'));
      }, state.runtime.busy));
      li.appendChild(actions);
      els['history-list'].appendChild(li);
    });
    var empty = list.length === 0;
    els['history-empty'].hidden = !empty;
    els['history-empty'].textContent = query ? t('historyEmptyFiltered') : t('historyEmpty');
    els['history-count'].textContent = String(state.history.length);
  }

  async function runHistory(code) {
    if (isMobileGrowth()) setMobileView('console', true);
    await executeCode(code, { label: t('historyRunLabel'), source: 'history' });
  }

  async function clearHistory() {
    if (state.runtime.busy) return;
    var ok = await confirmAction({
      title: t('clearHistoryTitle'),
      message: t('clearHistoryMessage'),
      confirmText: t('clearHistoryConfirm'),
      cancelText: t('cancel')
    });
    if (!ok) return;
    state.history = [];
    if (store && state.memoryOk) await store.setKV('history', []);
    renderHistory();
    renderFiles();
  }

  /* ------------------------------------------------------------ memory tabs */

  function setMemoryTab(name) {
    state.activeMemoryTab = name;
    els.memoryTabs.forEach(function (tab) {
      var active = tab.dataset.memoryTab === name;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    });
    Object.keys(els.memoryViews).forEach(function (key) {
      els.memoryViews[key].hidden = key !== name;
    });
  }

  function isMobileMemoryMode() {
    return window.matchMedia('(max-width: 1199px)').matches;
  }

  function syncMemoryMode() {
    var mobile = isMobileMemoryMode();
    if (!mobile) {
      state.memoryOpen = false;
      els['memory-panel'].classList.remove('is-open');
      els['memory-panel'].inert = false;
      els['drawer-backdrop'].hidden = true;
      els['btn-memory'].setAttribute('aria-expanded', 'false');
    } else if (!state.memoryOpen) {
      els['memory-panel'].classList.remove('is-open');
      els['memory-panel'].inert = true;
      els['drawer-backdrop'].hidden = true;
      els['btn-memory'].setAttribute('aria-expanded', 'false');
    }
  }

  function openMemory() {
    if (!isMobileMemoryMode()) return;
    lastFocused = document.activeElement;
    state.memoryOpen = true;
    els['memory-panel'].classList.add('is-open');
    els['memory-panel'].inert = false;
    els['drawer-backdrop'].hidden = false;
    els['btn-memory'].setAttribute('aria-expanded', 'true');
    setTimeout(function () { els['btn-close-memory'].focus(); }, 40);
  }

  function closeMemory(returnFocus) {
    if (!state.memoryOpen) return;
    state.memoryOpen = false;
    els['memory-panel'].classList.remove('is-open');
    if (isMobileMemoryMode()) els['memory-panel'].inert = true;
    els['drawer-backdrop'].hidden = true;
    els['btn-memory'].setAttribute('aria-expanded', 'false');
    if (returnFocus !== false) {
      var target = lastFocused && document.body.contains(lastFocused) ? lastFocused : els['btn-memory'];
      try { target.focus(); } catch (e) { /* ignore */ }
    }
  }

  /* ----------------------------------------------------------- mobile view */

  function isMobileGrowth() {
    return window.matchMedia('(max-width: 820px)').matches;
  }

  function setMobileView(view, skipPersist) {
    state.mobileView = view === 'console' ? 'console' : 'editor';
    els.workspace.dataset.mobileView = state.mobileView;
    els.mobileTabs.forEach(function (tab) {
      tab.setAttribute('aria-selected', String(tab.dataset.mobileView === state.mobileView));
    });
    if (!skipPersist) {
      state.settings.mobileView = state.mobileView;
      persistSettings();
    }
    if (state.mobileView === 'console' && state.runtime.phase === 'ready' && !state.runtime.busy) {
      setTimeout(function () { els['cmd-input'].focus(); }, 40);
    }
  }

  /* --------------------------------------------------------------- export */

  async function exportMemory() {
    if (state.runtime.busy) return;
    var payload = Memory.createExportPayload({
      files: state.files,
      snippets: state.snippets,
      history: state.history,
      packages: state.packages,
      settings: state.settings
    });
    var now = new Date();
    var stamp = now.getFullYear() + String(now.getMonth() + 1).padStart(2, '0') + String(now.getDate()).padStart(2, '0');
    downloadBlob('python-lab-memory-' + stamp + '.json', new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    toast(t('exported'));
  }

  async function importMemoryFile(file) {
    if (!file || state.runtime.busy) return;
    var raw;
    try {
      raw = JSON.parse(await file.text());
    } catch (e) {
      toast(t('importInvalid'));
      return;
    }
    var checked = Memory.validateImportPayload(raw);
    if (!checked.ok) {
      toast(t('importErrors', { errors: checked.errors.slice(0, 3).join(', ') }));
      return;
    }
    var ok = await confirmAction({
      title: t('importConfirmTitle'),
      message: t('importConfirmMessage'),
      confirmText: t('importConfirm'),
      cancelText: t('cancel')
    });
    if (!ok) return;
    try {
      await store.importData(checked.data);
    } catch (err) {
      toast(t('memoryFull'));
      return;
    }
    var data = await store.getAll();
    state.files = sortFiles(data.files);
    state.snippets = data.snippets;
    state.history = data.history;
    state.packages = data.packages;
    state.settings = data.settings;
    state.mobileView = state.settings.mobileView === 'console' ? 'console' : 'editor';
    state.selectedFile = chooseSelectedFile(state.settings.selectedFile);
    setMobileView(state.mobileView, true);
    loadFileIntoEditor(state.selectedFile);
    setMemoryTab('files');
    renderSnippets();
    renderHistory();
    renderPackageLists();
    offerRestore(false);
    toast(t('imported'));
    if (isMobileMemoryMode()) closeMemory(false);
  }

  async function clearAllMemory() {
    if (state.runtime.busy || !state.memoryOk) return;
    var ok = await confirmAction({
      title: t('clearMemoryTitle'),
      message: t('clearMemoryMessage'),
      confirmText: t('clearMemoryConfirm'),
      cancelText: t('cancel')
    });
    if (!ok) return;
    try {
      await store.clearAll();
      state.history = [];
      state.snippets = [];
      state.packages = [];
      state.files = [];
      var main = seedMainFile();
      await store.putFile(main);
      state.files = [main];
      state.settings = Object.assign({}, Memory.DEFAULT_SETTINGS, {
        examplesSeeded: true,
        workspaceSeeded: true,
        selectedFile: 'main.py',
        mobileView: state.mobileView
      });
      await store.setKV('settings', state.settings);
      state.selectedFile = 'main.py';
      loadFileIntoEditor('main.py');
      renderSnippets();
      renderHistory();
      renderPackageLists();
      offerRestore(false);
      toast(t('memoryCleared'));
    } catch (err) {
      toast(t('memoryUnavailable'));
    }
  }

  /* ------------------------------------------------------------------ toast */

  function setPrompt(cont) {
    els['prompt'].textContent = cont ? '...' : '>>>';
    els['prompt'].classList.toggle('is-cont', !!cont);
  }

  /* --------------------------------------------------------------- terminal */

  function scrollTerminal() { els['terminal'].scrollTop = els['terminal'].scrollHeight; }

  function trimTerminal() {
    while (els['terminal'].childElementCount > 700) els['terminal'].removeChild(els['terminal'].firstChild);
  }

  function appendElement(el) {
    els['terminal'].appendChild(el);
    trimTerminal();
    scrollTerminal();
    return el;
  }

  function appendLine(text, cls) {
    var div = document.createElement('div');
    div.className = 'py-line py-line--' + (cls || 'out');
    div.textContent = text === '' ? '\u00a0' : String(text);
    return appendElement(div);
  }

  function appendBlank() { return appendLine('', 'out'); }

  function appendEcho(text, cont) {
    var div = document.createElement('div');
    div.className = 'py-line py-line--echo' + (cont ? ' is-cont' : '');
    var pp = document.createElement('span');
    pp.className = 'py-pp';
    pp.textContent = cont ? '... ' : '>>> ';
    div.appendChild(pp);
    div.appendChild(document.createTextNode(text));
    return appendElement(div);
  }

  function appendHeader(text) {
    return appendLine(text, 'header');
  }

  function appendPlot(b64) {
    var img = document.createElement('img');
    img.className = 'py-plot';
    img.alt = t('plotAlt');
    img.src = 'data:image/png;base64,' + b64;
    return appendElement(img);
  }

  function clearConsole() {
    els['terminal'].textContent = '';
  }

  function resumeConsoleFocus() {
    if (state.runtime.phase === 'ready' && !state.runtime.busy) {
      try { els['cmd-input'].focus(); } catch (e) { /* ignore */ }
    }
  }

  function printHelp() {
    appendLine(t('helpTitle'), 'sys');
    appendBlank();
    appendLine(t('helpLine1'), 'sys');
    appendLine(t('helpLine2'), 'sys');
    appendLine(t('helpLine3'), 'sys');
    appendLine(t('helpLine4'), 'sys');
    appendLine(t('helpLine5'), 'sys');
    appendLine(t('helpLine6'), 'sys');
    appendBlank();
    appendLine(t('helpTip1'), 'sys');
    appendLine(t('helpTip2'), 'sys');
    appendLine(t('helpTip3'), 'sys');
    appendLine(t('helpTip4'), 'sys');
    appendLine(t('helpTip5'), 'sys');
  }

  /* ------------------------------------------------------ runtime + worker */

  function stoppedError() {
    var err = new Error('stopped');
    err.code = 'stopped';
    return err;
  }

  function RuntimeClient(handlers) {
    this.handlers = handlers || {};
    this.worker = null;
    this.ready = null;
    this.pending = new Map();
    this.seq = 0;
  }

  RuntimeClient.prototype.start = function (files) {
    this.stop(stoppedError());
    var self = this;
    return new Promise(function (resolve, reject) {
      var worker;
      try { worker = new Worker('./js/worker.js'); }
      catch (err) { reject(err); return; }
      self.worker = worker;
      self.ready = { resolve: resolve, reject: reject };
      worker.onmessage = function (event) {
        if (self.worker !== worker) return;
        self._handle(event.data || {});
      };
      worker.onerror = function (event) {
        if (self.worker !== worker) return;
        var err = new Error(event && event.message ? event.message : 'Worker error');
        self._fail(err);
      };
      worker.postMessage({ type: 'init', files: files || [], maxFileBytes: Memory.MAX_FILE_BYTES });
    });
  };

  RuntimeClient.prototype._fail = function (err) {
    var ready = this.ready;
    this.ready = null;
    if (ready) ready.reject(err);
    this.pending.forEach(function (p) { p.reject(err); });
    this.pending.clear();
  };

  RuntimeClient.prototype.stop = function (err) {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    var reason = err || stoppedError();
    if (this.ready) {
      var ready = this.ready;
      this.ready = null;
      ready.reject(reason);
    }
    this.pending.forEach(function (p) { p.reject(reason); });
    this.pending.clear();
  };

  RuntimeClient.prototype._request = function (msg) {
    var self = this;
    return new Promise(function (resolve, reject) {
      if (!self.worker) { reject(new Error('Runtime not running')); return; }
      var id = ++self.seq;
      self.pending.set(id, { resolve: resolve, reject: reject });
      self.worker.postMessage(Object.assign({ id: id }, msg));
    });
  };

  RuntimeClient.prototype.run = function (code, files) {
    return this._request({ type: 'run', code: code, files: files });
  };

  RuntimeClient.prototype.check = function (code) {
    return this._request({ type: 'check', code: code });
  };

  RuntimeClient.prototype.pip = function (action, payload) {
    return this._request(Object.assign({ type: 'pip', action: action }, payload || {}));
  };

  RuntimeClient.prototype._handle = function (msg) {
    var self = this;
    if (msg.type === 'status') {
      if (self.handlers.onStatus) self.handlers.onStatus(msg.phase);
      return;
    }
    if (msg.type === 'stream') {
      if (self.handlers.onStream) self.handlers.onStream(msg.channel, msg.text);
      return;
    }
    if (msg.type === 'ready') {
      var ready = self.ready;
      self.ready = null;
      if (ready) ready.resolve(msg);
      return;
    }
    if (msg.type === 'initError') {
      self._fail(new Error(msg.error || 'Runtime failed to start'));
      return;
    }
    if (msg.id && self.pending.has(msg.id)) {
      var p = self.pending.get(msg.id);
      self.pending.delete(msg.id);
      if (msg.type === 'fatal') p.reject(new Error(msg.error || 'Worker error'));
      else p.resolve(msg);
    }
  };

  function runtimeStatusKey() {
    var r = state.runtime;
    if (r.phase === 'booting') {
      if (r.phaseDetail === 'micropip') return 'bootingMicropip';
      if (r.phaseDetail === 'workspace') return 'bootingWorkspace';
      if (r.phaseDetail === 'downloading') return 'bootingDownloading';
      return 'booting';
    }
    if (r.phase === 'error') return 'statusError';
    if (r.busy) return 'statusWorking';
    return 'statusReady';
  }

  function renderRuntimeStatus() {
    var r = state.runtime;
    var key = runtimeStatusKey();
    var text;
    if (key === 'statusReady') {
      text = t('statusReady', { py: r.pyVersion || '3', n: r.installed.length });
    } else {
      text = t(key);
    }
    els['runtime-text'].textContent = text;
    var visual = r.phase === 'booting' ? 'booting' : r.phase === 'error' ? 'error' : r.busy ? 'busy' : 'ready';
    els['runtime-status'].dataset.state = visual;
    els['runtime-dot'].dataset.state = visual;
    els['py-version-label'].textContent = r.pyodideVersion || Core.PYODIDE_VERSION;
  }

  function updateControls() {
    var r = state.runtime;
    var ready = r.phase === 'ready';
    var locked = !ready || r.busy;
    els['cmd-input'].disabled = locked;
    els['btn-console-run'].disabled = locked;
    els['cmd-input'].placeholder = ready ? t('consolePlaceholder') : (r.phase === 'error' ? t('statusError') : t('booting'));
    els['editor'].readOnly = r.busy;
    var info = editorModeInfo();
    var hasContent = !!(info.snippet || info.file) && !info.binary;
    els['btn-run'].disabled = !hasContent || locked || !els['editor'].value.trim();
    els['btn-run'].hidden = r.busy;
    els['btn-stop'].hidden = !r.busy;
    els['btn-stop'].disabled = !r.busy;
    els['btn-console-run'].hidden = r.busy;
    els['btn-console-stop'].hidden = !r.busy;
    els['btn-console-stop'].disabled = !r.busy;
    els['btn-download-file'].disabled = !(info.snippet || info.file);
    els['btn-binary-download'].disabled = !(info.file && info.binary);
    els['btn-rename-file'].disabled = !(info.mode === 'file' && info.file) || r.busy;
    els['btn-delete-file'].disabled = !(info.mode === 'file' && info.file) || r.busy;
    ['btn-new-file', 'btn-upload', 'btn-export', 'btn-import', 'btn-clear-memory', 'btn-save-snippet', 'btn-clear-history'].forEach(function (id) {
      if (els[id]) els[id].disabled = r.busy;
    });
    if (els['pkg-input']) {
      els['pkg-input'].disabled = locked;
      els['btn-pkg-install'].disabled = locked;
      els['btn-restore-packages'].disabled = locked || !state.packages.length;
    }
  }

  function setBusy(value) {
    state.runtime.busy = !!value;
    renderRuntimeStatus();
    updateControls();
    renderFiles();
    renderSnippets();
    renderHistory();
    renderPackageLists();
  }

  function setRuntimePhaseDetail(phase) {
    if (state.runtime.phase !== 'booting') return;
    state.runtime.phaseDetail = phase;
    renderRuntimeStatus();
  }

  function appendWelcome(info, secs, preserve) {
    if (preserve) {
      appendLine(t('welcomeRestart', { py: info.pyVersion, secs: secs }), 'ok');
      appendBlank();
      return;
    }
    appendLine(t('welcome', { py: info.pyVersion, runtime: info.pyodideVersion, secs: secs }), 'ok');
    appendBlank();
    appendLine(t('tipEditor'), 'sys');
    appendLine(t('tipConsole'), 'sys');
    appendLine(t('tipMemory'), 'sys');
    appendBlank();
  }

  function appendRetryButton() {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'py-btn py-btn--primary py-btn--sm py-retry';
    btn.textContent = t('retry');
    btn.addEventListener('click', function () {
      btn.remove();
      initRuntime({ preserve: true });
    });
    appendElement(btn);
  }

  async function initRuntime(opts) {
    var preserve = !!(opts && opts.preserve);
    var token = ++state.bootToken;
    state.runtime.phase = 'booting';
    state.runtime.phaseDetail = 'downloading';
    state.runtime.error = null;
    state.runtime.busy = false;
    renderRuntimeStatus();
    updateControls();
    renderPackageLists();

    if (state.editorDirty) await flushEditor();
    if (token !== state.bootToken) return;

    var t0 = performance.now();
    try {
      var info = await runtime.start(state.files);
      if (token !== state.bootToken) return;
      state.runtime.phase = 'ready';
      state.runtime.pyVersion = info.pyVersion || '';
      state.runtime.pyodideVersion = info.pyodideVersion || Core.PYODIDE_VERSION;
      state.runtime.installed = Array.isArray(info.packages) ? info.packages : [];
      state.runtime.busy = false;
      var secs = ((performance.now() - t0) / 1000).toFixed(1);
      if (!preserve) clearConsole();
      appendWelcome(info, secs, preserve);
      renderRuntimeStatus();
      updateControls();
      renderFiles();
      renderSnippets();
      renderHistory();
      renderPackageLists();
      offerRestore(true);
      setMobileView(state.mobileView, true);
    } catch (err) {
      if (token !== state.bootToken) return;
      if (err && err.code === 'stopped') return;
      state.runtime.phase = 'error';
      state.runtime.error = String(err && err.message ? err.message : err);
      state.runtime.busy = false;
      renderRuntimeStatus();
      updateControls();
      renderFiles();
      renderSnippets();
      renderHistory();
      renderPackageLists();
      appendLine(t('bootError'), 'err');
      appendLine(state.runtime.error, 'err');
      appendRetryButton();
    }
  }

  function handleRuntimeStream(channel, text) {
    appendLine(text.replace(/\n$/, ''), channel === 'stderr' ? 'err' : 'out');
  }

  /* --------------------------------------------------------- package memory */

  function installedMap() {
    var map = {};
    state.runtime.installed.forEach(function (row) {
      if (Array.isArray(row) && row[0]) map[Core.normalizeName(row[0])] = row[1] || '';
    });
    return map;
  }

  function missingSavedSpecs() {
    var installed = installedMap();
    return state.packages.filter(function (spec) {
      return !installed[Core.normalizeName(Core.parsePkgSpec(spec).name)];
    });
  }

  async function persistMergePackages(specs) {
    var merged = state.packages.slice();
    specs.forEach(function (raw) {
      var p = Core.parsePkgSpec(raw);
      if (!p.name) return;
      var key = Core.normalizeName(p.name);
      if (!merged.some(function (s) { return Core.normalizeName(Core.parsePkgSpec(s).name) === key; })) merged.push(p.spec);
    });
    merged = Memory.cleanPackages(merged);
    state.packages = merged;
    if (store && state.memoryOk) {
      try { await store.setKV('packages', merged); } catch (e) { /* ignore */ }
    }
    renderPackageLists();
  }

  async function persistRemovePackages(names) {
    var kill = {};
    names.forEach(function (n) { kill[Core.normalizeName(Core.parsePkgSpec(n).name)] = true; });
    state.packages = state.packages.filter(function (spec) {
      return !kill[Core.normalizeName(Core.parsePkgSpec(spec).name)];
    });
    if (store && state.memoryOk) {
      try { await store.setKV('packages', state.packages); } catch (e) { /* ignore */ }
    }
    renderPackageLists();
  }

  function offerRestore(echo) {
    if (state.runtime.phase !== 'ready') {
      els['restore-banner'].hidden = true;
      state.restorePending = false;
      return;
    }
    var missing = missingSavedSpecs();
    if (!missing.length) {
      els['restore-banner'].hidden = true;
      state.restorePending = false;
      return;
    }
    state.restorePending = true;
    els['restore-banner'].hidden = false;
    els['restore-text'].textContent = t('restoreBanner', { count: missing.length, list: missing.join(', ') });
    if (echo) {
      appendBlank();
      appendLine(t('restoreBannerConsole', { count: missing.length, list: missing.join(', ') }), 'banner');
      appendLine(t('restoreHint'), 'banner');
    }
  }

  async function pipInstall(specs, opts) {
    var wanted = specs.slice();
    if (!wanted.length) return false;
    var quiet = opts && opts.quiet;
    if (!quiet) wanted.forEach(function (spec) { appendLine(t('pipCollecting', { spec: spec }), 'sys'); });
    var res;
    try {
      res = await runtime.pip('install', { specs: wanted });
    } catch (err) {
      if (err && err.code === 'stopped') return false;
      appendLine(t('pipError', { message: err.message || err }), 'err');
      return false;
    }
    if (!res.ok) {
      var msg = res.error || '';
      if (/No matching distribution|PackageNotFoundError/i.test(msg)) {
        var names = wanted.map(function (s) { return Core.parsePkgSpec(s).name; }).join(', ');
        appendLine(t('pipNoMatching', { names: names }), 'err');
      } else {
        appendLine(t('pipError', { message: msg }), 'err');
      }
      return false;
    }
    state.runtime.installed = Array.isArray(res.packages) ? res.packages : [];
    var map = installedMap();
    var done = wanted.map(function (spec) {
      var p = Core.parsePkgSpec(spec);
      return p.name + '-' + (map[Core.normalizeName(p.name)] || '?');
    });
    appendLine(t('pipSuccess', { list: done.join(' ') }), 'ok');
    await persistMergePackages(wanted);
    if (wanted.some(function (spec) { return Core.normalizeName(Core.parsePkgSpec(spec).name) === 'matplotlib'; })) {
      appendLine(t('pipMatplotlib'), 'sys');
    }
    renderPackageLists();
    offerRestore(false);
    return true;
  }

  async function pipUninstall(names) {
    var res;
    try {
      res = await runtime.pip('uninstall', { names: names });
    } catch (err) {
      if (err && err.code === 'stopped') return;
      appendLine(t('pipError', { message: err.message || err }), 'err');
      return;
    }
    if (!res.ok) { appendLine(t('pipError', { message: res.error || '' }), 'err'); return; }
    state.runtime.installed = Array.isArray(res.packages) ? res.packages : [];
    if (res.removed && res.removed.length) {
      appendLine(t('pipUninstallSuccess', { names: res.removed.join(' ') }), 'ok');
      await persistRemovePackages(res.removed);
    }
    (res.failed || []).forEach(function (name) { appendLine(t('pipUninstallWarn', { name: name }), 'warn'); });
    renderPackageLists();
    offerRestore(false);
  }

  async function pipList(freeze) {
    var res;
    try { res = await runtime.pip('installed'); }
    catch (err) {
      if (err && err.code === 'stopped') return;
      appendLine(t('pipError', { message: err.message || err }), 'err');
      return;
    }
    if (!res.ok) { appendLine(t('pipError', { message: res.error || '' }), 'err'); return; }
    state.runtime.installed = Array.isArray(res.packages) ? res.packages : [];
    var rows = state.runtime.installed.slice().sort(function (a, b) { return String(a[0]).toLowerCase().localeCompare(String(b[0]).toLowerCase()); });
    if (freeze) {
      rows.forEach(function (r) { appendLine(r[0] + '==' + r[1], 'out'); });
    } else {
      appendLine(t('pipListHeader'), 'sys');
      appendLine(t('pipListRule'), 'sys');
      var width = 20;
      rows.forEach(function (r) { width = Math.max(width, String(r[0]).length + 1); });
      rows.forEach(function (r) { appendLine(String(r[0]).padEnd(width) + String(r[1]), 'out'); });
      appendLine(t('pipListCount', { n: rows.length }), 'sys');
    }
    renderRuntimeStatus();
    renderPackageLists();
  }

  async function pipShow(name) {
    if (!name) { appendLine('Usage: pip show <package>', 'warn'); return; }
    var res;
    try { res = await runtime.pip('info', { name: Core.normalizeName(name) }); }
    catch (err) {
      if (err && err.code === 'stopped') return;
      appendLine(t('pipError', { message: err.message || err }), 'err');
      return;
    }
    if (!res.ok) { appendLine(t('pipError', { message: res.error || '' }), 'err'); return; }
    if (!res.info) { appendLine(t('pipNotFound', { name: name }), 'warn'); return; }
    var info = res.info;
    ['Name', 'Version', 'Summary', 'Home-page', 'Requires'].forEach(function (k) {
      appendLine(k.padEnd(11) + ': ' + (info[k] || ''), 'out');
    });
  }

  async function restoreSaved(explicit) {
    var saved = state.packages.slice();
    if (!saved.length) {
      appendLine(t('nothingRestore'), 'sys');
      state.restorePending = false;
      els['restore-banner'].hidden = true;
      return;
    }
    if (!explicit && !state.restorePending) return;
    if (state.runtime.phase !== 'ready') { appendLine(t('runtimeNotReady'), 'warn'); return; }
    state.restorePending = false;
    els['restore-banner'].hidden = true;
    await withBusy(async function () {
      appendLine(t('restoring', { n: saved.length }), 'sys');
      await pipInstall(saved, { collect: true });
    });
    offerRestore(false);
  }

  async function withBusy(fn) {
    if (state.runtime.busy) return;
    if (state.runtime.phase !== 'ready') {
      appendLine(t('runtimeNotReady'), 'warn');
      return;
    }
    setBusy(true);
    try {
      return await fn();
    } finally {
      setBusy(false);
    }
  }

  async function handlePip(args) {
    if (!args || !args.length) {
      appendLine(t('pipUsage'), 'sys');
      return;
    }
    var cmd = String(args[0]).toLowerCase();
    var rest = args.slice(1);
    if (cmd === 'help') {
      appendLine(t('pipHelpTitle'), 'sys');
      appendLine(t('pipUsage'), 'sys');
      return;
    }
    if (cmd === 'install') {
      var plan = Core.planInstall(rest);
      if (!plan.specs.length) { appendLine(t('pipNoSpecs'), 'warn'); return; }
      var specs = plan.specs.map(function (p) { return p.spec; });
      await withBusy(function () { return pipInstall(specs, { quiet: plan.quiet }); });
      return;
    }
    if (cmd === 'uninstall' || cmd === 'remove') {
      var names = Core.planUninstall(rest);
      if (!names.length) { appendLine(t('pipUninstallUsage'), 'warn'); return; }
      await withBusy(function () { return pipUninstall(names); });
      return;
    }
    if (cmd === 'list') { await withBusy(function () { return pipList(false); }); return; }
    if (cmd === 'freeze') { await withBusy(function () { return pipList(true); }); return; }
    if (cmd === 'show') { await withBusy(function () { return pipShow(rest[0]); }); return; }
    if (cmd === 'restore') { await restoreSaved(true); return; }
    appendLine(t('pipUnknown', { cmd: args[0] }), 'warn');
  }

  /* --------------------------------------------------------------- OpenCode */

  function platformName(platform) {
    if (platform === 'macos') return t('platformMacos');
    if (platform === 'linux') return t('platformLinux');
    if (platform === 'windows') return t('platformWindows');
    return t('platformUnknown');
  }

  function appendCmdBox(id) {
    var def = Core.OC_METHODS[id];
    if (!def) return;
    var row = document.createElement('div');
    row.className = 'py-cmdbox';
    var label = document.createElement('span');
    label.className = 'py-cmdbox__label';
    label.textContent = def.label;
    row.appendChild(label);
    var code = document.createElement('code');
    code.textContent = def.cmd;
    row.appendChild(code);
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'py-cmdbox__copy';
    btn.textContent = 'copy';
    btn.setAttribute('aria-label', 'Copy command: ' + def.label);
    btn.addEventListener('click', async function () {
      var ok = await copyText(def.cmd);
      btn.classList.toggle('is-done', ok);
      btn.textContent = ok ? 'copied' : 'failed';
      setTimeout(function () { btn.textContent = 'copy'; btn.classList.remove('is-done'); }, 1600);
    });
    row.appendChild(btn);
    appendElement(row);
  }

  function appendLinkLine(text, url) {
    var div = document.createElement('div');
    div.className = 'py-line py-line--sys';
    div.appendChild(document.createTextNode(text));
    var a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.className = 'py-link';
    a.textContent = url.replace(/^https?:\/\//, '');
    div.appendChild(a);
    appendElement(div);
  }

  function showOpenCodeInstall(c) {
    var plat = Core.detectPlatform();
    var pname = platformName(plat);
    var order = Core.OC_PLATFORM_ORDER[plat] || Core.OC_PLATFORM_ORDER.unknown;
    appendBlank();
    if (c.method === 'info') {
      appendLine(t('opencodeTitle'), 'sys');
      appendLine(t('opencodeNative'), 'sys');
      appendLine(t('opencodeFastest', { platform: pname }), 'sys');
      appendCmdBox(order[0]);
      appendLinkLine(t('opencodeMore'), 'https://opencode.ai/docs#install');
      return;
    }
    appendLine(t('opencodeInstalls'), 'sys');
    appendLine(t('opencodeDetected', { platform: pname }), 'sys');
    var ids = order.slice();
    if (Core.OC_METHODS[c.method]) {
      ids = [c.method].concat(ids.filter(function (x) { return x !== c.method; }));
      if (c.exact) appendLine(t('opencodeValid'), 'ok');
    } else if (c.exact) {
      appendLine(t('opencodeValidAlt', { platform: pname }), 'ok');
    }
    ids.forEach(function (id) { appendCmdBox(id); });
    if (plat === 'linux') appendLine(t('opencodeArch'), 'sys');
    if (plat === 'windows') appendLinkLine(t('opencodeWsl'), 'https://opencode.ai/docs/windows-wsl');
    appendLinkLine(t('opencodeDocs'), 'https://opencode.ai/docs#install');
  }

  /* ----------------------------------------------------------- run / execute */

  function onRuntimeStream(channel, text) {
    handleRuntimeStream(channel, text);
  }

  async function applySnapshot(files, skipped) {
    var oldByPath = {};
    state.files.forEach(function (f) { oldByPath[f.path] = f; });
    var mapped = (files || []).map(function (incoming) {
      var old = oldByPath[incoming.path];
      if (old && old.encoding === incoming.encoding && old.data === incoming.data) {
        return Object.assign({}, incoming, { updatedAt: old.updatedAt, size: old.size });
      }
      return Object.assign({}, incoming, { updatedAt: Date.now(), size: incoming.size });
    });
    var saved = null;
    try {
      saved = await store.replaceFiles(mapped);
      state.files = sortFiles(saved);
    } catch (err) {
      if (err && err.message === 'memory-full') {
        appendLine(t('memoryFull'), 'warn');
        var fallback = [];
        mapped.forEach(function (raw) {
          var ok = Memory.validateFile(raw);
          if (ok.ok) fallback.push(ok.file);
        });
        state.files = sortFiles(fallback);
      } else {
        appendLine(t('memoryFull'), 'warn');
      }
    }
    if (skipped && skipped.length) {
      appendLine(t('skippedFiles', { list: skipped.map(function (s) { return s.path; }).join(', ') }), 'warn');
    }

    if (state.editorMode === 'file') {
      if (state.selectedFile && !state.files.some(function (f) { return f.path === state.selectedFile; })) {
        state.selectedFile = chooseSelectedFile(null);
        state.settings.selectedFile = state.selectedFile;
        persistSettings();
      }
      var file = selectedFileObj();
      if (file) {
        if (file.encoding === 'base64') {
          els['editor'].value = '';
        } else {
          var text = Memory.fileText(file);
          if (els['editor'].value !== text) {
            els['editor'].value = text;
            els['editor-gutter'].scrollTop = 0;
            els['editor'].scrollTop = 0;
          }
        }
      } else {
        els['editor'].value = '';
      }
      state.editorDirty = false;
      updateGutter();
      updateEditorChrome();
      setSaveState('saved');
    }
    renderFiles();
  }

  async function executeCode(code, opts) {
    if (state.runtime.phase !== 'ready') {
      appendLine(t('runtimeNotReady'), 'warn');
      return;
    }
    if (state.runtime.busy) { toast(t('runtimeBusy')); return; }
    if (!(await flushEditor())) return;
    if (opts && opts.label) appendHeader('▶ ' + opts.label);
    if (!opts || opts.pushToHistory !== false) pushHistory(code);
    setBusy(true);
    try {
      var res = await runtime.run(code, state.files);
      if (res.files) await applySnapshot(res.files, res.skipped);
      if (res.resultText) appendLine(res.resultText, 'out');
      (res.figures || []).forEach(appendPlot);
      if (!res.ok) appendLine(res.error || t('runError'), 'err');
    } catch (err) {
      if (!(err && err.code === 'stopped')) appendLine(t('runError') + ' ' + String(err && err.message ? err.message : err), 'err');
    } finally {
      setBusy(false);
    }
  }

  async function runEditor() {
    if (state.runtime.phase !== 'ready') { toast(t('runtimeNotReady')); return; }
    if (state.runtime.busy) { toast(t('runtimeBusy')); return; }
    var info = editorModeInfo();
    if (info.binary || !(info.snippet || info.file)) { toast(t('noCode')); return; }
    var code = els['editor'].value;
    if (!code.trim()) { toast(t('noCode')); return; }
    if (isMobileGrowth()) setMobileView('console', true);
    var label = info.snippet ? t('snippetLabel') + ': ' + info.snippet.title : info.file.path;
    await executeCode(code, { label: label, source: 'editor' });
  }

  async function handleStop() {
    if (!state.runtime.busy) return;
    runtime.stop(stoppedError());
    setBusy(false);
    appendLine(t('stopped'), 'sys');
    appendLine(t('restarting'), 'sys');
    initRuntime({ preserve: true });
  }

  /* ------------------------------------------------------------- console REPL */

  async function submitSingle(line) {
    if (state.runtime.busy) return;
    var raw = String(line == null ? '' : line);
    var trimmed = raw.trim();

    if (!state.buffer.length) {
      if (!trimmed) { appendEcho(raw, false); return; }
      var c = Core.classifyLine(raw, state.restorePending);
      if (c.kind === 'clear') { clearConsole(); return; }
      if (c.kind === 'empty') return;
      appendEcho(raw, false);

      if (c.kind === 'help') { pushHistory(raw); printHelp(); return; }
      if (c.kind === 'pythoninfo') {
        pushHistory(raw);
        appendLine('Python ' + (state.runtime.pyVersion || '3') + ' — Pyodide ' + (state.runtime.pyodideVersion || Core.PYODIDE_VERSION) + ' (WebAssembly)', 'out');
        return;
      }
      if (c.kind === 'pip') { pushHistory(raw); await handlePip(c.args); return; }
      if (c.kind === 'opencode') { pushHistory(raw); showOpenCodeInstall(c); return; }
      if (c.kind === 'answer') {
        var w = c.word;
        if (w === 'restore' || w === 'y' || w === 'yes' || w === 'si' || w === 'sì') {
          pushHistory(raw);
          await restoreSaved(true);
        } else {
          state.restorePending = false;
          els['restore-banner'].hidden = true;
          appendLine(t('restoreSkipped'), 'sys');
        }
        return;
      }
    } else {
      appendEcho(raw, true);
    }

    state.buffer.push(raw);
    var joined = state.buffer.join('\n');
    var complete = true;
    try {
      var check = await runtime.check(joined);
      complete = !!check.complete;
    } catch (e) { complete = true; }
    if (state.runtime.phase !== 'ready') complete = true;
    if (!complete) {
      setPrompt(true);
      return;
    }
    state.buffer = [];
    setPrompt(false);
    await executeCode(joined, { source: 'repl' });
  }

  async function submitLine(text) {
    var lines = String(text == null ? '' : text).replace(/\r/g, '').split('\n');
    for (var i = 0; i < lines.length; i += 1) await submitSingle(lines[i]);
  }

  function handleConsoleSubmit(e) {
    if (e) e.preventDefault();
    if (state.runtime.busy) return;
    var value = els['cmd-input'].value;
    els['cmd-input'].value = '';
    if (value.trim()) state.histIdx = -1;
    submitLine(value).then(function () {
      if (state.runtime.phase === 'ready' && !state.runtime.busy) els['cmd-input'].focus();
    });
  }

  function handleCmdKeydown(e) {
    if (e.key === 'Enter') return; // form submit handles it
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (state.buffer.length || !state.history.length) return;
      if (state.histIdx === -1) state.histIdx = state.history.length;
      state.histIdx = Math.max(0, state.histIdx - 1);
      els['cmd-input'].value = state.history[state.histIdx] || '';
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (state.buffer.length || state.histIdx === -1) return;
      state.histIdx += 1;
      if (state.histIdx >= state.history.length) { state.histIdx = -1; els['cmd-input'].value = ''; }
      else els['cmd-input'].value = state.history[state.histIdx] || '';
    } else if (e.key === 'Escape') {
      if (state.buffer.length) {
        state.buffer = [];
        setPrompt(false);
        els['cmd-input'].value = '';
        appendLine(t('blockCancelled'), 'sys');
      }
    } else if (e.key.toLowerCase() === 'l' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      clearConsole();
    }
  }

  function handleEditorKeydown(e) {
    if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (!els['editor'].readOnly) applyTabKey(e);
      return;
    }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      runEditor();
      return;
    }
    if (e.key.toLowerCase() === 's' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      setSaveState('saving');
      saveEditorNow();
    }
  }

  /* ------------------------------------------------------------- packages UI */

  function renderPackageLists() {
    if (!els['pkg-installed-list']) return;
    var installed = state.runtime.installed.slice().sort(function (a, b) {
      return String(a[0]).toLowerCase().localeCompare(String(b[0]).toLowerCase());
    });
    els['pkg-installed-list'].textContent = '';
    els['pkg-installed-count'].textContent = String(installed.length);
    installed.forEach(function (row) {
      var li = document.createElement('li');
      li.className = 'py-pkg-row';
      var name = document.createElement('span');
      name.className = 'py-pkg-row__name';
      name.textContent = row[0];
      li.appendChild(name);
      var ver = document.createElement('span');
      ver.className = 'py-pkg-row__ver';
      ver.textContent = row[1];
      li.appendChild(ver);
      var btn = cardButton(t('delete'), true, function () {
        withBusy(function () { return pipUninstall([String(row[0])]); });
      }, state.runtime.busy || state.runtime.phase !== 'ready');
      btn.setAttribute('aria-label', t('delete') + ' ' + row[0]);
      btn.textContent = '×';
      li.appendChild(btn);
      els['pkg-installed-list'].appendChild(li);
    });

    els['saved-pkg-list'].textContent = '';
    state.packages.forEach(function (spec) {
      var li = document.createElement('li');
      li.className = 'py-pkg-row';
      var name = document.createElement('span');
      name.className = 'py-pkg-row__name';
      name.textContent = spec;
      li.appendChild(name);
      var installedNow = !!installedMap()[Core.normalizeName(Core.parsePkgSpec(spec).name)];
      var stateEl = document.createElement('span');
      stateEl.className = 'py-pkg-row__ver';
      stateEl.textContent = installedNow ? '✓' : '…';
      li.appendChild(stateEl);
      var btn = cardButton('×', true, function () {
        persistRemovePackages([spec]);
        offerRestore(false);
        toast(t('packageRemoved'));
      }, state.runtime.busy);
      btn.setAttribute('aria-label', t('delete') + ' ' + spec);
      li.appendChild(btn);
      els['saved-pkg-list'].appendChild(li);
    });
    els['saved-pkgs-empty'].hidden = state.packages.length > 0;
    els['saved-pkgs-empty'].textContent = t('savedEmpty');
    if (els['btn-restore-packages']) {
      els['btn-restore-packages'].disabled = state.runtime.busy || state.runtime.phase !== 'ready' || !state.packages.length;
    }
    updateControls();
  }

  function renderPackageListsSafe() { renderPackageLists(); }

  async function handlePackageFormSubmit(e) {
    e.preventDefault();
    if (state.runtime.busy) return;
    var raw = els['pkg-input'].value.trim();
    if (!raw) return;
    var plan = Core.planInstall(Core.splitArgs(raw));
    if (!plan.specs.length) return;
    var specs = plan.specs.map(function (p) { return p.spec; });
    var ok = false;
    await withBusy(async function () {
      ok = await pipInstall(specs, { quiet: true });
    });
    if (ok) {
      els['pkg-input'].value = '';
      toast(t('pipSuccess', { list: specs.join(' ') }));
    }
    renderPackageLists();
  }

  function openPackagesDialog() {
    closeMemory(false);
    renderPackageLists();
    if (!els['packages-dialog'].open) els['packages-dialog'].showModal();
  }

  /* ------------------------------------------------------------------ events */

  function bindEvents() {
    // editor
    els['editor'].addEventListener('input', onEditorInput);
    els['editor'].addEventListener('scroll', function () { els['editor-gutter'].scrollTop = els['editor'].scrollTop; });
    els['editor'].addEventListener('keydown', handleEditorKeydown);
    els['btn-run'].addEventListener('click', runEditor);
    els['btn-stop'].addEventListener('click', handleStop);
    els['btn-console-stop'].addEventListener('click', handleStop);
    els['btn-download-file'].addEventListener('click', downloadCurrent);
    els['btn-binary-download'].addEventListener('click', downloadCurrent);
    els['btn-rename-file'].addEventListener('click', renameSelectedFile);
    els['btn-delete-file'].addEventListener('click', deleteSelectedFile);
    els['btn-empty-new'].addEventListener('click', createNewFile);

    // memory files
    els['btn-new-file'].addEventListener('click', createNewFile);
    els['btn-upload'].addEventListener('click', function () { els['file-upload'].click(); });
    els['file-upload'].addEventListener('change', function () { handleUploadFiles(els['file-upload'].files); });
    els['btn-export'].addEventListener('click', exportMemory);
    els['btn-import'].addEventListener('click', function () { els['memory-import-input'].click(); });
    els['memory-import-input'].addEventListener('change', function () {
      var f = els['memory-import-input'].files && els['memory-import-input'].files[0];
      els['memory-import-input'].value = '';
      if (f) importMemoryFile(f);
    });
    els['btn-clear-memory'].addEventListener('click', clearAllMemory);

    // snippets + history
    els['btn-save-snippet'].addEventListener('click', saveCurrentAsSnippet);
    els['snippet-search'].addEventListener('input', renderSnippets);
    els['history-search'].addEventListener('input', renderHistory);
    els['btn-clear-history'].addEventListener('click', clearHistory);

    // memory drawer
    els['btn-memory'].addEventListener('click', function () {
      if (state.memoryOpen) closeMemory(true); else openMemory();
    });
    els['btn-close-memory'].addEventListener('click', function () { closeMemory(true); });
    els['drawer-backdrop'].addEventListener('click', function () { closeMemory(true); });
    els['memory-tabs'] = $('.py-memory-tabs');
    els.memoryTabs.forEach(function (tab) {
      tab.addEventListener('click', function () { setMemoryTab(tab.dataset.memoryTab); });
      tab.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        var tabs = ['files', 'snippets', 'history'];
        var idx = tabs.indexOf(tab.dataset.memoryTab);
        var next = tabs[(idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
        setMemoryTab(next);
        var nextTab = els.memoryTabs.find(function (x) { return x.dataset.memoryTab === next; });
        if (nextTab) nextTab.focus();
      });
    });
    window.addEventListener('resize', syncMemoryMode);
    window.matchMedia('(max-width: 1199px)').addEventListener('change', syncMemoryMode);

    // mobile tabs
    els.mobileTabs.forEach(function (tab) {
      tab.addEventListener('click', function () { setMobileView(tab.dataset.mobileView); });
    });

    // console
    els['console-form'].addEventListener('submit', handleConsoleSubmit);
    els['cmd-input'].addEventListener('keydown', handleCmdKeydown);
    els['btn-clear-console'].addEventListener('click', clearConsole);
    els['btn-copy-console'].addEventListener('click', async function () {
      var ok = await copyText(els['terminal'].innerText || els['terminal'].textContent || '');
      toast(ok ? t('copied') : t('copyFailed'));
    });

    // packages
    els['btn-packages'].addEventListener('click', openPackagesDialog);
    els['packages-close'].addEventListener('click', function () { els['packages-dialog'].close(); });
    els['packages-dialog'].addEventListener('click', function (e) {
      if (e.target === els['packages-dialog']) els['packages-dialog'].close();
    });
    els['pkg-form'].addEventListener('submit', handlePackageFormSubmit);
    els['btn-restore-packages'].addEventListener('click', function () { restoreSaved(true); });
    els['btn-freeze-copy'].addEventListener('click', async function () {
      var lines = state.runtime.installed.slice().sort(function (a, b) {
        return String(a[0]).toLowerCase().localeCompare(String(b[0]).toLowerCase());
      }).map(function (r) { return r[0] + '==' + r[1]; });
      var ok = await copyText(lines.join('\n'));
      toast(ok ? t('copied') : t('copyFailed'));
    });

    // restore banner
    els['btn-restore'].addEventListener('click', function () { restoreSaved(true); });
    els['btn-skip-restore'].addEventListener('click', function () {
      state.restorePending = false;
      els['restore-banner'].hidden = true;
      appendLine(t('restoreSkipped'), 'sys');
    });

    // language changes from the shared shell
    window.addEventListener('project:langchange', function (e) {
      var next = e && e.detail && e.detail.lang;
      if (!next) return;
      state.lang = next;
      applyStaticI18n();
      renderRuntimeStatus();
      updateControls();
      updateGutter();
      updateEditorChrome();
      renderFiles();
      renderSnippets();
      renderHistory();
      renderPackageLists();
      setSaveState(state.editorDirty ? 'saving' : 'saved');
      if (state.runtime.phase === 'ready') {
        if (state.runtime.busy) renderRuntimeStatus();
        offerRestore(false);
      }
    });

    // global escape closes the mobile memory sheet
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.memoryOpen) closeMemory(true);
    });
  }

  /* ------------------------------------------------------------------- boot */

  function getInitialLang() {
    try {
      if (window.ProjectShell && typeof window.ProjectShell.getLang === 'function') return window.ProjectShell.getLang();
    } catch (e) { /* ignore */ }
    var stored = '';
    try { stored = localStorage.getItem('pf.lang') || ''; } catch (e) { /* ignore */ }
    if (stored === 'it' || stored === 'en') return stored;
    var nav = (navigator.language || 'en').slice(0, 2).toLowerCase();
    return nav === 'it' ? 'it' : 'en';
  }

  async function boot() {
    cacheEls();
    state.lang = getInitialLang();
    applyStaticI18n();
    initInputDialog();
    bindEvents();
    setMemoryTab('files');
    syncMemoryMode();
    runtime = new RuntimeClient({
      onStatus: setRuntimePhaseDetail,
      onStream: onRuntimeStream
    });

    window.__pyLab = {
      getState: function () {
        return {
          ready: state.runtime.phase === 'ready',
          phase: state.runtime.phase,
          busy: state.runtime.busy,
          lang: state.lang,
          pyVersion: state.runtime.pyVersion,
          pyodideVersion: state.runtime.pyodideVersion,
          files: state.files.map(function (f) { return { path: f.path, size: f.size, encoding: f.encoding }; }),
          snippets: state.snippets.map(function (s) { return { id: s.id, title: s.title }; }),
          history: state.history.slice(),
          packages: state.packages.slice(),
          installedCount: state.runtime.installed.length,
          selectedFile: state.selectedFile,
          editorMode: state.editorMode,
          activeSnippetId: state.activeSnippetId,
          activeMemoryTab: state.activeMemoryTab,
          mobileView: state.mobileView,
          memoryOpen: state.memoryOpen,
          restorePending: state.restorePending
        };
      }
    };

    await initMemory();

    if (!state.settings) state.settings = Object.assign({}, Memory.DEFAULT_SETTINGS);
    setMobileView(state.mobileView, true);
    setMemoryTab('files');
    syncMemoryMode();
    setSaveState('saved');
    updateGutter();
    updateEditorChrome();
    renderFiles();
    renderSnippets();
    renderHistory();
    renderPackageLists();
    renderRuntimeStatus();
    updateControls();
    setPrompt(false);

    initRuntime();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
