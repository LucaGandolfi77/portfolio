/* Payamazadi — EN / IT / FA with RTL, Persian digits and Jalali date helpers */

const DICT = {
  en: {
    skip: 'Skip to content',
    title: 'Payamazadi',
    eyebrow: 'Persian glass messenger',
    tagline: 'Messages find a way — peer to peer, no account, no cloud.',
    iranianMode: 'Iranian mode',
    settings: 'Settings',
    close: 'Close',
    cancel: 'Cancel',
    confirm: 'Confirm',
    delete: 'Delete',
    retry: 'Retry',
    copy: 'Copy',
    copied: 'Copied',
    copyFailed: 'Could not copy',
    share: 'Share',
    shareUnavailable: 'Sharing is not available',
    saved: 'Saved',
    online: 'Online',
    offline: 'Offline',
    connecting: 'Connecting…',
    connected: 'Connected',
    idle: 'Ready',
    seen: 'Seen',
    offlineShort: 'Offline',
    you: 'You',
    nodeId: 'Node ID',
    copyNodeId: 'Copy node ID',
    nodeIdCopied: 'Node ID copied',
    identityTitle: 'Your identity',
    identityHint: 'Stored only in this browser. The key never leaves your device.',
    nicknameLabel: 'Display name',
    nicknamePlaceholder: 'Your name',
    saveNickname: 'Save name',
    nicknameSaved: 'Name updated',
    heroTitle: 'Messages that find a way',
    heroLead: 'A local-first messenger in a Persian glass. Connect two peers with a QR code and no server, join a room code, or talk between tabs on this device.',
    featureLocal: 'No account, no cloud',
    featureOffline: 'Works offline',
    featurePersian: 'Persian mode · RTL',
    connectTitle: 'Start a conversation',
    offlinePairTitle: 'Offline pair',
    offlinePairLead: 'WebRTC invite and answer exchanged by QR or text. No signaling server needed on the same Wi-Fi or hotspot.',
    offlinePairBtn: 'Pair with QR / text',
    roomTitle: 'Room code',
    roomLead: 'Create a room or join with a code. Local tabs connect instantly; remote peers use optional PeerJS signaling you can configure.',
    roomPlaceholder: 'ROOM CODE',
    createRoom: 'Create room',
    joinRoom: 'Join room',
    roomHint: 'Same-device tabs join automatically. For remote peers configure signaling in Settings or pair offline with QR.',
    recentTitle: 'Recent conversations',
    recentEmpty: 'No conversations yet.',
    recentOpen: 'Open',
    recentLocal: 'Local tab',
    recentOffline: 'Offline pair',
    recentRoom: 'Room',
    recentMessages: '{n} messages',
    deleteConversation: 'Delete conversation',
    rtcTitle: 'Offline pair',
    rtcLead: 'No signaling server: exchange the invite and the answer by QR code or copy & paste. Works on the same local network or hotspot.',
    rtcOfferTab: 'Create invite',
    rtcJoinTab: 'Answer invite',
    rtcCreateInvite: 'Create invite',
    rtcInviteHint: 'Show this QR to the other peer or send the text. Then paste their answer below.',
    rtcOfferReady: 'Invite ready',
    rtcCopyOffer: 'Copy invite',
    rtcAnswerLabel: 'Paste their answer',
    rtcAnswerPlaceholder: 'Paste the answer token here…',
    rtcConnectBtn: 'Complete connection',
    rtcInviteLabel: 'Paste their invite',
    rtcInvitePlaceholder: 'Paste the invite token here…',
    rtcAcceptInvite: 'Create answer',
    rtcAnswerReady: 'Answer ready — send it back to the peer',
    rtcCopyAnswer: 'Copy answer',
    rtcScanQr: 'Scan QR',
    rtcScanTitle: 'Scan invite QR',
    rtcScanHint: 'Point the camera at the other peer’s QR code.',
    rtcScanError: 'Could not read a QR code from the camera.',
    rtcScanUnsupported: 'Camera scanning is not available in this browser.',
    rtcQrTooLarge: 'This token is too large for a single QR. Use copy and paste instead.',
    rtcGathering: 'Collecting network candidates…',
    rtcWaiting: 'Waiting for the answer…',
    rtcConnecting: 'Connecting peers…',
    rtcConnected: 'Peers connected',
    rtcTimeout: 'The connection timed out. Create a new invite and try again.',
    rtcBadPackage: 'Invalid invite or answer token.',
    rtcConnectionFailed: 'WebRTC connection failed.',
    rtcNoRtc: 'WebRTC is not available in this browser.',
    rtcNewInvite: 'New invite',
    roomInvalid: 'Enter a room code of 4–8 letters or numbers.',
    roomJoining: 'Joining room…',
    roomCreated: 'Room {code} ready. Share the code or open another tab on this device.',
    roomJoined: 'Joined room {code}.',
    roomLocalHint: 'Tabs on this device connect directly. Add signaling in Settings for peers on other networks.',
    roomTimeout: 'Signaling timed out. On the same device local tabs still work; for remote peers check Settings → Signaling.',
    roomUnavailable: 'Room host not found or signaling unreachable.',
    roomError: 'Room connection error: {msg}',
    roomClosed: 'Room connection closed.',
    roomCopyCode: 'Copy room code',
    roomCodeCopied: 'Room code copied',
    roomSignalingOff: 'Remote signaling is not configured; using local tabs only.',
    conversationEmptyTitle: 'Conversation ready',
    conversationEmptyLead: 'Write a message. Messages are stored on this device and queued while peers are offline.',
    composerPlaceholder: 'Write a message…',
    send: 'Send',
    sendHint: 'Enter to send · Shift+Enter for a new line',
    offlineQueueNotice: 'No peer is online. Messages will stay queued on this device.',
    offlineQueueCount: '{n} queued',
    encryptedBadge: 'Encrypted',
    lockedBadge: 'Locked',
    encryptedNotice: 'End-to-end passphrase active for this conversation.',
    lockedMessage: 'Encrypted message — enter the passphrase to read it.',
    noPassphraseNotice: 'This message is encrypted. Open the lock to enter the passphrase.',
    senderYou: 'You',
    pending: 'Queued',
    sent: 'Sent',
    delivered: 'Delivered',
    failed: 'Not delivered',
    retrySend: 'Send again',
    copyMessage: 'Copy message',
    messageCopied: 'Message copied',
    members: '{n} peers',
    memberOne: '{n} peer',
    peersTitle: 'Peers in this conversation',
    noPeersConnected: 'No peer is online yet.',
    peerOnline: 'online',
    peerOffline: 'offline',
    peerLocal: 'local tab',
    peerWebrtc: 'direct WebRTC',
    peerPeerjs: 'room relay',
    peerRelayed: 'relayed · {n} hops',
    topologyTitle: 'Network topology',
    topologyHint: 'Live graph of peers and relay hops.',
    topologyLabel: 'Network topology graph',
    statsPeers: 'Peers',
    statsMessages: 'Messages',
    statsRoutes: 'Links',
    dayToday: 'Today',
    dayYesterday: 'Yesterday',
    daySeparator: '{date}',
    e2eeTitle: 'Conversation lock',
    e2eeLead: 'Optional end-to-end passphrase. Messages are encrypted with AES-GCM before leaving this device; the passphrase is never saved.',
    e2eePassphrasePlaceholder: 'Passphrase',
    e2eeConfirmPlaceholder: 'Repeat passphrase',
    e2eeApply: 'Lock conversation',
    e2eeUnlock: 'Unlock',
    e2eeDisable: 'Remove lock',
    e2eeStatusOn: 'Encrypted conversation is unlocked',
    e2eeStatusOff: 'No passphrase set',
    e2eeStatusLocked: 'Locked — enter the passphrase to read new messages',
    e2eeMismatch: 'Passphrases do not match.',
    e2eeTooShort: 'Use at least 6 characters.',
    e2eeApplied: 'Conversation locked with a passphrase.',
    e2eeUnlocked: 'Conversation unlocked.',
    e2eeDisabled: 'Passphrase removed for new messages.',
    e2eeNeedsPassphrase: 'Enter the passphrase first.',
    e2eeWrong: 'Wrong passphrase or corrupted message.',
    e2eeUnlockMessages: 'Unlocked {n} messages.',
    settingsTitle: 'Settings',
    settingsLead: 'Connection, privacy and local data.',
    settingsIranian: 'Iranian mode',
    settingsIranianHint: 'Turquoise, lapis and saffron glass with girih motifs and Persian-inspired ornaments.',
    networkTitle: 'Network & signaling',
    signalingHost: 'PeerJS signaling host',
    signalingPort: 'Port',
    signalingSecure: 'Use TLS (wss/https)',
    signalingPath: 'Path',
    signalingHint: 'Optional. Leave defaults for public PeerJS or enter your self-hosted PeerServer. Offline QR pairing never uses this.',
    iceLabel: 'STUN / TURN servers',
    iceHint: 'One per line: stun:host:port or turn:host:port | username | credential. Leave empty for link-local WebRTC only.',
    settingsSave: 'Save settings',
    settingsSaved: 'Settings saved',
    backupTitle: 'Local data',
    exportBackup: 'Export backup',
    importBackup: 'Import backup',
    backupExported: 'Backup exported',
    backupImported: 'Backup imported',
    backupInvalid: 'Invalid backup file.',
    wipeData: 'Erase all local data',
    wipeConfirmTitle: 'Erase all local data?',
    wipeConfirmText: 'Identity, conversations, messages and settings on this device will be deleted. This cannot be undone.',
    wipeDone: 'Local data erased',
    diagnosticsTitle: 'Diagnostics',
    diagnosticsEmpty: 'No events yet.',
    privacyTitle: 'Privacy & limits',
    privacyText: 'No account, analytics or cloud. Identity keys and messages stay in this browser.',
    privacyLimits: 'Direct WebRTC peers and any configured TURN server can see network metadata. A passphrase protects message content through relays, not your device if unlocked. There is no anonymity guarantee.',
    footer: 'A Project Kit 2026 app · Messages stay on your device',
    projectsLink: 'All projects',
    storageUnavailable: 'Local storage unavailable: data will be lost on reload.',
    cryptoUnavailable: 'Web Crypto is not available in this browser.',
    identityCreated: 'New local identity created',
    identityFailed: 'Could not create a local identity.',
    genericError: 'Something went wrong. Try again.',
    qrCanvasLabel: 'QR code for the pairing token',
    iconStar: 'Payamazadi star',
    guestName: 'Wayfarer {n}',
    dragRotate: 'Drag to rotate',
    stageAlt: 'Persian glass Shamseh medallion with turquoise, lapis and saffron glass, modelled with Blender',
    signalingEnabled: 'Use remote signaling (PeerJS)',
    leaveConversation: 'Back to start',
    chatTab: 'Chat',
    peersTab: 'Peers',
    connectTab: 'Connect'
  },
  it: {
    skip: 'Vai al contenuto',
    title: 'Payamazadi',
    eyebrow: 'Messaggero in vetro persiano',
    tagline: 'I messaggi trovano la strada — peer to peer, senza account né cloud.',
    iranianMode: 'Modalità iraniana',
    settings: 'Impostazioni',
    close: 'Chiudi',
    cancel: 'Annulla',
    confirm: 'Conferma',
    delete: 'Elimina',
    retry: 'Riprova',
    copy: 'Copia',
    copied: 'Copiato',
    copyFailed: 'Impossibile copiare',
    share: 'Condividi',
    shareUnavailable: 'Condivisione non disponibile',
    saved: 'Salvato',
    online: 'In linea',
    offline: 'Non in linea',
    connecting: 'Connessione…',
    connected: 'Connesso',
    idle: 'Pronto',
    seen: 'Visto',
    offlineShort: 'Offline',
    you: 'Tu',
    nodeId: 'ID nodo',
    copyNodeId: 'Copia ID nodo',
    nodeIdCopied: 'ID nodo copiato',
    identityTitle: 'La tua identità',
    identityHint: 'Salvata solo in questo browser. La chiave non lascia il tuo dispositivo.',
    nicknameLabel: 'Nome visualizzato',
    nicknamePlaceholder: 'Il tuo nome',
    saveNickname: 'Salva nome',
    nicknameSaved: 'Nome aggiornato',
    heroTitle: 'Messaggi che trovano la strada',
    heroLead: 'Un messenger locale in vetro persiano. Collega due peer con un codice QR senza server, entra con un codice stanza o parla tra schede su questo dispositivo.',
    featureLocal: 'Nessun account o cloud',
    featureOffline: 'Funziona offline',
    featurePersian: 'Modalità persiana · RTL',
    connectTitle: 'Inizia una conversazione',
    offlinePairTitle: 'Accoppiamento offline',
    offlinePairLead: 'Invito e risposta WebRTC scambiati via QR o testo. Nessun server di signaling sulla stessa Wi-Fi o hotspot.',
    offlinePairBtn: 'Accoppia con QR / testo',
    roomTitle: 'Codice stanza',
    roomLead: 'Crea una stanza o entra con un codice. Le schede locali si collegano subito; i peer remoti usano signaling PeerJS opzionale e configurabile.',
    roomPlaceholder: 'CODICE STANZA',
    createRoom: 'Crea stanza',
    joinRoom: 'Entra nella stanza',
    roomHint: 'Le schede sullo stesso dispositivo entrano automaticamente. Per peer remoti configura il signaling nelle Impostazioni o accoppia offline con QR.',
    recentTitle: 'Conversazioni recenti',
    recentEmpty: 'Ancora nessuna conversazione.',
    recentOpen: 'Apri',
    recentLocal: 'Scheda locale',
    recentOffline: 'Accoppiamento offline',
    recentRoom: 'Stanza',
    recentMessages: '{n} messaggi',
    deleteConversation: 'Elimina conversazione',
    rtcTitle: 'Accoppiamento offline',
    rtcLead: 'Nessun server di signaling: scambia invito e risposta con codice QR o copia e incolla. Funziona sulla stessa rete locale o hotspot.',
    rtcOfferTab: 'Crea invito',
    rtcJoinTab: 'Rispondi all’invito',
    rtcCreateInvite: 'Crea invito',
    rtcInviteHint: 'Mostra questo QR all’altro peer o invia il testo. Poi incolla la sua risposta qui sotto.',
    rtcOfferReady: 'Invito pronto',
    rtcCopyOffer: 'Copia invito',
    rtcAnswerLabel: 'Incolla la risposta',
    rtcAnswerPlaceholder: 'Incolla qui il token di risposta…',
    rtcConnectBtn: 'Completa connessione',
    rtcInviteLabel: 'Incolla il suo invito',
    rtcInvitePlaceholder: 'Incolla qui il token di invito…',
    rtcAcceptInvite: 'Crea risposta',
    rtcAnswerReady: 'Risposta pronta — rimandala al peer',
    rtcCopyAnswer: 'Copia risposta',
    rtcScanQr: 'Scansiona QR',
    rtcScanTitle: 'Scansiona QR invito',
    rtcScanHint: 'Inquadra il codice QR dell’altro peer.',
    rtcScanError: 'Impossibile leggere un codice QR dalla fotocamera.',
    rtcScanUnsupported: 'La scansione da fotocamera non è disponibile in questo browser.',
    rtcQrTooLarge: 'Token troppo grande per un singolo QR. Usa copia e incolla.',
    rtcGathering: 'Raccolta dei candidati di rete…',
    rtcWaiting: 'In attesa della risposta…',
    rtcConnecting: 'Connessione peer…',
    rtcConnected: 'Peer connessi',
    rtcTimeout: 'Connessione scaduta. Crea un nuovo invito e riprova.',
    rtcBadPackage: 'Token invito o risposta non valido.',
    rtcConnectionFailed: 'Connessione WebRTC non riuscita.',
    rtcNoRtc: 'WebRTC non disponibile in questo browser.',
    rtcNewInvite: 'Nuovo invito',
    roomInvalid: 'Inserisci un codice stanza di 4–8 lettere o numeri.',
    roomJoining: 'Ingresso nella stanza…',
    roomCreated: 'Stanza {code} pronta. Condividi il codice o apri un’altra scheda su questo dispositivo.',
    roomJoined: 'Entrato nella stanza {code}.',
    roomLocalHint: 'Le schede su questo dispositivo si collegano direttamente. Aggiungi signaling nelle Impostazioni per peer su altre reti.',
    roomTimeout: 'Signaling scaduto. Le schede locali funzionano comunque; per peer remoti controlla Impostazioni → Signaling.',
    roomUnavailable: 'Host della stanza non trovato o signaling irraggiungibile.',
    roomError: 'Errore connessione stanza: {msg}',
    roomClosed: 'Connessione stanza chiusa.',
    roomCopyCode: 'Copia codice stanza',
    roomCodeCopied: 'Codice stanza copiato',
    roomSignalingOff: 'Signaling remoto non configurato; uso solo schede locali.',
    conversationEmptyTitle: 'Conversazione pronta',
    conversationEmptyLead: 'Scrivi un messaggio. I messaggi restano su questo dispositivo e vengono messi in coda mentre i peer sono offline.',
    composerPlaceholder: 'Scrivi un messaggio…',
    send: 'Invia',
    sendHint: 'Invio per spedire · Shift+Invio per andare a capo',
    offlineQueueNotice: 'Nessun peer in linea. I messaggi restano in coda su questo dispositivo.',
    offlineQueueCount: '{n} in coda',
    encryptedBadge: 'Cifrato',
    lockedBadge: 'Bloccato',
    encryptedNotice: 'Passphrase end-to-end attiva per questa conversazione.',
    lockedMessage: 'Messaggio cifrato — inserisci la passphrase per leggerlo.',
    noPassphraseNotice: 'Questo messaggio è cifrato. Apri il lucchetto per inserire la passphrase.',
    senderYou: 'Tu',
    pending: 'In coda',
    sent: 'Inviato',
    delivered: 'Consegnato',
    failed: 'Non consegnato',
    retrySend: 'Invia di nuovo',
    copyMessage: 'Copia messaggio',
    messageCopied: 'Messaggio copiato',
    members: '{n} peer',
    memberOne: '{n} peer',
    peersTitle: 'Peer in questa conversazione',
    noPeersConnected: 'Nessun peer in linea.',
    peerOnline: 'in linea',
    peerOffline: 'offline',
    peerLocal: 'scheda locale',
    peerWebrtc: 'WebRTC diretto',
    peerPeerjs: 'relay stanza',
    peerRelayed: 'relay · {n} hop',
    topologyTitle: 'Topologia di rete',
    topologyHint: 'Grafo live di peer e hop di relay.',
    topologyLabel: 'Grafo topologia di rete',
    statsPeers: 'Peer',
    statsMessages: 'Messaggi',
    statsRoutes: 'Collegamenti',
    dayToday: 'Oggi',
    dayYesterday: 'Ieri',
    daySeparator: '{date}',
    e2eeTitle: 'Lucchetto conversazione',
    e2eeLead: 'Passphrase end-to-end opzionale. I messaggi vengono cifrati con AES-GCM prima di lasciare il dispositivo; la passphrase non viene mai salvata.',
    e2eePassphrasePlaceholder: 'Passphrase',
    e2eeConfirmPlaceholder: 'Ripeti passphrase',
    e2eeApply: 'Blocca conversazione',
    e2eeUnlock: 'Sblocca',
    e2eeDisable: 'Rimuovi lucchetto',
    e2eeStatusOn: 'Conversazione cifrata sbloccata',
    e2eeStatusOff: 'Nessuna passphrase impostata',
    e2eeStatusLocked: 'Bloccata — inserisci la passphrase per leggere i nuovi messaggi',
    e2eeMismatch: 'Le passphrase non coincidono.',
    e2eeTooShort: 'Usa almeno 6 caratteri.',
    e2eeApplied: 'Conversazione bloccata con passphrase.',
    e2eeUnlocked: 'Conversazione sbloccata.',
    e2eeDisabled: 'Passphrase rimossa per i nuovi messaggi.',
    e2eeNeedsPassphrase: 'Inserisci prima la passphrase.',
    e2eeWrong: 'Passphrase errata o messaggio corrotto.',
    e2eeUnlockMessages: 'Sbloccati {n} messaggi.',
    settingsTitle: 'Impostazioni',
    settingsLead: 'Connessione, privacy e dati locali.',
    settingsIranian: 'Modalità iraniana',
    settingsIranianHint: 'Vetro turchese, lapislazzuli e zafferano con motivi girih e ornamenti persiani.',
    networkTitle: 'Rete e signaling',
    signalingHost: 'Host signaling PeerJS',
    signalingPort: 'Porta',
    signalingSecure: 'Usa TLS (wss/https)',
    signalingPath: 'Percorso',
    signalingHint: 'Opzionale. Lascia i default per PeerJS pubblico o inserisci il tuo PeerServer. L’accoppiamento QR offline non lo usa.',
    iceLabel: 'Server STUN / TURN',
    iceHint: 'Uno per riga: stun:host:porta oppure turn:host:porta | utente | credenziale. Vuoto = solo WebRTC link-local.',
    settingsSave: 'Salva impostazioni',
    settingsSaved: 'Impostazioni salvate',
    backupTitle: 'Dati locali',
    exportBackup: 'Esporta backup',
    importBackup: 'Importa backup',
    backupExported: 'Backup esportato',
    backupImported: 'Backup importato',
    backupInvalid: 'File di backup non valido.',
    wipeData: 'Cancella tutti i dati locali',
    wipeConfirmTitle: 'Cancellare tutti i dati locali?',
    wipeConfirmText: 'Identità, conversazioni, messaggi e impostazioni su questo dispositivo verranno eliminati. L’operazione è irreversibile.',
    wipeDone: 'Dati locali cancellati',
    diagnosticsTitle: 'Diagnostica',
    diagnosticsEmpty: 'Nessun evento.',
    privacyTitle: 'Privacy e limiti',
    privacyText: 'Nessun account, analytics o cloud. Chiavi identità e messaggi restano in questo browser.',
    privacyLimits: 'I peer WebRTC diretti e un eventuale server TURN possono vedere metadati di rete. La passphrase protegge il contenuto attraverso i relay, non il dispositivo se sbloccato. Nessuna garanzia di anonimato.',
    footer: 'Un’app Project Kit 2026 · I messaggi restano sul tuo dispositivo',
    projectsLink: 'Tutti i progetti',
    storageUnavailable: 'Storage locale non disponibile: i dati andranno persi al reload.',
    cryptoUnavailable: 'Web Crypto non disponibile in questo browser.',
    identityCreated: 'Nuova identità locale creata',
    identityFailed: 'Impossibile creare l’identità locale.',
    genericError: 'Qualcosa è andato storto. Riprova.',
    qrCanvasLabel: 'Codice QR del token di accoppiamento',
    iconStar: 'Stella Payamazadi',
    guestName: 'Viandante {n}',
    dragRotate: 'Trascina per ruotare',
    stageAlt: 'Medaglione Shamseh in vetro persiano turchese, lapislazzuli e zafferano, modellato con Blender',
    signalingEnabled: 'Usa signaling remoto (PeerJS)',
    leaveConversation: 'Torna all’inizio',
    chatTab: 'Chat',
    peersTab: 'Peer',
    connectTab: 'Connessione'
  },
  fa: {
    skip: 'رفتن به محتوا',
    title: 'پیام‌آزادی',
    eyebrow: 'پیام‌رسان شیشه‌ای ایرانی',
    tagline: 'پیام راه خود را پیدا می‌کند — همتا به همتا، بدون حساب و ابر.',
    iranianMode: 'حالت ایرانی',
    settings: 'تنظیمات',
    close: 'بستن',
    cancel: 'انصراف',
    confirm: 'تأیید',
    delete: 'حذف',
    retry: 'تلاش دوباره',
    copy: 'کپی',
    copied: 'کپی شد',
    copyFailed: 'کپی نشد',
    share: 'اشتراک‌گذاری',
    shareUnavailable: 'اشتراک‌گذاری در دسترس نیست',
    saved: 'ذخیره شد',
    online: 'آنلاین',
    offline: 'آفلاین',
    connecting: 'در حال اتصال…',
    connected: 'متصل',
    idle: 'آماده',
    seen: 'دیده شد',
    offlineShort: 'آفلاین',
    you: 'شما',
    nodeId: 'شناسهٔ گره',
    copyNodeId: 'کپی شناسهٔ گره',
    nodeIdCopied: 'شناسه کپی شد',
    identityTitle: 'هویت شما',
    identityHint: 'فقط در همین مرورگر ذخیره می‌شود. کلید از دستگاه شما بیرون نمی‌رود.',
    nicknameLabel: 'نام نمایشی',
    nicknamePlaceholder: 'نام شما',
    saveNickname: 'ذخیرهٔ نام',
    nicknameSaved: 'نام به‌روز شد',
    heroTitle: 'پیام‌هایی که راه خود را پیدا می‌کنند',
    heroLead: 'یک پیام‌رسان محلی در شیشهٔ ایرانی. دو همتا را با کد QR و بدون سرور وصل کنید، با کد اتاق وارد شوید یا میان زبانه‌های همین دستگاه گفت‌وگو کنید.',
    featureLocal: 'بدون حساب و ابر',
    featureOffline: 'کار در حالت آفلاین',
    featurePersian: 'حالت فارسی · راست‌به‌چپ',
    connectTitle: 'شروع گفت‌وگو',
    offlinePairTitle: 'اتصال آفلاین',
    offlinePairLead: 'تبادل پیشنهاد و پاسخ WebRTC با QR یا متن. روی همان وای‌فای یا هات‌اسپات به سرور سیگنالینگ نیازی نیست.',
    offlinePairBtn: 'اتصال با QR / متن',
    roomTitle: 'کد اتاق',
    roomLead: 'اتاق بسازید یا با کد وارد شوید. زبانه‌های همین دستگاه فوری وصل می‌شوند؛ همتاهای دور از سیگنالینگ اختیاری PeerJS استفاده می‌کنند.',
    roomPlaceholder: 'کد اتاق',
    createRoom: 'ساخت اتاق',
    joinRoom: 'ورود به اتاق',
    roomHint: 'زبانه‌های همین دستگاه خودکار وارد می‌شوند. برای همتاهای دور، سیگنالینگ را در تنظیمات پیکربندی کنید یا آفلاین با QR وصل شوید.',
    recentTitle: 'گفت‌وگوهای اخیر',
    recentEmpty: 'هنوز گفت‌وگویی نیست.',
    recentOpen: 'باز کردن',
    recentLocal: 'زبانهٔ محلی',
    recentOffline: 'اتصال آفلاین',
    recentRoom: 'اتاق',
    recentMessages: '{n} پیام',
    deleteConversation: 'حذف گفت‌وگو',
    rtcTitle: 'اتصال آفلاین',
    rtcLead: 'بدون سرور سیگنالینگ: پیشنهاد و پاسخ را با کد QR یا کپی و چسباندن رد و بدل کنید. روی شبکهٔ محلی یا هات‌اسپات کار می‌کند.',
    rtcOfferTab: 'ساخت پیشنهاد',
    rtcJoinTab: 'پاسخ به پیشنهاد',
    rtcCreateInvite: 'ساخت پیشنهاد',
    rtcInviteHint: 'این QR را به همتا نشان دهید یا متن را بفرستید؛ سپس پاسخ او را پایین بچسبانید.',
    rtcOfferReady: 'پیشنهاد آماده است',
    rtcCopyOffer: 'کپی پیشنهاد',
    rtcAnswerLabel: 'پاسخ همتا را بچسبانید',
    rtcAnswerPlaceholder: 'توکن پاسخ را اینجا بچسبانید…',
    rtcConnectBtn: 'تکمیل اتصال',
    rtcInviteLabel: 'پیشنهاد همتا را بچسبانید',
    rtcInvitePlaceholder: 'توکن پیشنهاد را اینجا بچسبانید…',
    rtcAcceptInvite: 'ساخت پاسخ',
    rtcAnswerReady: 'پاسخ آماده است — آن را برای همتا بفرستید',
    rtcCopyAnswer: 'کپی پاسخ',
    rtcScanQr: 'اسکن QR',
    rtcScanTitle: 'اسکن QR پیشنهاد',
    rtcScanHint: 'دوربین را روی کد QR همتا بگیرید.',
    rtcScanError: 'خواندن کد QR از دوربین ممکن نشد.',
    rtcScanUnsupported: 'اسکن با دوربین در این مرورگر پشتیبانی نمی‌شود.',
    rtcQrTooLarge: 'این توکن برای یک QR بزرگ است؛ از کپی و چسباندن استفاده کنید.',
    rtcGathering: 'جمع‌آوری نامزدهای شبکه…',
    rtcWaiting: 'در انتظار پاسخ…',
    rtcConnecting: 'در حال اتصال همتاها…',
    rtcConnected: 'همتاها متصل شدند',
    rtcTimeout: 'اتصال منقضی شد. پیشنهاد تازه بسازید و دوباره تلاش کنید.',
    rtcBadPackage: 'توکن پیشنهاد یا پاسخ نامعتبر است.',
    rtcConnectionFailed: 'اتصال WebRTC ناموفق بود.',
    rtcNoRtc: 'WebRTC در این مرورگر در دسترس نیست.',
    rtcNewInvite: 'پیشنهاد تازه',
    roomInvalid: 'کد اتاق ۴ تا ۸ حرف یا رقم وارد کنید.',
    roomJoining: 'در حال ورود به اتاق…',
    roomCreated: 'اتاق {code} آماده است. کد را به اشتراک بگذارید یا زبانهٔ دیگری باز کنید.',
    roomJoined: 'به اتاق {code} وارد شدید.',
    roomLocalHint: 'زبانه‌های این دستگاه مستقیم وصل می‌شوند. برای همتاهای دیگر شبکه، سیگنالینگ را در تنظیمات وارد کنید.',
    roomTimeout: 'سیگنالینگ منقضی شد. زبانه‌های محلی کار می‌کنند؛ برای همتاهای دور تنظیمات ← سیگنالینگ را بررسی کنید.',
    roomUnavailable: 'میزبان اتاق پیدا نشد یا سیگنالینگ در دسترس نیست.',
    roomError: 'خطای اتصال اتاق: {msg}',
    roomClosed: 'اتصال اتاق بسته شد.',
    roomCopyCode: 'کپی کد اتاق',
    roomCodeCopied: 'کد اتاق کپی شد',
    roomSignalingOff: 'سیگنالینگ دور پیکربندی نشده؛ فقط زبانه‌های محلی.',
    conversationEmptyTitle: 'گفت‌وگو آماده است',
    conversationEmptyLead: 'پیامی بنویسید. پیام‌ها روی همین دستگاه می‌مانند و وقتی همتا آفلاین است در صف می‌مانند.',
    composerPlaceholder: 'پیامی بنویسید…',
    send: 'ارسال',
    sendHint: 'Enter برای ارسال · Shift+Enter برای خط تازه',
    offlineQueueNotice: 'هیچ همتایی آنلاین نیست. پیام‌ها در صف این دستگاه می‌مانند.',
    offlineQueueCount: '{n} در صف',
    encryptedBadge: 'رمزنگاری‌شده',
    lockedBadge: 'قفل',
    encryptedNotice: 'عبارت عبور سرتاسری برای این گفت‌وگو فعال است.',
    lockedMessage: 'پیام رمزنگاری‌شده — برای خواندن عبارت عبور را وارد کنید.',
    noPassphraseNotice: 'این پیام رمزنگاری‌شده است. قفل را باز کنید و عبارت عبور را وارد کنید.',
    senderYou: 'شما',
    pending: 'در صف',
    sent: 'ارسال شد',
    delivered: 'تحویل شد',
    failed: 'تحویل نشد',
    retrySend: 'ارسال دوباره',
    copyMessage: 'کپی پیام',
    messageCopied: 'پیام کپی شد',
    members: '{n} همتا',
    memberOne: '{n} همتا',
    peersTitle: 'همتاهای این گفت‌وگو',
    noPeersConnected: 'هنوز همتایی آنلاین نیست.',
    peerOnline: 'آنلاین',
    peerOffline: 'آفلاین',
    peerLocal: 'زبانهٔ محلی',
    peerWebrtc: 'WebRTC مستقیم',
    peerPeerjs: 'رلهٔ اتاق',
    peerRelayed: 'رله · {n} پرش',
    topologyTitle: 'توپولوژی شبکه',
    topologyHint: 'نمودار زندهٔ همتاها و پرش‌های رله.',
    topologyLabel: 'نمودار توپولوژی شبکه',
    statsPeers: 'همتاها',
    statsMessages: 'پیام‌ها',
    statsRoutes: 'پیوندها',
    dayToday: 'امروز',
    dayYesterday: 'دیروز',
    daySeparator: '{date}',
    e2eeTitle: 'قفل گفت‌وگو',
    e2eeLead: 'عبارت عبور سرتاسری اختیاری. پیام‌ها پیش از خروج از دستگاه با AES-GCM رمزنگاری می‌شوند؛ عبارت عبور هرگز ذخیره نمی‌شود.',
    e2eePassphrasePlaceholder: 'عبارت عبور',
    e2eeConfirmPlaceholder: 'تکرار عبارت عبور',
    e2eeApply: 'قفل کردن گفت‌وگو',
    e2eeUnlock: 'باز کردن قفل',
    e2eeDisable: 'حذف قفل',
    e2eeStatusOn: 'گفت‌وگوی رمزنگاری‌شده باز است',
    e2eeStatusOff: 'عبارت عبوری تنظیم نشده',
    e2eeStatusLocked: 'قفل — برای خواندن پیام‌های تازه عبارت عبور را وارد کنید',
    e2eeMismatch: 'عبارت‌های عبور یکسان نیستند.',
    e2eeTooShort: 'دست‌کم ۶ نویسه استفاده کنید.',
    e2eeApplied: 'گفت‌وگو با عبارت عبور قفل شد.',
    e2eeUnlocked: 'گفت‌وگو باز شد.',
    e2eeDisabled: 'عبارت عبور برای پیام‌های تازه حذف شد.',
    e2eeNeedsPassphrase: 'ابتدا عبارت عبور را وارد کنید.',
    e2eeWrong: 'عبارت عبور نادرست یا پیام خراب است.',
    e2eeUnlockMessages: '{n} پیام باز شد.',
    settingsTitle: 'تنظیمات',
    settingsLead: 'اتصال، حریم خصوصی و داده‌های محلی.',
    settingsIranian: 'حالت ایرانی',
    settingsIranianHint: 'شیشهٔ فیروزه‌ای، لاجوردی و زعفرانی با نقش‌های گره‌چینی و آرایه‌های ایرانی.',
    networkTitle: 'شبکه و سیگنالینگ',
    signalingHost: 'میزبان سیگنالینگ PeerJS',
    signalingPort: 'درگاه',
    signalingSecure: 'استفاده از TLS (wss/https)',
    signalingPath: 'مسیر',
    signalingHint: 'اختیاری. برای PeerJS عمومی پیش‌فرض را نگه دارید یا PeerServer شخصی خود را وارد کنید. اتصال آفلاین QR از آن استفاده نمی‌کند.',
    iceLabel: 'سرورهای STUN / TURN',
    iceHint: 'هر خط یکی: stun:host:port یا turn:host:port | user | credential. خالی = فقط WebRTC محلی.',
    settingsSave: 'ذخیرهٔ تنظیمات',
    settingsSaved: 'تنظیمات ذخیره شد',
    backupTitle: 'داده‌های محلی',
    exportBackup: 'خروجی پشتیبان',
    importBackup: 'ورود پشتیبان',
    backupExported: 'پشتیبان خارج شد',
    backupImported: 'پشتیبان وارد شد',
    backupInvalid: 'پروندهٔ پشتیبان نامعتبر است.',
    wipeData: 'پاک کردن همهٔ داده‌های محلی',
    wipeConfirmTitle: 'همهٔ داده‌های محلی پاک شود؟',
    wipeConfirmText: 'هویت، گفت‌وگوها، پیام‌ها و تنظیمات این دستگاه حذف می‌شوند. این کار برگشت‌پذیر نیست.',
    wipeDone: 'داده‌های محلی پاک شد',
    diagnosticsTitle: 'عیب‌یابی',
    diagnosticsEmpty: 'هنوز رویدادی نیست.',
    privacyTitle: 'حریم خصوصی و محدودیت‌ها',
    privacyText: 'بدون حساب، ردیابی یا ابر. کلیدهای هویت و پیام‌ها در همین مرورگر می‌مانند.',
    privacyLimits: 'همتاهای مستقیم WebRTC و سرور TURN (در صورت تنظیم) می‌توانند فرادادهٔ شبکه را ببینند. عبارت عبور محتوای پیام را در رله‌ها محافظت می‌کند، نه دستگاه بازشده را. هیچ تضمینی برای ناشناس بودن نیست.',
    footer: 'یک برنامهٔ Project Kit 2026 · پیام‌ها روی دستگاه شما می‌مانند',
    projectsLink: 'همهٔ پروژه‌ها',
    storageUnavailable: 'ذخیره‌سازی محلی در دسترس نیست: داده‌ها با بازخوانی از دست می‌روند.',
    cryptoUnavailable: 'Web Crypto در این مرورگر در دسترس نیست.',
    identityCreated: 'هویت محلی تازه ساخته شد',
    identityFailed: 'ساخت هویت محلی ممکن نشد.',
    genericError: 'مشکلی پیش آمد. دوباره تلاش کنید.',
    qrCanvasLabel: 'کد QR توکن اتصال',
    iconStar: 'ستارهٔ پیام‌آزادی',
    guestName: 'همسفر {n}',
    dragRotate: 'برای چرخش بکشید',
    stageAlt: 'مدال شمسه در شیشهٔ ایرانی با فیروزه، لاجورد و زعفران، مدل‌سازی‌شده با Blender',
    signalingEnabled: 'استفاده از سیگنالینگ دور (PeerJS)',
    leaveConversation: 'بازگشت به آغاز',
    chatTab: 'گفت‌وگو',
    peersTab: 'همتاها',
    connectTab: 'اتصال'
  }
};

