# GAAS — stato al 9 dicembre 2026

## Rilascio beta per la revisione

Il [rapporto Word del 9 dicembre](progress/GAAS-rilascio-beta-2026-12-09.docx)
riassume la base di Guido, le modifiche a Scopri, Chat, Match e Vault, le prove
eseguite e i punti di frizione aperti prima della distribuzione.

## Ripresa dal ramo aggiornato di Guido

Base5903c59, nuovo checkout gaas-updated-20261205, Word del1–4dicembre letto e
confrontato col codice. V11 e analitica separata integrati localmente senza commit;
backend applicativo identico al remoto.287 test frontend,79 backend simulati,
TypeScript,web,iOS JavaScript e bytecode Hermes passati. Quattro campi DB verificati
in sola lettura,/health/db ok=true. Nessuna ingestion o migrazione applicata.
[Provenienza, documento, mappa e limiti](progress/GAAS-ripresa-guido-v11-2026-12-05.md).

## Consolidamento dei rami GitHub

Clone nuovo e branch locale dedicato: integrazione di1cea864 (Vault/Chat/generi)
con6b8a87a (analitica separata). Nessuna importazione da gaas-recovered o V11.
264 test frontend,8 servizio analitico,TypeScript e build web passati.
50 regressioni backend pertinenti passate sul PostgreSQL isolato.
Raccolta reale OFF; collaudo autenticato e iPhone restano aperti.
[Provenienza, SHA, mappa e limiti](progress/GAAS-consolidamento-github-2026-12-01.md).

## Raccolta dati beta separata — locale

Adattatore facoltativo con consenso e buffer limitato; collector, SQLite analitico
e pannello amministrativo separati. Raccolta reale OFF. 262 test frontend, 8 test
servizio e TypeScript passati; integrazione HTTP e pannello verificati con dati
sintetici. Account GAAS dedicato, iPhone fisico e predisposizione privacy/retention
restano condizioni di attivazione per i tester.
[Architettura, prove, misure e limiti](progress/GAAS-analitica-beta-2026-11-30.md).

## Pulsanti e navigazione a bolla

Barra inferiore a pillola in flusso, safe area rispettata, selezione160ms e
pressione75ms con ritorno elastico. Feedback uniforme sui pulsanti web e sulle
primitive condivise; blocchi anti-doppio invio conservati. App autenticata
controllata a320/390/430px e desktop, composer a finestra bassa.251 test frontend
e TypeScript passati; iPhone fisico e testo Safari ingrandito restano aperti.
[Screenshot, file e limiti](progress/GAAS-pulsanti-bolla-2026-11-29.md).

## Chat — riduzione del percorso completo

Claim combinato e bundle transazionale intento+Feed+sessione: nel confronto
isolato equivalente acquisizioni4→2, mediana1006,6→699,1ms senza modello;
con modello simulato acquisizioni5→3, mediana1424,6→1112,6ms (n7/caso/versione).
Prova desktop autenticata e ricarica riuscite, ricevute e preferenze conservate.
Campione reale completo6,30s: p95 remoto≤2s non dimostrato; restano costo DB/rete
e rivalidazione pre-reveal. Nessun deploy o nuovo modello.
[Misure, confronto e limiti](progress/GAAS-chat-latenza-2026-11-29.md).

## Filtri e presentazione Match — ultimo aggiornamento

Anno e voto pubblico condivisi fra Filtri, onboarding, Profilo e Chat; applicazione
esplicita, vincoli rispettati dalle tre proposte reali e nessun salvataggio permanente
automatico. Affinità descritta con etichette e indice nei dettagli. Corretto il
ritorno ripetuto al Match senza introdurre soglia85 o crescita artificiale dei punti.
249 test frontend, TypeScript e32 controlli backend finali superati. Prova fisica
iPhone ancora aperta; criteri beta A–F `[█░░░░░]` 1/6 (B), invariati.
[Esiti, mappa, screenshot e limiti](progress/GAAS-filtri-match-etichette-2026-11-29.md).

## Attese — ultimo consolidamento mirato

