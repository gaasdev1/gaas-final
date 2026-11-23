> Copia per il repository: dati personali, identificativi e percorsi della macchina rimossi. I risultati restano riferiti alla data del rapporto.

# GAAS — correzione di Scopri e Profilo reali

19 novembre 2026. Correzioni attive nella preview locale. Verifica eseguita **nelle pagine autenticate reali**, con i dati dell'account già aperto. Verificato il desktop con lo stato reale osservato; telefono, zoom e alcune varianti restano da completare manualmente. Le precedenti tavole isolate non costituiscono prova di questo contenitore.

## Esito e mappa

| Area | Esito | Evidenza / limite |
|---|---|---|
| Scopri desktop | Verificato nel client autenticato | Card, comandi, chat e barra osservati insieme. Contenitore centrato 600 px; parte inferiore della card raggiungibile |
| Profilo desktop | Verificato nel client autenticato | Corpo centrato 620 px, distanza fra sezioni 24 px, modifiche vicine ai titoli, liste espanse e editor aperto/chiuso senza salvataggio |
| Coda corrente | Diagnosticata, preservata | 0 queued, 0 sending, 1 uncertain, 0 rejected. Nessun reinvio. 0 decisioni riconciliate in questo intervento |
| Segnalazione iniziale di 16 pendenti | Non riprodotta nello stato attivo | La coda osservabile dell'account attivo contiene una sola voce. Mancano i 16 identificativi originali: non vengono attribuiti esiti alle altre 15 |
| READY | Verificato nella ricerca iniziale; poi ricerca cambiata | Revisione 32: 44 decisioni confermate e 3 proposte valide. Stato attuale osservato: ricerca 34 ACTIVE, UI “Esplora” |
| Contrasto | Verificato su immagini diverse | Titolo e metadati chiari nell'app reale; due verifiche aggiuntive isolate con locandina chiara e scura |
| Telefono / zoom reale | Non verificabile con il controllo usato | I comandi del browser non hanno ridimensionato la scheda autenticata: la misura DOM è rimasta 870×667. Nessuna cattura viene spacciata per prova mobile |

**Beta: ■■■■■■□□□□□□ — 6/12 aree tecniche della matrice precedente, barra invariata.** Questa verifica aggiunge evidenze UI desktop; non certifica il lancio o l'esperienza iPhone.

## Causa della parte inferiore non leggibile

Nel client iniziale il fondo della card arrivava a circa **539,6 px**, mentre il suo contenitore di scorrimento terminava a **439,2 px** e le azioni iniziavano a **447,2 px**. La card usava un'altezza minima calcolata dalla finestra, senza misurare lo spazio rimasto dopo avvisi, stato e comandi. Il taglio del contenuto e la posizione dei comandi producevano l'effetto di una card coperta.

Scopri ora ha zone distinte: header/avvisi con spazio proprio, unica area scorrevole per card o risultato, comandi/chat nel flusso e barra inferiore del navigatore. La card riceve l'altezza effettiva dell'area tramite onLayout. Nei contenitori bassi usa metadati compatti e trama nel dettaglio; con testo grande resta possibile scorrere senza comprimere i caratteri. minHeight:0 permette ai contenitori flex di ridursi correttamente. Nessun pannello flottante aggiunto e nessun grande padding di compensazione.

Dopo la correzione, nello stesso desktop: fondo card **428 px**, azioni da **447,2 px**, barra da **595,2 px**. Il dettaglio termina a **420 px**, interamente prima delle azioni. La schermata attuale con un'altra card conferma la stessa separazione.

Il colore rilevato del titolo prima della correzione era già chiaro, RGB 245/247/250: non è stato dimostrato uno stile nero applicato al testo. Sono stati corretti taglio, disposizione e fondo di contrasto. L'area dei testi ha ora un fondo scuro semitrasparente sufficiente anche su locandine luminose; il gradiente resta presente.

## Profilo

- Larghezza massima **620 px**, centrata, applicata al solo Profilo. Le altre pagine mantengono il proprio limite.
- Sezioni a distanza regolare di 24 px, elementi interni più ravvicinati, matite accanto ai titoli.
- “Mostra tutti” è un controllo secondario compatto con area touch adeguata; verificate le liste reali di 8 graditi e 6 evitati.
- Conflitto vicino ai gusti, unica azione “Risolvi”. Nessuna preferenza risolta o salvata automaticamente.
- Esclusioni con titolo, modifica, breve significato e generi; tolto il conteggio ridondante. Rimane la distinzione dalle preferenze da evitare.
- Guardati: testo informativo, **“1 apprezzato · 0 non apprezzati · 1 senza giudizio”**, senza pulsanti fittizi. Riga dei giudizi vicina al riepilogo.
- La fascia piattaforme vuota non occupa una superficie inutile.
- A fondo pagina l'ultimo contenuto termina a **567,2 px**, con barra che inizia a **595,2 px**. Padding finale ordinario di 28 px, nessuna riserva enorme.

