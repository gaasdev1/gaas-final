# GAAS — chiusura del percorso reale e attese, 28 novembre 2026

**Esito: miglioramenti integrati, nuovo percorso fino alla scelta NON chiuso.**
Il collaudo reale ha trovato un controesempio ulteriore alla readiness: dopo
10 interessi confermati il leader non può ottenere supporto dai metadati del
catalogo filtrato. Non sono stati forzati READY, ranking o scelta.

## Base e conservazione

Repository `gaas-recovered`, ramo `codex/gaas-motion-consolidation-2026-11-26`,
base `e1687f6cf6cdc0ff27923bbce17da766f9e40b20`. All'inizio 189 voci Git
modificate/non tracciate, preservate; il numero storico di 12 file non descrive
più la copia attuale. Nessun AGENTS.md applicabile trovato. Letti il rapporto
readiness e il mandato allegato sui blocchi iPhone. Snapshot iniziale dei file
interessati in `../gaas-closure-20261128/before`, senza copie di segreti.
Nessun commit, push, deploy, migrazione condivisa, ingestion o reset di dati.
Il database Docker dei test è esclusivamente `127.0.0.1:55432/gaas_sprint2`,
con guardie esplicite prima delle operazioni di preparazione dello schema.

## Readiness: campione storico e variante valutata

Ricostruite dalle ricevute 157 decisioni distinte, 97 interessi: 107 evidenze
ereditate identificabili e 50 decisioni fino alla ricevuta originaria.
Sui tre ID originali conservati nella ricevuta si riproducono:

| Proposta originale | Positivi esterni P | Contrari N | P/(P+N) | Esito |
|---|---:|---:|---:|---|
| Prima | 10 | 3 | 76,9% | Passa |
| Seconda | 13 | 7 | 65,0% | Fallisce |
| Terza | 15 | 7 | 68,2% | Fallisce |

Tutte superano P>=2 e margine P-N>=2; le ultime due falliscono il 75%.
La v1 impediva quindi anche una prima proposta sostenuta perché pretendeva
supporto da tutte e tre. Non prova che le alternative siano buone: queste
restano escluse. Catalogo e preferenze storici completi non sono versionati;
non viene dichiarata una riproduzione esatta del ranking di allora. La fixture
anonima congela metadati, evidenze e ordine originale per il controllo del gate.

Protocollo e criteri congelati prima dell'integrazione in
[GAAS-main-support-v2-protocol-2026-11-28.md](GAAS-main-support-v2-protocol-2026-11-28.md).
Confrontati 16 casi precedentemente tenuti da parte e 10 nuovi controlli con
metadati variati: poche evidenze, gusti diversi, contraddizioni, leader debole,
metadati incompleti, alternative deboli. Zero READY nei controlli negativi.
Non è una misura di precisione o soddisfazione su persone.

La nuova `candidate-support-v2` conserva ranking, formula degli archi,
P>=2, P-N>=2, rapporto >=0,75, minimo 8 decisioni/2 interessi e stabilità 2.
Richiede che il primo classificato originale passi; mostra soltanto le
alternative originali sostenute, quindi 1–3 proposte. Non promuove il secondo
se il primo fallisce. GET e retry non creano stabilità; nuova firma di policy,
risultato rivalidato e scelta obsoleta rifiutata. CHOSEN resta conservato.
Default v2 verificato nel processo realmente avviato. Rollback operativo:
`MATCH_READINESS_POLICY=candidate-support-v1`, poi riavvio; nessun ripristino dati.

Le risposte di genere offline sono controfattuali, non risposte dell'utente:
Fantascienza e Animazione sostengono tre proposte, Avventura soltanto una.
Il chiarimento può quindi aiutare, ma non garantisce READY e richiede
stabilità reale dopo la modifica. Due interessi soddisfano soltanto il minimo;
la precedente policy per dimensioni iniziava l'inferenza da tre. Questi criteri
non sono stati automaticamente equiparati. Il bonus diretto di un Like resta
**1,5 punti**, non un vincolo di presenza nel risultato. Un controllo congelato
mostra un titolo mai votato al primo posto grazie alla maggiore coerenza con
l'intento e a due o più altri titoli di supporto; ranking invariato.

## Nuovo percorso realmente provato