Scelta READY:19→9 query nel confronto equivalente isolato; nuovo campione
reale9 query/2.17s client, scelta e indice recuperati dopo ricarica. Recupero
sessione6→4 query, refinement ereditato16→15; Profilo mantiene5 query ma un
solo commit/acquisizione durante il bootstrap. Algoritmo/pesi/grafica invariati,
compatibility-v2 effettivamente attiva.53 regressioni+3 test mirati e TypeScript
passati. Nessun push/deploy/migrazione; ricevute758 e preferenze conservate.
Target remoto1s ancora aperto; riapertura web n5 mediana1.416s/p951.852s,
non prova iPhone o pilot. Criteri beta A–F restano1/6 chiuso (B).
[Confronti equivalenti, fasi e limiti](progress/GAAS-attese-misurate-2026-11-28.md).

## Compatibilità e preparazione beta — ultimo aggiornamento del 28 novembre

Nuovo percorso web reale chiuso: chiarimento Chat105min con criteri conservati,
READY su10 evidenze già confermate, reveal con locandina caricata, scelta
esplicita e recupero dopo ricarica senza replay. Un salvataggio Vault reale
verificato. Ricevute758 conservate, scelte9→10, zero duplicati, preferenze
permanenti invariate. Nessun nuovo Like per forzare il risultato.

compatibility-v2 attivo esplicitamente nel runner locale; default/template
legacy, nessuna modifica ai .env reali. Indice91.2 coerente con contributi
persistiti; non è una probabilità né prova di precisione umana. Frontend245
test e TypeScript; suite ampia backend306 prima dell'ultima ottimizzazione,
poi23 proprietà e29 regressioni transazionali ricontrollate. Build web e
telefono servite corrispondono agli export, DB TLS verificato e health ok.

Confronto CPU sintetico10k candidati/1k evidenze: mediana19233→6029ms,
n9 per versione, output identico nel confronto500 titoli; crescita ancora
costosa. Scelta reale6461ms client,20 query: target prestazionale non superato.
Export JavaScript iOS Hermes riuscito, nessuna IPA/TestFlight/installazione.
Mancano account Apple/EAS, hosting HTTPS, verifica fisica finale e secondo account.

Mappa beta A–F: **[■□□□□□]1/6 verificato (B);5 parziali o bloccati**.
È una barra dei criteri di accettazione, non una percentuale dell'app.
[Rapporto unico, formula, percorso reale, misure, file e rollback](progress/GAAS-beta-distribuzione-2026-11-28.md).

## Chiusura reale e attese — aggiornamento successivo del 28 novembre

Nuovo percorso **non chiuso**: 10 Like reali confermati e riletti, ma leader
«Aprile» con supporto massimo possibile zero nei 37 candidati filtrati.
Nessun READY o scelta forzati. Candidate-support-v2 elimina il veto delle
alternative deboli soltanto quando il leader originale è sostenuto; soglie
e ranking invariati. Recupero Chat FAILED provato realmente con nuovo invio
esplicito. Nove scelte storiche e preferenze conservate.

Per te ottimizzato con proiezione di ranking e dettagli dei soli 15 selezionati,
snapshot in sola lettura; payload prima/dopo identico. Confronto del servizio
remoto, n=4 caldo/braccio: Film mediana3505→1011ms, Serie1676→695ms;
non include Auth o rendering iPhone. Il collaudo fisico segnala ancora attesa
Profilo/Per te/categoria e poster mancanti; beneficio fisico dopo il riavvio
ancora da verificare. 271 test backend,237frontend e TypeScript superati.
Progresso del solo nuovo percorso reale: **[■■■□□□]3/6**, nessuna percentuale beta.
[Rapporto, controesempio, file, misure e limiti](progress/GAAS-chiusura-percorso-2026-11-28.md).

## Supporto delle proposte e tempo al Match

Policy `candidate-support-v1` integrata e attiva, rollback `dimensions-v2`.
16 casi sintetici held-out conformi agli esiti fissati, zero READY nei controlli
negativi; ranking conservato. 257 test backend isolati, 226 frontend e TypeScript
passati. Export r2 PC/telefono realmente serviti e verificati per hash, TLS DB
obbligatorio, health ok. Un Like reale: feedback 51 ms, ricevuta unica dopo circa
3,8 s; preferenze e nove scelte storiche preservate. Corretto il chiarimento
che ripartiva da criteri puliti: durata temporanea ed evidenza ora conservate.
Restano aperti latenza remota, nuovo Match/scelta reale e Safari fisico:
nessuna dichiarazione di risoluzione universale o soddisfazione umana.
[Formula, mappa, fonti, campioni e rollback](progress/GAAS-readiness-soluzione-2026-11-28.md).