L'editor è stato aperto e chiuso, senza premere chip o “Salva preferenze”. Versione, consenso, intestazione di controllo concorrenza e invalidazioni esistenti sono conservati. Nell'editor persistono etichette localizzate duplicate derivanti da generi storici diversi: non sono stati modificati ID o dati per eliminarle graficamente.

## Diagnosi della coda

La voce residua era già incerta, con messaggio di invio interrotto. Il formato precedente non registrava la data originale: **l'anzianità esatta non è ricostruibile** e non viene inventata. Le nuove intenzioni registreranno una data locale; quelle esistenti non vengono retrodatate.

Le letture autenticate di `/swipes/requests/{request_id}` hanno restituito **404**, ripetuto a distanza. Il backend era raggiungibile; letture del profilo e della sessione rispondevano 200. Non è stato osservato un errore Auth corrente. Nessuna richiesta decisionale risulta “sending” nella coda attiva.

Un controllo SQL esplicitamente READ ONLY, limitato al proprietario della sessione osservata, ha trovato **0 ricevute e 0 decisioni di sessione associate a quell'ID**. Questo descrive lo stato osservato: non viene usato per dichiarare certamente fallito un invio o per autorizzare un reinvio automatico.

La voce mantiene ID, payload e sessione originale. **Riconciliate in questo passaggio: 0. Ancora pendenti: 1 uncertain.** Nessun reset dello storage o rimozione manuale di richieste. I test verificano il mantenimento dei payload preesistenti.

La riconciliazione controlla ora le ricevute per tutte le fasi, comprese copie queued/rejected eventualmente già confermate su un altro client, prima dell'avvio del mittente al ripristino. Le letture concorrenti condividono il controllo. Solo una ricevuta coerente rimuove una voce dalla coda dei pendenti. 404, Auth non valida o conferma incoerente lasciano il record disponibile, senza invii.

L'avviso ordinario è compatto. Per il caso incerto espone “1 scelta da verificare”, “Verifica salvataggi” e “Dettagli”. Il dettaglio mantiene stato, esito HTTP, data disponibile e operazioni esistenti. La ripetizione richiede un'azione esplicita; **non è stata premuta**. Il riepilogo non afferma che la scelta sia salvata. Non vengono dichiarati collaudati retry reali o idempotenza sul database.

## Stato della selezione e cambiamento durante la prova

La prima lettura autenticata e il controllo SQL erano coerenti: sessione READY, revisione **32/32**, **44** decisioni confermate, **3** proposte disponibili. La scelta pendente non era necessaria per dimostrare quelle 44 conferme. È stata rimossa la disabilitazione indiscriminata della sola consultazione del risultato dovuta ai pendenti; la conferma di una scelta conserva i suoi blocchi esistenti.

Il client verifica ora revisione pertinente, stato READY/CHOSEN, readiness non negativa e presenza di proposte utilizzabili. Una ricevuta con revisione diversa non sostituisce lo stato corrente. Un risultato senza candidati validi non viene presentato come pronto.

**Nel corso della prova il server è passato dalla revisione 32 alla 34.** I log contengono due `PUT /discovery/intent` della build v2 e recuperi/avvii di sessione del flusso esistente. Erano presenti più schede/client, anche con categorie URL differenti. L'attribuzione dei due aggiornamenti a un gesto specifico non è dimostrata: non vengono attribuiti automaticamente all'utente né presentati come sole letture. Il bootstrap del client esistente può allineare una categoria URL diversa tramite aggiornamento dell'intento; questo comportamento non è stato modificato in questo intervento.

La verifica finale mostra la ricerca **34 ACTIVE** con “Esplora”, mentre la voce incerta appartiene alla sessione precedente. Il vecchio READY non è stato forzato sulla nuova ricerca. Un secondo controllo SQL READ ONLY conferma che le **44 decisioni originali sono ancora presenti**; la vecchia sessione è SUPERSEDED, non cancellata. Nessun ripristino o compensazione dei dati eseguito.

