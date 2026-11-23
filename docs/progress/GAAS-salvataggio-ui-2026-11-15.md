> Copia per il repository: dati personali, identificativi e percorsi della macchina rimossi. I risultati restano riferiti alla data del rapporto.

# GAAS — conferma del salvataggio prima dell'avanzamento

Data: 15 novembre 2026. Base: `gaas-recovered`, ramo `codex/supabase-backend`, commit base `fa88825556204d1ccd9b1da912a8759431ce354a`.

## Modifica applicata

L'interfaccia mantiene la card corrente durante la catena di salvataggio e la rimuove dalle decisioni disponibili soltanto dopo una risposta che conferma esplicitamente `interaction_saved === true`.

File applicativi:

- `frontend/app/tabs/feed.tsx`: stato di salvataggio visibile, card fissata anche durante aggiornamenti del Feed, blocco sincrono delle azioni concorrenti e protezione di 500 ms dal secondo tap quando il primo salvataggio risponde immediatamente. L'avanzamento e gli effetti UI successivi vengono applicati solo nel contesto ancora attivo.
- `frontend/services/decision-save.ts`: verifica della conferma di persistenza e classificazione prudente degli errori.

File di test, con dati sintetici confinati a questa directory:

- `frontend/tests/decision-save.test.cjs`: quattro test automatizzati, eseguiti con Node e il compilatore TypeScript già installato, senza rete o DB.
- `frontend/tests/decision-save-server.cjs`: server isolato di fixture HTTP, senza connessioni a Supabase o al backend reale. Serve card esplicitamente etichettate TEST ONLY e risposte controllabili.

Non sono stati modificati backend, client Axios, ranking, schema, semantica di Like/LONG_VIEW, manifest o lockfile. Nessun `AGENTS.md` applicabile trovato negli antenati controllati o nel codice del progetto.

Le 12 modifiche preesistenti sono preservate. Il confronto degli hash rileva, fra i file già tracciati, soltanto l'ulteriore modifica di `frontend/app/tabs/feed.tsx`; tutti gli altri file tracciati restano byte-identici allo stato iniziale di questo passaggio.

## Comportamento

1. Il click acquisisce subito un blocco tramite ref, prima di qualsiasi await o aggiornamento React. Il secondo click non può avviare una richiesta parallela. Una breve finestra dal primo tap assorbe anche il secondo click se il backend risponde prima che arrivi.
2. La card resta visibile e compare `Salvataggio in corso…`. Scarta, Super, Like e le azioni interattive della card non possono inviare altre operazioni durante questa attesa.
3. La catena LONG_VIEW → swipe resta quella esistente. Il client effettivo è Axios, senza intercettori di risposta che trasformino gli errori in valori: errori HTTP e di rete rigettano la Promise. In aggiunta, un payload risolto ma privo di `interaction_saved: true` non viene accettato come successo.
4. Solo dopo la conferma viene aggiunta la decisione allo stato locale e mostrata la card successiva. Le letture successive di Feed/Vault/Top 3 non possono trasformare un salvataggio già confermato in un messaggio di mancata scrittura.
5. Un rifiuto HTTP 4xx, senza una precedente possibile scrittura LONG_VIEW, mantiene la card e mostra un messaggio con lo stato HTTP; per 401 invita ad accedere di nuovo. Nessun reinvio automatico della decisione.
6. Timeout, perdita di connessione, HTTP 408/5xx, successo malformato o errore dopo un possibile LONG_VIEW vengono presentati come **esito incerto**. La UI dice che la scelta potrebbe essere salvata e invita a ricaricare e verificare prima di riprovare; quella card resta bloccata nel contesto corrente per evitare un nuovo invio immediato.
7. Cambio categoria, reset del contesto e perdita di focus invalidano l'applicazione della risposta alla UI. La richiesta già avviata può completare il proprio comportamento esistente, ma non avanza una card nel nuovo contesto. Tornando alla vecchia card senza rilettura, questa non viene riabilitata per un altro invio dopo una conferma tardiva.

Non esiste nel percorso attuale una lettura dedicata affidabile dell'esito dello swipe che permetta di riconciliare automaticamente un timeout. Non sono stati creati endpoint, polling o sistemi di retry. Le normali letture/cache già previste restano separate dall'invio della decisione.

## Verifiche automatizzate

Comandi dalla directory `gaas-recovered/frontend`:

```text
npm run typecheck
node --test tests/decision-save.test.cjs
```

Risultati sulla versione finale: TypeScript superato; **4 test su 4 superati**.

I test controllano:

- conferma esplicita richiesta, con rifiuto di payload vuoti, false/stringhe, `{ok:true}`, Error e valori di errore risolti;
- messaggi per rifiuti HTTP 400/401;
- classificazione incerta di timeout, disconnessione, 408, 500 e risposta non confermata;
- errore successivo a una possibile scrittura LONG_VIEW trattato come incerto anche se lo swipe riceve un 4xx.

