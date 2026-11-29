# GAAS — riscontro iPhone: card, azioni e tempo al Match

## Stato della consegna

Preview aggiornata: https://192.168.1.30:8443, stessa Wi-Fi del PC. Desktop: http://localhost:8081. HTML e JavaScript serviti confrontati byte per byte con i nuovi export; backend e proxy `/health/db` rispondono HTTP 200, `ok=true`. Il proxy riavviato genera un nuovo certificato locale temporaneo: Safari può riproporre l'avviso.

**220 test frontend, 60 backend isolati, TypeScript e due export superati.** Nessuna nuova decisione, chat o preferenza reale salvata dall'agente. Le letture diagnostiche live sono privilegiate e in transazione READ ONLY: non sono una prova di isolamento tra account o una rilettura dal client autenticato.

Il difetto delle card è visibile negli screenshot dell'utente. Dopo il ripristino dei servizi del 28 novembre è stato possibile collaudare anche la **pagina autenticata reale** nel browser: Scopri a 414×750 e 414×600, dettaglio in apertura e aperto, Per te, allegato esplicito della Chat e griglia dei gusti. Nessuna fixture usata per queste catture. **Safari fisico e nuova misura del tempo al Match restano aperti.** Il browser non sostituisce il dispositivo.

Il PC ha cambiato indirizzo Wi-Fi da .29 a .30 durante la pausa notturna; i servizi erano spenti e sono stati riavviati con gli export finali già testati. Non è stato ricompilato o modificato il codice di produzione per questo ripristino. Su Safari il nuovo indirizzo costituisce un'origine differente: la sessione e la coda locale del vecchio URL non sono state cancellate né trasferite; potrebbe essere necessario accedere nuovamente. Conservare i dati del vecchio indirizzo.

## Mappa operativa

| Riscontro | Causa o evidenza | Correzione implementata | Accettazione / limite |
|---|---|---|---|
| Scopri: azioni tagliano la card | Il componente riceve l'altezza dello stage, ma `posterWidthForHeight` restituiva sempre 416. Il poster verticale poteva superare lo spazio visibile sopra le azioni | Larghezza derivata dall'altezza effettivamente misurata; geometria comune a card, card successiva e card in uscita. Azioni e Chat restano nel flusso con spazio riservato | Poster intero nello stage ordinario. Su viewport estremamente basse o testo ingrandito resta un solo scorrimento verticale; contenuti raggiungibili, senza pannelli sovrapposti. Osservato nel browser reale a 414×750 e 414×600; Safari fisico aperto |
| Dettaglio aperto di scatto | L'animazione partiva al mount, senza attendere che il Modal fosse mostrato. Non si assume che questo spieghi da solo ogni scatto sul dispositivo | Partenza dopo `onShow`, preparazione geometria con limite 120 ms, un frame di separazione, apertura 420 ms; guardie contro risposte tardive e chiusura ripetuta conservate | Animazione percepibile all'apertura, chiusura raggiungibile, fallback senza origine e movimento ridotto. Lifecycle testato; fotogrammi intermedi e finali osservati nel browser reale, senza overlay residuo dopo chiusura. Safari fisico aperto |
| Salva nel Vault lento | La decorazione attendeva anche GET `/favorites`, cioè il caricamento del Vault, oltre alla scrittura | POST esistente restituisce `created` tramite `INSERT ... RETURNING`, dopo commit. Animazione solo per nuovo inserimento confermato; eliminata la lettura aggiuntiva. Viaggio da 440 a 280 ms | Una scrittura, nessuna lettura Vault richiesta dalla decorazione, nessuna celebrazione per duplicati o esito incerto. Test PostgreSQL isolato passato; latenza reale del click non ancora misurata |
| Già visto / giudizi lenti | Il completamento di «Già visto» attendeva in sequenza due riletture dopo una conferma già ricevuta | Feedback alla conferma; riletture in background, errori di rilettura separati dall'esito della scrittura; viaggio breve verso l'indicatore Guardati, neutro se manca un giudizio | Non si confonde Guardato con Salvato. Nessun nuovo bookmark automatico; giudizi positivi/negativi distinti. Nessun reinvio automatico |
| Molti swipe senza Match | Nel campione Film recente: una sola dimensione e stabilità 1; molte evidenze già confermate | La domanda esistente di readiness compare nel punto di ingresso Chat di Scopri, senza dover prima aprire Chat. Nessun cambio di soglia, ranking o evidenza | Dopo il minimo confermato, se manca un criterio, la domanda deve essere visibile. La sola visualizzazione non conta come risposta. Il tempo reale al Match resta da collaudare |
| Per te sfocato | Preferenza per artwork orizzontale con `cover` in un riquadro alto; la selezione della risoluzione considerava solo la larghezza del riquadro | Preferenza per il poster verticale. Dimensionamento della sorgente per il fattore reale di ingrandimento di `cover`; artwork orizzontale solo se manca il poster | Nessun ingrandimento inutile di un banner quando esiste il poster. Un originale di bassa qualità non può diventare nitido per codice. Poster verticale osservato nella pagina reale a 414×750; prova fisica ad alta densità ancora aperta |
| Chat agganciata automaticamente alla card | All'apertura il Feed selezionava automaticamente il titolo corrente | Focus iniziale indipendente a ogni apertura; «Aggiungi questa card» è un'azione esplicita. Il riferimento viene inviato solo con focus titolo | Aprire e scrivere senza allegato non invia l'ID della card; allegare e rimuovere restano espliciti. Allegato, chiusura e riapertura verificati nella pagina reale: nessun riferimento riattaccato automaticamente. Recupero delle operazioni precedenti conservato |
| Bolle del profilo poco utilizzabili | Disposizione assoluta, packing e animazioni delle bolle complicavano la lettura | Griglia in flusso di icone di genere e nomi. Toni lilla, ambra, blu, rosa e verde acqua circoscritti alle icone; lime riservato alle azioni. Etichette estese senza clamp e righe intere con testo grande | Stesse evidenze e spiegazioni al tocco; nessun nuovo punteggio, nessun dato modificato. Espansione 6 → 10 → 6 e spiegazione al tocco osservate nel profilo reale; cambio proprietario e testo grande testati in isolamento |
| Chat → nuova direzione troppo netto | Chiusura della Chat senza una transizione dedicata alla nuova card | Ingresso 360 ms con scala, spostamento e opacità, soltanto dopo conferma della revisione corrente. Valori animati separati dallo swipe; preload non bloccante | Nessun ingresso per risposta informativa, replay o revisione obsoleta. Cancellazione su cambio card/schermata/account, movimento ridotto rispettato. Da vedere su Safari |

