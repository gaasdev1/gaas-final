# GAAS — diagnosi dell'esperienza iPhone, 28 novembre 2026

Solo analisi richiesta dall'utente: nessuna modifica funzionale, nuova decisione, messaggio Chat, reset, migrazione o riavvio. Letture di codice, log e database in transazione READ ONLY. Base locale: 188 voci Git prima del presente rapporto; lavoro precedente preservato.

## Riscontri collegati al telefono

Le ricevute sono state correlate agli operation ID dei POST della build `readiness-phone-r2-20261128`, senza stampare identità o titoli personali. Un solo proprietario nel campione correlato. Sessioni distinte: TV 13 ricevute/13 evidenze, READY osservato; Film 34/34, mai READY; Film 5 ricevute recenti/7 evidenze totali, mai READY; ricerca Film più lunga con 26 ricevute recenti e oltre 180 evidenze totali, mai READY. I conteggi possono cambiare mentre l'utente continua le prove: sono snapshot, non un contatore generale dell'account.

Artefatti aggregati: `../gaas-readiness-20261128/iphone-followup-diagnosis.json` e `iphone-followup-correlation.json`. Nel primo file il campione Film lungo aveva 183 evidenze; nella correlazione successiva 184. Non vengono sommati come se fossero una sola nuova ricerca.

## 1. Chat: rifiuto di una richiesta e blocco del recupero

Evidenza: un POST Chat del telefono restituisce HTTP 409 in circa 911 ms. Il suo operation ID corrisponde a una voce del ledger già `FAILED`, con versione precedente a quella corrente. Non è una nuova risposta Gemini ancora in elaborazione. Il ledger recente non mostra un'operazione attiva da attendere per quel tentativo.

`backend/app/discovery/chat_operations.py::claim` rifiuta il riuso di un'operazione terminale: `chat_operation_closed`, oppure `chat_request_reused` se il payload differisce. Il log HTTP non contiene il codice di dettaglio: non è possibile scegliere fra questi due codici dal solo 409.

`frontend/services/discovery.ts::sendChatEnvelope` tratta anche il ritorno negativo definitivo come `uncertain`, conservando `pendingChat`; `retryChat` riusa lo stesso ID, che il backend correttamente non esegue di nuovo. `DiscoveryChat.tsx` disabilita invio e tastiera quando esiste `pendingChat`. La funzione `checkChat` sa già liberare il blocco locale dopo una lettura autenticata che restituisce FAILED, conservando il testo; nel campione del telefono non risultano GET di verifica delle operazioni Chat.

Questa catena di codice e log spiega un blocco persistente dopo il primo errore. Lo stato locale Safari non è stato letto direttamente: rimane da osservare il pannello Chat per confermare quale messaggio/azione l'utente veda. Non è dimostrato un guasto generale del servizio AI.

Decisione operativa proposta, non applicata: distinguere rifiuto terminale da esito incerto, riconciliare tramite lettura autenticata, conservare testo e storico e riabilitare un nuovo messaggio dopo esito terminale. Nessun reinvio automatico, nuovo ID soltanto per un nuovo invio esplicito. Accettazione: dopo FAILED l'utente può recuperare il testo e inviare un nuovo messaggio; timeout e RUNNING continuano a impedire duplicazioni.

## 2. Perché Serie TV arriva al Match e Film no

La TV osservata ha 13 evidenze, 10 interessi, stabilità sufficiente e supporto delle tre proposte rispettivamente P/N = 7/1, 5/1, 5/0. Tutte superano la formula corrente: almeno due titoli esterni positivi, margine >=2, quota positiva >=75%. READY compare anche nelle ricevute originali, non soltanto in un ricalcolo successivo.

La ricerca Film da 34 evidenze ha 7 interessi; i minimi numerici sono superati. Supporto P/N delle prime tre: 1/2, 0/1, 0/1. Nella diagnosi degli archi positivi, la maggior parte fallisce il tema condiviso; altri falliscono il contesto lingua/durata/periodo. Non si tratta principalmente di metadati completamente assenti o del backend che impiega minuti a calcolare: gli swipe recenti sul telefono rispondono tipicamente in 1,2–1,8 secondi e la readiness impiega pochi millisecondi.