## Pulizia visiva — implementata, collaudo autenticato finale aperto

Badge informativi nel Vault, traguardi con criterio diretto, indicatori di
sequenza Per te, alternative Match compatte e riferimento Chat alleggerito.
Conferma “Ricerca aggiornata” temporanea e fuori flusso; errori ed esiti incerti
non vengono rimossi dal timer. Dati, handler, consenso e motion Match a 3 secondi
conservati. 195 test frontend e TypeScript passati; export PC/telefono serviti.
Confronti fixture acquisiti; apertura della build autenticata finale rifiutata
dal controllo automatico per limite d'uso. Desktop/testo grande finali e iPhone
restano aperti, senza dedurre il risultato dai soli test.
[Mappa, elenco prima→dopo, confronti e limiti](progress/GAAS-pulizia-visiva-2026-11-27.md).

## The Perfect Alignment — reveal Match, 3000 ms

Convergenza di massimo tre proposte reali, carta ossidiana, flip 3D, riflesso
singolo e annuncio mascherato. Manrope, luce dalla locandina e dipendenze già
installate. Riproduzione rallentata a 3 secondi su richiesta dell'utente, con
fasi e aptica sincronizzate sullo stesso clock. Le misure del checkpoint da
1,8 secondi restano distinte dalla versione rallentata. Niente Skia aggiunto.
READY, presentazione una volta e scelta
esplicita conservati. 189 test frontend e TypeScript passati; playback/skip,
fallback e viewport mobile collaudati con dati sintetici. Build finali servite
su PC e preview HTTPS telefono; accesso e card osservati nell'app reale.
Reveal durante un nuovo READY reale e iPhone fisico restano da verificare.
[Mappa, sequenza, sorgenti, misure e limiti](progress/GAAS-perfect-alignment-2026-11-27.md).

## Chat immediata e focus — implementata, prova autenticata aperta

Bolla locale prima di storage/HTTP, composer libero, identità stabile e recupero
senza reinvio automatico. Focus titolo/indipendente, chiarimento con due scelte,
fence persistente sul cambio contesto e navigazione soltanto dopo esito/revisione
confermati. 186 test backend isolati, 185 frontend e TypeScript superati.
Nel browser con risposta sintetica a 2500 ms: bolla a 20,4–30,8 ms; timeout e nuova
bozza conservati. Il collaudo reale richiede nuovamente login; nessuna misura
Gemini/iPhone dedotta dalle fixture. Nessun commit, push o migrazione.
[Mappa, sorgenti, misure e limiti](progress/GAAS-chat-immediate-2026-11-27.md).

## Tempo al Match — costo ridotto, soglie conservate

Proiezione catalogo dedicata al ranking, segnali owned in una SELECT e feature
readiness estratte una volta. Stessi candidati, punteggi, motivazioni e criteri.
Sui due snapshot live in sola lettura: mediane 5,331→1,030 s e 2,797→0,690 s.
Nel benchmark isolato il primo READY resta all'ottava interazione, senza duplicati.
176 test backend e 176 frontend passati, TypeScript e build finali desktop/iPhone.
Caso lungo accertato: 54 confermate, 21 interessi, zero dimensioni discriminanti;
domanda breve collegata alla Chat esistente, senza inventare risposte. Nessuna
soglia abbassata o modifica ai dati reali. Eventi separati accettazione/coda/READY;
il tempo gesto→Match su iPhone resta da misurare fisicamente.
[Misure, integrità delle ricevute, configurazione e limiti](progress/GAAS-match-latency-2026-11-26.md).

## Obsidian & Acid Lime — tema e font locali

Palette condivisa aggiornata, gradienti statici discreti e tipografia Manrope
400/500/700; Space Grotesk 700 riservato all'annuncio Match. Quattro TTF locali
OFL, fallback immediato e caricamento indipendente senza bloccare l'accesso.
expo-font 13.0.4 allineato a Expo 52, nessun nuovo stack grafico. 173 test e
TypeScript passati. Nessun handler o timeline modificato da questo passaggio.
Confronti reali a pari viewport e font/testo ingrandito ancora aperti per il
precedente blocco automatico browser; non dedotti dai test.
[File, licenze, contrasto, build e mappa](progress/GAAS-obsidian-acid-lime-2026-11-26.md).