Build autenticata reale, account precedentemente dedicato ai collaudi.

1. Primo messaggio: POST Chat 502. La risposta del modello conteneva
   `intent.availability_modes` vuoto, incompatibile con il contratto. Il ledger
   conferma FAILED. Testo recuperabile, invio sbloccato, nessun reinvio automatico.
2. Premuto **Recupera testo nella bozza**, modificato e inviato esplicitamente:
   nuovo ID, risposta completata; criteri temporanei Film italiani 1990–2020,
   massimo 120 minuti, abbonamento. Nessun consenso permanente richiesto o dato.
3. Chiarimento reale a 110 minuti: solo `max_minutes` cambia; altri criteri,
   seme e natura di refinement conservati. Le card cambiano nell'app.
4. Otto Like reali confermati: leader con supporto 0/0, alternative 3/0 e 4/0,
   stabilità 2. Il blocco proteggeva il requisito sul leader; nessuna promozione.
   Domanda visibile: «Quale genere ti va per questa ricerca?».
5. Risposta effettiva «Commedia», conservando gli altri criteri. Otto evidenze
   compatibili ereditate; due ulteriori Like confermati. Stato finale ACTIVE,
   10 interessi, stabilità 2; supporti 0/0, 3/0, 0/0. Nessuna domanda residua
   fra le dimensioni già specificate.
6. Dopo ricarica: accesso recuperato, conversazione e criteri riletti, Feed
   accessibile, dieci ricevute conservate. Nessun READY, animazione o nuova scelta
   certificati in questa prova. Non è un percorso completo riuscito.

**Nuovo blocco dimostrato:** primo titolo «Aprile», 37 candidati filtrati.
Il suo unico genere è Commedia, presente nel 100% del sottoinsieme; la regola
lo elimina come non informativo (>80%). Le sue 12 keyword non forniscono archi
idonei con gli altri candidati. Un confronto esclusivamente offline, ipotizzando
interesse per tutti i 37 titoli, produce ancora zero ancore esterne per il
leader. Non attribuito all'utente e mai salvato. Continuare a chiedere swipe
in questo caso non risolve il blocco. La domanda sul genere ha ristretto la
ricerca ma non ha risolto il gate. Fixture anonima dedicata e regressione
negativa aggiunte; soglie e ranking non sono stati piegati al campione.

Ricevute dell'account: **748 → 758**, tutte con ID richiesta distinti;
zero coppie utente/contenuto duplicate. Scelte storiche **9 → 9**;
hash delle preferenze permanenti identico prima/dopo. Due vecchie richieste
rifiutate rimangono conservate; zero queued/sending/uncertain osservati nella
loro schermata. Nessuna cancellazione né reinvio per nasconderle.
Il test riguarda l'account dedicato, non l'isolamento reale fra due account.

## Database: confronto equivalente e misure remote

POST /swipes: scrittura della decisione di sessione incorporata nel CTE della
query dei segnali; lettura dello stesso snapshot integrata con RETURNING del
CTE. Preservata la decisione precedente se l'upsert non deve sostituirla.
Lock per account/sessione, transazione, ricevuta e conferma dopo commit invariati.
Sessioni/refinement: INSERT RETURNING, conteggio zero già noto, proiezione
leggera per filtrare evidenze ereditate e riuso del risultato appena calcolato.
Nessuna AsyncSession usata da task concorrenti; nessuna cache di READY/preferenze.

Benchmark sulle stesse route ASGI, stessi 200 contenuti, ID deterministici,
stessa sequenza e v1 in entrambi i bracci; PostgreSQL Docker locale e ritardo
**simulato di 15 ms/query**. Digest dei payload decisione e percorso identici.
P95 con metodo nearest-rank; n piccolo, non garanzia universale.

| Route | Query prima → dopo | n caldo per braccio | Mediana ms prima → dopo | P95 ms prima → dopo |
|---|---|---:|---:|---:|
| POST /swipes | 12/13 → 11/12 | 11 | 235,16 → 228,56 | 296,82 → 283,14 |
| POST /sessions refinement | 18 → 15 | 7 | 340,19 → 288,69 | 382,00 → 313,95 |
| GET /discovery/feed | 2 → 2 | 7 | 101,40 → 55,15 | 147,32 → 87,77 |

