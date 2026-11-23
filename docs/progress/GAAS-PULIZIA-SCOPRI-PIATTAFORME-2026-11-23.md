> Copia per il repository: dati personali, identificativi e percorsi della macchina rimossi. I risultati restano riferiti alla data del rapporto.

# GAAS — pulizia mirata di Scopri e piattaforme

Consegna: 23 novembre 2026. Implementazione, test e collaudo autenticato eseguiti il 20 novembre; il 23 sono stati ricontrollati i file e completata la documentazione. Gli screenshot e lo stato della coda qui riportati appartengono al collaudo del 20, non a una nuova lettura live del 23.

## Mappa del passaggio

| Area | Fatto e come | Limite residuo |
|---|---|---|
| Scopri | Quattro azioni a icona, nomi accessibili e touch target da 48 a 64 px; tooltip su hover/focus; navigazione ancora etichettata. Indicatore di attenzione sulla riga dei criteri, senza una fascia separata. | Hover implementato; osservati focus e tooltip da tastiera, non il movimento del mouse. |
| Sincronizzazione | Nessun conteggio o conferma ordinaria sulla home. Gli esiti incerti aprono il pannello con conteggi effettivi e recupero esistente. Informazioni tecniche espandibili. | La decisione incerta non è risolta. Nessun retry eseguito. |
| Ricerca e Chat | Rimossa l’etichetta isolata “Esplora”; accesso “Vedi le proposte” subordinato al controllo READY già esistente. Un solo invito alla Chat. | Match reale non pronto, verificata solo la presentazione isolata del pulsante. |
| Piattaforme | Un manifesto pubblico condiviso; otto provider principali verificati nei dati italiani, altri servizi accessibili nell’espansione. | Hulu non ha una riga locale o un ID selezionabile verificato. |
| Preferenze | Selezioni secondarie mantenute, rappresentabili e rimovibili volontariamente. Selettore condiviso fra editor, filtri e onboarding. | Salvataggi e onboarding collaudati in isolamento, senza modificare l’account reale. |
| App mobile | Verificati Scopri e Profilo a 320×568, 390×844 e 1280×800; editor lungo, avviso e bozza esistente. | Tastiera e testo ingrandito su iPhone fisico restano aperti. |

**Beta tecnica: ■■■■■■□□□□□□ — 6/12 aree della matrice precedente, invariata.** Non è una nuova percentuale di completamento dell’app né una certificazione del lancio.

## A. Cosa è stato rimosso, accorpato o spostato

- Tolte le etichette permanenti sotto croce, cuore, segnalibro e occhio. Conservati handler, disabilitazioni e blocchi del percorso decisionale; nessun nuovo invio o retry.
- Conservata la distinzione fra interesse, salvataggio e contenuto guardato nell’aiuto richiamabile e nei nomi accessibili. Focus visibile verificato sul cuore senza attivarlo.
- Tolti dalla home conteggi della coda, “Verifica salvataggi”, “Dettagli” della coda e conferme ordinarie. La coda continua a funzionare con il motore esistente.
- Esito incerto, rifiuto, errore o capacità locale esaurita rendono visibile l’indicatore. Quando il problema blocca le azioni, compare anche un messaggio contestuale. Il pannello conserva spiegazione, conteggi, lettura delle conferme e recupero esplicito; ID e diagnostica sono dietro “Informazioni tecniche”.
- Rimosso “Esplora” come etichetta di stato isolata. Non sono cambiate soglie, sessioni o validazione della ricerca pronta. Il pulsante usa ancora `resultAvailable` sulla ricerca/revisione pertinente.
- L’invito resta “Che cosa ti va stasera?”. La Chat viene montata quando aperta; la bozza resta nel proprietario del componente e nello storage esistente. Chiusura e riapertura hanno conservato la bozza osservata, senza inviarla.
- Canali, store e varianti commerciali sono stati spostati in “Altre opzioni”. Non sono stati eliminati provider, offerte o preferenze.

## B. Configurazione delle piattaforme

