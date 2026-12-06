/* CLESSIDRA - the story. Act I: the Night of Turning, the shard beach, the reeds, the Sand Sexton.
 * Act II: the diaries in the dunes, the Council's records, the Maw and Bruno's Night.
 * Act III: the slopes of the Mount, the Archive of Voices, the Reverser and the last choice.
 * All characters, places and lines are original. */
#include "field.h"

static void beat(int frames) { wait_frames(frames); }

void prologue(void) {
	music_play(MUS_TITLE);
	narrate("Vetraria è un'isola di soffiatori di vetro, in mezzo al Mare Fermo: un oceano di sabbia che non si muove mai.");
	narrate("All'orizzonte, sul Monte Rovescio, c'è la Clessidra. È alta come una montagna. Nessuno ricorda chi l'abbia costruita.");
	narrate("Ogni anno, nella Notte del Capovolgimento, la Clessidra si gira da sola. Nella sabbia che cade si accende un numero.");
	narrate("Chi ha quell'età, o di più, diventa di vetro. Resta fermo un momento, a cantare l'ultima parola che ha detto. Poi il vento lo porta via.");
	narrate("Ogni anno il numero scende di uno.\n\nQuest'anno sarà 29.");
}

static void scene_aurelio(void) {
	dialog(W_AURELIO, "Tessa. Sei venuta a vedere il cielo con il tuo vecchio maestro? Brava ragazza.");
	dialog(W_TESSA, "Mastro Aurelio... avete cinquantadue anni. Non dovreste stare in piazza stanotte. Venite dentro, alla fornace.");
	dialog(W_AURELIO, "Il vetro non si nasconde, Tessa. Lo hai detto tu, la prima volta che ti ho messo in mano la canna: il vetro si guarda.");
	dialog(W_AURELIO, "Tieni. Il mio Vetrino. Ultimo Fiato, l'ho chiamato: dà un respiro in più quando serve. A me non serve più.");
	toast("Vetrino: Ultimo Fiato (già equipaggiato)");
	dialog(W_TESSA, "Non dite così.");
	music_stop();
	sfx(SFX_BELL);
	g_shake = 40;
	beat(30);
	narrate("Lontano, sul Monte, la Clessidra si capovolge. Il rumore arriva dopo, come un tuono di sabbia. Nella sabbia che cade si accende il numero: 29.");
	flash();
	sfx(SFX_BREAK);
	field_set_npc_gfx(0, G_F_AURELIO_GLASS);
	wait_frames(40);
	dialog(W_AURELIO_GLASS, "\"...Ascolta...\"");
	dialog(W_TESSA, "Maestro?");
	dialog(W_AURELIO_GLASS, "\"...Ascolta...\"");
	dialog(W_TESSA, "...");
	narrate("Quella notte Vetraria perde trecentoundici persone. All'alba, la Ventinovesima Carovana si prepara a partire verso il Monte Rovescio.");
	narrate("Nessuna carovana è mai tornata. Tessa Arcà, ventiquattro anni, soffiatrice, firma il registro per prima.");
	set_flag(F_PROLOGUE_DONE);
	music_play(MUS_TITLE);
	dialog(W_TESSA, "Ventiquattro. Mi restano cinque anni, se il numero continua a scendere. Ma posso fermarlo prima.");
}

static void leave_plaza(void) {
	narrate("La nave di sabbia Lanterna scivola sul Mare Fermo con trenta carovanieri a bordo. Per due giorni il vento è buono.");
	narrate("La terza notte la sabbia si apre. Una Gola, una bocca larga come la nave, risale dal fondo del Mare Fermo.");
	g_shake = 50;
	sfx(SFX_BREAK);
	flash();
	flash();
	narrate("Poi, solo buio.");
	S.party_n = 1;
}

static void beach_wake(void) {
	if (flag(F_BEACH_INTRO)) return;
	set_flag(F_BEACH_INTRO);
	dialog(W_TESSA, "...Sabbia in bocca. Sabbia ovunque.");
	dialog(W_TESSA, "La Lanterna è spezzata in due. Ehi! C'è qualcuno? ...Nessuno.");
	dialog(W_TESSA, "Questa spiaggia è piena di cocci. No... non cocci. Vetro. Persone. Le carovane di prima sono arrivate fin qui.");
	dialog(WHO_NONE, "Muoviti con la croce. A parla ed esamina; davanti a un nemico, A lo colpisce per primo. B corre. START apre il menu.");
}

static void tutorial(void) {
	if (flag(F_TUTORIAL_FIGHT)) return;
	dialog(W_TESSA, "Qualcosa si muove sotto la sabbia...");
	g_shake = 20;
	sfx(SFX_HIT);
	dialog(WHO_NONE, "Uno Scheggione: un granchio che si è fatto il guscio con il vetro delle carovane.");
	dialog(WHO_NONE, "Nel tuo turno: ATTACCO o TECNICA. Quando l'anello si stringe sul tasto, premilo al momento giusto. Perfetto = +50% di danno.");
	dialog(WHO_NONE, "Attaccare dà 1 Fiato (le gocce azzurre). Le tecniche costano Fiato. Il Calore di Tessa sale con le tecniche: sopra 50 sono Fuse e scottano.");
	dialog(WHO_NONE, "Nel turno nemico guarda il segnale e il ritmo. A = SCHIVATA (finestra larga). B = PARATA (stretta, ma +1 Fiato). Para tutti i colpi e contrattacchi.");
	dialog(WHO_NONE, "Segnale ROSSO: non si para, solo schivare. Segnale AZZURRO: un'onda, si salta con SU.");
	static const u8 one[] = {EN_CRAB};
	int r;
	do {
		r = battle(one, 1, AR_BEACH, 0, 0);
		if (r == BR_LOSE) {
			party_heal_full();
			dialog(WHO_NONE, "Riprova: guarda la chela che si alza, poi premi B appena cala. Oppure A, che perdona di più.");
		}
	} while (r != BR_WIN);
	set_flag(F_TUTORIAL_FIGHT);
	field_wake_foes();
	field_restore();
	dialog(W_TESSA, "Ha il guscio fatto con il vetro di qualcuno. Mi viene da vomitare.");
	beat(20);
	sfx(SFX_BELL);
	dialog(W_TESSA, "...Una campana! Da est. Qualcuno è vivo!");
}

