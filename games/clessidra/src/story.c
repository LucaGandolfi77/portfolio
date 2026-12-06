/* CLESSIDRA - Act I story: the Night of Turning, the shard beach, the reeds, the Sand Sexton.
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
	txt_center(84, "Prossimamente: Atto II, Il Mare che ricorda", C_LGREY);
	txt_center(98, "Ottavio Remi, il Consiglio, la Notte di Bruno.", C_GREY);
	txt_center(132, "A: continua a esplorare", C_YELLOW);
	set_flag(F_ACT1_DONE);
	save_write();
	wait_key(KEY_A | KEY_START);
	sfx(SFX_OK);
	fade_out(2);
	txt_clear();
	frame();
	fade_in(2);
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
	}
}
