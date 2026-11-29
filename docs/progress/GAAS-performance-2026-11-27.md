# GAAS — prestazioni, 27 novembre 2026

> **Rettifica dall'audit dell'algoritmo:** la riga «Feed con titoli già esclusi»
> misura `store.page`, mentre la route operativa `/discovery/feed` e il bootstrap
> usano `feed_page.page`. I numeri 7→3 query e 14,30→8,33 ms non dimostrano un
> miglioramento del Feed servito. Gli altri confronti restano distinti.
> Evidenze e chiamate effettive: `GAAS-algoritmo-decisione-audit-2026-11-27.md`,
> sezioni 1 e finding F8. Nessun numero originale è stato sostituito con stime.

Ottimizzazioni implementate, regressioni isolate e build locali verificate.
**Il miglioramento completo su Safari iPhone non è ancora certificato.**
L'utente non può eseguire ora la prova fisica; il collaudo automatico del browser
resta limitato dal precedente rifiuto degli strumenti per limite d'uso.
Le verifiche HTTP degli asset non sono una prova dell'interfaccia autenticata.

## Base preservata

Repository locale `gaas-recovered`, ramo
`codex/gaas-motion-consolidation-2026-11-26`, commit di base
`e1687f6cf6cdc0ff27923bbce17da766f9e40b20`.
Nessun AGENTS.md trovato nel progetto o negli antenati applicabili. Letti i
rapporti di latenza Match, consolidamento finale, Chat immediata e pulizia visiva.
Il working tree conteneva già numerose modifiche, oltre alle dodici originarie:
conservate, senza reset, cambio ramo o esecuzione di script storici.
Nessun commit, push, deploy, migrazione, ingestion o chiamata AI reale.
Nessuna nuova decisione applicativa reale. Nessun contenuto storico o coda locale
cancellato, reinviato o ripristinato. Nessun nuovo contratto API da coordinare con Guido.

## Mappa dei risultati

Tempi in millisecondi: **mediana [minimo–massimo]**. Catalogo sintetico di 920
titoli, stessi ID, seed, dati e input. Tre coppie prima/dopo alternate a build
terminate. Ogni coppia ricrea esclusivamente il PostgreSQL locale usa e getta.
Non sono campioni iPhone, richieste HTTP autenticate o benchmark su Supabase.
I risultati storici 5,33→1,03 s e 2,80→0,69 s non sono usati come baseline.