static void bruno_bell(void) {
	if (flag(F_BRUNO_JOINED) || !flag(F_TUTORIAL_FIGHT)) return;
	sfx(SFX_BELL);
	dialog(W_VOICE, "...dodici, tredici... rispondete, maledizione. Chi è vivo risponda alla campana!");
}

static void bruno_join(void) {
	if (flag(F_BRUNO_JOINED)) {
		dialog(W_BRUNO, "La lascio qui, la campana. Se qualcun altro arriva, saprà che siamo passati.");
		return;
	}
	if (!flag(F_TUTORIAL_FIGHT)) {
		dialog(WHO_NONE, "Una campana su un palo, legata con una cima. È ancora calda di mani.");
		return;
	}
	dialog(W_BRUNO, "Una! Una sola. Suono da un'ora e risponde una sola persona.");
	dialog(W_TESSA, "Tessa Arcà, soffiatrice. Eri sulla Lanterna?");
	dialog(W_BRUNO, "Bruno Valdisasso. Campanaro di San Ferro. Ero a prua quando la Gola ci ha morso.");
	dialog(W_BRUNO, "Ho visto Ilde e i due fratelli Moro finire giù. Gli altri... non lo so. Ho suonato per loro.");
	dialog(W_TESSA, "Allora andiamo avanti per loro. Il Monte è a nord, oltre il Canneto.");
	dialog(W_BRUNO, "Avanti, sì. Tanto indietro non c'è niente che non sia già di vetro.");
	field_hide_npc(6);
	S.party_n = 2;
	S.hero[H_BRUNO].hp = hero_maxhp(H_BRUNO);
	set_flag(F_BRUNO_JOINED);
	sfx(SFX_LEVEL);
	toast("Bruno si unisce alla Carovana!");
	dialog(WHO_NONE, "Bruno suona note: GRAVE, MEDIA, ACUTA. Tre note giuste di fila chiudono un ACCORDO che parte gratis. Prova Grave-Media-Acuta: SCALA, +2 Fiato a tutti.");
	dialog(WHO_NONE, "Altri accordi: Acuta x3 (Allarme), Grave x3 (Campana a morto), Media-Grave-Media (Ninnananna). Scoprili sulla barra delle campane.");
}

static void reeds_enter(void) {
	if (flag(F_REEDS_INTRO)) return;
	set_flag(F_REEDS_INTRO);
	dialog(W_BRUNO, "Le senti? Le canne fischiano. Tutte sulla stessa nota. Un La, un po' calante.");
	dialog(W_TESSA, "Il vento non fa le note. Le fa qualcuno.");
	dialog(W_BRUNO, "O qualcosa. In questo posto non mi fido nemmeno del mio orecchio.");
}

static void nini_event(void) {
	if (flag(F_NINI_JOINED)) return;
	dialog(W_VOICE, "Via! Via, sacchi di vento! Non ho niente da mangiare, sono fatta di ossa!");
	dialog(W_TESSA, "Una ragazzina! I Mantici la stanno circondando!");
	if (!flag(F_AIM_TUTORIAL)) {
		set_flag(F_AIM_TUTORIAL);
		dialog(WHO_NONE, "MIRA: con 1 Fiato lanci una scheggia dove vuoi. Croce per muovere il mirino (tieni R per la precisione), A per tirare, B per finire.");
		dialog(WHO_NONE, "I punti deboli lampeggiano. La sacca d'aria dei Mantici è debole (x2,5 e molta Crepa). Il becco di bronzo è corazzato.");
		dialog(WHO_NONE, "Quando la Crepa di un nemico si riempie, è INFRANTO: salta il turno e subisce +50% di danno.");
	}
	static const u8 two[] = {EN_BIRD, EN_BIRD};
	int r;
	do {
		r = battle(two, 2, AR_REEDS, 0, 0);
		if (r == BR_LOSE) { party_heal_full(); dialog(W_BRUNO, "Ancora una volta. Mira alla sacca, Tessa!"); }
	} while (r == BR_LOSE);
	field_restore();
	dialog(W_NINI, "Avevo tutto sotto controllo. Più o meno. Meno.");
	dialog(W_TESSA, "Chi sei? Non eri sulla Lanterna.");
	dialog(W_NINI, "Ero sotto la Lanterna. Nella stiva, dentro un barile di farina. Mi chiamo Ninì. Leggo la sabbia.");
	dialog(W_BRUNO, "Una clandestina. Quanti anni hai, bambina?");
	dialog(W_NINI, "Quindici. Credo. Comunque abbastanza per sapere una cosa che voi non sapete.");
	dialog(W_NINI, "La sabbia del Mare Fermo ricorda. Ogni granello ha dentro una voce. Le sento quando la stringo in mano.");
	dialog(W_TESSA, "Le voci dei Cantori?");
	dialog(W_NINI, "Di chi diventa vetro e poi sabbia. Il vento li porta qui. E qui... diventano altro.");
	dialog(W_BRUNO, "Altro cosa?");
	dialog(W_NINI, "Non lo so ancora. Portatemi con voi e ve lo dico quando lo so.");
	S.party_n = 3;
	S.hero[H_NINI].hp = hero_maxhp(H_NINI);
	set_flag(F_NINI_JOINED);
	field_hide_npc(2);
	sfx(SFX_LEVEL);
	toast("Ninì si unisce alla Carovana!");
	dialog(WHO_NONE, "Ninì raccoglie GRANELLI (le gocce dorate). Con i Granelli può riavvolgere un colpo subito o capovolgere il tempo e dare un turno extra a un alleato.");
	dialog(WHO_NONE, "TEMPO IN PRESTITO: Ninì agisce due volte subito, ma salta il turno dopo. Sbloccalo nell'albero delle abilità.");
}