Nella ricerca Film più lunga, con oltre 180 evidenze e oltre 100 interessi, il primo candidato è sostenuto (snapshot 10 positivi/3 contrari); le alternative no (10/7 e 13/7). **Il gate introdotto in candidate-support-v1 richiede supporto di tutte e tre e blocca anche un leader valido.** Questo è un limite concreto della policy corrente; non è corretto liquidarlo chiedendo altri Like generici.

La successiva ricerca Film da 7 evidenze è un altro caso: manca ancora il minimo di 8, ma manca anche supporto esterno. Catalogo idoneo di 17 titoli e un genere esplicito: gli archi falliscono tema e contesto. La sessione appena resettata ha zero evidenze; non eredita automaticamente tutti gli swipe delle ricerche precedenti. Una direzione nuova e un refinement compatibile hanno regole diverse.

Decisione da valutare prima di cambiare regole: distinguere sufficienza della proposta principale e disponibilità di alternative altrettanto supportate, senza promuovere candidati insufficienti né ridurre arbitrariamente il 75%. Confronto separato con controlli negativi, qualità e copertura; nessuna modifica della policy in questa analisi. La Chat bloccata impedisce anche di raccogliere il chiarimento che potrebbe aiutare la ricerca corrente.

## 3. Il Match deve essere un titolo già piaciuto?

Il comportamento attuale lo consente e lo favorisce, ma non lo impone. `adaptive.rank` considera il catalogo idoneo, aggiunge un contributo diretto di 1,5 al titolo interessato e contributi per affinità con gli interessi. `guided.ranked_candidates` esclude scarti correnti e contenuti consumati, non esclude gli interessi. Like significa interesse a guardare, distinto da giudizio dopo visione.

Nella TV osservata tutte e tre le proposte finali avevano ricevuto un interesse nella stessa sessione: il riscontro dell'utente è confermato. La candidata richiede sostegno da altri titoli e non ammette il solo auto-supporto, ma il titolo vincente può essere uno dei Like. Il catalogo completo può produrre anche un titolo non ancora valutato: non esiste l'obbligo che sia già piaciuto.

Decisione di prodotto ancora da esplicitare: il Match sceglie fra opzioni già considerate oppure deve privilegiare una scoperta nuova? Sono due obiettivi diversi; non cambiare il ranking implicitamente per rispondere a una domanda sull'animazione.

## 4. Per te e aggiornamento delle preferenze

`backend/app/discovery/curation.py::for_you` ricalcola usando preferenze dichiarate, esclusioni, giudizi dopo visione e interessi della ricerca corrente nella categoria richiesta. La miscela mira a 10 slot personalizzati e 5 popolari, senza duplicati, con fallback se i candidati mancano; rotazione deterministica in finestre di 6 ore. Non significa che i gusti restino congelati per 6 ore.

`frontend/app/tabs/search.tsx` rilegge su ingresso/focus, aggiornamento manuale e intervallo di sei ore; `staleTime=0`. Il listener in `app/_layout.tsx` invalida Per te dopo mutazioni ma usa `refetchType:'none'`: non forza una nuova richiesta mentre la schermata è già aperta. Quindi l'aggiornamento avviene alla rilettura e può non essere immediatamente visibile. Se l'ordine dei candidati resta uguale, cambiare una preferenza non garantisce una lista completamente diversa.

Un Like di interesse non modifica automaticamente i gusti permanenti. I giudizi post-visione hanno un ruolo diverso. Inoltre Per te usa interessi della sessione corrente: cambiare ricerca può cambiare quel contributo. Nessuna scrittura eseguita per verificarlo in questo passaggio.

## 5. Pulsanti, salvataggio, giudizi e scritte persistenti

Gli screenshot corrispondono al dettaglio nel Vault: `favorites.tsx` avvolge il dettaglio embedded in `VaultSheet`. Il titolo è presente sia nell'intestazione sia nell'hero embedded: da qui la ripetizione visibile di «Spettro».