Nei log delle build di questa verifica risultano **0 POST /swipes** e **0 aggiornamenti di preferenze**. Non sono stati premuti Like, scarto, salva, retry, scelta o reset. La consultazione dell'app esegue comunque le normali operazioni già previste dal client e dal backend, inclusi recupero di sessione e metadati di consegna Feed: non viene descritta tutta la navigazione come una transazione SQL di sola lettura.

## Screenshot consegnati

**Schermate autenticate reali, desktop.** Il nome è oscurato soltanto nelle immagini; nessun dato del profilo è stato cambiato per ottenere gli screenshot.

*Screenshot locale storico non incluso in questo archivio.*

Scopri, stato corrente (riferimento locale) · Profilo (riferimento locale) · Profilo: ultimo contenuto e giudizi (riferimento locale) · Liste estese (riferimento locale).

Contrasto chiaro (riferimento locale) e contrasto scuro (riferimento locale) sono prove aggiuntive **isolate**, con poster reali e il componente aggiornato. Non sostituiscono la prova del contenitore autenticato soprastante.

## File e verifiche

Base: `<WORKSPACE>`; ramo `codex/supabase-backend`. AGENTS.md applicabili non trovati. Tutti i **124 sorgenti censiti** sono presenti; nessun sorgente backend modificato. Modifiche pregresse preservate, senza reset o cambio ramo.

- `frontend/app/tabs/feed.tsx`: frame 600 px, zone di layout, misura della card, avviso e validazione del risultato.
- `frontend/app/tabs/profile.tsx`: corpo 620 px, densità, conflitto, riepiloghi e controlli secondari.
- `frontend/components/MobileUI.tsx`: contenitori flex riducibili, larghezza opzionale, sezioni e azioni compatte.
- `frontend/components/DiscoverCard.tsx`: altezza misurata, modalità compatta e contrasto.
- `frontend/components/DecisionQueueNotice.tsx`: riepilogo onesto e dettaglio con letture autenticate.
- `frontend/services/decision-queue.ts`: controlli delle ricevute osservabili, tutte le fasi, letture condivise e data delle sole nuove intenzioni.
- `frontend/services/guided-state.ts`: esclusione delle ricevute di un'altra revisione e validità della disponibilità del risultato.
- `frontend/tests/decision-queue.test.cjs`, `guided-state.test.cjs`: regressioni aggiunte.
- Nuovo `frontend/tests/card-contrast-render.cjs`: solo test isolati con poster già disponibili, nessuna rete applicativa o decisione.

**59 test frontend passati**, TypeScript passato, export web passato, `git diff --check` senza errori. I sei nuovi casi coprono ricevute per tutte le fasi, 404 senza replay, copie già confermate prima del mittente, errori Auth/conferme incoerenti, letture simultanee, revisione obsoleta e disponibilità reale dei candidati. Restano distinte le verifiche simulate dalle letture reali descritte sopra.

Log nella cartella GAAS: `gaas-live-fix-tests-20261119.log`, `gaas-live-fix-typecheck-20261119.log`, `gaas-live-fix-build-20261119.log`. Artefatti aggregati senza ID personali nella cartella `gaas-live-fix-20261119`.

## Limiti e unica prova manuale raggruppata

Il viewport reale rilevato è **870×667 CSS px**, visualViewport.scale 1 e devicePixelRatio 1,25. Le API di ridimensionamento e il comando zoom non hanno cambiato le misure della scheda autenticata; le catture inizialmente nominate “telefono” sono state riclassificate come desktop. Nessuna prova iPhone viene dichiarata da quei file.

Restano da osservare nell'app reale: larghezza telefono, altezza ridotta e testo ingrandito. L'avviso è stato verificato con la voce incerta corrente; il caso reale di coda lunga e quello senza avviso non sono stati forzati modificando lo storage. I test isolati includono code lunghe, ma non certificano tutti i relativi layout reali. Non è stato forzato un titolo lungo o un altro catalogo nell'account.

**Unica prova manuale richiesta:** restringere manualmente il browser attuale alla larghezza di un telefono e ingrandire il testo; verificare Scopri e Profilo, scorrere fino ai dettagli/ultimo contenuto e aprire/chiudere l'editor senza salvare. Su iPhone, quando è disponibile la preview sicura, ripetere lo stesso controllo con safe area e viewport dinamico. Nessuno swipe o retry necessario. Eventuali immagini devono oscurare il nome.

La decisione incerta resta da valutare separatamente nella sua sessione originale, conservando ID e payload; non è stata convertita in una nuova decisione. Non vengono dichiarati risolti isolamento tra account, scadenza del token o il caso storico LONG_VIEW + Like/doppio aggiornamento del gusto. Nessuna migrazione, ingestion, chiamata AI, push o deploy.