static void wreck_enter(void) {
	if (flag(F_WRECK_DIARY)) return;
	set_flag(F_WRECK_DIARY);
	dialog(W_BRUNO, "Una nave di sabbia come la nostra. Più vecchia. Undici anni, a giudicare dal legno.");
	dialog(W_NINI, "La Diciottesima. La sabbia qui dice un nome solo, ancora e ancora. Qualcuno che canta il valzer.");
	dialog(W_TESSA, "C'è una figura di vetro sul ponte. Si muove. Bruno... si muove.");
	dialog(WHO_NONE, "Il Cantore Perduto è un nemico facoltativo e duro. Il suo valzer ha cinque colpi: impara il ritmo prima di provare a parare.");
}

static void gap_enter(void) {
	if (flag(F_GAP_INTRO)) return;
	set_flag(F_GAP_INTRO);
	dialog(W_TESSA, "Una torre campanaria nel mezzo del deserto. Caduta.");
	dialog(W_BRUNO, "Bronzo di San Ferro. Riconosco la lega. Questa campana l'ha fusa mio nonno, per la Terza Carovana.");
	dialog(W_NINI, "In cima c'è qualcuno. Grande. La sabbia intorno a lui non dice niente. È muta.");
	dialog(WHO_NONE, "Prima del passo c'è una Lanterna: riposa, sistema Vetrini e abilità. Il Sagrestano ha due fasi.");
}

static void gap_boss(void) {
	if (flag(F_BOSS_BEATEN)) return;
	dialog(W_SEXTON, "...Uno. Due. Tre. ...Uno. Due. Tre.");
	dialog(W_BRUNO, "Conta i rintocchi. Sempre tre, sempre uguali. Come un sagrestano che chiama a messa.");
	dialog(W_SEXTON, "...La Ventinovesima. Ventinove rintocchi. Ve li devo.");
	dialog(W_TESSA, "Fatti da parte. Andiamo al Monte.");
	dialog(W_SEXTON, "Al Monte si va da vetro. Uno. Due. Tre.");
	dialog(WHO_NONE, "Tre rintocchi: ritmo regolare, para tutti e tre. Battacchio: rosso, solo schivata. Colpisci la CAMPANA con la Mira: tre colpi la incrinano.");
	static const u8 boss[] = {EN_SEXTON};
	int r;
	for (;;) {
		r = battle(boss, 1, AR_BELFRY, 1, 0);
		if (r == BR_WIN) break;
		party_heal_full();
		static const char *const opts[] = {"Riprova lo scontro", "Torna alla Lanterna"};
		field_restore();
		int c = menu_choice(70, 50, 100, opts, 2, 0);
		if (c != 0) return;
	}
	set_flag(F_BOSS_BEATEN);
	act1_ending();
}

void act1_ending(void) {
	music_play(MUS_TITLE);
	field_restore();
	dialog(W_SEXTON, "...Uno...");
	narrate("Il Sagrestano si piega sulla sua campana incrinata. La sabbia di cui è fatto comincia a scivolare via, granello dopo granello.");
	narrate("Dalla campana esce un'ultima nota. Poi, dentro la nota, una voce.");
	dialog(W_AURELIO_GLASS, "\"...Ascolta...\"");
	dialog(W_TESSA, "...Maestro?");
	dialog(W_NINI, "È qui. È nella sabbia del Sagrestano. Tutti sono qui... ventisei, ventisette voci. Quelli presi l'anno scorso. E l'anno prima.");
	dialog(W_NINI, "I Cantori non spariscono. Il vento li porta sul Mare Fermo e la sabbia li rimette insieme. Diventano... loro.");
	dialog(W_BRUNO, "Gli Scheggioni. I Mantici. Questo coso con la campana.");
	dialog(W_TESSA, "Stiamo combattendo contro la nostra gente.");
	dialog(W_BRUNO, "Ilde. I fratelli Moro. Prima o poi li troveremo qui fuori, con un guscio e le chele.");
	beat(30);
	dialog(W_TESSA, "Ninì. La sabbia ti parla di loro. E di te? Cosa dice di te?");
	dialog(W_NINI, "...Niente. Non dice niente di me.");
	dialog(W_NINI, "Non ho quindici anni. Non ne ho nessuno. Mi hanno trovata sulla spiaggia di Vetraria dentro una duna, dopo un Capovolgimento. La Clessidra non mi vede.");
	dialog(W_NINI, "Ogni anno il numero scende e io resto. Per questo sono salita sulla Lanterna. Voglio sapere cosa sono.");
	dialog(W_BRUNO, "Allora siamo in tre a voler sapere qualcosa. Il Monte è lì.");
	dialog(W_TESSA, "\"Ascolta\", diceva il maestro. Va bene. Ascolteremo tutto, fino in cima.");
	fade_out(2);
	music_play(MUS_CAMP);
	txt_clear();
	obj_begin();
	bg_hide();
	frame();
	fade_in(2);
	txt_fill(0, 0, 240, 160, C_INK);
	txt_center(40, "FINE DELL'ATTO I", C_GOLD);
	txt_center(58, "La Traversata", C_WHITE);
	txt_center(84, "Atto II: Il Mare che ricorda", C_LGREY);
	txt_center(98, "Sulla mappa si apre la strada delle Dune.", C_GREY);
	txt_center(132, "A: continua", C_YELLOW);
	set_flag(F_ACT1_DONE);
	save_write();
	wait_key(KEY_A | KEY_START);
	sfx(SFX_OK);
	fade_out(2);
	txt_clear();
	frame();
	fade_in(2);
}