| Percorso | Causa | Correzione | Prima | Dopo | Campioni per versione | Correttezza verificata | Limite residuo |
|---|---|---|---|---|---|---|---|
| Conferma decisione | Round trip separati per lock contenuto e controlli owned; seconda lettura delle esclusioni a READY; feature ripetute | Controlli nella SELECT con `FOR SHARE OF c`, snapshot esclusioni e feature riusati nella stessa operazione | 59,64 [48,67–197,87]; 12 query ACTIVE, 14 READY | 50,83 [46,09–86,58]; 11 ACTIVE, 12 READY | 30, in tre sequenze da 10 | Identici contratti, READY all'ottava decisione; dieci righe per ciascuna delle tre tabelle; replay senza effetti aggiunti | Rete, Auth e pooler reale esclusi; non dimostra che la coda iPhone tenga il ritmo |
| Nuova ricerca / preparazione card dopo Chat | Catalogo ricco serializzato integralmente; scansione Python dell'intero insieme ad ogni scelta di esplorazione | Proiezione dei soli dati dello scoring, heap per la priorità deterministica di esplorazione | 174,49 [162,57–211,85] | 55,90 [52,98–92,84] | 15 | Ordine completo identico nel benchmark; ulteriori 30 casi con seed/preferenze/popolarità variabili | Non include attesa Gemini, trasferimento o render della prima card |
| Feed con titoli già esclusi | Blocchi di catalogo letti prima di scartare ID già noti | Batch riempiti con ID ancora utilizzabili, conservando il cursore originale | 14,30 [13,42–92,13]; 7 query | 8,33 [6,84–46,43]; 3 query | 15 | Card, motivazioni, versioni e `next_offset` identici; casi pagina finale/vuota coperti | Il caso misura una pagina da due card dopo sette esclusioni, non il p95 generale del Feed |
| Ritorno a Profilo / Vault | Attivazione query al focus e refetch esplicito ridondante con dati in cache | Rimosso il secondo refetch; restano query attivate dal focus e invalidazioni | 2 richieste, la prima cancellata | 1 richiesta | Un confronto controllato del motore QueryObserver per variante | Cache per account, rilettura dopo invalidazione e cambio account verificati | Nessuna misura di navigazione fisica; nessun aumento di staleTime |
| Caricamento da rete della preview | JavaScript servito senza compressione | Gzip negoziato e cache server limitata, file eseguito identico | Bundle precedente 3.840.330 byte non compressi | Bundle finale 3.841.443 byte; trasferimento gzip 744.274 byte desktop, 744.260 telefono | Un confronto byte/hash per export; test HTTP separati | Decompressione identica al file finale; HEAD, 304, identity e gzip disabilitato coperti | Non è una misura dei secondi risparmiati su Wi-Fi/iPhone |
| Feedback swipe e coda | Necessaria separazione fra storage, attesa e rete | Nuovi eventi di durata, nessuna modifica al mittente o all'ordine | Eventi accepted/sending/delivery già presenti | Aggiunti storage/request e durate server | Test controllati, nessun gesto reale | Attese, errore, account, recupero e mancato reinvio preservati | Soglia 100 ms e assenza di accumulo fisico ancora da misurare |
| Chat / READY / scena Match | Costi distinti da non confondere con un'animazione | Beneficio sul calcolo candidati; telemetria server separata; scena invariata | Nessun nuovo campione Gemini o READY reale | Nessun valore reale inventato | Regressioni isolate | Consenso, cancellazione, risposta tardiva, operazioni concorrenti e scelta conservati | Primo testo AI, tempo completo al Match e caso attuale Safari non misurati |
| Immagini / Per te / font / dettaglio | Preload Scopri ripetuto con lo stesso URL al cambiare dei dati della coda | Effetto dedicato al solo prossimo URL; errori preload non bloccanti | Preload legato anche a pool e decisioni | Un effetto per cambio URL, una sola immagine successiva | Verifica sorgente e regressioni frontend | Preload Match limitato e fallback conservati; font non bloccano Auth; liste già virtualizzate | Nessuna misura finale di decoding, testo ingrandito o scroll su telefono |

Nessun p95: 15 letture o tre sequenze correlate da dieci scritture non sono
una base adeguata per certificare la coda della distribuzione di Safari.
I massimi restano espliciti. Le prime misure esplorative e quelle durante le
build sono conservate negli artefatti, ma la tabella usa solo i run **10–12**.

## Correzioni e garanzie

- `decisions.py`: resta il lock account prima della sessione; controlli, swipe,
  decisione di sessione e ricevuta restano nella stessa transazione. La SELECT
  combinata mantiene l'ordine degli errori e il lock sul contenuto; nessuna
  operazione concorrente sulla stessa AsyncSession.
- `guided.py` / `adaptive.py`: feature calcolate una volta per operazione,
  usate per scoring, evidenze e readiness; nessuna cache condivisa. Esclusioni
  ottenute dalle stesse letture owned, riusate solo nella risposta di quella
  transazione. Le successive letture autenticate continuano a interrogare il DB.
- `catalog.py` / `store.py`: il catalogo pubblico mantiene i dati completi e
  l'ordine delle offerte. La proiezione interna conserva rating, popolarità,
  generi, tag e tutti i campi usati dai filtri e dallo scoring. Le offerte sono
  caricate se costituiscono un vincolo. Nessun nuovo limite, TTL o filtro.
- `ranking.py`: l'esplorazione sceglie lo stesso hash minimo della precedente
  priorità; evita di ricalcolare penalità che quel ramo non utilizzava.
  Il ranking ordinario e la quota di esplorazione restano invariati.
- Profilo e Vault conservano nomi delle chiavi cache per account, abilitazione
  al focus, invalidazioni esistenti e riletture esplicite dopo salvataggio.
- La coda mantiene payload, ID, storage, fasi, invio seriale e riconciliazione.
  Nessun reinvio automatico di esiti incerti. Feedback locale resta distinto
  dalla conferma. `decision_request` termina prima della scrittura locale della
  conferma, che potrebbe essere lenta.
- Preload Scopri separato dalle animazioni: non modifica LONG_VIEW o la
  semantica delle decisioni. Nessun'altra modifica grafica.

