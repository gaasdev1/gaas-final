# GAAS — Affidabilità di swipe, letture e Chat

15 dicembre 2026 · Worktree GAAS Companion · ramo `codex/gaas-companion-2d` · base `5903c59`

## Mappa del lavoro

| Area | Prima | Intervento e prova |
| --- | --- | --- |
| Swipe | Con una conferma in corso, la seconda richiesta poteva partire anche se il suo salvataggio locale falliva. La regressione eseguita sul codice precedente ha osservato due richieste. | La coda riserva lo spazio in memoria e rende disponibile la decisione al mittente dopo la scrittura locale. Nello stesso caso parte una sola richiesta, la prima. La ricevuta resta disponibile e la seconda scelta non riappare dopo ricarica. |
| Letture | Uno swipe generava due invalidazioni globali. Cambiare ricerca o inviare un messaggio informativo poteva interrompere anche letture estranee. | Una notifica per mutazione riuscita invalida i dati pertinenti. Uno swipe normale mantiene calda la configurazione del catalogo. In Chat informativa una lettura del Vault in corso resta utilizzabile. Il Vault viene invalidato quando uno swipe può cambiare l’ordine dei titoli salvati. Verificati anche Super, account e credenziali, richieste annullate e risposte tardive. |
| Conferma Match | La serializzazione ricostruiva l’intento già calcolato nella stessa transazione, chiamando di nuovo il lettore delle preferenze. | Riusa l’intento effettivo della stessa operazione. Nel confronto isolato, su casi ACTIVE e READY, la chiamata ripetuta scende da 1 a 0 e la risposta resta identica. Le preferenze erano già in memoria nella sessione SQL, quindi la modifica non riduce i round trip SQL. |
| Chat | Il ripristino scorreva i record locali in serie e pubblicava un aggiornamento per ogni messaggio, compresi quelli conclusi. | Gli invii pendenti vengono recuperati con una lettura in blocco quando presenti. Le nuove bozze concluse vengono lette aprendo «Invii da recuperare». I vecchi record misti vengono ancora letti in blocco all’ingresso per riconoscerne lo stato. La prova verifica entrambi i formati, il caricamento su richiesta e l’assenza di reinvii. |

## File

- `frontend/services/decision-queue.ts` e `frontend/tests/decision-queue.test.cjs` per pubblicazione, persistenza e verifica della coda.
- `frontend/services/api.ts`, `frontend/services/user-data.ts`, `frontend/services/scoped-reads.ts`, `frontend/app/_layout.tsx` e `frontend/app/tabs/feed.tsx` per invalidazione selettiva e rimozione dei refresh duplicati. Regressioni in `frontend/tests/scoped-reads.test.cjs` e `frontend/tests/profile-data.test.cjs`.
- `backend/app/discovery/guided.py` e `backend/tests/test_performance.py` per il riuso dell’intento e il confronto delle risposte.
- `frontend/services/discovery.ts`, `frontend/components/DiscoveryChat.tsx` e `frontend/tests/chat-immediate.test.cjs` per il ripristino degli invii.

## Verifiche e limiti

- Frontend mirato: **74/74** test. Suite frontend completa: **329/351**. I 22 fallimenti rimanenti riguardano fixture di feedback Vault, reveal, sessione guidata e barra di navigazione. Fra gli errori osservati ci sono mock privi di `useCallback`, `authSession` o `vaultFeedback` e aspettative su testi di versioni precedenti.
- Backend isolato: **30 test superati e 1 saltato**. Il test che richiede PostgreSQL è rimasto escluso perché il database isolato sulla porta 55432 era indisponibile e Docker ha risposto con errore 500.
- TypeScript ed export web Expo riusciti. Export in `frontend/build/gaas-affidabilita-20261215`, con analitica disattivata. Bundle finale `entry-e4b0bbf402147b3ad71a967b9e1bd0c6.js`.
- Restano aperti il collaudo nell’app autenticata su Safari iPhone e la misura della latenza remota. I conteggi della tabella provengono da prove locali controllate.
- Algoritmo, soglie, schema, ricevute, dati reali e modifiche locali conservati. Nessun commit, push o deploy.

## Prossimo controllo

Ripetere il percorso su Safari iPhone con l’account dedicato, da una sequenza di swipe fino alla riapertura della Chat. Misurare separatamente il feedback locale e la conferma remota. La prova passa se ogni scelta ha una sola ricevuta, la coda conserva gli esiti incerti e la Chat resta utilizzabile con l’archivio chiuso.