Feed è un controllo senza modifica di query: la sua variazione temporale non
viene attribuita a un'ottimizzazione della route. Campioni freddi separati:
swipe 385,71→321,07 ms; sessione 343,91→296,25; Feed 124,43→57,42.
Autenticazione simulata nel benchmark, non inclusa come costo Supabase reale.

Nel collaudo remoto reale, 10 POST /swipes: mediana server **1929 ms**,
p95 **3917,5 ms**. Mediane delle fasi: Auth 180,55; acquisizione 159,3;
query 1503,5; lock account 63,35; lock sessione 87,25; ranking 1,1;
readiness 0,45; inserimento ricevuta 71,6; commit 53,55 ms.
Una nuova connessione misurata 691,9 ms. Le fasi sono annidate: non sommare
lock/query/catalogo né mediane. Il tempo dei lock comprende round trip SQL,
non identifica separatamente l'attesa del lock dentro PostgreSQL.

Telemetria client conservata per 8 decisioni: feedback mediano 18,4 ms,
p95 32,2; accettazione in storage 5,75 ms; attesa coda 5,9 ms;
ricevuta validata dal gesto mediana 1954,1 ms, p95 3936,9.
Differenza round trip client–server mediana 6,85 ms, p95 13,6: include trasporto,
scheduling e serializzazione esterna, non è una misura pura della rete.
GET Feed reale: n=3 prima delle ulteriori prove telefono, mediana807,8 ms,
p95 874,5, una query. POST sessione n=3, mediana1529,6, p952935,5 ms,
9/10/15 query secondo ereditarietà e stato: casi diversi, non baseline equivalente.
Non disponibile un prima/dopo remoto equivalente di scritture: nessuna
percentuale causale dichiarata usando sessioni o dati diversi.

## Segnalazione iPhone e ottimizzazione Per te

L'utente conferma accessibilità delle sezioni, ma riferisce attesa in Per te,
Profilo, passaggio a Serie TV e alcune locandine mancanti. Questa è una prova
fisica parziale, non un collaudo positivo completo o una misura strumentale.
I log della build telefono mostrano Per te 2368–5603 ms server, con
1572–4734 ms nel catalogo: venivano serializzate le schede ricche di tutto
il catalogo prima della scelta di quindici titoli.

Riutilizzata la proiezione già installata `ranking_cards`; stessa formula,
filtri, ordine, segnali e finestra di sei ore. Caricate le schede complete
soltanto per i 15 selezionati. La route usa una transazione REPEATABLE READ,
READ ONLY: preferenze, proiezione e dettagli appartengono allo stesso snapshot,
senza cache persistente. Nessuna modifica a Match o ranking.

Confronto remoto **del servizio interno**, non dell'intera route HTTP:
stessa transazione in sola lettura, account, categoria e istante congelato;
alternanza prima/dopo, 1 freddo + 4 caldi per braccio/categoria; payload interi
identici. Auth, acquisizione iniziale e browser esclusi.

| Per te | Mediana ms prima → dopo | P95 ms prima → dopo | Query calde prima → dopo |
|---|---:|---:|---|
| Film | 3504,86 → 1010,57 | 3970,89 → 1227,01 | 3 → 4 |
| Serie TV | 1676,19 → 695,44 | 1796,93 → 738,41 | 3 → 4, un campione 5 |

Si riduce il lavoro per query, aggiungendo l'idratazione dei 15 dettagli;
non viene dichiarata una riduzione del numero di query in questo intervento.
Backend riavviato, Film e Serie TV riletti nella vera interfaccia con HTTP 200.
Il beneficio fisico dopo questo riavvio deve ancora essere confermato.
Profilo non ottimizzato in questo ulteriore passaggio: attesa resta aperta.

Catalogo controllato in sola lettura: 1012 Film e 515 Serie, zero cover vuote o
non HTTP. Questo non dimostra che ogni immagine remota sia raggiungibile;
non è stato identificato il titolo preciso senza poster segnalato sul telefono.
Nessuna locandina inventata, sostituzione dati o ingestion per coprire il difetto.

## Coda, Chat e interfaccia

