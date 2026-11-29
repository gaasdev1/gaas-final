# GAAS — compatibilità, Match e prima beta distribuibile

Stato di lavoro al 28 novembre 2026. Questo è il rapporto unico di accettazione,
aggiornato con le prove effettive. Non certifica ancora la beta TestFlight.

## Perimetro e blocchi esterni

L'utente dichiara di non avere account/abbonamenti Apple Developer, Expo/EAS,
hosting o dominio. Nessun acquisto, account esterno, commit, push o deploy
eseguito. Preparazione locale e preview sono autorizzate; installazione TestFlight
fuori dalla Wi-Fi, secondo account reale e pilot concordato restano aperti.

Base: ramo codex/gaas-motion-consolidation-2026-11-26, commit
e1687f6cf6cdc0ff27923bbce17da766f9e40b20, numerose modifiche locali preservate.
Esperimento compatibility-v1 conservato prima della modifica nei reperti
../gaas-beta-20261128/before e nel riferimento di test. Nessun AGENTS.md
applicabile trovato. Nessuna nuova migrazione. Lo schema accessibile resta
quello esistente:34 tabelle pubbliche, capacità discovery/guided disponibili.

## Formula e fonti autorevoli

Protocollo congelato e confronto: [GAAS-compatibility-protocol-2026-11-28.md](GAAS-compatibility-protocol-2026-11-28.md).
Indice compatibility-v2: I=clip(50+50*sum(w*v),0,100), canali in [-1,1].
Pesi: richiesta .30, dichiarato .20, giudizi .30, interessi/scarti .15,
salvataggi .05. Assenze a zero senza rinormalizzare i pesi; copertura dichiarata,
nessuna interpretazione probabilistica. Somiglianza tematica normalizzata:
coseno degli insiemi di generi .7 e keyword specifiche .3 sugli assi disponibili.
Nessun bonus per numero di tag, ripetizioni, popolarità o posizione nella pagina.
Due migliori titoli esterni per segno/canale, divisi per due: una prova sola vale
metà canale; famiglie di gusto diverse non si diluiscono a vicenda.

Precedenza per contenuto canonico: giudizio attuale > azione corrente della
ricerca > interesse storico attuale > segnalibro. Pari forza contraddittoria:
negativa; pari forza concorde: ID stabile, indipendente dall'ordine SQL.
Nessun titolo sostiene sé stesso. Metadati pubblici con cache LRU4096, chiave
sul contenuto esatto; nessuna cache di utenti, punteggi o READY. Corpo evidenze
prima dei filtri; candidati idonei dopo i vincoli. Visti e duplicati canonici
non vengono proposti. Giudizi sostituiti e retry non aggiungono prove.

Sufficienza separata dall'indice: P>=2 titoli forti canonici esterni,
P-N>=2, P/(P+N)>=.75; scarti solo nella ricerca corrente. Salvataggi da soli
non bastano. La principale è il massimo indice fra gli idonei sostenuti;
1–3 proposte, niente riempimenti, niente veto delle alternative deboli.
Stabilità della principale indipendente dalle alternative; GET/duplicati non
la incrementano. Storico già confermato permette un bootstrap esplicito alla
creazione/refinement, senza inventare osservazioni: stable_updates resta0.
Scelta CHOSEN con indice/versione/contributi congelati, non ricalcolati dopo.

| Azione | Fonte persistente | Contributo | Invalidazione |
|---|---|---|---|
| Preferenze | user_preferences.discovery_settings | dichiarato, divieti prima del ranking | revisione, sessione e Per te |
| Richiesta Chat | discovery_states.intent + conversazione | solo temporaneo | revisione Feed/sessione |
| Interesse | swipes + decisioni confermate della ricerca | positivo; nessun giudizio inventato | snapshot confermato, Per te |
| Scarto | decisione della ricerca | contrario contestuale | solo ricerca pertinente |
| Salvataggio | watchlist | debole, mai prova forte autonoma | ricalcolo della sessione, query Per te |
| Visto senza giudizio | ricevuta consumo/watchlist | esclusione, nessuna polarità | candidati e sessione |
| Giudizio | riga attuale swipes watched_* | positivo/negativo, sostituzione | gusti derivati/revisione |
| Scelta | discovery_sessions + envelope JSON | esito esplicito congelato | ripristino CHOSEN |
| Retry | ricevuta utente/richiesta | nessun nuovo apprendimento | rilettura autenticata |

