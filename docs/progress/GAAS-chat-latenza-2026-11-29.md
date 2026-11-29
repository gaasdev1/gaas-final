# GAAS — latenza Chat, 29 novembre 2026

Base `b2b7a98`, ramo `codex/gaas-filtri-match-consolidamento-2026-11-29`. File locale anomalo preservato. Nessun commit, push, deploy, migrazione condivisa o chiamata AI a pagamento.

## Cause e modifica

Il campione storico da 7,51 s misurava soltanto POST Chat, non l'intero aggiornamento. Dopo la risposta il client caricava Feed e creava/ripristinava la sessione con altre richieste autenticate, connessioni e letture di stato. Il claim ripeteva verifica tabella, ricerca ricevuta e INSERT.

Ora il claim usa una sola istruzione con CTE, mantenendo precedenza del replay sulla verifica versione, hash del payload, vincoli concorrenti e lookup fresco in caso di conflitto invisibile allo snapshot SQL. La tabella mancante restituisce ancora 503. Il claim rimane committato separatamente: errori e recupero FAILED non perdono la ricevuta.

Con `include_feed=true` la Chat prepara anche sessione e Feed. Dopo il modello acquisisce il lock proprietario, aggiorna lo stato con confronto versione, riusa la riga appena restituita dall'UPDATE e mantiene la stessa transazione fino a ricevuta e commit finale. Evitate riletture di stato/sessione e nuove acquisizioni. Il client installa solo un bundle coerente per revisione/categoria e ancora pertinente al proprio ambito; per replay storici rilegge lo stato corrente e ignora il vecchio bundle. Vecchi client e fallback mantengono le route precedenti.

Nessuna connessione durante il modello, nessuna AsyncSession condivisa, nessuna conferma prima del commit, nessuna nuova cache di READY o preferenze. Algoritmo, pesi, soglie, ranking, modello e grafica invariati. Aggiunti contatori acquisizioni e tempi separati di interpretazione, intento, lock, sessione e Feed; tempo Gemini/LLM già separato.

## Confronto equivalente isolato

Route HTTP complete: Chat → Feed → sessione, contro Chat con bundle. Stesso fixture PostgreSQL protetto su127.0.0.1:55432,20 titoli e8 ricevute, stessi ID, intenti, criteri e risultati verificati; ripristino solo isolato. Auth simulata,25ms per round trip SQL in entrambe le versioni. Un riscaldamento escluso, **n7 per caso/versione**, p95 empirico = massimo osservato. Nessun test DB su Supabase.

| Caso completo | Query prima → dopo | Acquisizioni | Mediana ms | p95 ms |
|---|---|---|---|---|
| Deterministico |29 →22–25|4 →2|1006,6 →699,1|1102,5 →811,8|
| Modello simulato250ms |33 →26|5 →3|1424,6 →1112,6|1582,1 →1142,9|

Il campione da25 query include il rinnovo naturale dei metadati/vocabolario con TTL già esistente; il benchmark non ne modifica la durata. I risultati sono equivalenti anche in quel campione. SQL mediano859,9→648,6ms senza modello e986,3→776,4ms con modello; tempo modello simulato254ms circa, invariato. Sono tempi locali con ritardo dichiarato: **non dimostrano p95 remoto ≤2s**, né prestazioni Gemini reali.

## Prova autenticata reale, desktop

Account dedicato già presente. Due soli chiarimenti temporanei, uno per versione, senza nuovo swipe/giudizio/scelta: voto7→7,5 nella precedente,7,5→7 nella nuova. Cambiano vincolo, candidati e stato dei metadati: **non sono un confronto prestazionale equivalente** e non producono un p95 affidabile.