## Rifinitura Match — 1,75 secondi, collaudo visivo aperto

Nuovo mandato applicato alla sola scena: flip a due facce con prospettiva,
superficie metallica adattata con gradienti esistenti e poster precaricato con
budget massimo 350 ms. Nessuno shader o stack incompatibile importato.
170 test e TypeScript passati sull'ultima versione; export desktop e telefono
completati. Preview locale aggiornata all'export `match-polish-20261126`.
Il controllo automatico blocca ancora il confronto nel browser: nessuna sequenza
prima/dopo certificata. App reale osservata prima dell'intervento, ACTIVE senza
proposte: non è stato forzato READY. Nessun dato modificato, commit o push.
[Sorgenti, licenze, compatibilità e verifiche](progress/GAAS-match-refinement-2026-11-26.md).

## Velocità Match — 3 secondi

Dopo il riscontro dell'utente, scena rallentata proporzionalmente da 1,75 a
3 secondi, con clock e chiusura sincronizzati. Skip e movimento ridotto invariati.
166 test e TypeScript passati, incluso controllo che a 1,8 secondi la scena sia
ancora in corso. Nessun reset del registro per riprodurre Match già visti.

## Match diretto — eliminato il passaggio «Vedi le proposte»

Rimosso il comando da Scopri e Chat, insieme al riquadro READY nel percorso
ordinario. Risultato confermato aperto direttamente; registro di completamento
separato dal vecchio claim anticipato, senza reset. La Chat cede il posto alla
scena senza perdere la bozza; il risultato non aspetta il caricamento del Feed.
166 test e TypeScript superati; export desktop/telefono riusciti. Preview PC
aggiornata: bundle verificato byte per byte, vecchio comando assente e scena
premium presente, nessun mock. La verifica visiva reale resta aperta per il
limite Computer Use: non dedotta dai test o dal controllo HTTP della build.
[Modifiche, lifecycle e mappa](progress/GAAS-match-direct-2026-11-26.md).

## Match reale — trigger corretto e scena sovrapposta

**Problema riaperto:** l'utente segnala ancora il solo riquadro da PC.
La build finale è servita, ma l'esecuzione nella scheda non è verificata.
Una lettura READ ONLY conferma READY con tre proposte sull'account di test
documentato; non prova l'identità attualmente aperta. Nessun'altra modifica
funzionale alla cieca, reset o nuova decisione. In attesa del riscontro mirato
su ricarica e apertura delle proposte; collaudo browser ancora bloccato.

Individuata la causa del solo riquadro: READY mostrava ReadySignal, mentre il
reveal richiedeva un click successivo. Collegata la presentazione automatica al
risultato confermato e implementato Modal cinematografico da 1750 ms: oscuramento,
annuncio, luce lime, morph/rotazione 3D e riflesso diagonale. Scelta sempre esplicita.
164 test e TypeScript passati; export desktop/telefono riusciti; nuovo bundle
servito e verificato via HTTP. Nessuna modifica a backend, soglie o dati.
Collaudo visivo effettivo ancora aperto per il limite Computer Use; chiesto
all'utente un riscontro senza nuovi swipe. Non certificato tramite test simulati.
[Diagnosi, sorgenti, fasi e limiti](progress/GAAS-premium-match-2026-11-26.md).

## Cinematic minimalism — concept applicato, collaudo visivo aperto

Scopri alleggerito con poster/gradiente, header e selettore misurato;
navigazione con una sola sottolineatura, Vault più compatto, Per te e Match
armonizzati senza rifare le animazioni. Profilo e Onboarding conservati.
159 test e TypeScript passati; export desktop e telefono riusciti. La preview
su localhost:8081 serve il nuovo export, verificato byte per byte via HTTP.
Nessuna scrittura applicativa, modifica backend o dipendenza aggiunta.
Cinque viewport finali ancora da osservare per il limite d'uso Computer Use;
nessun nuovo screenshot autenticato o collaudo iPhone dichiarato.
[Mappa, fonti, file e limiti](progress/GAAS-cinematic-minimalism-2026-11-26.md).