Configurazione effettiva del collaudo: runner locale controllato
../gaas-beta-20261128/run-backend.py imposta MATCH_COMPATIBILITY_POLICY=
compatibility-v2 nel processo. I file .env reali non sono modificati; default
e template restano legacy per non promuovere silenziosamente l'esperimento
su altri avvii. Ripartenze senza il runner devono scegliere esplicitamente la
policy valutata. Rollback: legacy nel processo e riavvio, senza cancellare
ricevute, scelte o JSON della versione precedente. CHOSEN resta leggibile.

Corretto anche il percorso legacy /interaction: SAVE prima mappato a Super;
ora solo segnalibro. VIEW prima poteva diventare uno scarto; ora osservazione
neutra come DETAIL_VIEW/LONG_VIEW. Nessun nuovo Super introdotto.

## Valutazione e regressioni

Tre pesature A/B/C confrontate su12 casi dichiarati,6 sviluppo e6 separati;
tutte superano i controlli. Nessuna superiorità umana dedotta. B è la priorità
prespecificata dei giudizi espliciti, non un peso adattato al caso reale.
22 ulteriori proprietà verificano duplicati, contraddizioni, scarsità,
metadati, multigusto, nuovo titolo, filtri, stabilità e coerenza del numero.
Il caso noto37/10 è una regressione nota, non un caso held-out.

Regressione completa:306 test passati nel DB Docker isolato; ultime modifiche
canoniche/salvataggi ricontrollate da29 test mirati e22 del modello. Prima
esecuzione interrotta dal daemon Docker non disponibile, non contata come passata.
Frontend finale:245 test passati e TypeScript senza errori. Dopo l'ottimizzazione
CPU:23 proprietà del modello passate e29 test transazionali ripetuti con esito
positivo (49.602s), DB Docker isolato. I306 della suite ampia precedono l'ultima
ottimizzazione, non vengono attribuiti a un'esecuzione completa successiva.

## Match e immagini

Cause dimostrate nel codice: budget prefetch350ms congelava un'immagine lenta
come indisponibile per l'intera scena; densità3 poteva richiedere un file
originale pesante. Budget ora1500ms finito, dimensione Match limitata a780px
quando supportata, nessun rullino durante la vera preparazione. Fallimento
reale continua ad avere un fallback, non una locandina inventata. Prova
controllata700ms ora completa il caricamento; timeout, errore, risultato tardivo
e abbandono coperti. Scena/timeline, skip, reduced motion e ledger una-volta
preservati; lettura autenticata prima della presentazione e della scelta.
Numero e motivazioni nel Match provengono dagli stessi contributi del ranking.

## Misure del percorso

Timer locale per proprietario e seed della ricerca, persistente su refresh e
refinement; nessuna cancellazione della coda. Registra totale, foreground,
interazioni, READY ricevuto e presentazione, senza messaggi o identità nei log.
Foreground significa app visibile, non una misura fisica dell'attenzione;
non ricostruisce retroattivamente il tempo prima della strumentazione.
Tempi di rete/coda e animazione restano separati. Il pilot90%/300s non è ancora
eseguito/concordato; nessun caso favorevole isolato lo sostituisce.

## Preparazione della distribuzione