- Prima: POST Chat15 query/3930,1ms server; Feed1 query/781,8ms; sessione14 query/4445,5ms. Feed e sessione si sovrappongono: non sommare questi due tempi come se fossero seriali.
- Dopo: POST Chat con Feed e sessione20 query/6295,1ms server,2 acquisizioni. SQL4603,1ms, acquisizione747,3ms, commit complessivi175,9ms, Auth303,8ms. Intento930,4ms, sessione1721,1ms, Feed397,3ms: fasi annidate, non additive a SQL. Calcoli nominati ranking/compatibilità circa160ms: non è un profilo CPU completo.
- Client prima: risposta3986ms, card4785ms; il vecchio evento escludeva il completamento della sessione. Client dopo: risposta6364ms, card e sessione disponibili6366ms. Il bundle attende anche la sessione: non si dichiara accelerata la sola comparsa delle card dai due campioni. La rivalidazione autenticata immediatamente prima della presentazione Match resta attiva: successivo GET sessione3403ms nel campione nuovo, costo residuo distinto.
- Messaggio immediatamente visibile come pendente in entrambe le versioni. Dopo il nuovo chiarimento: card Diciassette; dopo ricarica, conversazione riletta, anni1990–2020 e voto7 conservati, risultato READY presentato. Tutti gli altri campi dell'intento uguali, preferenze permanenti uguali.420 ricevute e387 swipe invariati, una sessione nuova attesa per il chiarimento dopo la fotografia iniziale.

## Rete/DB e limite rimasto

Sonda remota read-only SELECT1 sulla stessa connessione, n9: mediana55,8ms, p95110,3ms; acquisizione iniziale1398,3ms. EXPLAIN ANALYZE del SELECT catalogo filtrato:137 righe, esecuzione server162,3ms, pianificazione41,9ms, richiesta EXPLAIN client416,1ms. RTT e tempi SQL includono server, driver e rete; non sono misura pura della distanza. Anche il DB ha un costo concreto, non si attribuisce tutto alla rete.

Il target **chiarimento completo p95≤2s remoto resta aperto**, con campione reale6,30s. Il prossimo confronto infrastrutturale necessario è lo stesso percorso con backend vicino al DB, stessi dati/configurazione/TLS/policy, misurando separatamente freddo/caldo e almeno30 campioni per p95 meno fragile, senza acquisti o deploy in questo intervento. Resta da valutare il costo della rivalidazione pre-reveal senza sostituirla con READY memorizzato.

## Verifiche, file e mappa finale

- 54 regressioni backend passate: proprietà, concorrenza, timeout, cancellazione, scadenza, risposta tardiva, FAILED, consenso, filtri, ereditarietà, scelta e ricevute. Nuovi controlli su bundle, errore di preparazione e commit fallito: stato/sessione/delivery rollback, nessuna conferma. Pool da una sola connessione disponibile a Profilo/Feed durante modello sospeso.
- Frontend: test del vero hook con trasporto simulato verificano nessun GET Feed aggiuntivo sul bundle valido, rifiuto del bundle obsoleto e rilettura su replay. Suite finale251/251 e TypeScript passati.
- Export web e telefono `chat-latency-{web,phone}-20261129` realmente serviti e confrontati byte per byte, HTTP200. SHA256 web99704a034bb60ba374487aadcaa07f33fc2775c0de71a5f37489148172a6dacc; telefono dcedce2a9d434ebdc13a91683f848adf646769c3deeff7f246cc9506196494b0. Health DB positivo, compatibility-v2/candidate-support-v2/coordinatore Chat attivi, TLS verificato, creazione tabelle disabilitata. Nessuna modifica ai file .env reali.
- File: backend `api/routes/discovery.py`, `discovery/chat_operations.py`, `discovery/guided.py`, `db.py`, `tests/test_chat_latency.py`; frontend `services/discovery.ts`, `tests/chat-immediate.test.cjs`.
- Implementato e verificato realmente: chiarimento senza modello → criteri conservati → card/sessione → ricarica. Verificato in isolamento: guasti, concorrenza e confronto equivalente con modello simulato. Aperto: p95 remoto, confronto Gemini reale, Safari iPhone fisico. Nessuna misura desktop certifica iPhone.

Artefatti: `../gaas-chat-latency-20261129/` contiene sorgenti precedenti, benchmark equivalente, isolated.json, db-probe.json, builds.json, log e chat-reloaded.jpg (app autenticata reale). Preview telefono sulla stessa Wi-Fi: https://192.168.1.32:8443, certificato locale.

[Screenshot della rilettura conservato nel repository](../images/chat-latency-20261129/chat-reloaded.jpg). Log locali e configurazioni reali restano fuori dal commit.

Avanzamento beta sui criteri A–F già definiti: `[█░░░░░]`1/6 chiuso(B), invariato; non è una percentuale complessiva dell'app.