| Percorso | Implementazione attuale | Conseguenza |
|---|---|---|
| Tocco pulsanti condivisi | MotionPressable scala i figli a 0,94 in 110 ms; sfondo esterno fermo | Riscontro piccolo e molto rapido, non una conferma leggibile dell'azione |
| Salva/giudizio da Scopri | Volo poster a destinazione, `cinematic.travel=280` ms; dipende da geometrie valide e movimento ridotto | Può risultare uno scatto dopo l'attesa HTTP o mancare se la destinazione non è misurabile |
| Salva da Per te | Handler aggiorna stato/testo e rilegge i salvati; nessun richiamo al volo del poster | Esperienza diversa dal salvataggio in Scopri |
| Guardato/giudizio dentro Vault | HTTP, messaggio, refetch; nessun richiamo a `collect` | L'animazione di raccolta qui è assente, non semplicemente troppo breve |
| Giudizio selezionato nel Vault | Entrambi i pulsanti hanno lo stesso stile; stato corrente scritto separatamente | Scelta poco riconoscibile sul controllo premuto |

In `favorites.tsx`, `notice` non ha timer e non viene azzerata al cambio del dettaglio selezionato. Messaggi come «Segnato come guardato. Puoi aggiungere un giudizio» restano quindi sotto ai controlli anche passando a un'altra scheda. Anche Per te conserva la notice finché non cambia lo stato relativo. La scadenza di tre secondi del Feed non si applica al Vault.

«Apprezzato» ha due ruoli da separare: etichetta del pulsante e stato persistente del giudizio. Quest'ultimo deve restare consultabile; il messaggio transitorio di avvenuto salvataggio deve avere un ciclo di vita diverso. Rimuovere tutte le scritte indistintamente perderebbe informazione utile.

Decisione operativa proposta: un contratto coerente per premuto, invio, confermato e selezionato, applicato ai percorsi reali; motion di salvataggio più leggibile e coerente fra contesti, con fallback accessibile. Conferme temporanee locali alla scheda e giudizio corrente persistente distinto. Nessun intervento applicato.

## 6. Match troppo veloce: cosa è noto e cosa manca

Il codice servito r2 prevede 3000 ms di riproduzione e 1400 ms di sosta finale. Non basta leggere queste costanti per certificare ciò che è apparso su Safari.

Due problemi ricostruibili dal codice:

- La rotazione usa `1-(1-p)^5`: pur avendo circa 667 ms a disposizione, compie il 90% del giro nei primi circa 246 ms. Allungare la durata totale non distribuisce uniformemente il movimento principale.
- Alla conclusione `setPlaying(false)` rimuove il Modal con `animationType='none'`: il passaggio al risultato sottostante non ha una transizione d'uscita. La sosta non elimina lo stacco netto.

Altri percorsi da distinguere: movimento ridotto, skip o azione sul risultato che chiama `settle`, perdita di focus e presentazione già consumata nel ledger. Non è stato verificato quale sia intervenuto nella prova iPhone. Le fotografie statiche non misurano tempi o frame; mancano una registrazione o misure client della singola presentazione reale. Non si attribuisce il problema a Safari senza questa prova.

Decisione operativa proposta: verificare sul telefono inizio/fine fasi, poi distribuire il tempo sulle trasformazioni visibili e definire una conclusione continua e leggibile. Conservare READY confermato, presentazione singola, skip, scelta esplicita e movimento ridotto. Nessuna modifica ora.

## Mappa e ordine proposto

`[█████░] 5/6 aree diagnosticate tramite codice/dati; durata effettiva del reveal Safari ancora da osservare.` Questo indicatore riguarda la diagnosi, non l'avanzamento complessivo della beta.

1. Chat: priorità immediata, recupero di un'operazione terminale senza reinvio.
2. Match Film: valutare il veto delle alternative su un leader sostenuto e la domanda utile, sullo stesso ranking.
3. Feedback e testi: uniformare i percorsi realmente diversi e separare stato persistente da conferma temporanea.
4. Motion: misurare e poi correggere distribuzione temporale e uscita del reveal, oltre alla durata del volo Vault.

Nessuna correzione applicata: questo passaggio resta di sola diagnosi, come richiesto.
