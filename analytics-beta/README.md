# GAAS beta analytics — locale, separata e sostituibile

Stato: implementazione locale; raccolta reale OFF. Nessun commit, push, deploy o migrazione applicativa. Non usare l’endpoint storico `/analytics/event`: è un ACK senza archivio. Questo servizio non lo modifica.

## Budget di accettazione (stabilito prima del confronto)

Target locale: costo sincrono p95 <= 1 ms per osservazione e <= 2 ms al percorso di conferma; heap aggiuntivo a buffer pieno <= 2 MiB dopo GC; payload accodati <= 64 KiB (stima UTF-8 conservativa), 64 eventi, 8 per batch. Un solo invio e un timer, 750 ms di timeout, un solo retry per evento, backoff 10/20 s e circuito aperto 60 s dopo 3 batch falliti. Un batch ogni 5 s al massimo in condizioni normali: <= 96 eventi/min e <= 384 KiB/min di body conservativo. Nessuno storage della telemetria. Preferenza scritta soltanto su consenso/revoca. Scarto consentito in saturazione/guasto, mai attesa per l’azione app. Misure locali non sostituiscono il collaudo iPhone.

## Architettura e permessi

`frontend/services/beta-analytics.ts`: adattatore puro senza Axios, auth, DB o coda decisioni; `beta-analytics-runtime.ts`: trasporto fetch separato, preferenza per account e selezione dei metadati. Piccoli hook in API, diagnostica e Feed. Conferme desunte dalle risposte già post-commit; non sono attestazioni server. Nessuna modifica al backend, all’algoritmo o alle transazioni.

`service.py collector`: processo e porta dedicati, SQLite solo analitico; `service.py admin`: altro processo, connessioni SQLite `mode=ro`, autenticazione Basic verificata sul server per HTML, asset e API. Nessuna password in JavaScript. Binding loopback obbligatorio; accesso remoto soltanto con proxy TLS e autenticazione, limiti e credenziali dedicati. Il pannello non ha API mutanti. I servizi non ricevono URL né credenziali del DB applicativo. Per ambienti esterni usare account OS/container separati, mount DB in sola lettura per admin e risorse dedicate. SQLite locale non è una soluzione multi-host; un backend diverso deve rispettare lo stesso contratto.

La raccolta pubblica è una fonte client non autenticata: rate limit globale 120 batch/min, max 8 handler e socket timeout 2 s, body 32 KiB, eventi validati. Non usare le metriche per decisioni finanziarie o attestazione di azioni. Il reverse proxy deve limitare connessioni e body; non abilitare log di IP, auth, query o payload. Il servizio locale non registra richieste.

## Avvio PowerShell

Dalla cartella `analytics-beta` (Python >= 3.11, nessun pacchetto aggiuntivo):

```powershell
python service.py demo --db ./data/demo.sqlite3
$env:GAAS_ANALYTICS_ADMIN_PASSWORD = '<password locale casuale di almeno 16 caratteri>'
python service.py admin --db ./data/demo.sqlite3
```

Aprire http://127.0.0.1:8766, utente `admin`, password impostata; selezionare “Demo sintetica”. Credenziale soltanto per il servizio amministrativo. Per la raccolta, in un secondo terminale:

```powershell
$env:GAAS_ANALYTICS_ENABLED = 'true'
$env:GAAS_ANALYTICS_ORIGINS = 'http://localhost:8081,http://127.0.0.1:8081'
$env:GAAS_ANALYTICS_COHORT = 'test'
python service.py collector --db ./data/test.sqlite3
```

Avviare un admin distinto sullo stesso `test.sqlite3`. L’istanza impone la coorte: non si può promuovere un evento demo a osservato con un campo client. Demo e test hanno DB differenti; nessun inserimento retroattivo nei dati osservati.

Configurazione build app da predisporre PRIMA di avviare Expo:

```text
EXPO_PUBLIC_ANALYTICS_ENABLED=false
EXPO_PUBLIC_ANALYTICS_URL=http://127.0.0.1:8765
EXPO_PUBLIC_ANALYTICS_NOTICE_URL=https://<dominio-titolare>/informativa-beta-v1
EXPO_PUBLIC_GAAS_BUILD=beta-local
```