## Diagnosi del tempo al Match

Snapshot coerente delle quattro ricerche aggiornate più recentemente, con transazione REPEATABLE READ / READ ONLY. Identità, ID contenuti e titoli non vengono scritti negli artefatti diagnostici.

La ricerca Film più recente del campione è ACTIVE e riferita alla revisione corrente:

- 81 decisioni compatibili, 56 interessi e 25 scarti; catalogo idoneo: 287 titoli.
- Tutte le 81 decisioni risultano ereditate dalla ricerca precedente e tutte hanno una ricevuta del proprietario. Zero ricevute create nella nuova sessione **non** significa zero salvataggi: il trasferimento delle evidenze conserva le ricevute originali.
- Dimensioni: solo `duration`. Stabilità memorizzata e ricalcolata: 1; ne servono 2. READY rimane correttamente falso con le regole attuali.
- Genere dominante fra gli interessi: circa 51,8%, sotto il 60% richiesto per inferire quella dimensione. Non è ragionevole attendere che molti altri interessi equilibrati producano per forza un genere dominante.
- Domanda già prodotta dal backend: **«Che genere ti va per questa ricerca?»**. Il frontend la mostrava soltanto dentro la Chat.
- Le altre tre ricerche del campione sono SUPERSEDED: non sono state usate come sessioni correnti e non sono state riattivate.

Questo identifica un blocco verificabile sul server, ma non associa con certezza la sessione del campione alla sessione Safari: non è stato letto lo storage del telefono né estratta una credenziale. La coda locale dell'iPhone resta non ispezionata; nessuna coda o ricevuta è stata cancellata o reinviata.

Campioni dai log del processo backend, non un benchmark della nuova UI o una correlazione certa con il singolo telefono:

| Richiesta | Campioni | Mediana | Intervallo |
|---|---:|---:|---:|
| POST `/swipes` | 98 | 1.530,3 ms | 1.217,1–4.105,8 ms |
| POST `/discovery/chat` | 2 | 8.224,05 ms | 5.546,2–10.901,9 ms |