## Match, onboarding e Per te — completamento mirato

Interventi frontend implementati: morph del Match misurato nel contenitore,
introduzione/domande/completamento onboarding e ingresso delle pagine visibili
di Per te. 155 test e TypeScript passati; export desktop/mobile prodotti.
Prove visive intermedie disponibili, ma collaudo completo dell'ultima build
ancora aperto: Computer Use ha bloccato l'ultima azione per limite d'uso.
Introduzione e completamento onboarding osservati solo nelle prime fasi;
testo grande e casi finali richiedono ripresa del collaudo. Nessuna percentuale
di beta pronta dedotta da questi risultati.
[Rapporto e mappa](progress/GAAS-targeted-motion-2026-11-26.md) ·
[29 fotogrammi con limiti dichiarati](progress/GAAS-targeted-motion-evidence-2026-11-26.html).

## Dieci animazioni — sorgenti e confronto del 26 novembre

Packing organico dei gusti, particelle dei traguardi e maniglia del Vault
migliorati; sette interazioni già riuscite conservate. Fonti effettivamente lette,
commit/versioni e licenze documentati per tutte e dieci. 144 test frontend,
TypeScript ed export desktop/telefono superati; export desktop finale osservato
nell'app autenticata. Sei gruppi di dati controllati con hash invariati.
54 fotogrammi prima/dopo delle fixture disponibili nella galleria. Nessuna nuova
scrittura applicativa reale, modifica backend o dipendenza aggiunta.
Collaudo iPhone, VoiceOver e frame time nativi ancora aperti; beta non certificata.
[Rapporto e mappa](progress/GAAS-ten-motion-sources-2026-11-26.md) ·
[Galleria delle sequenze](progress/GAAS-ten-motion-evidence-2026-11-26.html).

## Vault UI e motion design — 25 novembre

Riassetto della collezione virtualizzata e dettaglio con profondità implementati.
140 test frontend, TypeScript ed export desktop/telefono verificati; collezione
autenticata, chiusure, focus e scroll controllati senza nuove scritture reali.
Dati controllati invariati. Gesti sulla maniglia verificati in isolamento,
prova automatica nel browser non conclusiva; iPhone e VoiceOver restano aperti.
[Rapporto Vault](progress/GAAS-vault-motion-2026-11-25.md).

## Phase 02 Swipe e Match cinematografici

Feedback del gesto, profondità della card, raccolta confermata verso Vault e
reveal del Match implementati sul contratto corrente. 126 test frontend,
TypeScript ed export desktop/telefono verificati. Card autenticata e gesto breve
annullato verificati realmente; save e reveal dinamici collaudati con fixture
separate, senza nuove scritture reali. Dati controllati invariati. 60 FPS nativi,
iPhone fisico e VoiceOver restano aperti.
[Rapporto Phase 02](progress/GAAS-swipe-match-motion-phase02-2026-11-25.md).

## Phase 01 Profilo e motion design

Header continuo durante lo scroll, universo di gusti reali, capsule categorie e
celebrazioni di traguardi reali implementati nel solo Profilo. Collaudo autenticato
su tre viewport; 113 test frontend e TypeScript superati. Dati applicativi
controllati invariati dopo letture, interazioni locali e salvataggio senza
modifiche. Movimento ridotto e nuovi sblocchi verificati in isolamento;
fluidità nativa, VoiceOver e iPhone fisico restano aperti.
[Rapporto Phase 01](progress/GAAS-profile-motion-phase01-2026-11-25.md).

## Generi e percorso reale — 25 novembre

Generi unificati per identità condivisa: 27 concetti nel Profilo, 19 Film e
17 Serie TV nei filtri, verificati nell'app. Chat con rifiuto e consenso reale;
nuovo ACTIVE → READY con otto ricevute, scelta confermata e riletta. Giudizio
sostituito correttamente, storia conservata. 172 test backend isolati, 94 frontend,
TypeScript ed export passati; preview finale servita. Ingresso caldo mediano
1,90 s su tre campioni (1,38–4,28): prestazioni non stabilmente negli obiettivi.
iPhone fisico e secondo account reale restano aperti; beta non dichiarata pronta.
[Rapporto e mappa delle verifiche](progress/GAAS-consolidamento-generi-percorso-2026-11-25.md).