Nessuna credenziale privilegiata va nelle variabili EXPO_PUBLIC. Per attivare impostare `true`, predisporre l’informativa effettiva (titolare, finalità, diritti, contatti, conservazione e preferenze) e poi acconsentire in Profilo → Impostazioni → Raccolta dati beta. Non è sufficiente un URL fittizio. Il solo switch di build non abilita l’invio. Preferenza vincolata all’URL/versione dell’informativa; nessun pre-consenso. Revoca svuota e interrompe la coda; una richiesta già ricevuta dal server non è ritirabile. Nessuna configurazione: app operativa, nessuna richiesta analitica. OFF server: `GAAS_ANALYTICS_ENABLED=false`, riavvio solo collector. OFF client: variabile false e nuova build; revoca personale immediata.

## Contratto v1

POST `/v1/events`, `Content-Type: application/json`, body `{"events":[...]}` (1..8 eventi). Esempio:

```json
{"event_id":"048e53d1-979d-4ad0-b91b-df283104fb5c","event_type":"card_viewed","schema_version":1,"timestamp":"2026-11-30T09:00:00Z","build_version":"beta-local","algorithm_version":"unknown","session_id":"126e598b-620d-4db4-94fa-aa54b8dba60e","search_id":"ee10d006-6fbb-476f-b15b-80bcdf4c4f68","user_pseudo":"b633dca8-7746-4b86-9c75-fbf70aa25007","platform":"web","source":"client_observed","properties":{}}
```

`search_id` opzionale. UUID casuali per utente/installazione/consenso, sessione runtime e ricerca (mappa limitata in memoria); nessun ID utente applicativo trasmesso. Nuovo dispositivo/consenso conta come nuovo pseudonimo. ID di ricevuta già disponibili trasformati per tipo in event_id stabile per deduplicare riletture; niente token, email, testo o payload completi. Build/algoritmo: etichette <=64 caratteri `[a-zA-Z0-9._-]`; algoritmo usa la policy readiness disponibile, non presume una versione dell’intero ranking. `unknown` resta esplicito.

Tipi e whitelist sono definiti in `beta-analytics.ts` e `service.py`. Proprietà permesse: duration_ms, status, count (numeri finiti >=0 <=86400000); reason, decision_kind, operation, rating (enum chiusi). Campi sconosciuti eliminati, mai archiviati. Eventi invalidi/versioni non supportate scartati e contati senza conservarne il payload. Deduplicazione globale per event_id. Timestamp evento e ricezione separati. Fuori ordine: ordinamento analitico per timestamp evento, mai dipendenza dall’ordine di arrivo. Date con timezone, finestra ±31 giorni. Risposta 202 con accepted/duplicates/invalid/erased.

Contratto JSON Schema in `event.schema.json`. Evoluzioni v1: solo campi opzionali; consumer ignorano campi ignoti. Versioni incompatibili richiedono parser parallelo e migrazione del solo archivio analitico. `PRAGMA user_version=1`. Nessuna migrazione app richiesta. Backend sostituibile attraverso il trasporto del costruttore BetaAnalytics.

## Semantica e copertura