frontend/app.config.js e eas.json: profilo TestFlight store, bundle e ID EAS
veri richiesti, API/supporto/privacy HTTPS pubblici obbligatori. localhost,
LAN, credenziali nell'URL e progetto inventato non vengono accettati come
configurazione di release. EAS non eseguito, nessuna build firmata/.ipa prodotta.
L'export web o JavaScript iOS non è una build installabile.
Export iOS JavaScript/Hermes finale riuscito: entry-1b331ebc19e1908c9c58b96c63018bb9.hbc,
6.42MB, cartella build/beta-ios-js-final-20261128. Configurazione locale solo
compilazione, API localhost intenzionale; non va distribuita sul telefono.
Il primo tentativo falliva per permessi di scrittura del bytecode temporaneo
nel sandbox; ripetuto con lo stesso sorgente e permessi locali adeguati.
Nessuna firma, IPA, EAS o invio Apple prodotti.

ExpoSDK52 resta conservato. Fonti ufficiali: il requisito corrente è Xcode26/
iOS26; SDK<=53 può provare l'immagine26.2, senza garanzia di compatibilità per
le librerie. Profilo preparato con immagine indicata ufficialmente, ma la
compilazione nativa resta da verificare. Non è stato avviato un aggiornamento
indiscriminato del framework. SecureStore14.0.1 installato tramite Expo per
SDK52: sessione nativa nel portachiavi, migrazione dal vecchio storage soltanto
dopo salvataggio riuscito; web invariato. Ritorno Auth a caldo corretto mediante
inbox volatile, callback allowlist configurata dal backend, nessun token nei log.
AUTH_NATIVE_REDIRECT_URL manca nel runtime locale: release richiede la verifica
e autorizzazione in Supabase di gaas://auth/callback. Nessun URL condiviso cambiato.

Backend Docker portabile preparato; CORS esplicito richiesto in produzione,
TLS verificato e creazione tabelle vietata. Chiavi DB/AI restano backend, EAS
riceve soltanto configurazione pubblica. Collocare il backend nella regione del
DB è il candidato infrastrutturale da provare prima di promettere p95<=1s;
nessun pool aumentato o hosting scelto senza accesso/costo concreto.

Privacy/retention/cancellazione account e licenze del catalogo richiedono
chiusura prima della distribuzione. Non esiste ancora un percorso completo di
cancellazione Supabase Auth verificato: non viene sostituito da logout o da
un finto successo. TestFlight non è quindi pronto per invio.
Font Manrope/Space Grotesk con OFL già inclusi; nuovo SecureStore dal repository
Expo MIT. Nessuna nuova licenza ML o framework di raccomandazione importato.

Audit dipendenze: trovati avvisi del tooling Expo52. Aggiornato shell-quote a
1.12.0 entro i vincoli esistenti, senza upgrade Expo/RN; tar e gli altri avvisi
richiedono ancora triage/aggiornamento della catena di build prima dello store.
Non dedotta automaticamente un'esposizione del codice iPhone dai moduli Node.
Audit finale:39 segnalazioni (18 moderate,20 alte,1 critica tar transitiva);
nessun aggiornamento major automatico. Immagine Docker finale costruita e
import app.main verificato senza rete/DB. Il tentativo iniziale --network=none
non poteva installare dipendenze: ripetizione con normale rete di build riuscita.

## Fonti consultate e uso effettivo