## Match e Profilo personale — verifica del 24 novembre

Avatar Robot salvato/riletto realmente; Profilo personale e apertura delle proposte
esistenti osservati nell'app. Rifiuto distinto da esito incerto. 164 test backend
isolati, 86 frontend e TypeScript superati; build desktop/mobile verificate.
Nuovo passaggio reale a READY e iPhone fisico restano aperti, senza forzare dati.
[Rapporto Match/Profilo](progress/GAAS-match-profilo-2026-11-24.md).

## Direzione artistica e movimento — checkpoint

Sei sezioni implementate nel frontend, 79 test superati, TypeScript ed export
completati. Collaudo autenticato finale ancora aperto: alla ripresa il browser
mostra Accedi. Nessuna nuova scrittura applicativa. Beta finale in pausa.
[Rapporto visivo e limiti](progress/GAAS-direzione-artistica-motion-2026-11-24.md).

Il consolidamento successivo alla pubblicazione ha verificato realmente la Chat:
cambio temporaneo, risposta informativa, card aggiornata e conversazione dopo
ricarica, preservando preferenze, scelta e otto ricevute. Il modello precedente
ha restituito sovraccarico; il solo override locale `GEMINI_MODEL` seleziona ora
`gemini-3.5-flash-lite`, verificato con il client e dall'interfaccia. Nessuna
migrazione riapplicata, nessun push o deploy.

Il dettaglio finale, le durate osservate, la regressione e i limiti ancora aperti
sono nel [rapporto del 24 novembre](progress/GAAS-consolidamento-finale-2026-11-24.md).
Il collaudo fisico iPhone e l'isolamento tra due account reali restano aperti.
Regressione finale: 156 test backend isolati e 72 frontend superati; TypeScript
ed export finali completati. Checklist di questo consolidamento: 6/8 controlli,
con i due collaudi esterni ancora aperti; nessuna percentuale globale di lancio.

## Checkpoint pubblicato del 23 novembre (base conservata)

Questo checkpoint raccoglie il lavoro locale accumulato sul ramo
`codex/supabase-backend`. Non certifica una distribuzione pronta al lancio.

## Mappa dei progressi

| Area | Risultato conservato | Limite aperto |
|---|---|---|
| Accesso | Supabase Auth, recupero password, sessione e profilo autenticati | Collaudo tra due account reali non disponibile |
| Catalogo | Film e Serie TV reali, metadati e disponibilità distinta dai dati non verificati | Nessuna nuova ingestion in questo checkpoint |
| Scopri | Card mobile, azioni distinte, avanzamento locale e coda persistente per proprietario | Gesti e comportamento in background da completare su iPhone fisico |
| Decisioni | Ricevute, idempotenza, lettura autenticata e recupero esplicito degli esiti incerti | Non tutte le condizioni di rete reali sono state riprodotte |
| Match | Policy basata sulle evidenze, ranking sul catalogo compatibile e spiegazioni dai contributi | Otto decisioni sono una soglia minima, non un risultato automatico |
| Scelta | Percorso reale fino alla scelta e recupero dopo ricarica osservato; ricevute storiche conservate | Le successive ricerche restano distinte dalla scelta storica |
| Chat | Intento temporaneo separato dal profilo, consenso permanente, operazioni persistenti e controllo versione | La nuova orchestrazione è collaudata con modello simulato; ulteriore verifica reale aperta |
| Profilo e Vault | Gusti, esclusioni, salvati, guardati e giudizi separati | Le verifiche isolate non sostituiscono tutte le prove fra utenti reali |
| UI | Direzione mobile condivisa, Chat, profilo e alternative leggibili | Nessuna certificazione completa su dispositivo fisico |
| TLS DB | Catena e hostname verificati con CA pubblica specifica del backend | Nessuna modifica alla fiducia globale del sistema |

**Percorso funzionale osservato: ■■■■■■■ — 7/7 passaggi**:
sessione recuperata → card → decisione → ricevuta → proposta → scelta → ricarica.
È la misura di quella prova controllata, non una percentuale complessiva di lancio.