/* ================================================================ shared */
static int boss_fight(u8 en, int arena, int kind) {
	const u8 one[1] = {en};
	for (;;) {
		int r = battle(one, 1, arena, kind, 0);
		if (r == BR_WIN) return 1;
		party_heal_full();
		static const char *const opts[] = {"Riprova lo scontro", "Torna alla Lanterna"};
		field_restore();
		int c = menu_choice(70, 50, 100, opts, 2, 0);
		if (c != 0) return 0;
	}
}

static void end_card(const char *title, const char *sub, const char *l1, const char *l2, const char *key) {
	fade_out(2);
	txt_clear();
	obj_begin();
	bg_hide();
	frame();
	fade_in(2);
	txt_fill(0, 0, 240, 160, C_INK);
	txt_center(36, title, C_GOLD);
	txt_center(54, sub, C_WHITE);
	if (l1) txt_center(82, l1, C_LGREY);
	if (l2) txt_center(96, l2, C_GREY);
	txt_center(132, key, C_YELLOW);
	wait_key(KEY_A | KEY_START);
	sfx(SFX_OK);
	fade_out(2);
	txt_clear();
	frame();
	fade_in(2);
}

/* ================================================================ Act II: the Sea that remembers */
static void dunes_enter(void) {
	if (flag(F_DUNES_INTRO)) return;
	set_flag(F_DUNES_INTRO);
	dialog(W_NINI, "Guardate la sabbia. Cade più in fretta, qui. Ogni granello che stringo mi scappa via prima.");
	dialog(W_BRUNO, "Il sole è già basso. Eravamo partiti che era mattina, un'ora fa.");
	dialog(W_TESSA, "Statue. Tante. Tutte girate verso quella torre.");
	dialog(W_NINI, "Una carovana intera. E nella torre c'è qualcuno vivo. Lo sento respirare... a metà.");
}

static void ottavio_meet(void) {
	if (flag(F_OTTAVIO_MET)) {
		dialog(W_OTTAVIO, "Le Saline sono a nord-est, oltre il sale vivo. La porta del Consiglio ha tre campane: grave, media, acuta.");
		return;
	}
	dialog(W_OTTAVIO, "Fermi lì. Non toccate niente: le mappe sono fresche.");
	dialog(W_TESSA, "Sei... per metà di vetro.");
	dialog(W_OTTAVIO, "Per metà vivo, preferisco dire. Ottavio Remi, cartografo della Dodicesima Carovana. Il resto della Dodicesima è là fuori, in piedi.");
	dialog(W_BRUNO, "La Dodicesima è partita diciassette anni fa. Sei qui da solo da allora?");
	dialog(W_OTTAVIO, "Diciassette anni per Vetraria. Per me sono stati di più. Più vi avvicinate al Monte, più il tempo corre: un giorno sulle Dune è una settimana a casa.");
	dialog(W_OTTAVIO, "E vicino alla Bocca della Gola un giorno è un mese.");
	dialog(W_NINI, "Allora la prossima Notte...");
	dialog(W_OTTAVIO, "Per voi arriverà fra poche settimane, non fra un anno. E il numero sarà 28.");
	dialog(W_BRUNO, "...");
	dialog(W_TESSA, "Bruno.");
	dialog(W_BRUNO, "Lo so contare, Tessa. Fra due lune faccio ventinove anni.");
	dialog(W_OTTAVIO, "Mi dispiace. Sentite: nelle Saline Bianche c'è una stazione del Consiglio di Vetraria, chiusa da cento anni. Io non sono mai riuscito ad aprirla.");
	dialog(W_OTTAVIO, "La serratura è fatta di campane. Serve qualcuno che sappia suonare tre note giuste.");
	dialog(W_BRUNO, "Allora serve un campanaro.");
	dialog(W_OTTAVIO, "Io resto sotto la lente: è l'unico posto dove la luce del Monte non mi trova del tutto. Ma dopo la Notte... dopo la Notte vi cerco. Ve lo prometto.");
	set_flag(F_OTTAVIO_MET);
	toast("Sulla mappa: Saline Bianche");
}

static void salt_enter(void) {
	if (flag(F_SALT_INTRO)) return;
	set_flag(F_SALT_INTRO);
	dialog(W_TESSA, "Sale, bianco fino all'orizzonte. Fa male agli occhi.");
	dialog(W_NINI, "Qui la sabbia non parla. Il sale le ha chiuso la bocca.");
	dialog(W_BRUNO, "La stazione è quella, col tetto rosso. Porta di bronzo. Andiamo a suonare.");
}