Simulazione del trasporto reale della coda, 20 gesti a 4/s: con conferme da
1400 ms picco17 richieste; con3800 ms picco19. Venti ricevute distinte,
ordine preservato e svuotamento entro budget virtuali29s/77s. Non è una coda
sostenibile indefinitamente a4/s: il mittente seriale ha capacità inferiore.
Ricarica dopo commit prima dell'ack recupera la ricevuta senza ripetere la
scrittura. READY proviene soltanto dalle risposte confermate. Storage, ID,
payload e richieste incerte non sono stati azzerati.

Chat: lettura autenticata distingue RUNNING/UNCERTAIN, COMPLETED e FAILED/
ABANDONED; 404 isolato resta incerto. Dopo FAILED si recupera testo modificabile,
nuovo ID soltanto su nuovo invio esplicito. La risposta storica completata non
viene riapplicata. Dopo ripristino una sola verifica di stato, nessun auto-POST.
Il vero 502→FAILED→recupero→nuovo invio→COMPLETED è stato osservato; il vecchio
409→FAILED è coperto dalla diagnosi precedente e dai test del nuovo client.
L'output AI non conforme resta un errore reale del modello, non un successo.

Per te: invalidazione attiva sugli eventi confermati; metadati aggiornati senza
spostare la card sotto il dito, nuove selezioni applicabili esplicitamente con
«Mostra aggiornate». I titoli rimossi vengono indicati e non salvati come nuovi
suggerimenti. Rotazione automatica6h distinta dalle invalidazioni delle preferenze.

Feedback: pressione visibile immediata, controlli occupati/selezionati accessibili,
conferma e animazione solo dopo esito valido; nessuna ripetizione quando già
salvato. Conferme brevi a scadenza, errori incerti persistenti; stato del giudizio
resta accessibile. Corretta la divergenza fra testo prodotto dal Feed e whitelist
che lasciava «Apprezzato · Giudizio confermato» permanentemente visibile.
Viaggio Vault680ms; scena Match nominale3000+1400ms e uscita360ms, totale4760ms
nel test a clock controllato; rotazione resa visibile con curva cubica
(90% in circa708ms invece246), skip/reduced motion/preload/once conservati.
La scena aggiornata non è stata osservata su un nuovo READY reale, perché il
blocco sopra impedisce di raggiungerlo. Nessuna certificazione da fixture isolate.

## Build, prove e file

Export finali `closure-web-r2-20261128` e `closure-phone-r2-20261128` realmente
serviti e verificati per hash. JS non compresso circa3,87MB per export;
nessuna nuova dipendenza. Build frontend immutata dopo i controlli, salvo
rimozione di spazio bianco; successivo intervento Per te soltanto backend.
`/health/db` ok=true; creazione tabelle disabilitata, coordinamento Chat attivo,
TLS DB CERT_REQUIRED e hostname verificati all'avvio. Preview HTTPS verificata
con il suo certificato locale, senza disattivare la verifica.

Campioni desktop finali di ingresso caldo:1647,2/1297,5/1431,3ms; primo avvio
con refresh Auth e connessione fredda5969,3ms. Sono campioni e non certificano
iPhone. Screenshot reali a viewport414x750 nei reperti; viewport ripristinato.
Regressioni e risultati finali: vedere il riepilogo di chiusura sotto.

File runtime modificati in questo passaggio:
- Backend: `app/discovery/adaptive.py`, `guided.py`, `curation.py`,
  `readiness_metrics.py`, `app/config/settings.py`, `app/api/routes/discovery.py`;
  esempi `.env.example` (selettore, nessun segreto), nessun `.env` reale modificato.
- Chat: `frontend/services/discovery.ts`, `chat-presentation.ts`,
  `frontend/components/DiscoveryChat.tsx`.
- Feedback/Per te: `frontend/app/_layout.tsx`, `app/tabs/feed.tsx`, `search.tsx`,
  `favorites.tsx`, `components/ForYouPage.tsx`, `MobileUI.tsx`, `Motion.tsx`,
  `ActionFeedback.tsx`, `FeedConfirmation.tsx`, `services/action-notice.ts`,
  `for-you-snapshot.ts`.
- Match: `components/MatchCinema.tsx`, `PremiumMatchReveal.tsx`,
  `MatchSelection.tsx`, `services/cinematic-motion.ts`, `diagnostics.ts`.
