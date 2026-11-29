# GAAS — correzione F1, F2 e F3

27 novembre 2026. Base: `codex/gaas-motion-consolidation-2026-11-26`, commit `e1687f6cf6cdc0ff27923bbce17da766f9e40b20`. Le modifiche locali preesistenti sono conservate. Nessun commit, push, deploy, migrazione condivisa o scrittura applicativa reale di prova.

## Mappa dello sprint

`[███] 3/3` difetti con riproduzione precedente e regressioni corrette superate. Questa barra misura i tre difetti dello sprint, non la percentuale di completamento della beta. La beta mantiene aperti il collaudo fisico iPhone e l'isolamento con due account reali; non è disponibile una base per una percentuale complessiva.

| Bug | Causa e percorso | Correzione | Prima → dopo |
|---|---|---|---|
| F1 | Readiness contava `languages` esplicito e `language` inferito come assi distinti. | Mappa canonica condivisa anche per durata, anno e disponibilità; versione di readiness distinta dal ranking. | La fixture precedente aveva due dimensioni e READY; ora una sola dimensione, READY falso. |
| F2 | Il serializzatore filtrava le proposte ma conservava il READY salvato. | Rivalidazione di supporto, eleggibilità e revisione per READY; risposta distingue stato persistito, stato effettivo, presentabilità e istante di verifica. Client blocca celebrazione e risultati obsoleti. La scelta ricontrolla sotto lock. | Prima una sola proposta residua conservava READY; ora ACTIVE, non presentabile, con avviso breve. Due proposte ancora supportate restano valide. |
| F3 | Ricerca candidati Chat ignorava ricevute di consumo neutro e usava una finestra di scarto diversa dal Feed. | Predicato SQL condiviso per candidati Chat e route Feed attiva, associato al proprietario. | Prima il guardato neutro poteva essere proposto; ora escluso. Lookup informativo sullo stesso titolo ancora possibile. |

## File interessati da questo intervento

- `backend/app/discovery/adaptive.py`: identità degli assi, firma/versione readiness, rilettura senza incrementare stabilità. Formula di ranking e soglie invariate.
- `backend/app/discovery/guided.py`: rivalidazione READY, preservazione CHOSEN, riuso del calcolo nella risposta alla decisione, revisione verificata prima della scelta. Aggregazione dei pesi appresi nella lettura dei segnali, senza query parallele sulla stessa sessione.
- `backend/app/discovery/eligibility.py` (nuovo): esclusioni condivise dei candidati.
- `backend/app/discovery/feed_page.py` e `search.py`: utilizzo del predicato condiviso nei percorsi attivi. Il lookup informativo resta separato.
- `frontend/services/guided-state.ts`, `guided.ts`, `frontend/app/tabs/feed.tsx`: merge ordinato anche per istante di rivalidazione, protezione da ricevute tardive, chiusura di risultati divenuti obsoleti e avviso contestuale.
- `backend/tests/test_algorithm_audit.py`: tre caratterizzazioni del difetto trasformate in regressioni del comportamento corretto.
- `backend/tests/test_algorithm_fixes.py`, `backend/tests/fixtures/algorithm_rank_golden.json`: compatibilità e invarianti; 19 casi conservano punteggi, contributi e ordinamento prima e dopo diversificazione.
- `frontend/tests/guided-state.test.cjs`, `premium-match.test.cjs`, `guided-revalidation.test.cjs`: contratto validato e protezione dalle risposte tardive.

Questi file contenevano in parte lavoro precedente: l'elenco non attribuisce a questo sprint l'intero diff rispetto a HEAD.

## Compatibilità e concorrenza

READY precedente: ricalcolo delle condizioni correnti, senza fidarsi del doppio conteggio. La firma della vecchia policy è riconosciuta soltanto se corrisponde agli stessi parametri numerici; la stabilità confermata è riusabile solo con evidenze e top compatibili. Una firma sconosciuta non fornisce stabilità. ACTIVE non viene promosso da un GET: gli assi esposti sono canonici e il normale prossimo aggiornamento ricalcola la readiness.

Le GET non riscrivono stato o metadati, non aumentano stabilità e non aggiungono ricevute. Un READY obsoleto resta conservato nel database ma viene esposto come ACTIVE o SUPERSEDED e non presentabile, con invito a continuare o aggiornare la ricerca. Il numero di proposte è confrontato con il minimo effettivo, senza imporre tre risultati. CHOSEN storico resta consultabile e la stessa scelta è recuperabile anche dopo cambi di eleggibilità o consumo, senza un nuovo Match.

Un rifiuto definitivo `result_obsolete` o `stale_feed` provoca nel client una sola rilettura autenticata; non reinvia la scelta. Un errore di rete resta invece un esito incerto. La scelta blocca il proprietario, la sessione e la revisione corrente; una richiesta riferita alla ricerca precedente viene respinta. Il client confronta revisione, aggiornamento della riga e istante di validazione: una ricevuta vecchia non ripristina un READY invalidato. La rivalidazione è puntuale alla richiesta, non una sottoscrizione live alle modifiche del catalogo.

Consumo neutro, giudizi positivi/negativi ed esclusioni sono scoped all'utente. Lo scarto della ricerca corrente non scade dopo 24 ore; una nuova ricerca ne rilascia lo scope secondo il contratto esistente. I salvati non guardati possono ancora comparire nelle proposte finali. Nessuna esclusione indiscriminata del mazzo è stata aggiunta al ranking finale.

## Verifiche isolate