## Consolidamento e tempi osservati

- Prima della correzione, tre ingressi alla stessa ricerca temporanea:
  6,718 s, 3,347 s e 2,020 s fino alle azioni abilitate.
- Dopo il recupero della sessione nel bootstrap autenticato: 1,625 s,
  1,406 s e 1,285 s nelle tre navigazioni calde osservate. La misura interna,
  dalla navigazione a immagine e controlli, registra 1,530 s, 1,326 s e 1,259 s.
- Dopo riavvio backend: un campione di 5,331 s. Non è una garanzia sul costo
  dei servizi esterni né un confronto statistico con il precedente dato storico.
- Benchmark HTTP, 20 letture per endpoint e concorrenza 1: Feed p50/p95
  480/528 ms prima e 419/750 ms dopo; Profilo 389/515 ms prima e 410/419 ms
  dopo. Nessuna pretesa di miglioramento di tutti i percentili.
- Il bootstrap ora include la ricerca corrente: il suo costo isolato è maggiore,
  ma evita la seconda richiesta seriale di recupero e verifica Auth all'ingresso.
- Durante un modello sospeso simulato, con pool di una connessione, il vecchio
  percorso blocca Profilo fino al timeout. La nuova orchestrazione lascia passare
  Profilo e Feed e rifiuta una seconda Chat prima del modello.

I tempi di navigazione includono l'overhead dell'automazione. Le misure SQL non
sono usate come sostituto dei tempi HTTP. I risultati appartengono alle condizioni
e alle build osservate nei rapporti, non a un benchmark di produzione.

## Stato database e orchestrazione Chat

Le migrazioni versionate sono state applicate nel progetto configurato durante
le sessioni autorizzate. Non vengono eseguite automaticamente all'avvio.

L'ultima introduce una sola tabella di operazioni Chat, con RLS di lettura per
proprietario e scritture dal backend. Claim breve, attesa esterna senza transazione
occupata, applicazione con controllo versione e ricevuta atomica. Crash e timeout
restano incerti: la scadenza non avvia replay o subentri automatici. Un recupero
esplicito conserva l'ID; una risposta confermata può essere riletta senza un'altra
chiamata al modello. Il solo lock di processo non sostituisce questa garanzia.

Per disattivare l'orchestrazione occorre prima riconciliare le operazioni attive,
evitando due protocolli concorrenti. Conservare tabella e ricevute: nessun rollback
distruttivo automatico è previsto.

## Validazione di questo checkpoint

- **154 test backend superati**, con PostgreSQL Docker isolato su porta 55432.
  La fixture rifiuta database diversi; i reset riguardano soltanto quel database.
- **72 test frontend superati** e **TypeScript superato**.
- Export web desktop e telefono completati prima della pubblicazione.
- Nessuna nuova chiamata AI, ingestion, migrazione condivisa o deploy per preparare
  questo commit. Le simulazioni e i dati sintetici restano nei test.
- Controllo dei file candidati alla pubblicazione: nessuna corrispondenza con le
  credenziali locali o gli identificativi privati di collaudo ricercati.

I tentativi precedenti della suite finale erano falliti per modalità di connessione
ereditata dal progetto remoto e poi per PostgreSQL locale spento. Non sono conteggiati
come verifiche riuscite; la suite completa è stata rilanciata nell'ambiente corretto.

## Contenuto pubblicato ed esclusioni

Sono inclusi codice applicativo, test, configurazioni di esempio, migrazioni,
rollback conservativi, CA pubblica, helper di preview e rapporti canonici.

Restano locali credenziali `.env`, backup con segreti, dati privati, log grezzi,
identificativi dei conti di test, virtualenv, dipendenze installate e bundle generati.
I bytecode già versionati sono rimossi dall'indice Git, senza cancellare le copie
locali. Gli screenshot inclusi mostrano soltanto l'interfaccia e titoli del catalogo.

Rapporti storici e dettaglio delle prove: [archivio](progress/README.md).

## Condizioni ancora necessarie al lancio

Completare il collaudo fisico iPhone, l'isolamento fra due account reali, la verifica
reale mirata della nuova orchestrazione e ulteriori campioni sulle conferme in coda.
Il percorso funzionale già dimostrato e i test superati non eliminano questi requisiti.
