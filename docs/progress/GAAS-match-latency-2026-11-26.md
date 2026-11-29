# GAAS — tempo reale al Match, soglie invariate

## Esito

Ridotto il costo del percorso di decisione conservando transazione, lock,
ricevute, idempotenza, hard filter, punteggi, ordine e motivazioni del ranking.
Backend e preview locali aggiornati. **Il nuovo tempo completo gesto→Match su
Safari iPhone non è ancora misurato:** il dispositivo non è accessibile agli
strumenti e i suoi vecchi eventi locali non sono recuperabili dal server.
Non sostituito con tempi di sole SELECT o con test sintetici.

Nessuna nuova decisione reale generata dall'agente, modifica di dati storici,
migrazione, nuova libreria ML, modifica grafica, chiamata AI, commit, push o
deploy. Le scritture dei benchmark sono soltanto nel PostgreSQL locale isolato.
Le modifiche di tema/animazione già presenti nel working tree sono preservate.

## Configurazione effettiva

Il processo backend finale ha caricato e stampato direttamente queste sole
impostazioni non segrete, prima di importare l'app nello stesso processo:

| Impostazione | Valore |
|---|---:|
| match_minimum_decisions | 8 |
| match_minimum_interests | 2 |
| match_minimum_dimensions | 2 |
| match_stable_updates | 2 |
| match_coherence | 0,6 |
| database_create_tables | false |
| database_ssl_verify | true |
| discovery_chat_operations_enabled | true |

Avvio dalla radice di `gaas-recovered`; `Settings` legge `.env`, con variabili
d'ambiente prioritarie e cache per processo. Nessuna modifica a quel file o alle
soglie. Evidenza locale: `GAAS/gaas-match-latency-20261126/backend-optimized.log`.
Database live PostgreSQL 17.6; test DB esclusivamente 127.0.0.1:55432/gaas_sprint2,
verificato dalla fixture, in container pubblicato soltanto su loopback.

## Le cinque fasi, distinte

| Fase | Evidenza disponibile | Limite |
|---|---|---|
| Swipe accettato localmente | Nuovo evento `decision_accepted`, dopo storage riuscito; `decision_pending` resta feedback UI. Test con due gesti accettati mentre la prima risposta è sospesa | Nessun campione fisico iPhone acquisito |
| Decisione confermata | `decision_delivery` soltanto dopo risposta coerente con request/session; ricevute e righe live lette in READ ONLY. Dieci POST iPhone precedenti: 4,037–6,801 s lato server | Non sono tempi del gesto locale o del nuovo backend |
| Attesa della coda | `decision_sending.duration_ms` misura creazione→inizio invio; `decision_delivery.duration_ms` creazione→conferma, non vanno sommati. Test con attesa controllata di 1900 ms | Vecchio backlog Safari non ricostruibile dalle sole ricevute; nessun numero reale inventato |
| Calcolo readiness | Span server `readiness` separato da `ranking`, catalogo e `adaptive`; benchmark CPU isolato sugli stessi input live: 27,96→10,21 ms | Non comprende DB, rete, Auth o coda |
| READY ricevuto/presentato | Eventi separati `match_ready_received` e `match_presented`, su risultato backend valido della revisione corrente; presentazione al frame successivo al commit UI, deduplicata in memoria | Collaudo fisico e paint effettivo ancora aperti; test controllato 45 ms non è una misura iPhone |

Gli eventi restano limitati e senza contenuti/identità; chiavi di scoping
soltanto in memoria. Nessuna telemetria remota o nuovo endpoint. Nessun READY
dedotto dalla coda locale. L'animazione e il suo registro non sono modificati.

## Causa del caso lungo osservato

L'utente ha confermato **Film**. Nello storico dell'account dedicato già
identificato sono state esaminate ricerche distinte, senza riportare UUID,
identità, titoli personali o testo di conversazioni:

| Ricerca | Stato della fotografia | Confermate / interessi | Condizione |
|---|---|---|---|
| Revisione 60 | Ora SUPERSEDED; mai READY nelle sue ricevute | 54 / 21 | **0 dimensioni su 2**, stabilità 36: minimi e stabilità non erano il blocco |
| Revisione 63 | Ora SUPERSEDED; READY storico conservato | 15 / 5 | Due dimensioni: generi e periodo. Prima ricevuta READY all'interazione **11** |
| Revisioni 64/65 inizialmente lette | Nuove ricerche, non continuazione indistinta della 60 | 2 e poi 0 confermate | Evidenza insufficiente dopo cambio ricerca; non attribuita automaticamente alla coda |

Per la 60, quota massima di un attributo fra gli interessi: generi **52,4%**,
parole chiave 9,5%, lingua 28,6%, durata 38,1%, periodo 23,8%. Tutte inferiori
al 60% richiesto, quindi nessuna supera neppure il primo test di coerenza; resta
anche il confronto con la prevalenza nel catalogo (+0,1), invariato.
Non è corretto promettere che altri swipe qualsiasi risolveranno il blocco.