La prova iniziale di usare la proiezione per validare un singolo titolo non ha
mostrato un beneficio affidabile ed è stata ritirata. La query originale di
validazione della card resta presente.

## Piani e dati trasferiti al backend

EXPLAIN ANALYZE eseguito solo su SELECT nel PostgreSQL isolato, con 920 righe:
catalogo pubblico **19,669 ms**, proiezione **10,170 ms** nel campione iniziale.
È tempo del piano, non tempo HTTP. I piani JSON dei run finali sono conservati.
La rappresentazione JSON locale dei risultati SQL passa da **1.741.460 a
364.100 byte** nel caso sintetico con descrizioni lunghe. È una stima confrontabile
del volume delle colonne lette, **non una misura dei byte del protocollo PostgreSQL**.
Non applicati indici o migrazioni. La proiezione elimina descrizioni e campi
pubblici inutilizzati e il relativo lavoro di validazione/serializzazione.

## Telemetria e configurazione effettiva

Gli ID già usati correlano client, endpoint e log server. Eventi limitati e
senza conversazioni, token, email o titoli personali. Il client ora acquisisce
anche le durate Server-Timing: app, query, acquisizione connessione, nuova
connessione, catalogo, serializzazione, ranking, readiness e persistenza.
Sono durate sul rispettivo clock: nessuna sottrazione fra timestamp client/server.
Gli span sono annidati e **non vanno sommati**. `db_acquire` comprende pool,
connessione ed eventuali controlli: non è presentato come puro tempo di coda del pool.
Non misurati separatamente tutti i costi di decoding/render della navigazione.

Backend riavviato dalla radice, Settings da `.env` con precedenza alle variabili
di processo; nessuna configurazione o credenziale cambiata. Nuovo processo:

- creazione tabelle disabilitata; coordinamento Chat abilitato;
- Gemini, modello `gemini-3.5-flash-lite`, parametri invariati;
- readiness: 8 decisioni, 2 interessi, 2 dimensioni, stabilità 2, coerenza 0,6;
- inferenza dimensioni da almeno 3 interessi invariata: non equivale al minimo
  di due interessi. La domanda mirata esistente resta disponibile senza inferire
  risposte mai date; nessuna diagnosi inventata della sessione corrente iPhone;
- modalità DB session, AsyncAdaptedQueuePool, PostgreSQL 17.6;
- certificato richiesto e hostname verificato; TLSv1.3 osservato sul trasporto
  asyncpg verso il pooler. `pg_stat_ssl` indica false per il collegamento interno
  pooler→PostgreSQL: non è usato come misura del TLS client→pooler;
- `/health/db` HTTP 200, `ok=true`, anche attraverso il proxy HTTPS. Il primo
  health dopo riavvio includeva circa 1,27 s di connessione: non è un campione
  apertura→card e non dimostra la latenza del Feed.

## Test e build finali

- **189 test backend**, tutti passati, PostgreSQL isolato; 88,988 s.
  Coprono rollback, ricevute, replay, concorrenza, proprietà, preferenze, cambio
  intento, esiti tardivi, scadenza/cancellazione Chat, readiness e scelta.
- **2 test aggiuntivi del server statico**, passati, file sintetici e HTTP locale.
- **200 test frontend**, tutti passati; TypeScript passato.
- Nuovi test: equivalenza con algoritmi precedenti congelati; feature riusate;
  paginazione con esclusioni e cursori; doppio fetch al focus con QueryObserver
  installato; invalidazione/cambio account; parser delle sole durate; misura
  della rete separata dalla conferma conservata localmente.
- Export desktop e telefono prodotti con dotenv frontend disattivato, base API
  esplicita, marker distinti e cache Metro pulita. Serviti proprio gli export
  `performance-web-20261127-final` e `performance-phone-20261127-final`;
  confronto dei byte HTTP e SHA-256 riuscito per entrambi.
- Bundle desktop +**1.113 byte** rispetto all'export precedente; +363 byte se
  entrambi compressi con lo stesso algoritmo. Tutti i **21 asset** invariati;
  nessun nuovo font, immagine, pacchetto o lockfile modificato da questo sprint.
- Compressione delle sole risorse statiche, mai dei payload API attraverso il
  nuovo helper; cache limitata a otto file, massimo 8 MiB per file in ingresso,
  invalidata da percorso/mtime/dimensione. Nessun effetto sulla cache utente.