`git diff --check` sul Feed modificato è superato.

## Verifiche UI con risposte simulate

È stato usato il componente Feed reale compilato da Expo, in un processo separato sulla porta 8082. La variabile di avvio del solo processo puntava al server di test sulla porta 18000. Le richieste sono state osservate nel browser e confrontate con i contatori del server sintetico.

| Scenario | Risultato osservato |
|---|---|
| Successo ritardato | Durante la risposta sospesa: TEST movie A visibile, B assente, messaggio di salvataggio e azioni disabilitate. Dopo il rilascio: A assente, B visibile, messaggio rimosso, una sola richiesta swipe |
| Doppio click rapido con risposta sospesa | Una sola richiesta swipe pendente; tutte e tre le azioni decisionali disabilitate |
| Doppio click rapido con successo immediato | Una sola richiesta swipe, una sola transizione da A a B, nessuna ulteriore decisione |
| Rifiuto HTTP 400 | A ancora visibile, B assente; messaggio HTTP 400; azione disponibile per un eventuale intervento manuale, nessun avanzamento |
| Timeout reale del client verso fixture sospesa | Superato il timeout Axios di 15 secondi: A visibile, B assente, esito incerto e consiglio di verifica dopo ricarica; azioni bloccate, nessun reinvio avviato dall'app |
| Risposta tardiva dopo cambio categoria | Mentre il Film era pendente è stata selezionata Serie. Dopo la vecchia conferma: TEST tv A ancora visibile, tv B assente. Tornando al Film, la vecchia card richiede rilettura prima di un nuovo invio |
| Risposta tardiva dopo uscita | Navigazione alla tab Scopri mentre il Film era pendente; rilascio della conferma senza alterare la pagina attiva. Tornando a Scelte: nessun avanzamento tardivo, vecchia card bloccata con invito alla verifica |
| HTTP 200 con `{error: ...}` e nessuna conferma | A ancora visibile, B assente, esito incerto, Like disabilitato; nessun successo dedotto dalla sola Promise risolta |

Queste sono prove UI con **risposte simulate**, non nuove prove di scrittura sul database reale. I test unitari sono automatizzati; gli scenari nel browser sono stati eseguiti e osservati tramite gli strumenti UI.

### Riproduzione delle fixture

In un terminale dalla directory frontend:

```text
node tests/decision-save-server.cjs
```

In un secondo terminale PowerShell dalla stessa directory:

```powershell
$env:EXPO_PUBLIC_API_BASE_URL='http://localhost:18000'
npm run web -- --port 8082
```

Aprire solo `http://localhost:8082/tabs/feed` per queste prove. Il server rifiuta eventuali header di sessione reali; non inserire credenziali nel browser di test.

La fixture si prepara con `POST http://localhost:18000/__test/control`, corpo JSON `{ "reset": true, "mode": "hold" }`. Modalità disponibili: `hold`, `success`, `http_error`, `malformed`, `disconnect`. In modalità hold, `{ "release": true }` rilascia la risposta. `GET /__test/state` riporta il numero di richieste e lo stato soltanto sintetico. Un reset è rifiutato finché c'è una risposta sospesa da concludere.

## Stato finale e limiti

- Nessuna nuova scrittura applicativa reale, migrazione, modifica a policy, ingestion, chiamata LLM, push o deploy.
- Server e frontend sintetici spenti; schede di test chiuse.
- Frontend ordinario riavviato sulla porta 8081. Il bundle restituisce HTTP 200, contiene la nuova verifica del salvataggio e **non contiene riferimenti al server 18000 o alle card sintetiche**. La configurazione locale non è stata modificata.
- Non è stata ripetuta la prova con una decisione reale; non sono state provate build native o scadenza della sessione.
- Il blocco frontend e la protezione dal doppio tap non sono idempotenza del backend e non proteggono da tutte le scritture concorrenti provenienti da altri client.
- **LONG_VIEW + Like e il doppio aggiornamento del gusto restano esplicitamente aperti.** La catena e la sua semantica non sono cambiate. Il trattamento prudente dell'incertezza evita di presentare come certamente fallita una scelta che LONG_VIEW potrebbe già avere scritto; non elimina tali effetti duplicati.

## Un solo prossimo intervento minimo

Affrontare separatamente il mapping di LONG_VIEW in `backend/app/api/routes/interactions.py`, che oggi lo tratta come un Like esplicito. Criterio di accettazione del prossimo intervento: un singolo click Like non applica due aggiornamenti equivalenti del gusto; il comportamento del segnale implicito è definito e verificato con test isolati. Nessuna modifica a quel mapping è stata eseguita qui.