Integrità letta: 54 contenuti distinti, **36 ricevute proprie + 18 ereditate**, zero
ricevute mancanti; per la 63, 15 distinti e 15 ricevute proprie, zero mancanti.
Le ricevute ereditate sono previste dal trasferimento delle evidenze fra ricerche
compatibili, non 18 scritture perdute. Nessuna riconciliazione tramite reinvio.
Un 404 di ricevuta nei log precedenti non è stato interpretato come mancato commit.

La 63 ricalcolata oggi, solo in memoria sugli input attuali, torna a stabilità 1
con **entrambe** le versioni. Non è una regressione introdotta dall'ottimizzazione
e non ricostruisce gli input di allora: il READY storico e le ricevute restano
intatti. Non è stata riaperta una sessione superata. La correlazione esatta di
ogni vecchio gesto Safari con queste ricerche non è ricostruibile retroattivamente.

## Due interessi e apprendimento da tre

Due interessi sono il minimo del supporto positivo (`minimum_interests`), non
la soglia per inferire caratteristiche comuni. `len(positive)>=3` abilita
l'inferenza delle dimensioni dalla distribuzione; non è stato cambiato. Due
interessi possono già bastare quando due dimensioni sono esplicite nell'intento,
se sono soddisfatti anche decisioni minime e stabilità: coperto da test.
Con 21 interessi il gate di tre era già superato: mancava coerenza, non attivazione.

Quando mancano dimensioni, la domanda è ora breve e relativa a una dimensione
non già nota (tempo, genere, lingua, periodo o piattaforma). È mostrata nel
comando Chat esistente e nella Chat, senza scrivere una risposta o aggiungere
evidenze. Esempio: «Quanto tempo hai per questo titolo?». Una risposta successiva
passa dal normale percorso di intento, filtri e consenso. Nessun invio automatico,
nuovo controllo grafico o preferenza permanente inferita da una domanda.

## Ottimizzazione e confronto degli stessi casi

- `catalog.py`: proiezione dedicata al ranking con soli campi effettivamente
  consumati da hard filter/features/rank; aggregazione generi e tag sul set
  selezionato. Offerte lette quando richieste dai vincoli. Nessun cache cross
  request. Catalogo globale, limite e ordine ID conservati; niente taglio ai soli
  titoli già mostrati. Le card pubbliche continuano a essere lette integralmente.
- `guided.py`: consumi e decisioni owned nella stessa SELECT, anziché due round
  trip; stesso filtro e stessa transazione. Span ranking/readiness distinti.
- `adaptive.py`: feature del catalogo estratte una volta invece di cinque per
  readiness; mood costante spostato fuori dal loop. Policy e scoring invariati.
- `decisions.py` analizzato, **non modificato**: lock account→sessione, controlli,
  scrittura e ricevuta nello stesso commit, replay senza riapplicazione conservati.

La prima aggregazione delle offerte cambiava il loro ordine: confronto respinto
e approccio scartato. Query pubblica originale mantenuta, incluso l'ordine usato
dalla UI per la prima piattaforma. L'ottimizzazione finale non accetta quel delta.

Letture live prima/dopo alternate nello **stesso snapshot REPEATABLE READ READ
ONLY**, tre campioni per versione/caso. Confrontati tutti gli input effettivi del
ranking, candidati, ordine completo, punteggi, contributi, motivazioni, decisioni
e intento; confronto indipendente anche della readiness, escluso solo il nuovo
testo della domanda. Nessuna decisione inviata per queste misure:

| Caso / ambito | Interazioni in più | Prima | Dopo |
|---|---:|---:|---:|
| Ricerca 60, lettura + ricalcolo ranking | 0 | mediana 5,331 s | **1,030 s** |
| Ricerca 63, stesso ambito | 0 | mediana 2,797 s | **0,690 s** |
| Readiness pura, caso 60, 9 campioni | 0 | 27,96 ms | **10,21 ms** |
| EXPLAIN ANALYZE SELECT catalogo Film | 0 | 115,81 ms | **27,26 ms** |

Nel percorso caldo del ranking: 3→2 query (il primo campione baseline include
anche setup/cache). Il piano del catalogo passa da subplan ripetuti 1012 volte a
zero subplan ripetuti nel caso senza vincolo piattaforma. EXPLAIN non comprende
il trasferimento dei risultati: non confuso con la latenza applicativa.

Benchmark **scritture sintetiche solo DB isolato**, stesso catalogo di 920 titoli,
stessi dieci input e stessi ID, eseguito due volte:

| Run | Mediana salvataggio prima→dopo | Somma 10 salvataggi prima→dopo | Primo READY |
|---|---|---|---|
| 1 | 222,27→75,39 ms | 2,323→0,862 s | 8→8 |
| 2, comando ripetibile del repository | 206,12→115,91 ms | 2,027→1,163 s | 8→8 |

Query per salvataggio: ACTIVE 13→12, READY 15→14. Per run e versione: dieci swipe,
dieci decisioni sessione, dieci ricevute; replay riconosciuto come duplicato,
nessun effetto aggiunto. Contratti READY/provenienza identici. Sono campioni su
DB locale, **non** prestazioni promesse per Safari o per il pooler Supabase.

## Test, build e riproducibilità

**176/176 backend**, PostgreSQL isolato; **176/176 frontend**, TypeScript passato.
Copertura: proprietà, replay concorrenti, rollback prima commit, perdita risposta,
filtri TV/durata/piattaforme, equivalenza catalogo completo/proiezione, due
interessi con dimensioni esplicite, domanda senza risposta, tempi separati coda
e READY, niente presentazione da coda provvisoria. Nessun test con AI reale.

Il primo lancio completo ha ereditato il flag Chat reale e fallito 3 assertion
e 19 casi legacy con 409. Suite ripetuta con DATABASE_URL locale, modalità auto,
SSL locale disabilitato e `DISCOVERY_CHAT_OPERATIONS_ENABLED=false` soltanto nel
processo di test; i test dedicati Chat abilitano esplicitamente il coordinamento.
La configurazione reale e il suo flag true non sono stati modificati.

Benchmark ripetibile: `backend/tests/benchmark_match_decisions.py`, richiede
`GAAS_TEST_POSTGRES=1`, `--baseline-dir` e `--output`. Usa solo la fixture che
rifiuta endpoint diversi da 127.0.0.1:55432/gaas_sprint2. Copie sorgenti baseline
in `GAAS/gaas-match-latency-20261126/before`, da base backend Git
`e1687f6cf6cdc0ff27923bbce17da766f9e40b20`; nessun checkout/reset.
I reset di schema della fixture **riguardano soltanto il DB locale usa e getta**.

Build finali servite e confrontate byte per byte via HTTP/HTTPS:

- `frontend/build/match-latency-web-final-20261126`, localhost:8081.
- `frontend/build/match-latency-phone-final-20261126`, API `/api`, stessa origine
  privata iPhone, marker `match-latency-phone-final-20261126`.
- `/api/health/db` sul proxy telefono: HTTP 200, `ok=true`; certificato locale e
  hostname verificati. Può ricomparire l'avviso Safari per il certificato temporaneo.

Artifact non segreti: `after.json`, `readiness-cpu.json`,
`readiness-equivalence.json`, `receipt-integrity.json`, `decision-benchmark*.json`,
`final-build-verification.json` e log dei test nella cartella di ricognizione.
Nessun token, password, URL di connessione o identità nei report.

File frontend di questo passaggio: `services/decision-queue.ts`,
`services/diagnostics.ts`, `app/tabs/feed.tsx`, `components/DiscoverChrome.tsx`,
`components/DiscoveryChat.tsx`; solo strumentazione e collegamento della domanda
al percorso esistente. Test nuovi `tests/match-timing.test.cjs`; test layout
estesi senza certificare osservazione visiva sul dispositivo.

## Fonti e limiti

Separazione tempi query/trasferimento/materializzazione e proiezioni: applicata
la metodologia della [FAQ prestazioni SQLAlchemy](https://docs.sqlalchemy.org/en/20/faq/performance.html).
Nessuna parallelizzazione sulla stessa sessione, coerentemente con
[AsyncSession e task concorrenti](https://docs.sqlalchemy.org/en/20/orm/extensions/asyncio.html#using-asyncsession-with-concurrent-tasks).
Piani di sole SELECT in READ ONLY secondo [PostgreSQL EXPLAIN](https://www.postgresql.org/docs/current/using-explain.html).
Il database live è 17, mentre il link current descrive oggi 19: usate solo opzioni
ANALYZE/BUFFERS/FORMAT JSON disponibili anche sulla versione verificata.

[Conversational Contextual Bandit](https://arxiv.org/abs/1906.01219) motiva l'uso
di feedback conversazionale mirato oltre alle interazioni sui titoli. Qui è
riusata la domanda euristica esistente: **non** implementato ConUCB né dichiarate
garanzie teoriche di quel modello per GAAS.

Mappa: `[███░]` ottimizzazione, equivalenza/regressioni e build verificate;
collaudo fisico end-to-end ancora aperto. Nessuna percentuale globale della beta.
Unico prossimo controllo: sulla stessa ricerca iPhone, ricaricare senza cancellare
storage e raccogliere gli eventi di uso normale, separando accettazione, attesa,
conferma, READY e presentazione. Le eventuali nuove decisioni restano azioni
dell'utente; l'agente non ha creato swipe per forzare un Match.