- Test/riferimenti congelati: `backend/tests/test_main_support.py`,
  `test_main_sessions.py`, `evaluate_main_readiness.py`, `test_curation_mix.py`,
  `benchmark_closure.py`, `benchmark_readiness_path.py`,
  `reference_closure_guided.py`, `reference_closure_curation.py`, due fixture anonime;
  test frontend Chat, motion, coda realistica, snapshot Per te e conferme, con
  relativi harness. Dati sintetici confinati ai test.

Reperti locali in `../gaas-closure-20261128`: snapshot prima/dopo, benchmark
JSON, riepiloghi aggregati reali, log test, hash build, screenshot. Nessuna
credenziale o dato personale inserito nel rapporto/screenshots consegnati.

## Mappa e progresso verificabile del percorso richiesto

| Passaggio | Esito reale di questa prova | Cosa resta |
|---|---|---|
| Accesso e profilo | Recuperati nel browser; iPhone accessibile secondo utente | Attesa Profilo iPhone |
| Chat recuperata e criteri conservati | FAILED recuperato, nuovo invio completato, due refinement | Output modello talvolta non conforme |
| Swipe confermati e riletti | 10 ricevute uniche, persistono dopo reload | Ritmo sostenuto a4/s non risolto |
| READY valido | Bloccato correttamente sul leader attuale | Correggere il controesempio di riferimento metadati dopo confronto |
| Scena reale e scelta nuova | Non raggiunte | Collaudo su nuovo READY autentico |
| Rilettura nuova scelta | Non verificabile senza scelta nuova | Completare dopo READY; nove storiche conservate |

Barra del solo percorso reale: **[■■■□□□] 3/6 passaggi dimostrati**.
Non è una percentuale di beta, qualità del suggerimento o test su iPhone.

**Un solo prossimo intervento minimo:** confrontare offline, sulla fixture reale
37/10 e sui controlli congelati, il riferimento di prevalenza prima dei filtri
con quello calcolato sul sottoinsieme filtrato in `candidate_support.py`,
riusando lo snapshot coerente disponibile. Non integrare automaticamente:
criterio di accettazione è rimuovere l'impossibilità dovuta al filtro mantenendo
le stesse soglie, nessuna promozione di leader debole e zero nuovi READY nei
negativi. Dopo tale confronto, prova reale bounded fino a scelta/rilettura.
Profilo lento, poster specifici, Safari dopo l'ultima ottimizzazione e secondo
account restano esplicitamente aperti; nessuna garanzia di utilità umana dedotta
solo dal superamento del gate.


### Riepilogo finale delle verifiche

- Backend finale: **271/271**, in124,680s dopo l'ottimizzazione Per te.
  I test storici isolati tengono spento il nuovo coordinatore globale; i test
  specifici delle operazioni Chat lo attivano e verificano proprietà, concorrenza,
  crash/scadenza, cancellazione, risposta tardiva e versioni. Il processo reale
  mantiene il coordinatore attivo.
- Frontend finale: **237/237**, TypeScript previsto dal progetto superato;
  simulazioni e harness, nessuna scrittura reale da questi test.
- Equivalenza Per te:8 test dedicati superati; confronto remoto dei payload
  interi nello stesso snapshot conforme per entrambe le categorie.
- Route Per te dopo riavvio: HTTP200, Film freddo4768,8ms
  (Auth726,4, connessione1314,1, catalogo1084,6), Serie1937,6ms
  (Auth180,1, catalogo465,9). Non sono campioni prima/dopo equivalenti;
  mostrano che ottimizzare il catalogo non elimina tutti i costi di ingresso.
- AST delle funzioni `rank` e `diverse_final` identici allo snapshot iniziale;
  controllo whitespace dei file interessati pulito, nulla in staging.
- Hash export JS web: `2b4c18f189535605943c6d5b041814e359156d1a7c22c9665ab1633bd59becbb`;
  telefono: `b30ee6f3f87ca3ce295458935142c4165c2c65af2a935fc88161806af1d8f4c2`.

Screenshot dell'app autenticata, viewport desktop emulata414x750:

![Feed dopo ricarica, decisioni conservate e READY ancora bloccato](../../../gaas-closure-20261128/feed-after-reload.jpg)

Non sono screenshot di Safari fisico né prova di una scena Match raggiunta.