static void bruno_birthday(void) {
	if (flag(F_BRUNO_BIRTHDAY)) return;
	set_flag(F_BRUNO_BIRTHDAY);
	narrate("Quella sera, sul sale, Bruno resta zitto a lungo. Poi tira fuori il coltello e incide qualcosa sotto il bordo della sua campana.");
	dialog(W_BRUNO, "Oggi faccio ventinove anni. Le due lune sono passate in quattro giorni.");
	dialog(W_NINI, "Tanti auguri. Ti ho fatto un regalo: un granello che dice una cosa su di te. Non chiedermi dove l'ho trovato.");
	dialog(W_BRUNO, "\"Bruno, suona più piano.\" ...È mia madre. Me lo diceva sempre.");
	static const char *const opts[] = {"\"Arriveremo prima della Notte.\"", "\"Cosa vuoi fare, Bruno?\""};
	int c = menu_choice(52, 40, 136, opts, 2, 0);
	if (c == 0) dialog(W_BRUNO, "No, Tessa. Non ci arriviamo, non io. Ma va bene così: ci arriverete voi.");
	else { dialog(W_BRUNO, "Suonare. Fino all'ultimo rintocco. E sentire qualcuno che risponde."); ++S.hope; }
}

static void council_truth(void) {
	narrate("Dentro, scaffali di registri sotto un velo di sale. Il più vecchio ha il sigillo del Consiglio di Vetraria, e una data di centotrent'anni fa.");
	dialog(W_RECORDS, "\"La Clessidra trattiene il Mare. Se si ferma, la sabbia torna a muoversi e Vetraria finisce sotto, come le città di prima.\"");
	dialog(W_RECORDS, "\"A ogni Capovolgimento prende ciò che le serve: voci. Il numero scende perché il Mare ricorda sempre di più, e servono sempre più voci.\"");
	dialog(W_RECORDS, "\"Che le Carovane partano ogni anno: più voci arrivano al Monte, più a lungo regge. Alle famiglie diremo che vanno a fermarla.\"");
	dialog(W_TESSA, "...Le Carovane non sono mai state mandate a fermarla.");
	dialog(W_BRUNO, "Sono mandate a darle da mangiare. Noi. Ilde. I fratelli Moro.");
	dialog(W_NINI, "È una diga. La Clessidra è una diga, e noi siamo le pietre.");
	dialog(W_BRUNO, "E ogni anno il Consiglio sul molo, a dirci \"che il vetro vi sia leggero\".");
	static const char *const opts[] = {"\"Vetraria deve sapere tutto.\"", "\"Il Consiglio pagherà.\""};
	int c = menu_choice(52, 40, 136, opts, 2, 0);
	if (c == 0) {
		dialog(W_TESSA, "Se torniamo, lo racconteremo a tutti. Anche a chi non vuole sentirlo. Poi decideremo insieme cosa farne.");
		++S.hope;
	} else {
		dialog(W_TESSA, "Se torniamo, il Consiglio risponderà di ogni nome. Uno per uno.");
		S.hope = S.hope >= 2 ? S.hope - 2 : 0;
	}
	dialog(W_NINI, "C'è un'altra cosa. Una pagina strappata: \"Il seme della Clessidra è...\" Il resto è sale.");
	dialog(W_NINI, "Il seme. Io sono stata trovata dentro una duna, dopo un Capovolgimento.");
	dialog(W_TESSA, "Ninì...");
	dialog(W_NINI, "Dopo. La Bocca della Gola è a ovest, e la Notte è più vicina di ieri.");
	set_flag(F_COUNCIL_TRUTH);
	toast("Sulla mappa: Bocca della Gola");
	bruno_birthday();
}

static void council_door(void) {
	if (flag(F_DOOR_OPEN)) {
		dialog(WHO_NONE, "La porta è aperta. Dentro restano solo i registri del Consiglio, e il sale.");
		return;
	}
	dialog(WHO_NONE, "Una porta di bronzo con tre piccole campane al posto della serratura. Sotto, inciso: \"Il Consiglio ascolta\".");
	dialog(W_BRUNO, "Grave, media, acuta. Una scala. La prima cosa che si insegna a un campanaro.");
	sfx(SFX_BELL);
	beat(18);
	sfx(SFX_BELL);
	beat(18);
	sfx(SFX_CHORD);
	flash();
	set_flag(F_DOOR_OPEN);
	field_set_npc_gfx(0, G_P_DOOR_OPEN);
	beat(20);
	council_truth();
}

static void maw_enter(void) {
	if (flag(F_MAW_INTRO)) return;
	set_flag(F_MAW_INTRO);
	dialog(W_TESSA, "L'altra metà della Lanterna. Qui ci ha morsi la Gola.");
	dialog(W_NINI, "Il cielo... la Clessidra sta girando. Piano piano. La Notte è stanotte.");
	dialog(W_BRUNO, "Allora prima facciamola finita con quella bocca. Se Ilde è là sotto, voglio sentirla un'ultima volta.");
	dialog(WHO_NONE, "In fondo alla Gola brilla la lanterna della nave: colpiscila tre volte con la Mira per spegnerla. Le onde azzurre si saltano con SU.");
}

void ottavio_takes_slot(void) {
	int lv = S.hero[H_BRUNO].level;
	set_flag(F_BRUNO_LOST);
	hero_init(H_BRUNO);
	Hero *H = &S.hero[H_BRUNO];
	H->level = lv > 1 ? lv : 1;
	H->skill_points = H->level;
	H->attr_points = (H->level - 1) * 3;
	H->hp = hero_maxhp(H_BRUNO);
	S.bond[H_BRUNO] = 0;
	S.bond_talked &= ~(1u << H_BRUNO);
}