Nel campione swipe, la mediana della sola readiness è 0,8 ms, ranking 8,2 ms; molte attese sono DB/rete. Le fasi possono sovrapporsi e le mediane non vanno sommate. La configurazione caricata usa già pool di sessione, dimensione 2, overflow 0 e TLS verificato: nessun cambio opportunistico di endpoint, connessione o credenziale.

**Decisione di prodotto per questo intervento:** portare all'utente la domanda che manca, anziché abbassare il 60%, dichiarare un Match sulla coda locale o inventare una seconda dimensione. Una risposta esplicita può rimuovere il blocco delle dimensioni; la stabilità deve comunque essere sostenuta da aggiornamenti reali. La lettura diagnostica non incrementa stabilità e non genera READY.

Il problema «Match in un tempo utile» **non viene dichiarato chiuso**. Occorre misurare sul telefono il percorso domanda → risposta → evidenze confermate → READY → presentazione. La precedente analisi con 10 casi sintetici rimane valida: gusti equilibrati possono restare senza dimensioni inferite anche dopo molti interessi. Non è stata introdotta una nuova regola non validata.

## Prove e conservazione

- Frontend: 220 test passati, nessuno saltato. Inclusi geometria di Scopri, poster verticale in Per te, focus esplicito, ritorno solo su cambio confermato, domanda visibile senza invio, profilo espandibile, cambio proprietario, testo grande e lifecycle del dettaglio.
- Backend: 60 test passati nel database locale usa e getta. Salvataggio nuovo/reiterato produce una sola riga e `created=true/false`; regressioni di sessioni, ricevute, profilo, onboarding e gusti diversi.
- TypeScript: passato. `git diff --check` sui file interessati: nessun errore.
- Build servite: `iphone-feedback-phone-r2-20261127` e `iphone-feedback-web-r3-20261127`. Marker runtime `iphone-feedback-20261127-r2`; destinazione API verificata nel bundle (proxy relativo sul telefono, backend locale sul desktop), corrispondenza HTML e JS verificata via HTTP, certificato e hostname controllati su HTTPS.
- Bundle JS gzip: telefono 742.380 byte, **59 byte in più** del precedente export r4; desktop 742.393 byte, 55 in più. Nessuna nuova dipendenza.
- Backend e preview riavviati localmente; parametri runtime identici ai precedenti, creazione tabelle disabilitata e TLS preservato. Nessuna configurazione `.env` modificata.
- Timeline Match identica alla precedente: il confronto del file cinematico differisce soltanto per il viaggio delle azioni 440 → 280 ms. Ranking, soglie, regole di READY e animazione del reveal non modificati.
- Nessuna nuova decisione, chat AI, preferenza, account o bookmark reale creato dall'agente. Nessuna migrazione, ingestion, cancellazione, commit, push o deploy. Tutte le modifiche preesistenti conservate.

Gli screenshot originali dell'utente sono evidenze **prima**: `C:/Users/aless/OneDrive/Desktop/WhatsApp Image 2026-11-27 at 23.40.41.jpeg` e variante `(1).jpeg`. Le catture sotto sono invece un «dopo» del contenitore autenticato nel browser, non Safari fisico e non un renderer isolato. I titoli mostrati differiscono dagli screenshot originali: non è un confronto a parità di contenuto.

## File di questo intervento

Produzione:

- `frontend/services/discovery-layout.ts` — geometria condivisa e dimensionamento immagini.
- `frontend/components/DiscoverCard.tsx` — usa la geometria dello stage.
- `frontend/components/ForYouPage.tsx` — sorgente verticale e risoluzione per il ritaglio.
- `frontend/components/ContentDetails.tsx` — apertura legata alla visibilità del Modal.
- `frontend/components/TasteIdentity.tsx` — griglia leggibile delle evidenze di gusto.
- `frontend/components/DiscoveryChat.tsx` e `frontend/services/chat-presentation.ts` — allegato esplicito.
- `frontend/app/tabs/feed.tsx` — domanda contestuale, azioni confermate e transizione di direzione.
- `frontend/components/CinematicMotion.tsx` e `frontend/services/cinematic-motion.ts` — viaggi più brevi, indicatore neutro per Guardato senza giudizio.
- `backend/app/api/routes/favorites.py` — risultato dell'inserimento nel POST esistente, senza query aggiuntiva.