- Ricerca: prima osservazione di una ricerca esistente = `search_observed`, non inizio inventato. Cambio della ricerca osservata nel runtime = `search_started` (inizio osservazione della nuova ricerca, non timestamp creazione sul DB). Riaperture possono avere identità ricerca nuova: non è un censimento autorevole. Tempo alla scelta include solo inizi osservati e scelte nella stessa finestra, senza durate negative; n visibile. Bordi finestra e perdite causano censura.
- Card: 500 ms nel Feed focalizzato, senza loading/risultati/pannelli principali. Non da prefetch. Una osservazione per card/ricerca nel runtime; non misura eye tracking né tutta l’occlusione del sistema operativo.
- Decisioni/giudizi: soltanto `interaction_saved` con request_id; ricevute recuperate incluse. Visioni: `consumption_saved` o giudizio watched_* esplicito confermato. Scelta: risposta CHOSEN a choose; non da GET storico. Dati client `response_confirmed` non sono fonte autorevole del DB. Esito incerto Chat separato da fallimento HTTP; invio Chat senza testo, completamento dalla risposta corrente. Recuperi storici non vengono inventati.
- Match: segnale di presentazione esistente dopo READY e frame visibile, non semplice download. Rifiuto proposta soltanto dalla risposta al comando esplicito già presente. “Continua a esplorare” non equivale a rifiuto.
- Chiusura: solo risposta ABANDONED; inattività >30 minuti è inferita nel pannello, non evento retroattivo. Snapshot `search_progress` dei motivi readiness già disponibili (no_candidates, insufficient_decisions/interests/candidate_support, unsupported_leader, unstable_result); altre cause rimangono sconosciute. Una readiness non pronta non è necessariamente un guasto.
- Nessun backfill, nessuna scansione periodica del DB app. Assenza di un evento non prova assenza di azione; perdita ammessa a chiusura, crash, timeout, revoca, overflow, rate limit e circuito aperto. Timestamp client può essere impreciso o alterato.

Pannello: query limitata a 31 giorni e 20.000 eventi; avviso se troncata (restringere finestra), 25 ricerche/eventi per pagina, massimo 100. Statistiche della finestra selezionata, ritorno = stesso pseudonimo su giorni UTC diversi. Mediana/p95 nearest-rank con n. Coorti test/sintetiche escluse per default. Rilettura manuale, nessun polling; acquisizione indipendente dal rendering. Massimo 100.000 eventi / 128 MiB DB, rifiuto in saturazione. Pulizia operatore necessaria.

## Export, cancellazione, rollback

```powershell
python service.py export --db ./data/test.sqlite3 > ./data/export.jsonl
python service.py purge --db ./data/test.sqlite3 --days 30
python service.py erase --db ./data/test.sqlite3 --user <user_pseudo>
```

Policy beta proposta: 30 giorni, purge giornaliero da pianificare nel servizio dedicato prima di abilitare tester. Erase elimina solo eventi analitici, aggiunge tombstone contro reinvii e compatta DB; gestire anche export e backup con la medesima policy. Tombstone da conservare fino a fine beta/termine di tutti i possibili reinvii. Non usare questo comando su dati app. Mancata esecuzione purge non si nasconde: limite fisico blocca nuovi inserimenti.

L’app attuale non offre cancellazione account: questa consegna non inventa un endpoint di cancellazione applicativa. Prima di cancellare un account, l’operatore deve acquisire il relativo pseudonimo locale e cancellarlo da tutte le istanze/backup analitici, poi eseguire la procedura account. Automazione di questo ciclo e identificazione multi-dispositivo restano condizioni di rilascio prima di tester reali. Non avviare raccolta reale finché informativa, retention e procedura diritti non sono operative.

Rollback: disattivare client/server; app resta autonoma. Per rimozione completa eliminare import/hook beta da `_layout.tsx`, `api.ts`, `feed.tsx`, `profile.tsx`, osservatore/setter da `diagnostics.ts` e `message_sent` da `discovery.ts`; rimuovere i due moduli e componente, quindi directory analytics-beta. Non toccare decision-queue, session storage o backend. Ripristinare solo queste aggiunte, preservando modifiche locali preesistenti. Export prima di rimuovere l’archivio. Nessuna dipendenza npm/pip aggiunta.

## Verifiche

`python -m unittest discover -s tests -v` da questa directory; `node --test tests/beta-analytics.test.cjs` e `npm run typecheck` da frontend. Rapporti/misure in `evidence/`. Il confronto A/B/C/D usa la stessa implementazione della coda decisioni e gli stessi input con trasporti controllati; verifica ricevute e storage equivalenti. Non sostituisce accesso/Feed/Chat/Match end-to-end reali. Un collaudo integrato HTTP usa un account sintetico dedicato, non un account applicativo reale. Percorso su account app dedicato e iPhone fisico da completare senza raccogliere dati tester prima della predisposizione privacy. Nessuna dichiarazione di impatto zero.