static void bruno_night(void) {
	music_play(MUS_LAMENT);
	field_restore();
	narrate("La Gola sprofonda. Dalla sua bocca, una dopo l'altra, escono le voci della Lanterna e salgono verso il Monte.");
	narrate("In quel momento, lontano, la Clessidra si capovolge. Nella sabbia che cade si accende il numero: 28.");
	sfx(SFX_BELL);
	g_shake = 40;
	flash();
	dialog(W_BRUNO, "Ecco. Ventotto.");
	dialog(W_NINI, "No. No, no. Bruno, mettiti dietro di me! Me non mi vede! Se stai dietro di me, forse...");
	dialog(W_BRUNO, "Ninì. Lo so contare.");
	dialog(W_BRUNO, "Tessa, prendi la campana. Sotto il bordo ho inciso tre nomi: il tuo, quello di Ninì, e uno vuoto per chi verrà.");
	S.vetrini_owned |= 1u << VT_CAMPANA;
	toast("Vetrino: Campana di Bruno");
	dialog(W_TESSA, "Bruno...");
	dialog(W_BRUNO, "Contate voi, adesso. Fino in fondo. E se qualcuno chiama...");
	flash();
	sfx(SFX_BREAK);
	field_hide_follower(1);
	field_show_npc(1);
	beat(40);
	dialog(W_BRUNO_GLASS, "\"...Rispondete...\"");
	dialog(W_NINI, "...");
	dialog(W_TESSA, "Ti rispondiamo. Ti rispondiamo, Bruno.");
	narrate("La Notte passa. All'alba qualcuno arriva dalle Dune, zoppicando, con una lente sotto il braccio di vetro.");
	ottavio_takes_slot();
	field_hide_follower(0);
	field_restore();
	dialog(W_OTTAVIO, "Sono arrivato tardi. Ho passato la Notte sotto la lente, come sempre, e poi ho corso.");
	dialog(W_OTTAVIO, "Il vostro campanaro mi ha tenuto compagnia per quattro giorni e mi è sembrato un anno. Gli devo una mappa.");
	dialog(W_NINI, "Lui non c'è più, lì dentro. La sua voce è volata verso il Monte. L'ho sentita passare.");
	dialog(W_OTTAVIO, "Allora andiamo a riprenderla. Conosco la strada per le Pendici. Disegno io.");
	sfx(SFX_LEVEL);
	toast("Ottavio si unisce alla Carovana!");
	dialog(WHO_NONE, "Ottavio raccoglie INCHIOSTRO (fino a 3): +1 quando la sua Mira prende un punto debole o quando para. RILIEVO mappa un nemico: +25% di danno da tutti.");
	dialog(WHO_NONE, "Ottavio parte con i punti abilità da spendere: apri il menu (START), Abilità.");
	set_flag(F_ACT2_DONE);
	music_play(MUS_CAMP);
	end_card("FINE DELL'ATTO II", "Il Mare che ricorda", "Atto III: L'Archivio delle Voci",
		"Sulla mappa, il Monte Rovescio è aperto.", "A: continua");
	save_write();
	field_restore();
}

static void maw_boss(void) {
	if (flag(F_GOLA_BEATEN)) return;
	dialog(W_BRUNO, "Eccola. Sentite come respira.");
	g_shake = 30;
	sfx(SFX_BREAK);
	dialog(W_NINI, "Dentro ci sono voci. Tantissime. Tutta la Lanterna... e altre carovane, più vecchie.");
	dialog(W_TESSA, "Allora apriamola e facciamole uscire.");
	if (!boss_fight(EN_GOLA, AR_MAW, 1)) return;
	set_flag(F_GOLA_BEATEN);
	bruno_night();
}

/* ================================================================ Act III: the Archive of Voices */
static void slope_enter(void) {
	if (flag(F_SLOPE_INTRO)) return;
	set_flag(F_SLOPE_INTRO);
	dialog(W_OTTAVIO, "Le Pendici. Qui ogni passo è un giorno a Vetraria. Non fermatevi a guardare indietro: è lì che si perde più tempo.");
	dialog(W_NINI, "La sabbia cade dall'alto come pioggia. E dentro canta qualcuno... conosco questa voce.");
	dialog(W_TESSA, "Bruno.");
}

static void cantore(void) {
	if (flag(F_BRUNO_CANTORE)) return;
	sfx(SFX_BELL);
	dialog(W_CANTORE, "...Grave. Media. Acuta. ...Rispondete...");
	dialog(W_NINI, "Non è lui. È la sua voce impastata con la sabbia. Il Monte l'ha rifatto come ha fatto col Sagrestano.");
	dialog(W_OTTAVIO, "Ascoltate il ritmo. Suona come suonava lui: tre note, poi l'accordo.");
	dialog(W_TESSA, "Lo conosciamo, il suo ritmo. Liberiamolo.");
	dialog(WHO_NONE, "Il Cantore di Bruno suona GRAVE, MEDIA, ACUTA a intervalli regolari: para tutte e tre. La Campana a morto è rossa: solo schivata.");
	if (!boss_fight(EN_CANTORE, AR_SLOPE, 1)) return;
	set_flag(F_BRUNO_CANTORE);
	music_play(MUS_LAMENT);
	field_restore();
	narrate("La sabbia si sfalda. Per un momento, nell'aria, resta solo la voce. Chiara, come in un campanile vuoto.");
	dialog(W_BRUNO, "Tessa. Stavolta ho contato fino in fondo. Non ho perso il conto.");
	dialog(W_BRUNO, "Ninì, il cognome te lo sei scelto bene. Ottavio... disegnami grande.");
	dialog(W_NINI, "...Ciao, Bruno.");
	dialog(W_OTTAVIO, "Lassù, oltre la cascata, c'è una porta. L'Archivio. È lì che il Monte tiene le voci.");
	++S.hope;
	music_play(MUS_DUNES);
}

