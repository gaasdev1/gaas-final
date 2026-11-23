> Copia per il repository: dati personali, identificativi e percorsi della macchina rimossi. I risultati restano riferiti alla data del rapporto.

Il percorso swipe → Match → scelta è riuscito? **Sì, dall’interfaccia autenticata, usando i pulsanti decisionali.** Ricerca reale, proposta motivata, scelta e rilettura dopo ricarica osservate il 23 novembre 2026. Il gesto fisico su iPhone non è certificato da questa prova.

Le azioni sono state conservate correttamente? **Sì per le azioni controllate:** 8 decisioni distinte, 8 ricevute associate allo stesso proprietario/sessione, una riga corrente per coppia utente/contenuto; inoltre recuperata la precedente richiesta incerta con ID e payload originali. Scelta persistente e nessun salvataggio automatico nel Vault. Nessuna cancellazione storica.

Quanto ha aspettato realmente l’utente? **21–35 ms per il feedback locale; 2,08–7,40 s per le conferme decisionali osservate; circa 5–5,94 s per le risposte Chat; 2,73 s per confermare la scelta.** Il ritorno completo alla scelta è stato 3,01 s nel campione caldo dopo correzione e 17,43 s dopo riavvio: ingresso ancora troppo variabile, target 2 s non dimostrato. Le misure di navigazione includono l’overhead dell’automazione.

# GAAS — ripresa tecnica, 23 novembre 2026

## Base e conservazione

Repository `<WORKSPACE>`, ramo `codex/supabase-backend`, commit `fa88825556204d1ccd9b1da912a8759431ce354a`. Nessun AGENTS.md applicabile trovato nelle directory verificate. Letti mandato, ultimo rapporto Scopri/piattaforme, rapporto operativo beta e mappa dati. Le prove del 20 restano distinte da queste prove del 23.

Stato iniziale salvato in `gaas-technical-20261123/git-before.txt`; conservate le modifiche preesistenti, comprese quelle accumulate dopo le originarie 12. Nessun cambio ramo/reset. Copie dei sorgenti interessati prima dell’intervento nella cartella di verifica. Dieci bytecode generati dai controlli, inizialmente puliti, riportati ai loro byte HEAD; bytecode e sorgenti già modificati all’ingresso lasciati intatti. Nessuna credenziale riportata qui. Gli artefatti privati di identificazione non costituiscono una consegna pubblica.

## Mappa verificata e progresso

| Area | Fatto e come | Ancora aperto |
|---|---|---|
| Accesso | Recuperata la sessione reale del conto dedicato ai test; richieste autenticate riuscite | Non ripetuto un login da credenziali nuove |
| Vecchia coda | Confermata l’intenzione originale nella precedente ricerca, senza sostituirne ID o payload | Causa di trasporto originaria non ricostruibile con certezza |
| Scopri | Card reali; 8 avanzamenti locali senza aspettare il commit | Trascinamento/touch fisico e sincronizzazione in background su iPhone |
| Decisioni | 8 ricevute coerenti con utente, contenuto, sessione e valore; nessun duplicato della coppia corrente | Prove isolate di retry conservate; non equivalgono a tutte le condizioni di rete reali |
| Soglia | READY reale con policy invariata, criteri e stabilità sufficienti | Ulteriori ricerche reali con segnali ambigui o divergenti |
| Ranking/Match | Intero catalogo compatibile; prima proposta e due alternative; contributi verificati | Nessuna probabilità di gradimento certificata |
| Scelta | Confermata nell’app e recuperata più volte dopo ricarica | Isolamento tra due account reali |
| Chat/profilo | Nuova direzione e nuove card; informazioni sul titolo e fuori dal mazzo senza riordinare; gusti permanenti non modificati oggi | Chiarimento discriminante e consenso permanente verificati in isolamento, non nuovamente nel conto reale |
| Prestazioni | Ridotte letture decisionali e recupero sessione; benchmark HTTP autenticato | Ingresso variabile e connessione occupata durante il modello |

**Percorso osservato: ■■■■■■■ — 7/7 passaggi:** sessione recuperata → card → decisione → ricevuta → proposta → scelta → ricarica. È una misura di questo percorso, non una percentuale dell’app al lancio. **Distribuzione beta ancora non certificata:** TLS DB, due account reali e iPhone restano gate aperti.