Fonte unica di presentazione: featured-platforms.json (riferimento locale), letta dal backend e importata dal frontend. Gli identificativi applicativi restano gli UUID reali delle righe `providers`: non vengono sostituiti con gli ID numerici esterni e non sono accorpati.

Verifica eseguita con transazioni **READ ONLY**, senza lettura di profili o dati personali. Conteggi del 20 novembre: offerte con territorio IT e data negli ultimi 14 giorni. La query del vocabolario verifica anche la fonte e scarta date future. I conteggi sono fotografie dei dati salvati, non disponibilità garantite in tempo reale.

| Servizio in evidenza | ID esterno presente nel catalogo | Offerte IT osservate | Modalità osservate |
|---|---:|---:|---|
| Netflix | 8 | 237 | abbonamento |
| Amazon Prime Video | 119 | 160 | abbonamento, gratis |
| Disney+ | 337 | 62 | abbonamento |
| Apple TV | 350 | 5 | abbonamento, gratis |
| Crunchyroll | 283 | 82 | abbonamento |
| HBO Max | 1899 | 18 | abbonamento |
| Paramount+ | 531 | 16 | abbonamento |
| NOW | 39 | 29 | abbonamento |
| Hulu | non verificato; nessuna riga locale | nessuna nei dati locali | non dedotta |

Questo è un elenco di prodotto, non una classifica dei servizi più usati. Crunchyroll non abilita Anime: restano Film e Serie TV.

Distinzioni conservate:

- Apple TV 350 è distinto da Apple TV Store 2 e Apple TV Amazon Channel 2243. La documentazione Apple distingue abbonamento, canali e acquisto/noleggio. [Fonte Apple](https://support.apple.com/guide/tvapp/subscribe-to-and-buy-content-atvb8e391f3b/1.0/web/1.0).
- Prime Video 119 è distinto dalla variante con pubblicità 2100, dagli store e dai canali. Un canale acquistato tramite Amazon non diventa incluso in Prime. [Fonte Prime Video](https://www.primevideo.com/help?csTools=982&nodeId=TLKV1OADtdHSPuczvv).
- Gli alias “Max” e “HBO Max” aiutano il riconoscimento del nome; non uniscono automaticamente righe provider differenti. L’identità principale verificata resta 1899. [Fonte sul cambio di nome](https://press.wbd.com/ca/media-release/hbo-max/warner-bros-discovery-announces-max-become-hbo-max-summer).
- Hulu compare nell’espansione come “Nessuna offerta verificata per IT”, senza pulsante selezionabile o ID inventato. La fonte ufficiale descrive il servizio per utenti negli Stati Uniti; questo dato è distinto dall’assenza di offerte nel nostro catalogo italiano. [Fonte Hulu](https://help.hulu.com/article/hulu-how-much-does-hulu-cost?cmp=11961).

Il tentativo di interrogare una directory esterna con la chiave locale è stato rifiutato dal controllo automatico per mancanza di autorizzazione alla specifica trasmissione. Non è stato eseguito né ripetuto indirettamente. Le fonti pubbliche e i dati locali sostengono le distinzioni sopra; non viene dichiarato verificato un ID Hulu.

### Coerenza e conservazione

Il vocabolario continua a includere tutti i 62 provider, con gli stessi UUID; otto vengono promossi nella UI. Un servizio senza offerte verificate resta distinguibile da uno sicuramente utilizzabile. I 54 secondari restano accessibili, comprese eventuali selezioni già salvate. Le selezioni mancanti dal vocabolario possono essere rappresentate e rimosse esplicitamente, senza essere eliminate localmente all’apertura.

La lista breve non restringe il validatore del backend. La Chat usa lo stesso vocabolario e gli alias condivisi per scegliere quali identità portare nel contesto; una richiesta esplicita di un servizio secondario supportato resta gestibile. Nessuna chiamata AI reale è stata eseguita per certificare una nuova risposta.

La card considera le piattaforme dell’intento, oppure quelle salvate quando l’intento non ne indica, senza introdurre un filtro aggiuntivo. Mostra la modalità effettiva dell’offerta; se trova solo opzioni diverse, mostra “Altre opzioni nel dettaglio”. Nel caso reale di “I laureati” le due offerte erano canali aggiuntivi: entrambe sono state ritrovate nel dettaglio con modalità, territorio, data e fonte.

Onboarding: il selettore riusa la richiesta di configurazione già presente. `platform_ids` è un campo facoltativo dell’endpoint esistente, validato contro gli UUID del vocabolario e salvato nelle preferenze già previste. I client che omettono il campo mantengono il comportamento precedente; una selezione vuota non impone un vincolo di piattaforma. Non è stata creata alcuna nuova tabella.

## C. Screenshot autenticati

Le immagini sono catture complete del viewport reale, non renderer isolati. L’identità del Profilo è stata oscurata in memoria prima della scrittura. Alcune catture alte 844 CSS px hanno 843 pixel JPEG per arrotondamento del browser; non sono state allungate.

- Scopri: 320×568 (riferimento locale), 390×844 (riferimento locale), desktop (riferimento locale), fondo sul telefono basso (riferimento locale).
- Profilo: 320 (riferimento locale), 390 (riferimento locale), desktop (riferimento locale).
- Piattaforme: lista principale (riferimento locale), principali a 320 (riferimento locale), etichetta lunga (riferimento locale), avviso Hulu (riferimento locale).
- Recupero e accessibilità: pannello sincronizzazione (riferimento locale), tooltip e focus (riferimento locale), offerte secondarie (riferimento locale).

Il titolo, le azioni, la Chat e la navigazione sono stati osservati insieme. A 320×568 il fondo resta raggiungibile scorrendo, senza comprimere il poster. Nessuna azione decisionale è stata premuta per produrre immagini.

## D. Decisione incerta

Ultimo stato letto dal pannello il 20 novembre: **0 queued, 0 sending, 1 uncertain, 0 rejected; 0 riconciliate in quell’apertura**. La scelta apparteneva a una ricerca precedente; la ricevuta non risultava disponibile. Questo non dimostra che non sia mai avvenuto un commit.

Non sono stati premuti “Verifica salvataggi” o “Riprova il salvataggio”. Nessuna cancellazione, reset o rimozione dalla coda. La modifica riguarda la presentazione: non risolve la causa dell’esito incerto, l’idempotenza o il precedente problema LONG_VIEW + Like.

## E. Test e benefici misurati

- **70/70 test frontend passati**, inclusi controlli su account/sessioni già presenti, conservazione delle selezioni secondarie, assenza di equivalenza fra canali/store e abbonamenti, coda ordinaria silenziosa, indicatore incerto e link READY isolato. Log (riferimento locale).
- **5 test backend mirati passati**: identità esatta dei provider, UUID storici, onboarding con campo omesso/vuoto/valido, rifiuto di ID sconosciuti senza commit e vincolo piattaforma del ranking esistente. Database simulato o regole pure; nessuna scrittura reale. Esito registrato nel risultato degli strumenti del 20 novembre.
- TypeScript passato; export Expo passato. Log build (riferimento locale). `git diff --check` senza errori; presenti solo avvisi Git sulla normalizzazione CRLF di file già modificati.
- Nell’editor iniziale vengono montati **8 pulsanti piattaforma invece di 62**: 54 secondari sono rinviati all’espansione, salvo le selezioni storiche da mostrare. Non è una misura di latenza.
- La Chat chiusa non viene montata; la prova reale ha confermato la bozza invariata dopo chiusura e riapertura. Nessuna misura di CPU o tempo di apertura viene attribuita a questa scelta.
- Nessun nuovo endpoint o richiesta HTTP per costruire la lista a ogni render. La configurazione riporta anche gli ID preferiti dell’utente: può richiedere una lettura SQL aggiuntiva se non già nella cache della richiesta. Non viene dichiarata una riduzione delle richieste del percorso completo.
- Bundle web non compresso: **3.634.506 → 3.639.118 byte**, **+4.612 byte**. Nessuna riduzione del bundle dichiarata. Confronto (riferimento locale).

Il tentativo finale di ripetere i test backend e registrare il riepilogo in un comando con privilegi estesi è stato bloccato dal servizio di approvazione per un limite d’uso, prima dell’esecuzione. Non è un nuovo fallimento dei test: i cinque test erano già passati. Il confronto dei soli file e del bundle è stato completato separatamente senza privilegi estesi, senza ripetere l’azione bloccata.

## F. Prove reali, isolate e ancora aperte

| Verifica | Esito | Tipo di prova |
|---|---|---|
| Icone, nomi accessibili, navigazione e spazio della card | Verificato | App autenticata, tre viewport |
| Tooltip al focus e focus visibile | Verificato | Tastiera nel browser; nessuna attivazione del Like |
| Hover del mouse | Implementato, non osservato | Handler presente; niente dichiarazione di prova reale |
| Apertura pannello incerto e lettura degli stati | Verificato | UI reale; nessun recupero azionato |
| Coda ordinaria senza messaggi | Verificato in isolamento | Lo stato reale incerto non è stato cancellato per ottenere una home senza indicatore |
| Principali, canali, store e avviso Hulu | Verificato | Vocabolario live READ ONLY e UI reale |
| Selezioni storiche e salvataggi estranei | Verificato in isolamento | Test; le preferenze reali non sono state modificate |
| Onboarding con piattaforme | Implementato e testato in isolamento | Nessun nuovo account e nessun onboarding reale |
| Link “Vedi le proposte” | Verificato in isolamento | Stato reale non pronto, nessun READY fabbricato |
| Bozza dopo chiusura/riapertura | Verificato | UI reale, nessun invio |
| Testo grande | Controlli strutturali conservati; prova fisica non eseguita | Non equivale a un iPhone verificato |
| Tastiera e composer su iPhone | Non eseguito in questo passaggio | Richiede dispositivo e preview raggiungibile |

**Unica prova fisica da raggruppare:** su iPhone aprire la Chat, controllare tastiera/composer e ultimo messaggio senza inviare; chiudere e riaprire conservando la bozza; ingrandire il testo; aprire e richiudere piattaforme/“Altre opzioni”; aprire l’indicatore di sincronizzazione senza premere verifica o riprova. Nessuno swipe o salvataggio. Non sono stati modificati certificati per predisporre questa prova.

## File e conservazione

Configurazione e mapping: `backend/app/config/featured-platforms.json`, `platforms.py`, `backend/app/discovery/catalog.py`, `ai.py`; frontend `config/platforms.ts`, `PlatformSelector.tsx`, `services/discovery.ts`, `types/content.ts`.

Presentazione: `DecisionActions.tsx`, `DecisionQueueNotice.tsx`, `DiscoverChrome.tsx`, `DiscoverCard.tsx`, `DiscoveryPreferences.tsx`, `DiscoveryFilters.tsx`, `MobileUI.tsx`, `app/tabs/feed.tsx`, `profile.tsx` e `app/onboarding.tsx`.

Contratto facoltativo e lettura delle preferenze: `backend/app/schemas.py`, `api/routes/onboarding.py`, `api/routes/discovery.py`. Verifiche: `frontend/tests/platforms.test.cjs`, `visual-layout.test.cjs`, `backend/tests/test_platform_presentation.py`.

Base: ramo `codex/supabase-backend`, commit `fa88825556204d1ccd9b1da912a8759431ce354a`. Modifiche preesistenti preservate; nessun cambio ramo/reset. Copie di sorgenti e confronto locale in `gaas-cleanup-20261120/before` e `changes-relative-to-start.diff`, senza copie di segreti. Il confronto salvato copre i file presenti in quella cartella, non rappresenta l’intero diff storico del repository.

Nessuna modifica a formula di ranking, soglie, motore della coda, schema o policy. Nessuna ingestion, decisione o preferenza reale salvata per il collaudo; nessuna chiamata AI a pagamento, acquisto, modifica di certificati, push o deploy. Il percorso generale swipe → Match rimane in standby.