static void archive_enter(void) {
	if (flag(F_ARCHIVE_INTRO)) return;
	set_flag(F_ARCHIVE_INTRO);
	dialog(W_TESSA, "Scaffali. Barattoli di vetro, a migliaia. In ognuno brilla qualcosa.");
	dialog(W_OTTAVIO, "Voci. Le voci dei Cantori, in ordine, anno per anno. Qualcuno le ha catalogate.");
	dialog(W_NINI, "Le sento tutte insieme. È come stare dentro un coro che non smette mai di accordarsi.");
}

static void founders(void) {
	if (flag(F_FOUNDERS_HEARD)) {
		dialog(W_FOUNDER, "\"...il Rovescio gira la Clessidra. Il tuo cuore la ferma...\"");
		return;
	}
	narrate("Al centro dell'Archivio c'è un barattolo più vecchio degli altri, giallo come il miele. Quando Ninì lo sfiora, la voce esce da sola.");
	dialog(W_FOUNDER, "\"Chi mi sente è arrivato in cima. Mi chiamo Agata. Con altre sei persone ho costruito la Clessidra, quando il Mare Fermo non era fermo.\"");
	dialog(W_FOUNDER, "\"Il Mare si muoveva e inghiottiva le città. Il Mare è fatto di tempo: ogni granello è un momento vissuto da qualcuno. Per calmarlo bisogna ricordarlo.\"");
	dialog(W_FOUNDER, "\"La Clessidra ricorda al posto nostro. Prende le voci e le tiene qui. Finché le tiene, il Mare dorme.\"");
	dialog(W_FOUNDER, "\"Ma una macchina non sa scegliere. Così le abbiamo dato un seme: una bambina, mia figlia, che vede per lei. A ogni Capovolgimento la sabbia la rifà nuova e la porta lontano, perché viva un poco.\"");
	dialog(W_NINI, "...");
	dialog(W_FOUNDER, "\"Se sei tu, piccola, perdonami. Il Rovescio gira la Clessidra. Il tuo cuore la ferma. Puoi lasciarla andare, oppure restare e scegliere tu.\"");
	dialog(W_OTTAVIO, "La figlia della fondatrice. Il seme. Ecco perché la Clessidra non ti vede: tu sei il suo occhio.");
	dialog(W_TESSA, "Ninì. Qualunque cosa sia, la decidi tu. Non il Consiglio, non una voce in un barattolo.");
	dialog(W_NINI, "Prima c'è il Rovescio. Poi... poi decido.");
	set_flag(F_FOUNDERS_HEARD);
}

static void credits(void) {
	music_play(MUS_TITLE);
	fade_out(2);
	txt_clear();
	obj_begin();
	bg_hide();
	frame();
	fade_in(2);
	txt_fill(0, 0, 240, 160, C_INK);
	txt_center(18, "CLESSIDRA", C_GOLD);
	txt_center(32, "La Ventinovesima Carovana", C_WHITE);
	txt_center(52, flag(F_END_BREAK) ? "Finale: Il Mare si sveglia" : "Finale: L'occhio della Clessidra", C_LGREY);
	txt_center(70, "Tessa  Bruno  Ninì  Ottavio", C_WHITE);
	txt_center(84, "e trecentoundici voci di Vetraria", C_GREY);
	txt_center(104, "Storia, codice, grafica e musica originali.", C_GREY);
	txt_center(116, "Grazie per aver ascoltato.", C_GOLD);
	txt_center(140, "A: torna al titolo", C_YELLOW);
	wait_key(KEY_A | KEY_START);
	sfx(SFX_OK);
	fade_out(2);
}

static void ending_break(void) {
	set_flag(F_END_BREAK);
	dialog(W_TESSA, "Rompila. Il Mare lo affronteremo da svegli. Tu devi poter crescere, Ninì. Come tutti.");
	dialog(W_NINI, "Come tutti. ...Mi piace come suona.");
	flash();
	g_shake = 60;
	sfx(SFX_BREAK);
	beat(20);
	sfx(SFX_BREAK);
	narrate("Ninì stringe il cuore della Clessidra come si stringe un pugno di sabbia. Il vetro canta, poi si apre. Migliaia di voci escono dall'Archivio tutte insieme.");
	narrate("Su tutto il Mare Fermo i Cantori di vetro si voltano verso il Monte, finiscono la loro ultima parola e, finalmente, tacciono.");
	narrate("Per la prima volta da centotrent'anni la sabbia del Mare si muove. Piano, come un respiro.");
	if (S.hope >= 8)
		narrate("A Vetraria ascoltano tutta la storia. Il Consiglio si alza e legge i nomi, uno per uno. Poi l'isola intera costruisce navi più alte, per un Mare che adesso si muove.");
	else
		narrate("A Vetraria la storia arriva come un pugno. Il Consiglio viene cacciato dal molo e per un anno l'isola litiga su tutto. Ma nessuno diventa più di vetro.");
	narrate("L'anno dopo Ninì Arcà compie sedici anni. È il primo compleanno della sua vita. Sulla torta c'è una campana di zucchero.");
}

