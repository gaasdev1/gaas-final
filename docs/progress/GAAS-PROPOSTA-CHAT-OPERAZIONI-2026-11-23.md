> Copia per il repository: dati personali, identificativi e percorsi della macchina rimossi. I risultati restano riferiti alla data del rapporto.

# Proposta concreta — operazioni Chat recuperabili

23 novembre 2026. Preparata e testata, non applicata al database condiviso.

File: `backend/supabase/migrations/20261123120000_chat_operations.sql`.

Aggiunge soltanto `public.discovery_chat_operations`, senza riscrivere tabelle o dati esistenti. Chiave per proprietario + ID richiesta; hash del payload, versione iniziale, stato, scadenza e risposta confermata. Un indice univoco parziale ammette una sola operazione RUNNING/UNCERTAIN per proprietario. Nessuna credenziale memorizzata. La risposta contiene il normale stato/conversazione già redatto dall’app, senza token.

RLS sulla sola tabella nuova: utenti autenticati leggono soltanto le proprie operazioni; nessuna scrittura diretta dal client. Il backend applica sempre il proprietario verificato dalla sessione. Transazione DDL unica, lock_timeout 5 secondi, nessuna cancellazione o aggiornamento del catalogo, delle scelte o delle ricevute decisionali.

Orchestrazione preparata: claim breve e persistente; preparazione dello stato; rilascio della transazione prima di ogni attesa modello; applicazione con blocco dell’operazione, controllo della scadenza e CAS della versione di ricerca. Risposta e aggiornamento della ricerca vengono confermati nella stessa transazione. Una risposta persa può essere riletta senza una nuova chiamata AI. Lo stesso ID con un payload differente viene rifiutato.

La scadenza (90 secondi) **non** abilita un replay o subentro automatico. Crash, timeout e cancellazione restano quarantinati. Un recupero esplicito può chiudere l’attesa scaduta, senza rilanciare il vecchio ID; risposte tardive non possono applicarsi dopo chiusura/scadenza. Il client deve conservare ID e payload prima dell’invio e offrire verifica esplicita. Non si promette di conoscere l’eventuale addebito del provider dopo una perdita di connessione: la chiusura non significa che il modello non abbia lavorato.

Verifica isolata: 7 test passati su PostgreSQL Docker locale (127.0.0.1:55432), modelli sempre simulati. Pool limitato a una sola connessione: durante il modello sospeso Feed e lettura Profilo passano, mentre una seconda Chat viene rifiutata prima del modello. Provati replay di risposta confermata, risposta persa, cancellazione, timeout, crash simulato, recupero esplicito, risposta obsoleta, proprietà e riuso scorretto dell’ID.

Attivazione applicativa separata tramite `DISCOVERY_CHAT_OPERATIONS_ENABLED=true`, attualmente disabilitata. La migrazione da sola non avvia chiamate AI.

Ripristino conservativo: disattivare la nuova orchestrazione e riavviare il backend, conservando integralmente tabella e ricevute. Prima di tornare al percorso precedente occorre che non vi siano operazioni RUNNING/UNCERTAIN: evitare due protocolli attivi per lo stesso proprietario. In caso contrario lasciare la Chat temporaneamente indisponibile e completare il recupero; non eliminare righe per sbloccarla. Nessun DROP o rollback distruttivo automatico previsto.