## Vecchia decisione incerta

All’inizio: 0 queued, 0 sending, 1 uncertain, 0 rejected. Verificati proprietario, ambiente e ricerca precedente SUPERSEDED. Oltre al 404 della ricevuta: nessuna ricevuta originale, nessun effetto di sessione per quella richiesta, nessuna decisione corrente sul contenuto, versione zero, contenuto non consumato e ancora compatibile con i vincoli originali.

Il contratto backend accetta conferme tardive di ricerche SUPERSEDED; serializza le modifiche dello stesso account e registra effetto e ricevuta nella stessa transazione. Il recupero esistente mantiene immutati ID e payload. Eseguita una sola azione esplicita “Riprova il salvataggio”: ricevuta presente, un effetto associato, versione uno. La vecchia ricerca resta SUPERSEDED; la nuova ricerca non eredita quella conferma. Coda vuota osservata, senza reset dello storage.

Non è stata dimostrata la causa originaria dell’interruzione. Il recupero funzionante non prova che ogni vecchio errore fosse di rete.

## Sessione reale, revisione 35

Criteri richiesti: commedia entro 110 minuti, qualsiasi lingua e piattaforma, solo intento temporaneo. Il modello ha applicato un nuovo intento e mostrato nuove card, senza chiedere un ulteriore permesso di ricerca. Sono rimasti 261 candidati nello snapshot da esplorare; il ranking finale ha considerato 294 Film compatibili del catalogo prima delle esclusioni per consumo/scarti.

| Ordine | Film | Azione | Evidenze confermate / stato |
|---|---|---|---|
| 1 | Le avventure di Taddeo l’esploratore | Interesse, indicato espressamente dall’utente | 1 / ACTIVE |
| 2 | Accidenti, che ospitalità! | Non adesso | 2 / ACTIVE |
| 3 | I rubacchiotti | Non adesso | 3 / ACTIVE |
| 4 | Il colpo della metropolitana | Non adesso | 4 / ACTIVE |
| 5 | Ladri di saponette | Interesse | 5 / ACTIVE |
| 6 | Mike sulla luna | Non adesso | 6 / ACTIVE |
| 7 | Il ritorno dei tre moschettieri | Interesse | 7 / ACTIVE |
| 8 | Nicotina | Non adesso | 8 / READY |

Dopo un rifiuto del controllo automatico su uno scarto, nessuna scrittura alternativa è stata eseguita: l’utente ha indicato interesse per Taddeo e poi rinnovato l’indicazione “fai tutto tu” per le valutazioni. Le successive scelte sono valutazioni dell’operatore per questa prova, non preferenze permanenti attribuite all’utente. I dettagli di alcuni titoli sono stati consultati per valutarne tono e trama; non sono stati selezionati contenuti leggendo in anticipo la soglia per forzarla.

Policy `adaptive-v1` invariata: minimo 8 evidenze distinte, almeno 2 interessi, almeno 2 dimensioni e stabilità richiesta 2. Al termine: 3 interessi, 5 scarti, dimensioni durata/generi/anno, stabilità 8. Prima dell’ottava conferma READY era falso. I test mantengono falsi i casi di soli scarti, segnali divergenti e ripetizioni della stessa decisione. Non è stata abbassata alcuna soglia. Non si è verificato uno stallo nella prova reale; restringimento con conservazione delle evidenze compatibili verificato nei test isolati.

Prima proposta: **Le avventure di Taddeo l’esploratore**. Alternative: **Taddeo l’esploratore e il segreto di re Mida**, mai indicato come interesse in questa ricerca, e **Il ritorno dei tre moschettieri**. Quindi il risultato non è una mera lista dei tre Like.

Motivazioni visibili e pannello “Perché questa proposta?” osservati. Per la prima proposta, la ricomputazione in sola lettura produce punteggio 50,8825, uguale alla somma dei contributi: parole chiave 33,352; generi 7,8933; mood euristico 6; interesse diretto 1,5; durata 1,284; lingua 0,392; anno 0,2973; popolarità catalogo 0,1639. È un punteggio di ordinamento, non una percentuale. Vincoli di genere/durata applicati prima del ranking; consumo e scarti esclusi. Non ci sono state deroghe obbligatorie silenziose.