- [Google retrieval/scoring/reranking](https://developers.google.com/machine-learning/recommendation/overview/types): architettura, non algoritmo copiato.
- [MIND](https://arxiv.org/abs/1904.08030): motivazione dei gusti multipli; nessuna rete neurale importata.
- [Conversazione bayesiana](https://arxiv.org/abs/2002.05063): domande discriminanti, nessuna probabilità calibrata attribuita a GAAS.
- [Sorgente TF-IDF](https://github.com/recommenders-team/recommenders/blob/main/recommenders/models/tfidf/tfidf_utils.py) e [metriche](https://github.com/recommenders-team/recommenders/blob/main/recommenders/evaluation/python_evaluation.py), MIT: letti i sorgenti raw; usato il principio di similarità normalizzata e distinzione fra dati etichettati/non osservati. Nessun tokenizer/BERT/matrice densa importato e nessun NDCG umano dichiarato senza etichette indipendenti.
- [SQLAlchemy performance](https://docs.sqlalchemy.org/en/20/faq/performance.html), [AsyncSession](https://docs.sqlalchemy.org/en/20/orm/extensions/asyncio.html), [PostgreSQL EXPLAIN](https://www.postgresql.org/docs/current/using-explain.html): fasi/query e una sessione per operazione; documentazione corrente PostgreSQL19, server di test16, nessun nuovo comando19 richiesto.
- [Expo Build](https://docs.expo.dev/build/introduction/), [Submit iOS](https://docs.expo.dev/submit/ios/), [requisito Xcode26](https://expo.dev/blog/app-store-connect-minimum-sdk-26), [Apple TestFlight](https://developer.apple.com/testflight/): configurazione, non prova di distribuzione.
- [SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/), [deep link](https://docs.expo.dev/linking/into-your-app), [cancellazione account Apple](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion): API installata controllata per versione; requisiti non dichiarati superati senza build fisica.

## Collaudo reale della build finale web

Account già dedicato ai test, interfaccia autenticata, viewport414x750.
Nessuna simulazione di risposte API in questa prova. Nessuna nuova decisione:
un chiarimento sulla durata105min e una scelta esplicita autorizzata.
La Chat ha conservato Commedia/italiano/1990–2020/abbonamento e i divieti;
10 evidenze confermate ereditate. Nuova revisione81, READY sostenuto dallo
storico, senza attribuire una risposta mai data o nuovi Like.

Proposte: Io no spik inglish, Uomo d'acqua dolce, Il Conte Max. Indice91.2/100
con contributi persistiti; il titolo scelto non aveva Like nella ricerca
corrente. Aveva uno scarto storico di un'altra ricerca: non viene presentato
come titolo mai valutato; lo scarto contestuale non è un divieto permanente.
Non dedotto da questo un giudizio umano di utilità o una precisione
statistica. L'informazione sulla durata usa il parser deterministico:
questa richiesta non è una prova di disponibilità corrente di Gemini.

Locandina principale caricata davvero (naturalWidth500), alternative caricate
(92px adatte alle miniature). Sequenza reale salvata in match-real-0..6.jpg;
nessun rullino durante la scena osservata. Durata scena4763.3ms, senza skip;
scelta persistita con HTTP200 e recuperata dopo ricarica. Conversazione
recuperata, stesso indice congelato, zero overlay/replay dopo ritorno alle card.
Le immagini lente/rotte restano coperte da prove simulate dedicate: non si
afferma che tutti i poster del catalogo funzionino su ogni rete.

Controllo DB successivo in REPEATABLE READ, READ ONLY: ricevute758→758,
scelte9→10, duplicati utente/contenuto0. Digest preferenze permanente identico.
I due vecchi invii rifiutati restano presenti: nessun reset/reinvio per pulire UI.
Successivamente un solo salvataggio del titolo scelto, prima assente dal Vault:
HTTP200, riletto nella schermata Vault e confermato nel DB in sola lettura.
Indice91.2 della scelta ancora congelato; ricevute758, scelte10 e preferenze
invariate. Nessun nuovo giudizio o consumo inventato per questo collaudo.
Artefatti privati locali: live-after.json, real-browser-events.json,
reload-browser-events.json, choice-reloaded-real.jpg.

| Fase reale, n=1 ciascuna | Tempo client | Tempo server | Query |
|---|---:|---:|---:|
| Chat chiarimento persistito | 6925.5ms | 6799.2ms |15|
| Feed della nuova revisione |1723.4ms|1666.2ms|1|
| Sessione/READY |3706.6ms|3684.5ms|16|
| Rilettura autenticata prima del reveal |2629ms|2571ms|6|
| Scelta esplicita |6461.3ms|6402.6ms|20|
| Rilettura scelta dopo ricarica |—|854ms|6|

La Chat rende visibile il testo in99.3ms; Feed pronto8651.2ms dal submit,
READY ricevuto circa10.7s, scena iniziata circa13.4s dal submit. Ranking
circa3ms e compatibilità56–64ms; dominano le query remote, non il reveal.
Scelta: query5587.8ms, Auth337.8ms, acquisizione281.5ms, commit80.7ms.
Le fasi possono essere annidate, non vanno sommate come tempi indipendenti.
Questi singoli campioni non costituiscono mediana/p95 né il pilot richiesto.

Timer ricerca:221706ms totale,217914ms foreground, una interazione aggiunta
dall'avvio della strumentazione. Include il tempo di preparazione del collaudo;
non rappresenta il tempo naturale di un nuovo utente e non ricostruisce i
sette minuti segnalati precedentemente.

Build web effettivamente servita verificata per identità byte/hash con l'export
beta-web-20261128; stessa verifica per beta-phone-20261128 via HTTPS con
certificato locale verificato, senza disabilitare TLS. /health/db HTTP200 ok=true;
certificato DB richiesto e hostname controllato. Nessuna prova fisica nuova.
Ultimo backend riavviato dopo la modifica di esecuzione sotto500 candidati:
rilettura autenticata CHOSEN HTTP200, immagine500px caricata e nessun overlay.
Campioni dopo quel riavvio: Profilo4115.6ms server/8query, sessione3211.7ms/6query;
non sostituiscono con una mediana i campioni precedenti e confermano l'attesa
ancora presente. Frontend invariato rispetto alla scena reale già collaudata.

## Crescita, costi e limiti delle misure

Confronto stesso catalogo sintetico/stesso storico,9 campioni per cella;
p95 empirico coincide col massimo con n=9. CPU soltanto, niente Auth/SQL/rete.
Confronto esatto con il sorgente congelato su500 titoli/100 evidenze:
stesso ordine, indice, supporto, motivazioni ed envelope.

| Candidati / evidenze | Mediana prima→dopo | p95 prima→dopo |
|---|---:|---:|
|200 /100|57.53→51.07ms|93.63→74.94ms|
|2000 /1000|3683.65→2975.85ms|4693.54→3353.81ms|
|10000 /1000|19233.48→6028.51ms|28589.67→6403.51ms|

Memo solo nella stessa operazione per superficie tematica e identità propria
quando è un'evidenza, più metadati rilevanti al punteggio. Nessuna cache utente
tra richieste. Copie isolate, invalidazione naturale alla fine dell'operazione.
Per insiemi sotto500 il costo delle copie peggiorava il campione piccolo:
perciò si usa il calcolo diretto, con gli stessi risultati. Non è una soglia
di Match. Dettagli degli anchor costruiti solo per gli8 restituiti, conteggi
sempre completi. Le prime ripetizioni dopo erano concorrenti coi test DB:
200/2000 ripetuti a test terminati; artefatti precedenti conservati.

Sei secondi su10000/1000 restano un limite di crescita, non una prestazione
accettata. Nessun miglioramento remoto o su iPhone dedotto da questa tabella.
Nessun nuovo confronto equivalente POST /swipes remoto: obiettivo p95<=1s
non verificato. I precedenti casi di coda realistica restano nelle245 prove
frontend, nessuna nuova conferma80ms usata per certificare il server remoto.

Ingresso iniziale web osservato8068.6ms (Auth refresh1266.2ms, Profilo5474.3ms,
9 query): campione freddo, non telefono. Una successiva metrica entry_usable
di648510.6ms è esclusa: con ingresso su CHOSEN il primo segnale arriva soltanto
aprendo una schermata con card, quindi comprende permanenza nell'app e non
misura l'ingresso caldo. Nessuna nuova mediana/p95 di ingresso inventata.

## Mappa dei file di questo intervento

| Ambito | File principali | Stato |
|---|---|---|
|Indice e Match|backend/app/discovery/{compatibility,adaptive,guided,readiness_metrics}.py; backend/app/config/settings.py|implementato, proprietà/DB isolato e un percorso web reale|
|Semantica/Chat|backend/app/api/routes/{interactions,favorites}.py; backend/app/discovery/ai.py|SAVE/VIEW e prompt corretti, salvataggio reale verificato; nessuna nuova chiamata Gemini in questa prova|
|Numero e spiegazioni|frontend/components/{CompatibilityBadge,MatchSelection,MatchAlternative}.tsx; frontend/types/content.ts; frontend/services/match-explanation.ts|stessi contributi del backend, valore reale91.2 visibile|
|Locandine|frontend/components/PremiumMatchReveal.tsx; frontend/services/{match-poster,poster-source}.ts|prefetch finito e scena reale con immagine caricata|
|Rilettura e durata|frontend/services/{guided,use-search-journey,search-journey}.ts; frontend/app/tabs/feed.tsx|GET autenticato prima del reveal, timer persistente per ricerca|
|Sessione nativa|frontend/services/{session-storage,native-auth-link,auth-callback,api}.ts; frontend/app/{_layout,auth/callback}.tsx; backend/app/api/routes/auth.py|implementato/testato isolato; Keychain e ritorno su dispositivo da verificare|
|Release|frontend/{app.json,app.config.js,eas.json,.easignore,.env.release.example,package.json,package-lock.json}; backend/.dockerignore; backend/app/main.py; template .env|preparazione locale, nessuna distribuzione|
|Verifica|backend/tests/test_compatibility*.py, evaluate_compatibility_beta.py, reference_compatibility_experiment.py; frontend/tests/{beta-foundations,release-config,match-poster,cinematic-content}.test.cjs|artefatti/log separano simulazioni e prove reali|

Manifest finale locale:189 file sorgente con hash, build servite confrontate
byte per byte. Nessun valore delle credenziali privilegiate locali trovato
nei bundle web/telefono; nessun file staged. Commit HEAD invariato.
Modifiche preesistenti e file storici conservati. Nessun commit/push/deploy,
migrazione, ingestion o acquisto in questo intervento.

Difetti residui: P1 isolamento reale non collaudato e distribuzione/account/
hosting/privacy-cancellazione non disponibili; P1 target prestazioni/pilot
non superato; P2 crescita CPU elevata e vecchie richieste rifiutate ancora da
risolvere con le garanzie esistenti; P2 metrica ingresso CHOSEN da correggere.
Il warning tar della catena build va trattato prima di una build di store.

Un solo prossimo intervento locale proposto: ridurre le letture ridondanti in
guided.finish/public sul POST /sessions/:id/choose, riusando lo snapshot già
validato sotto gli stessi lock. Accettazione: stesso esito/envelope e commit
prima della risposta, meno delle20 query osservate; confronto equivalente
n e distribuzione dei tempi dichiarati, senza nuove scelte se non necessarie.

## Accettazione da completare

| Criterio del mandato | Stato corrente |
|---|---|
| A nessun difetto critico noto | Aperto: isolamento reale e criteri di rilascio |
| B indice/ranking/spiegazioni coerenti | Verificato in isolamento e nel Match web reale; qualità umana non calibrata |
| C prestazioni/pilot | Aperto, nessuna misura helper presentata come app |
| D percorso iPhone distribuito | Bloccato da account/build/prove fisiche |
| E indipendenza dal PC | Bloccato da hosting HTTPS assente |
| F controlli reali, non simulazioni | Secondo account e installazione ancora aperti |

Progresso dei criteri di beta:nessuna percentuale globale attribuita senza
superamento delle prove obbligatorie. Barra dei soli criteri A–F:
**[■□□□□□]1/6 verificato (B);5 parziali o bloccati**. Non rappresenta la percentuale
di codice completato. Evidenze e artefatti in ../gaas-beta-20261128.