const JALALI_MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const RTL_LANGS = new Set(['fa', 'ar']);
let current = 'en';

function div(a, b) { return ~~(a / b); }
function mod(a, b) { return a - ~~(a / b) * b; }

function g2d(gy, gm, gd) {
  let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4)
    + div(153 * mod(gm + 9, 12) + 2, 5)
    + gd - 34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn) {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

function jalCal(jy, withoutLeap) {
  const breaks = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
  const bl = breaks.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = breaks[0];
  let jm;
  let jump;
  let leap;
  let leapG;
  let march;
  let n;
  if (jy < jp || jy >= breaks[bl - 1]) throw new Error(`Invalid Jalaali year ${jy}`);
  for (let i = 1; i < bl; i += 1) {
    jm = breaks[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  march = 20 + leapJ - leapG;
  if (withoutLeap) return { gy, march };
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}

export function gregorianToJalali(gy, gm, gd) {
  const jdn = g2d(gy, gm, gd);
  const g = d2g(jdn);
  let jy = g.gy - 621;
  const r = jalCal(jy, false);
  const jdn1f = g2d(g.gy, 3, r.march);
  let k = jdn - jdn1f;
  let jm;
  let jd;
  if (k >= 0) {
    if (k <= 185) {
      jm = 1 + div(k, 31);
      jd = mod(k, 31) + 1;
      return { jy, jm, jd };
    }
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  jm = 7 + div(k, 30);
  jd = mod(k, 30) + 1;
  return { jy, jm, jd };
}

export function toPersianDigits(value) {
  return String(value).replace(/\d/g, d => PERSIAN_DIGITS[Number(d)]);
}

export function formatNumber(value, lang = current) {
  return lang === 'fa' ? toPersianDigits(value) : String(value);
}

export function formatTime(ts, lang = current) {
  const date = new Date(ts);
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const text = `${hh}:${mm}`;
  return lang === 'fa' ? toPersianDigits(text) : text;
}

export function formatDate(ts, lang = current, options = {}) {
  const date = ts instanceof Date ? ts : new Date(ts);
  if (lang === 'fa') {
    const { jy, jm, jd } = gregorianToJalali(date.getFullYear(), date.getMonth() + 1, date.getDate());
    if (options.short) return toPersianDigits(`${String(jd).padStart(2, '0')}/${String(jm).padStart(2, '0')}/${jy}`);
    return toPersianDigits(`${jd} ${JALALI_MONTHS[jm - 1]} ${jy}`);
  }
  try {
    return new Intl.DateTimeFormat(lang === 'it' ? 'it-IT' : 'en-GB', options.short ? { day: '2-digit', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
  } catch (err) {
    return date.toISOString().slice(0, 10);
  }
}

export function dayKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function dayLabel(ts, lang = current, now = Date.now()) {
  const today = dayKey(now);
  const yesterday = dayKey(now - 86400000);
  const key = dayKey(ts);
  if (key === today) return t('dayToday', null, lang);
  if (key === yesterday) return t('dayYesterday', null, lang);
  return formatDate(ts, lang);
}

export function detectLang() {
  try {
    const stored = (localStorage.getItem('pf.lang') || localStorage.getItem('site_lang') || localStorage.getItem('lang') || '').toLowerCase().slice(0, 2);
    if (DICT[stored]) return stored;
  } catch (err) { /* ignore */ }
  const nav = (typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en').slice(0, 2).toLowerCase();
  if (DICT[nav]) return nav;
  return nav === 'it' ? 'it' : 'en';
}

export function initLang(value) {
  const next = DICT[String(value || '').toLowerCase().slice(0, 2)] ? String(value).toLowerCase().slice(0, 2) : 'en';
  current = next;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = current;
    document.documentElement.dir = RTL_LANGS.has(current) ? 'rtl' : 'ltr';
  }
}

export function getLang() { return current; }
export function isRtl(lang = current) { return RTL_LANGS.has(lang); }

export function setLang(value) {
  const raw = String(value || '').toLowerCase().slice(0, 2);
  const next = DICT[raw] ? raw : 'en';
  const changed = next !== current;
  current = next;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = current;
    document.documentElement.dir = RTL_LANGS.has(current) ? 'rtl' : 'ltr';
  }
  try {
    localStorage.setItem('pf.lang', current);
    localStorage.setItem('site_lang', current);
  } catch (err) { /* ignore */ }
  if (typeof document !== 'undefined') applyStatic(document);
  if (changed && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('payam:langchange', { detail: { lang: current } }));
  }
}

export function t(key, vars, lang) {
  const code = lang || current;
  let text = (DICT[code] && DICT[code][key]) ?? DICT.en[key] ?? key;
  if (vars && typeof text === 'string') {
    for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v));
  }
  return text;
}

export function applyStatic(root) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll('[data-i18n]').forEach(node => {
    const value = t(node.dataset.i18n);
    if (value.includes('<')) node.innerHTML = value; else node.textContent = value;
  });
  root.querySelectorAll('[data-i18n-placeholder]').forEach(node => { node.placeholder = t(node.dataset.i18nPlaceholder); });
  root.querySelectorAll('[data-i18n-aria]').forEach(node => { node.setAttribute('aria-label', t(node.dataset.i18nAria)); });
  root.querySelectorAll('[data-i18n-title]').forEach(node => { node.title = t(node.dataset.i18nTitle); });
}

if (typeof window !== 'undefined') {
  window.addEventListener('project:langchange', event => {
    if (event && event.detail && event.detail.lang) setLang(event.detail.lang);
  });
}

export function dictKeys() {
  return { en: Object.keys(DICT.en).sort(), it: Object.keys(DICT.it).sort(), fa: Object.keys(DICT.fa).sort() };
}