static void ending_stay(void) {
	set_flag(F_END_STAY);
	dialog(W_TESSA, "...Non posso sceglierlo io per te, Ninì.");
	dialog(W_NINI, "Allora scelgo io. Resto. Qualcuno deve ricordare, e io sono brava ad ascoltare.");
	dialog(W_OTTAVIO, "Ti verrò a trovare ogni anno. Ti porterò le mappe nuove.");
	dialog(W_NINI, "E tu, Tessa, rispondi quando chiamo. Promesso su un granello.");
	narrate("Ninì scende nel collo della Clessidra e la sabbia la avvolge come un mantello. Il Rovescio riparte, lento, gentile.");
	narrate("Anche quell'anno arriva la Notte del Capovolgimento. Nella sabbia si accende un numero, ma nessuno diventa di vetro. Il numero non scende più: è il suo. Quindici.");
	if (S.hope >= 8)
		narrate("A Vetraria il Consiglio racconta la verità. Ogni anno, nella Notte, l'isola intera va in piazza a cantare verso il Monte. E il Monte risponde con la sabbia.");
	else
		narrate("A Vetraria non tutti credono alla storia di Tessa. Ma ogni anno, nella Notte, lei sale sulla torre con una campana e conta ad alta voce. Il Monte risponde.");
}

static void rovescio(void) {
	if (flag(F_ROVESCIO_BEATEN)) return;
	if (!flag(F_FOUNDERS_HEARD)) founders();
	dialog(W_OTTAVIO, "Il meccanismo che la gira. Braccia di bronzo, due ampolle, e in mezzo il collo di vetro: è il punto più sottile, lì passa tutto.");
	dialog(W_NINI, "Gira sempre più in fretta. Ha sentito che siamo qui.");
	dialog(WHO_NONE, "Il Rovescio: colpisci il COLLO della clessidra con la Mira tre volte per incrinarlo. \"L'ultimo numero\" è rosso: solo schivata.");
	if (!boss_fight(EN_ROVESCIO, AR_ARCHIVE, 2)) return;
	set_flag(F_ROVESCIO_BEATEN);
	music_play(MUS_ARCHIVE);
	field_restore();
	narrate("Il Rovescio si ferma a metà giro. La Clessidra resta di traverso, con la sabbia sospesa nel collo di vetro. Tutto l'Archivio trattiene il fiato.");
	dialog(W_NINI, "Lo sento. Il cuore è qui, sotto le mie mani. Posso fare due cose.");
	dialog(W_NINI, "Posso romperla. Le voci tornano libere, nessuno diventa più di vetro. Ma il Mare si sveglia, e io divento una ragazza qualunque. Una che invecchia.");
	dialog(W_NINI, "Oppure resto. Dentro. Divento il suo occhio per davvero e scelgo io: nessuno diventerà più di vetro, il Mare resta fermo. Ma io resto qui. Per sempre.");
	dialog(W_OTTAVIO, "Non è una scelta da fare da soli.");
	dialog(W_NINI, "No. Tessa, tu cosa faresti?");
	static const char *const opts[] = {"Rompere la Clessidra", "Lasciare che Ninì resti"};
	int c = menu_choice(60, 40, 120, opts, 2, 0);
	if (c == 0) ending_break();
	else ending_stay();
	set_flag(F_GAME_DONE);
	S.zone = Z_ARCHIVE;
	save_write();
	credits();
	field_goto(DEST_TITLE);
}

void story_event(int id) {
	switch (id) {
	case EV_AURELIO:
		if (!flag(F_PROLOGUE_DONE)) scene_aurelio();
		else dialog(W_AURELIO_GLASS, "\"...Ascolta...\"");
		break;
	case EV_PLAZA_GUARD:
		if (!flag(F_PROLOGUE_DONE))
			dialog(W_CAROVANA, "Mastro Aurelio è là, sotto la torre. Non vuole rientrare. Dice che stanotte vuole guardare il cielo.");
		else
			dialog(W_CAROVANA, "La Lanterna parte dal molo a sud. Ventinovesima Carovana. Che il vetro ti sia leggero, Tessa.");
		break;
	case EV_LEAVE_PLAZA: leave_plaza(); break;
	case EV_BEACH_WAKE: beach_wake(); break;
	case EV_TUTORIAL: tutorial(); break;
	case EV_BRUNO: bruno_join(); break;
	case EV_BRUNO_BELL: bruno_bell(); break;
	case EV_REEDS_ENTER: reeds_enter(); break;
	case EV_NINI: nini_event(); break;
	case EV_NINI_TALK: if (!flag(F_NINI_JOINED)) nini_event(); break;
	case EV_WRECK_ENTER: wreck_enter(); break;
	case EV_GAP_ENTER: gap_enter(); break;
	case EV_GAP_BOSS: gap_boss(); break;
	case EV_DUNES_ENTER: dunes_enter(); break;
	case EV_OTTAVIO: ottavio_meet(); break;
	case EV_SALT_ENTER: salt_enter(); break;
	case EV_DOOR: council_door(); break;
	case EV_MAW_ENTER: maw_enter(); break;
	case EV_MAW_BOSS: maw_boss(); break;
	case EV_BRUNO_GLASS:
		dialog(W_BRUNO_GLASS, "\"...Rispondete...\"");
		dialog(W_TESSA, "Siamo qui, Bruno. Siamo ancora qui.");
		break;
	case EV_SLOPE_ENTER: slope_enter(); break;
	case EV_CANTORE: cantore(); break;
	case EV_ARCHIVE_ENTER: archive_enter(); break;
	case EV_FOUNDERS: founders(); break;
	case EV_ROVESCIO: rovescio(); break;
	}
}
