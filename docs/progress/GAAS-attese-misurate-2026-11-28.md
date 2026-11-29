# GAAS — riduzione mirata delle attese, 28 novembre 2026

Base e modifiche locali preservate; nessun AGENTS applicabile rilevato.
Nessuna modifica a pesi, soglie, ranking o grafica: hash di compatibility.py,
adaptive.py, ranking.py e settings.py identici al manifest precedente.
compatibility-v2 e candidate-support-v2 effettivamente attivi nel processo
provato; coordinatore Chat attivo, creazione tabelle disabilitata, TLS verificato.
Frontend servito invariato: beta-web-20261128 / beta-phone-20261128.

## Causa e correzione

- Scelta: rivalidazione seguita da letture ripetute di catalogo/consumo/scarti,
  una lettura decision_status inutilizzata, due UPDATE e rilettura della riga.
  Ora riusa il risultato appena rivalidato sotto gli stessi lock di utente,
  sessione e stato. UPDATE unico con RETURNING; serializzazione dallo snapshot
  valido della stessa operazione. Scelte manuali legacy fuori dalle proposte
  conservano controllo di idoneità e caricamento del titolo scelto.
- Recupero: conteggio ed esclusioni nella SELECT della sessione; ripristino
  tramite la proiezione già esistente. Nessuna nuova cache tra richieste.
- Refinement con ereditarietà: corpus di ranking caricato una volta, riusato
  per controllare le evidenze ereditabili e per calcolare la sessione.
- Profilo/bootstrap: commit del Feed posticipato alla fine del bootstrap.
  Conserva la connessione e lo snapshot fino a configurazione e sessione;
  non chiude e riapre una transazione a metà della risposta. Conferma dopo commit.
- Chat: controllati i riusi transazionali già presenti. Nessun cambiamento a
  fencing, ricevute o applicazione dopo il modello; nessuna cache attraversa
  il rilascio della transazione durante Gemini. La Chat resta un collo di bottiglia.

File applicativi: backend/app/discovery/{guided,feed_page}.py,
backend/app/api/routes/{sessions,discovery}.py. Tre regressioni mirate aggiunte
in backend/tests/test_compatibility_sessions.py. Nessuna AsyncSession condivisa
tra task; nessuna risposta anticipata rispetto al commit.

## Confronto equivalente, route HTTP isolate

Stesso PostgreSQL Docker protetto su127.0.0.1:55432/gaas_sprint2, stessi20 titoli
sintetici e8 ricevute, sorgenti precedenti congelati prima delle modifiche.
Auth simulata,25ms aggiunti a ciascun round trip SQL, commit reali. Un campione
di riscaldamento escluso e7 campioni per route/versione. Payload uguali dopo
esclusione dei timestamp; ricevute sempre8. Nessuna scrittura Supabase in questi test.

| Route/caso | Query prima→dopo | Mediana ms prima→dopo | p95 ms prima→dopo |
|---|---:|---:|---:|
|POST scelta READY|19→9|603.6→301.5|633.8→448.5|
|GET sessione CHOSEN|6→4|190.7→133.1|193.0→140.5|
|GET Profilo con bootstrap|5→5|180.6→167.0|185.4→173.3|
|POST sessione/refinement con ereditarietà|16→15|554.1→526.8|640.2→584.6|

Il campione storico della scelta da20 query era un'altra esecuzione reale;
il confronto equivalente a caldo ne conta19 prima e9 dopo. I tempi isolati
non certificano il target remoto. Il bootstrap nel test è realmente incluso
(onboarding completato); il primo benchmark col solo Profilo base è escluso.
Una prova di ripristino del fixture aveva violato il vincolo di singola sessione
attiva: corretto il solo harness isolato e ripetuto l'intero confronto.

## Letture reali equivalenti e rendering

Stesso account dedicato, scelta della revisione81, stesso export e PC/rete.
Backend precedente congelato e aggiornato avviati a turno con v2/TLS identici.
Primo ingresso di ciascun processo escluso,5 campioni caldi per versione.
Nessun nuovo Like o scelta durante queste misure. p95 empirico con n5/n7
è il massimo osservato, non una stima affidabile del p95 della popolazione.