“Scelgo questo titolo” ha ottenuto HTTP 200, quindi “Scelta confermata”. Dopo ricarica lo stesso risultato CHOSEN è stato riletto dall’app autenticata e verificato in sola lettura sul DB. Il titolo non è stato trasformato automaticamente in salvato o guardato. Otto ricevute/evidenze e otto righe correnti verificate per il corretto proprietario; nessun nuovo giudizio o consumo necessario.

## Chat nello stesso percorso

Tre messaggi reali, quattro richieste al modello: ricerca iniziale, informazione su Taddeo (91 minuti, trama coerente), ricerca di Interstellar 2014 fuori dal mazzo (169 minuti, tramite lookup e seconda risposta). Revisione Feed 35 e scelta conservate per entrambe le domande informative. Nessun riordino applicato, nessuna nuova conferma di ricerca richiesta. Le preferenze permanenti non risultano modificate nella giornata DB del collaudo; esclusione Horror conservata.

Chiarimenti necessari, conflitti, consenso permanente, risposta tardiva, concorrenza Chat e conservazione di criteri/storico coperti dai test locali. Non presentati come ulteriori prove reali. Nessun nuovo acquisto, aumento di budget o ingestion.

## Tempi e diagnosi

| Misura | Campione / risultato | Limite |
|---|---|---|
| Click decisionale → feedback/card seguente | 8 eventi, 21–35 ms, mediana 30,5 ms | Pulsanti web, non touch iPhone |
| Decisione → conferma HTTP | 9 richieste, inclusa la vecchia recuperata: 2,079–7,396 s, mediana 3,920 s | Prima/dopo modifica e connessioni diverse: non confronto A/B |
| Chat → risposta HTTP utile | 3 messaggi: 4,986–5,942 s | Un messaggio usa due richieste modello |
| Chat iniziale → nuove card | Circa 7,85 s dal primo invio alla prima card; risposta circa 5,91 s più Feed e rendering | Lettura dai tempi/eventi frontend; nessun tempo dell’operatore incluso |
| Condizioni sufficienti → risultato | Ottava ricevuta contiene READY; pulsante proposte osservato dopo la conferma | Latenza esatta fino al frame del pulsante non strumentata; non inventata |
| Scelta → conferma HTTP | 1 richiesta, 2,725 s | Conferma UI osservata successivamente |
| Ritorno completo → scelta | Prima correzione 9,140 s; dopo riavvio 17,432 s; successivo caldo 3,010 s | Campioni singoli, overhead automazione, niente promessa di miglioramento causale |
| Prima card calda utilizzabile entro 2 s | **Non dimostrato end-to-end** | `first_card_ms` misura dopo il montaggio, non dopo l’ingresso; non usato come prova del target |

Benchmark indipendente con 20 letture autenticate per endpoint, web production locale e backend collegato al DB previsto, concorrenza 1, nessuna AI/decisione aggiuntiva:

| HTTP reale | p50 | p95 |
|---|---:|---:|
| /profile | 378 ms | 410 ms |
| /profile/taste | 392 ms | 497 ms |
| /discovery/bootstrap | 687 ms | 855 ms |
| /discovery/feed | 415 ms | 660 ms |

Il Feed raggiunge il target p95 800 ms **in questa condizione**, non all’avvio né sotto carico. `/profile` del benchmark non include il bootstrap opzionale usato dall’ingresso reale: i risultati non sono intercambiabili. L’etichetta build nei vecchi logger è statica; i campioni qui sono del 23 e il bundle proviene dall’export di questo passaggio.

Nel primo messaggio reale: circa 640 ms Auth, 669 ms nuova connessione (inclusa nell’acquisizione, non da sommare due volte), 2654 ms SQL, 1664 ms modello e 49 ms commit; totale backend 5893 ms. In una ricarica fredda successiva Auth della sola richiesta sessione ha impiegato 5087 ms. Latenza esterna e molti round trip sono dominanti e variabili; non attribuiti al rendering. Nel campione caldo dopo correzione: profilo con bootstrap 1672 ms, recupero sessione 723 ms. I tempi SQL non sono stati presentati come tempi HTTP.

`image_ms` può essere emesso nuovamente ai rerender: gli eventi successivi includono attese estranee al download. Questi valori non certificano la velocità immagini. Rimane necessaria una strumentazione specifica ingresso/frame/immagine per separare completamente quei costi.