- `git diff --check` passato. I cinque sorgenti backend del coordinamento Chat
  del rapporto precedente sono conservati; scena, trigger/skip/once e durata
  Match di tre secondi non modificati.

## File modificati da questo sprint

Produzione backend:
`backend/app/discovery/{decisions,guided,adaptive,catalog,store,ranking}.py`.

Frontend:
`frontend/app/tabs/{feed,profile,favorites}.tsx`,
`frontend/services/{api,decision-queue,diagnostics,server-timing}.ts`.

Preview:
`tools/preview_assets.py`, `tools/phone_preview.py`, `frontend/tests/serve-web.py`.

Test e riproducibilità:
`backend/tests/{benchmark_performance,performance_reference,test_performance,test_preview_assets}.py`,
`frontend/tests/{focus-query-performance,server-timing}.test.cjs`.

Artefatti locali in `GAAS/gaas-performance-20261127`: snapshot sorgenti precedenti,
run prima/dopo, `summary-final.json`, piani, log test/build, verifica TLS, confronto
asset, hash degli export e `source-sha256-final.json`. Il benchmark rifiuta
l'esecuzione senza `GAAS_TEST_POSTGRES=1`; la fixture impone DB/host/porta locali.
I casi precedenti si ricaricano con `--baseline-dir` dal relativo snapshot;
nessun reset è eseguito sul progetto condiviso.

## Fonti consultate e compatibilità

- [SQLAlchemy 2.0: performance](https://docs.sqlalchemy.org/en/20/faq/performance.html)
  e [AsyncSession](https://docs.sqlalchemy.org/en/20/orm/extensions/asyncio.html):
  profilazione separata e sessione non condivisa fra task concorrenti.
- [EXPLAIN corrente](https://www.postgresql.org/docs/current/using-explain.html)
  confrontato con [PostgreSQL 17](https://www.postgresql.org/docs/17/using-explain.html),
  versione effettiva del server. Nessun EXPLAIN ANALYZE su scritture reali.
- [Gemini text generation](https://ai.google.dev/gemini-api/docs/text-generation)
  e [thinking](https://ai.google.dev/gemini-api/docs/thinking): nessuna migrazione
  SDK, modifica di modello/parametri o applicazione da JSON parziale.
- [Expo Image](https://docs.expo.dev/versions/latest/sdk/image/),
  [Expo Asset](https://docs.expo.dev/versions/latest/sdk/asset/): le pagine SDK 52
  richieste reindirizzano alla documentazione recente. Verificato lo stack locale
  Expo 52/RN 0.76/Reanimated 3; Expo Image non installato e non aggiunto.
  Riutilizzati RN Image e le dipendenze presenti.
- [React Native performance](https://reactnative.dev/docs/performance) e
  [FlatList](https://reactnative.dev/docs/optimizing-flatlist-configuration):
  mantenute le liste già virtualizzate, nessuna memoizzazione generale introdotta.
- Il link performance Reanimated 3 non era raggiungibile; consultata la
  [guida corrente](https://docs.swmansion.com/react-native-reanimated/docs/guides/performance/),
  identificata come 4.x. Nessun flag/API della 4.x applicato alla 3.16.7 installata.

## Limiti e prossimo intervento unico

Restano da misurare ingresso caldo/freddo fino alla card, ritmo sostenibile della
coda su rete reale, Feed p95, Gemini e primo testo, nuova ricerca fino al poster,
READY ricevuto→presentato e navigazione/render su iPhone fisico. La build aggiornata
non è stata osservata nell'interfaccia autenticata dagli strumenti. Non certificati
isolamento fra due account reali o scadenza token. Gli invarianti isolati non sono
presentati come quelle prove. Nessun nuovo confronto live di scelta/ricevute
personali: non sostituito con una lettura privilegiata e non riaperta la sessione.

**Prossimo intervento:** una sessione Safari iPhone strumentata della build finale,
con l'account dedicato e una sequenza controllata autorizzata di decisioni.
Accettazione: durate correlate accepted/storage/queue/request/confirmed e
READY/presented; verifica autenticata delle ricevute per gli stessi ID; misura
apertura→card e navigazione. Soltanto questi dati permetteranno di stabilire se
domina ancora rete/pool/query oppure il client e se la coda tiene il ritmo reale.
La prova fisica è stata proposta una sola volta e rimandata dall'utente.