Test aggiornati: `iphone-feedback.test.cjs`, `detail-lifecycle.test.cjs`, `targeted-motion.test.cjs`, `taste-motion-lifecycle.test.cjs`, `profile-rendering.test.cjs`, `visual-layout.test.cjs`, `backend/tests/test_core_experience.py`. I test dei vecchi movimenti delle bolle sono sostituiti da test del nuovo controllo, senza rimuovere i test di provenienza delle evidenze.

Artefatti senza credenziali in `../gaas-iphone-feedback-20261127/`: copie sorgenti prima, `readiness-live.json`, `server-samples.json`, `frontend-tests-final.log`, `backend-tests.log`, log build e `verification.json` con hash dei sorgenti/bundle.

## Avanzamento verificabile e unico prossimo controllo

`[██████░░] 6/8 verifiche di questo intervento` — TypeScript, test frontend, test backend isolati, export telefono, export desktop, corrispondenza servita/health completati. Restano: **resa Safari fisico** e **tempo reale al Match**. Questa barra non è una percentuale complessiva della beta.

Unico prossimo controllo: nella stessa prova Safari, ricaricare la nuova build e seguire una ricerca lasciata aperta, annotando comparsa della domanda, risposta effettiva e tempo fino a READY. Nella medesima visita si controllano card intera, dettaglio, allegato facoltativo e ritorno animato dalla Chat. Non va iniziata una nuova sequenza lunga di swipe per nascondere una condizione ancora mancante. Nessuna garanzia temporale viene dedotta dai soli test isolati.

Chiusura del rapporto: 28 novembre 2026. Il controllo finale include il test che il dettaglio attenda `onShow` e non ripeta l’apertura. Nessun nuovo cambiamento di produzione dopo gli export finali.


## Catture del contenitore autenticato — 28 novembre

- Scopri 414×750: titolo, metadati, dettaglio, azioni, domanda e navigazione insieme visibili.
- Scopri 414×600: fondo del controllo dettaglio a 373,59 px; inizio azione Interesse a 400 px, **26,41 px di separazione**. Non è stato aggiunto un pannello trasparente per nascondere la sovrapposizione.
- Dettaglio: catturato un fotogramma durante la trasformazione e uno completamente aperto; chiusura torna alla card senza overlay residuo.
- Per te: poster verticale reale; nel campione immagine 500×750 su browser DPR 1, quindi nessuna certificazione della nitidezza su iPhone DPR maggiore.
- Chat: allegato assente all'apertura, aggiunto solo al tocco e nuovamente assente dopo chiusura/riapertura. Nessun messaggio inviato. La cattura conserva soltanto intestazione e controllo allegato, senza storico della conversazione.
- Profilo: icone in flusso, sei gusti iniziali e dieci dopo espansione; il tocco mostra la provenienza reale del gusto. La cattura esclude nome/avatar dell'account.
- Rimane visibile l'avviso di salvataggi da verificare del browser. I log mostrano due letture di ricevuta con 404: **non dimostrano un mancato commit**, non sono state reinviate richieste o svuotate code. Questo stato non è attribuito alla coda Safari, che non è stata ispezionata.
- Durante il collaudo, nei log sono presenti un rinnovo Auth e richieste GET di profilo, sessione, bootstrap, Per te e ricevute. Nessun POST di decisione, chat o preferenze. I normali GET Feed/bootstrap possono eseguire il bookkeeping di consegna già previsto dall'app: non si certifica che ogni accesso UI sia privo di qualsiasi scrittura interna.
- Viewport ripristinato al termine. La scheda reale resta aperta su Scopri.

![Scopri autenticato, viewport 414×750](../images/iphone-feedback-20261128/scopri-414x750.jpg)

![Scopri autenticato, viewport 414×600](../images/iphone-feedback-20261128/scopri-414x600.jpg)

![Dettaglio durante l'apertura](../images/iphone-feedback-20261128/dettaglio-414x750.jpg)

![Dettaglio completamente aperto](../images/iphone-feedback-20261128/dettaglio-aperto-414x750.jpg)

![Per te con poster verticale](../images/iphone-feedback-20261128/per-te-414x750.jpg)

![Gusti del profilo, senza dati identificativi](../images/iphone-feedback-20261128/profilo-gusti-414x750.jpg)

![Chat con allegato facoltativo, senza storico](../images/iphone-feedback-20261128/chat-senza-allegato-414x750.jpg)