| Misura reale | Query prima→dopo | Mediana ms prima→dopo | p95 ms prima→dopo |
|---|---:|---:|---:|
|Profilo/bootstrap, server|5→5|1255.6→927.4|2163.2→1383.8|
|Sessione CHOSEN, server|6→4|831.3→625.8|866.9→874.1|
|Schermata con scelta visibile dopo reload, client|—|1700→1416|2621→1852|

Sessione: tempo SQL complessivo mediano436.1→307.9ms; acquisizione mediana
155.3→152.9ms, ma outlier dopo386.6ms spiega il p95 non migliorato.
Profilo: acquisizione mediana368.8→208.9ms, SQL629.8→497.2ms; numero di query
invariato, eliminata l'acquisizione a metà bootstrap. Auth mediana92.8→97.4ms.
Campioni sequenziali piccoli, rete variabile: non si attribuisce ogni millisecondo
risparmiato al codice. Tempi SQL includono server, trasferimento e round trip.
La misura client include rete, montaggio e rendering, non è un profilo CPU/GPU
separato. Nessuna nuova verifica Safari fisico; nessuna misura sintetica spacciata
per iPhone. Il vecchio evento entry_usable su CHOSEN non è usato come cronometro.

## Una nuova scelta reale e rilettura

Un solo chiarimento deterministico105→100min, preservati Commedia, italiano,
1990–2020, abbonamento e divieti. Nessuna chiamata Gemini o nuovo Like.
Un solo click di scelta su account dedicato: Uomo d'acqua dolce, indice92.5.
Scelta confermata e riletta dopo ricarica: stesso titolo/indice, poster500px
caricato, nessun replay. È una nuova ricerca: non un confronto equivalente
dei tempi con la vecchia revisione81 da6.461s.

POST scelta: HTTP200,9 query,2170.3ms client/2110.8ms server, n1.
Fasi server: Auth219.4ms, acquisizione159.2ms, SQL1529.5ms,
commit57.9ms, ranking1.9ms, compatibilità79.4ms, serializzazione0.7ms.
Catalogo820.3ms è incluso nelle fasi SQL/calcolo: non sommare fasi annidate.
Differenza client-server59.5ms, non misura della rete backend↔DB.

Chat deterministica: n1,15 query e7513.7ms server; SQL5194.6ms,
acquisizione1573.5ms (connessione1464.1ms inclusa), ranking7.5ms.
La creazione della nuova sessione senza ereditarietà dopo CHOSEN conta13 query
e3670.9ms server: caso diverso dal refinement isolato, nessun confronto fittizio.

Controllo successivo REPEATABLE READ, READ ONLY: ricevute758 invariate,
scelte10→11, duplicati utente/contenuto0, preferenze permanenti invariate.
Le vecchie richieste rifiutate sono conservate; nessun reset o reinvio.

## Verifiche e limiti

53 regressioni pertinenti passate, più3 test mirati passati: budget della scelta,
conferma solo dopo commit, rollback su errore commit e titolo manuale legacy.
I primi runner si sono fermati nella diagnostica asyncio/linecache Windows:
interrotti e non contati; esecuzione valida con debug asyncio disabilitato,
senza cambiare applicazione o dati. TypeScript eseguito separatamente.

Sonda remota SELECT1, sola lettura/stessa connessione, n9: mediana51.7ms,
p95107.7ms; acquisizione iniziale1352.4ms. È un proxy round trip SQL+rete,
non misura pura di rete o carico completo. Il backend vicino al DB è un
intervento infrastrutturale da confrontare, non una soluzione dimostrata:
servono regione/accesso/hosting e confronto equivalente; nessun deploy eseguito.

Target conferma remota p95≤1s NON raggiunto/dimostrato: il nuovo campione reale
è2.17s e non sono state create altre scelte solo per produrre un p95.
Ingresso caldo sotto2s nei5 campioni web dopo la correzione; pilot e iPhone
restano da verificare. CPU dell'algoritmo invariata; rendering/grafica invariati.

Artefatti locali: ../gaas-waits-20261128/{isolated-comparison,remote-summary,
roundtrip,live-final}.json, log, sorgenti precedenti e screenshot. Nessun segreto
nei rapporti. Nessuna migrazione condivisa, commit, push o deploy.