Prima delle chiamate AI live è stata eseguita una simulazione isolata con modello sospeso e pool di capacità uno: il percorso Chat mantiene occupata la connessione fino al commit, bloccando un concorrente. Nessuna chiamata AI o DB reale nella simulazione. È prova del meccanismo di contesa a saturazione, **non** una misura del rallentamento reale con un solo messaggio e il pool corrente. Il blocco transazionale distribuito che impedisce Chat concorrenti dipende oggi da quella connessione: non rimosso per liberarla, non sostituito con un solo lock in memoria. Separarlo richiede una garanzia equivalente verificata; problema ancora aperto. Nessun aumento di pool o timeout.

## Correzioni e verifiche

- `backend/app/discovery/decisions.py`: lettura congiunta di decisione corrente, quota, presenza nel Vault e uso dell’ID richiesta. Stesso lock proprietario, stessi controlli/versioni e transazione ricevuta/effetto; tre round trip eliminati.
- `backend/app/discovery/guided.py`: recupero di una sessione già esistente e appartenente alla revisione corrente tramite lettura. Creazione rimasta serializzata; nessun cambio di stato solo per ricaricare. Nel caso CHOSEN osservato 9 → 7 query.
- `backend/tests/test_guided.py`: regressioni per batching/replay e recupero senza write lock, con rifiuto revisione obsoleta.
- `frontend/components/MatchSelection.tsx`: alternative a larghezza del contenitore, una per riga. Prima due colonne calcolate sulla finestra comprimevano i titoli nel corpo stretto; ora leggibili nel contenitore autenticato desktop e a 390×844. Nessun restyling generale.
- `.venv-audit/pyvenv.cfg`: aggiornato il riferimento al runtime Python installato dopo aggiornamento dell’app; pacchetti esistenti conservati, nessun segreto coinvolto.

Confronto isolato sintetico su PostgreSQL locale, non Supabase: 30 ms di latenza aggiunta per query, tre campioni per variante. Prima 19 query e 642–687 ms; dopo 16 query e 541–552 ms. Dimostra il risparmio dei tre round trip, non una riduzione percentuale delle attese live.

140 test backend dell’intera suite passati dopo il primo intervento; dopo il recupero sessione, 33 test mirati passati e poi **69 regressioni finali** su guided/global Chat/core/adaptive passate, senza salti. Fixture DB confinata a `127.0.0.1:55432/gaas_sprint2`; reset di schema solo lì. Inclusi perdita risposta, replay concorrenti, isolamento sintetico, giudizi sostituiti, consumo distinto, conservazione evidenze, ranking fuori dal mazzo e risposta modello obsoleta. **70 test frontend finali**, TypeScript e export web production passati. `/health/db`: `ok=true`. Log conservati nella cartella di verifica.

Screenshot reali finali: [scelta dopo ricarica](../images/scelta-finale.jpg), [alternative desktop](../images/alternative-finali.jpg), [alternative a larghezza telefono](../images/alternative-telefono.jpg). Larghezza telefono nel browser non equivale a collaudo fisico.

## Restano aperti

Percorso reale ottenuto, velocità d’ingresso ancora insufficiente/variabile. Connessione trattenuta durante AI e concorrenza distribuita da separare insieme, senza sacrificare proprietà o versioni. Nessun nuovo bypass Auth o cache di autorizzazione introdotto per nascondere l’attesa.

Gate di distribuzione: verifica certificato TLS DB ancora disabilitata nella configurazione effettiva; nessuna modifica effettuata a questa impostazione. Isolamento fra due account reali non provato: il secondo account non è disponibile, i test sintetici non lo sostituiscono. Collaudo fisico iPhone ancora da eseguire, in un’unica sessione breve: gesti, tastiera/bozza, passaggio in background e riconciliazione di una sola intenzione controllata. Nessun nuovo accesso LAN o certificato attivato durante questo passaggio.

Nessuna nuova migrazione condivisa, modifica policy, cancellazione, ingestion, push o deploy. L’app locale resta aperta sulla scelta confermata. Il limite di questo passaggio riguarda prestazioni e distribuzione; non manca più la prova reale di arrivo alla scelta.