- Regressione backend finale: **218 test, tutti passati**, PostgreSQL locale `127.0.0.1:55432`, fixture protette da controllo host/porta/database. Nessun reset dello schema Supabase.
- Frontend: **203 test passati**. Dopo gli ultimi allineamenti del merge e della gestione dei rifiuti della scelta, ripetuti tutti i **203 test frontend**, TypeScript e **3 nuovi test del vero hook guided** con trasporto controllato: passati. I tre nuovi casi verificano rifiuto obsoleto con sola rilettura, errore di rete senza reinvio e risposta tardiva dopo cambio ricerca.
- Compatibilità coperta: vecchia policy e vecchio READY con lingua duplicata; GET identiche senza scritture/stabilità aggiunta; perdita di eleggibilità/supporto; due proposte valide; CHOSEN storico; guardato neutro e giudizi; lookup informativo; due proprietari sintetici; retry, ricevute e risposte tardive.
- Riproduzioni prima della correzione: `../gaas-algorithm-fixes-20261127/before-proofs.json`. Log e campioni nella stessa cartella. I primi tentativi di benchmark sono falliti perché Docker era fermo o in avvio; non sono conteggiati come misure.

## Prestazioni delle route attive

HTTP/ASGI sul database locale isolato, autenticazione sostituita nei soli test, 920 titoli sintetici; cinque campioni per versione dopo riscaldamento, coppie alternate. Il confronto sostituisce solo il precedente serializzatore `public`, mantenendo route e fixture uguali: non è il confronto di due intere build precedenti e non misura Safari, Internet o Supabase remoto.

| Route con sessione READY | Mediana prima | Mediana dopo | Statement SQL prima → dopo |
|---|---:|---:|---:|
| GET `/sessions/:id` | 44,63 ms | 222,49 ms | 5 → 5 |
| GET `/discovery/bootstrap` | 44,74 ms | 186,36 ms | 4 → 6 |
| GET `/swipes/requests/:id` | 32,72 ms | 147,86 ms | 7 → 7 |

Costo aggiuntivo esplicito: circa 115–178 ms di mediana su questa fixture, perché ora si verifica il supporto corrente. Nessuna pretesa di miglioramento della latenza delle GET. La rivalidazione completa riguarda i READY; ACTIVE evita questo ricalcolo. Nella POST decisione confermata è stato osservato **un solo** calcolo di ranking/readiness, riusato per serializzare la risposta. Nessuna cache tra utenti/richieste o TTL che mantenga un READY invalido. Campioni completi: `route-performance.json`.

## Verifiche reali e limiti

Backend locale riavviato sul codice corrente: `/health/db` restituisce `ok=true`. Configurazione effettiva: creazione tabelle disabilitata; TLS DB obbligatorio, certificato e hostname verificati. Soglie caricate: 8 decisioni, 2 interessi, 2 dimensioni, 2 aggiornamenti stabili, coerenza 0,6; non modificate.

Nessuna nuova decisione, Chat AI, consumo, preferenza o scelta è stata scritta sui dati reali per queste prove. L'health non certifica Auth o isolamento tra utenti. Nessun nuovo collaudo autenticato osservato nel browser o su iPhone: la prova del comportamento visivo resta distinta dalle regressioni isolate e dalla verifica dei byte serviti.

## Questioni lasciate aperte

Restano invariati definizione di decisione informativa, convergenza per gusti vari, valore di vincoli molto ampi, diversificazione, pesi dei tag e minimo swipe. Correggere il doppio conteggio può ritardare un READY prima falsamente supportato: non è stato compensato abbassando soglie. Il problema separato LONG_VIEW + Like/doppio aggiornamento del gusto non è dichiarato risolto da questo intervento.

Prossimo intervento minimo: una prova controllata su Safari iPhone della build finale, senza nuove decisioni, per verificare recupero sessione, avviso di risultato non più valido ed assenza di celebrazioni/overlay residui. Accettazione: lo stato presentato coincide con la risposta autenticata e una risposta tardiva non riapre un risultato obsoleto.

## Export finale e preview realmente servita

Entrambi gli export completati dopo l'ultima modifica funzionale al client:

- Desktop: `frontend/build/algorithm-fixes-web-r2-20261127`, servito su `http://localhost:8081`, target API verificato nel bundle: `http://localhost:8000`.
- Telefono: `frontend/build/algorithm-fixes-phone-r3-20261127`, servito su `https://192.168.1.29:8443`, target API verificato nel bundle: `/api`. L'indirizzo LAN è cambiato rispetto alle vecchie sessioni.

Il primo export mobile r2 aveva riusato il target API desktop dalla cache Metro: è stato fermato e sostituito da r3 generato con cache pulita. Nessuna modifica al codice o alla configurazione persistente è servita per questa correzione di build.

HTML e JavaScript serviti coincidono byte per byte con i rispettivi file dell'export, con HTTP 200; il marker di build è `algorithm-fixes-final-20261127`. Hash dei bundle diversi come atteso per i due target API. Verifica registrata in `../gaas-algorithm-fixes-20261127/served-verification.json`. Il certificato locale della preview è stato verificato esplicitamente con hostname attivo nel controllo CLI; rimane autofirmato e l'eventuale avviso Safari deve essere gestito sul dispositivo. Questo controllo non è un collaudo iPhone.

Manifest dei sorgenti verificati: `../gaas-algorithm-fixes-20261127/source-manifest.json`. Nessuna modifica backend successiva ai 218 test. Le ultime modifiche frontend sono coperte dai 203 test ripetuti più i 3 nuovi test del hook e dal successivo controllo TypeScript. Le build antecedenti r2 desktop/r3 telefono non costituiscono la prova della preview attuale.
