# GAAS — raccolta dati beta separata, 30 novembre 2026

Implementazione locale in `analytics-beta`, adattatore facoltativo nel frontend. Raccolta reale disattivata. Nessun commit, push, deploy, migrazione condivisa o intervento sul backend applicativo.

## Architettura consegnata

App → buffer volatile isolato → fetch indipendente → collector locale → SQLite analitico → API amministrativa read-only → pannello web. Collector e amministrazione sono processi/porte distinti, senza credenziali o accesso al database GAAS. Il pannello verifica l’autorizzazione sul server, incluse API e risorse statiche. L’archivio viene aperto dall’amministrazione in modalità read-only.

Eventi v1 con UUID, tempo evento/ricezione separati, whitelist metadati, deduplicazione, gestione fuori ordine e scarto degli invalidi. Riutilizzati segnali UI, risposte post-commit, readiness e ricevute già esistenti. Nessuna duplicazione dell’algoritmo. L’endpoint storico analytics/event resta invariato.

## File principali

- `frontend/services/beta-analytics.ts`: contratto e coda limitata, timeout/retry/circuito.
- `frontend/services/beta-analytics-runtime.ts`: trasporto separato, preferenza/versione informativa e selezione metadati.
- `frontend/components/BetaAnalyticsPreference.tsx`: informativa e consenso facoltativo nel Profilo, visibili solo se configurati.
- Hook piccoli in `_layout.tsx`, `api.ts`, `diagnostics.ts`, `discovery.ts`, `feed.tsx`, `profile.tsx`.
- `analytics-beta/service.py`: collector, admin, export JSONL, demo, retention e cancellazione analitica.
- `analytics-beta/static/`: pannello con filtri, funnel, percentili/n, cause readiness, errori e timeline.
- `analytics-beta/event.schema.json`, `.env.example`, `README.md`: contratto e procedure operative.
- Test frontend e servizio; risultati in `analytics-beta/evidence`.

Le modifiche locali preesistenti a filtri, giudizi e navigazione sono conservate. La coda decisioni, transazioni, lock, ricevute e logica Match non sono stati modificati.

## Prove ed evidenze

262 test frontend complessivi passati, compresi 8 test nuovi di analitica; dopo gli ultimi aggiustamenti rieseguiti gli 8 mirati. 8 test Python passati. TypeScript passato. Export web finale passato, in una directory di verifica separata dalla build già presente nell’app.

Confronto stessa coda/input con analitica OFF, ON, endpoint irraggiungibile, lento, errore, buffer pieno e metadati malformati: ricevute, payload applicativi e storage equivalenti. I percorsi prodotto confermano mentre la richiesta analitica è ancora pendente. Il test della lentezza verifica aborto a 750 ms; retry limitati e apertura circuito verificati. Revoca/cambio account svuotano e interrompono gli invii, senza riattribuire eventi pendenti. Nessuna scrittura di telemetria nello storage applicativo.

Percorso integrato effettivo: adattatore → HTTP loopback → SQLite separato → API admin autenticata con identità sintetica dedicata. 5 eventi accettati una sola volta, reinvio deduplicato, 401 senza credenziale, coorte osservata vuota. **Non equivale a un login con account reale GAAS.**

Pannello verificato nel browser: demo sintetica da 68 eventi/12 pseudonimi, 8 ricerche con Match e scelta, dettaglio ricerca con tempi evento/ricezione distinti. Le coorti osservata e sintetica rimangono separate.

Budget dichiarato prima del confronto: p95 sincrono <=1 ms/evento; heap aggiuntivo <=2 MiB; coda+batch <=64 eventi/64 KiB, batch<=8, una richiesta, timeout750 ms. Ultima misura Node locale: p95 **0.0178 ms** su1000 osservazioni; delta heap dopo GC **12608 byte**; coda satura **64638 byte** stimati, con scarti previsti. Sono misure del microbenchmark, non dell’intera app né di un iPhone. Nessuna dichiarazione di impatto zero.

## Limiti e condizioni per i tester

Informativa effettiva del titolare, retention operativa e procedura cancellazione account/export/backup devono essere predisposte prima dell’attivazione. L’app non ha un endpoint di cancellazione account: la procedura analitica è documentata per l’operatore, non automatizzata nell’account app. Pseudonimi diversi per dispositivo/nuovo consenso; nessun collegamento cross-device. Eseguire il collaudo end-to-end con account GAAS dedicato e su iPhone fisico quando disponibile.

Conferme desunte dal client dalle risposte già ricevute: non sono attestazioni server. Possibili perdite intenzionali a chiusura, guasto, overflow o revoca. Ricerca preesistente censurata all’inizio; timer alla scelta include solo inizi osservati, non ricostruzioni storiche. La policy readiness disponibile è riportata come algoritmo, le versioni non note restano unknown. Inattività inferita non è abbandono certo. Finestre <=31giorni/20.000eventi con avviso di troncamento; account di test esclusi per default. SQLite locale non è ancora un deployment remoto con quote e identity provider aziendale.

## Avvio e gestione

Le istruzioni PowerShell, configurazioni, contratto, export, cancellazione, rollback e rimozione sono nel README di analytics-beta. L’anteprima corrente è disponibile su http://127.0.0.1:8766 con soli dati sintetici; la scheda di anteprima è già autenticata. Per riavvio, impostare una password amministrativa locale dedicata come indicato nel README. Il collector reale non è avviato.

## Preparazione pubblicazione GitHub — 30 novembre 2026

Su richiesta esplicita dell’utente è stata preparata la branch `codex/gaas-analitica-beta-2026-11-30`, dalla base `c816730`. La selezione contiene soltanto l’analitica beta; le modifiche locali preesistenti a interazioni, filtri e navigazione restano fuori dal commit. Verificata una copia esatta dell’indice Git: **259 test frontend, 8 test del servizio e TypeScript passati**. I 262 test citati sopra si riferiscono al workspace completo, comprendente tre test delle modifiche preesistenti non incluse in questa branch. Database, build, log e credenziali locali esclusi dalla pubblicazione.
