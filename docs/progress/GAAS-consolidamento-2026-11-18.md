> Copia per il repository: dati personali, identificativi e percorsi della macchina rimossi. I risultati restano riferiti alla data del rapporto.

# GAAS — consolidamento profilo, apprendimento e prestazioni

Aggiornamento: **18 novembre 2026**. Correzioni implementate e verificate in isolamento, benchmark reale prima/dopo completato. **Sprint non integralmente accettato**: resta da eseguire il ciclo controllato completo sull'interfaccia finale. Il browser integrato usato per le misure non è più controllabile dagli strumenti disponibili dopo la ripresa dell'ambiente; non sono stati estratti token per aggirare questo limite. Le letture SQL non sono presentate come prove di login o UI.

Il rapporto precedente (riferimento locale) conserva prove reali, misure e schermate della chat globale. Non si ricertificano automaticamente quelle prove sul nuovo riepilogo profilo. Mappa dettagliata: [dati utente, contratti, proprietà, ranking e cache](GAAS-MATRICE-DATI-UTENTE-2026-11-18.md).

Base: `<WORKSPACE>`; ramo `codex/supabase-backend`; HEAD `fa88825556204d1ccd9b1da912a8759431ce354a`. Nessun AGENTS.md applicabile trovato. Tutti i **113 file sorgente** censiti prima di questo sprint sono presenti; il confronto conta 23 modificati e 7 nuovi. Le modifiche locali precedenti, già più di 12, sono conservate. Nessun cambio ramo, reset, migrazione, ingestion, push o deploy.

## Mappa e barra verso il lancio

**■■■■■■■■□□□□ — 8/12 criteri accettati sui percorsi locali già provati; 4 parziali.** È un conteggio dei criteri sotto, non una percentuale del codice né una promessa di lancio. Non aumenta per il solo numero di test: il nuovo mandato di consolidamento resta aperto.

| Criterio | Stato | Fatto e come | Non fatto / limite |
|---|---|---|---|
| 1. Accesso e isolamento | Parziale | Account test e sessione reale usati per benchmark; utente accede anche da iPhone | Due account reali non disponibili; nuovo logout/login con riepilogo finale non ricertificato |
| 2. Film / Serie TV | Accettato sul percorso precedente | Due categorie attive; fallback storico ora limita la beta a movie/tv senza cancellare categorie salvate | Nessuna categoria ulteriore |
| 3. Catalogo | Accettato sul percorso precedente | 1.012 Film e 514 TV utilizzabili nella ricognizione precedente; 1.909 record complessivi all'inizio di questo sprint, non tutti Film/TV | Nessuna nuova ingestion; traduzioni/qualità non uniformi |
| 4. Preferenze persistenti | Accettato sul percorso precedente, nuova UI da collaudare | Fonte Discovery condivisa, conflitti alias visibili, digest bozza contro sovrascrittura concorrente; lettura live coerente | Editor → consenso AI → nuovo profilo → reload completo non ripetuto sulla UI finale |
| 5. Intento / filtri | Accettato sul percorso provato | Permanenti e temporanei separati; test aggiunti su deroga inventata/trascinata e revoca dopo modifica divieti | Nuova matrice reale finale ancora aperta |
| 6. Chat globale | Parziale sul mandato completo | Ricerca globale/tool consentiti conservati; nuovi test concorrenza, consenso e distinzione errori | Disponibilità/qualità Gemini e matrice finale reale completa non ricertificate |
| 7. Durate / disponibilità | Accettato con limiti precedenti | Dati, fonte, territorio e data; assenza dichiarata | Non disponibilità in tempo reale |
| 8. Feed continuo | Accettato sul percorso precedente | Benchmark reale n=20 prima/dopo; nessun peggioramento osservato nel campione | p95 2.557 ms, target 800 ms non raggiunto |
| 9. Decisioni / apprendimento | Parziale | Fonte unica dei giudizi correnti, sostituzione e duplicati verificati sul DB isolato; nessun gusto da interesse/Non adesso/LONG_VIEW | Casi reali controllati A–L sul profilo finale non completati; LONG_VIEW + Like non ricertificato live |
| 10. Super / Vault | Accettato sul percorso precedente | Percorso reale storico conservato; quota e assenza di gusto da Super verificate in isolamento; 3 voci Vault lette live | Nessun nuovo Super controllato dall'agente in questo sprint |
| 11. Sessione / scelta | Accettato sul percorso precedente | 6 scelte conservate; ricevute e sessioni coperte dai test | Giro reale finale scelta/Vault/ritorno e sincronizzazione fisica aperto |
| 12. Collaudo e distribuzione | Parziale | 106 backend, 50 frontend, TypeScript e build web; iPhone: accesso, swipe riferito e bozza conservata dopo chiusura | Font/safe area/gesti/background/coda/rete fisici completi, secondo account, target prestazioni e build distribuibile |

## A–C. Mappa, discrepanze e caratteristiche effettive

La matrice collegata copre onboarding, categorie, generi dichiarati/evitati/divieti, piattaforme, storico, interesse, Non adesso, Super/Vault, giudizi visti, osservazioni, intento/mood/filtri, conversazione, consegna rispetto a visualizzazione, sessioni/scelte, Auth e coda. Per ogni dato sono indicati raccolta/API, archivio, owner, persistenza, lettura, ranking, modifica/reset e invalidazione.

| Discrepanza dimostrata | Correzione | Prova |
|---|---|---|
| Discovery usa `discovery_settings`, vecchio riepilogo legge pesi legacy | `signals.py` condiviso da store/ranking e `/profile/taste`, contratto v2 | Test fonte corrente senza copia nel legacy; lettura live `source=discovery_settings` |
| Ordinamento per valore assoluto e archetipo mescolano negativi e positivi | Rimosso archetipo; sezioni dichiarati, divieti, derivati, interessi e ricerca temporanea | Test segni frontend; alias conflittuale reale escluso dai positivi effettivi senza modificare il dato salvato |
| Alias italiani/inglesi possono duplicare un contributo | Canonicalizzazione per contenuto/genere prima della media e della somma ranking | Fixture contenuto con Drama+Dramma conta un solo giudizio |
| Riepilogo/editor usano letture distinte e cache non coordinate | Editor usa il riepilogo autorevole; invalidazione owner-scoped dopo mutazioni; focus refresh | Test notifiche e confini account; nuova verifica visiva end-to-end ancora aperta |
| Bozza editor può sovrascrivere preferenze cambiate altrove | `X-Preferences-Version`, digest dei dichiarati alla creazione bozza; 409 su obsoleto | Test modifica concorrente; UI conserva bozza e offre rilettura esplicita |
| Salvataggio editor estraneo poteva segnare accettata una proposta AI abbandonata | Accettata solo proposta esatta confermata; altre superseded | Test proposta estranea non accettata |
| Deroga manuale poteva essere inventata o trascinata su nuovi generi | PUT intento eredita solo permesso già valido nello stesso ambito; modifica divieti revoca vecchio permesso | Due nuove regressioni isolate |
| Errori modello/trasporto poco distinguibili | Codici diversi per trasporto 502, timeout 504, servizio 503, richiesta provider invalida 502 e output invalido | Suite AI con risposte simulate; nessun guasto provocato al provider |

Il ranking usa generi dichiarati e **giudizi correnti** sui contenuti visti: media +3/−4 per genere canonico. Sostituire positivo con negativo sostituisce il contributo; ripetere lo stesso giudizio non somma delte. Una fixture con candidati altrimenti equivalenti dimostra il cambio d'ordine delle proposte future. `personalization=explore` disabilita questi due gruppi di segnali.

Interesse e Super aiutano sessione/Vault ed escludono contenuti già decisi, **senza apprendimento permanente aggiunto**. Non adesso rinvia per 24h, senza diventare dislike. LONG_VIEW/DETAIL_VIEW/CLICK_PLATFORM non scrivono gusto o decisioni; l'attuale Feed beta non emette LONG_VIEW automaticamente. Restano non certificate su rete/UI finali la sequenza storica LONG_VIEW + Like, l'idempotenza generale e la gestione di tutti i retry.

Categorie preparano la nuova ricerca ma non aggiungono un boost nel motore corrente. Piattaforme preparano intento/contesto; il filtro è obbligatorio solo se richiesto con offerte valide. Nessun boost morbido implementato. Mood è euristica temporanea per generi, non tratto psicologico. `seen_ids` significa pagine consegnate, non contenuti guardati. Vecchie decisioni senza semantica sono conservate come non certificate.

## D. Evidenze reali e casi A–L

Prove di questo sprint separate dai dati sintetici. L'account è dedicato ai test, ma l'utente esegue altre azioni da iPhone: i cambiamenti non vengono attribuiti automaticamente ai nostri passaggi.

- Benchmark eseguito nell'interfaccia diagnostica autenticata usando la sessione reale: 20 letture per route, prima e dopo. Nessuna decisione o chiamata AI da quel benchmark; la consegna Feed aggiorna gli ID tecnici consegnati.
- Lettura finale in transazione **READ ONLY** del nuovo riepilogo sul Supabase previsto: contratto 2, ready=true, origine Discovery, nessun evitato nei favoriti effettivi; un conflitto alias conservato e segnalato. Nessun giudizio watched_* corrente su questo account: gusto derivato vuoto, non inventato. Questa è una verifica della query, non dell'autenticazione né del rendering.
- Aggregati correnti: 31 interessi, 40 Non adesso (30 attivi/10 scaduti al controllo), 1 Super, 30 decisioni legacy, 3 titoli Vault, 6 scelte. Preferenze uguali all'inizio dello sprint; messaggi precedenti conservati; versione 36, revisione 30, 29 messaggi. Aggregati diversi in futuro possono dipendere dai test dell'utente o dalla scadenza dei rinvii.
- Il confronto privato resta fuori dal repository; il rapporto non contiene owner, email, token, prompt o conversazioni. Nessuna cronologia è stata eliminata o ripristinata.

| Caso richiesto | Prova corrente sul codice finale | Prova reale nuova da completare |
|---|---|---|
| A. Editor | DB isolato: nuovo dichiarato subito nel riepilogo e nel ranking, legacy invariato; digest obsoleto 409 | Click editor → nuovo profilo → reload |
| B. Consenso AI | Proposta senza effetto permanente; consenso esatto; replay non aggiunge effetto, test DB | Nuovo consenso e aggiornamento visivo finale; prova reale precedente conservata |
| C. Abbandono proposta | Test: editor estraneo non l'accetta, preferenze corrette | Abbandono osservato sulla UI finale |
| D. Esplorazione | Test: intento/mood separati e segnali abituali ignorati | Nuova ricerca con confronto DB/profilo/card |
| E. Deroga | Test: consenso richiesto, durata ambito, cambio manuale e divieti | Giro reale finale; prova reale precedente conservata |
| F. Interesse | Test: decisione e sessione, nessun gusto derivato | Utente riferisce swipe, ma titolo/azione/ricevuta non controllati: non vale come caso F completo |
| G. Non adesso | Test: finestra 24h, niente gusto negativo | Nuova azione controllata con prima/dopo |
| H. Visto positivo | Test: +3 corrente, stesso dato nel profilo/ranking | Nuovo giudizio dall'editor e rilettura autenticata |
| I. Sostituzione negativa | Test: −4 sostituisce, una riga, ranking cambia nella fixture | Nuovo cambio reale e conferma visiva |
| J. Ripetizione intenzione | Test: duplicato stesso ID e stesso significato non sommano gusto/versioni | Stessa richiesta controllata su rete reale con ricevuta |
| K. LONG_VIEW poi decisione | Test: nessun gusto dall'osservazione, interesse distinto | Prova controllata UI/API reale non eseguita; problema storico aperto |
| L. Super / Vault | Test: quota, ricevute, Vault, niente gusto permanente | Nuovo Super controllato rispettando quota, reload Vault |

Nessun nuovo POST di decisione, giudizio o consenso è stato avviato dall'agente per sostituire con chiamate SQL il collaudo UI mancante. La schermata diagnostica controllata di J/K è disponibile solo nelle esportazioni locali opt-in, disabilitata nella build finale; non è stata usata per dichiarare questi casi reali riusciti.

## E. Prestazioni prima/dopo

Stesso backend locale, Supabase remoto, catalogo senza ingestion e account test; esportazioni Expo **production**, concorrenza del benchmark=1, **n=20 per endpoint e per fase**. Gli endpoint sono equivalenti; `/profile/taste` dopo restituisce il riepilogo v2 più completo. Nessun costo modello nelle 160 letture totali. La rete è variata e l'utente ha iniziato prove iPhone durante la finestra successiva: il miglioramento di `/profile`, quasi invariato, dimostra che non tutto il guadagno si può attribuire al codice. Numerosità limitata, non un test di carico o SLA.

| API | Prima p50 / p95 ms | Dopo p50 / p95 ms | Query mediana prima → dopo |
|---|---:|---:|---:|
| `/profile` | 1.811 / 2.492 | 1.163 / 1.318 | 1 → 1 |
| `/profile/taste` | 3.268 / 3.708 | 2.022 / 2.841 | 2 → 1 |
| `/discovery/bootstrap` | 2.801 / 5.412 | 2.122 / 2.464 | 1 → 1 |
| `/discovery/feed` | 2.694 / 3.082 | 2.294 / 2.557 | 1 → 1 |

Query p95: taste 2→4, bootstrap 3→1, Feed 2→1. Il massimo taste successivo comprende riempimenti cache pubbliche a TTL: non viene nascosto dalla mediana. Query count conta SQL eseguito, non è numero di round trip di rete e non include handshake/commit come query.

| Fase, p50 / p95 ms | Profile prima → dopo | Taste prima → dopo | Bootstrap prima → dopo | Feed prima → dopo |
|---|---|---|---|---|
| Connessione DB | 1.106/1.547 → 712/836 | 1.404/1.662 → 1.136/1.708 | 1.499/3.202 → 1.144/1.342 | 1.449/1.647 → 1.194/1.336 |
| SQL | 332/430 → 198/221 | 1.399/1.587 → 471/1.439 | 729/1.666 → 616/711 | 746/1.127 → 604/815 |
| Auth | 160/244 → 102/192 | 170/210 → 154/191 | 188/479 → 154/216 | 188/206 → 138/170 |
| Commit | Nessuno | Nessuno | 292/333 → 220/247 | 289/342 → 227/273 |
| Transazione | 1.608/2.296 → 1.031/1.193 | 3.091/3.495 → 1.870/2.695 | 2.493/5.244 → 1.949/2.232 | 2.474/2.878 → 2.066/2.334 |

Fasi sovrapposte: non sommarle. Valori originali e timestamp in `gaas-consolidation-before-metrics.json` e `gaas-consolidation-after-metrics.json`. Il p95 Feed **non raggiunge 800 ms**. Prima card entro 2s e intera navigazione avvio→chat→nuove card→swipe→scelta→Vault→ritorno **non misurate sul build finale**. Non si ricavano percentili Gemini dalle poche chiamate storiche.

Correzioni che riducono lavoro dimostrabile: aggregazione gusto/attività/recenti in una query di riepilogo; eliminata idratazione di tutti i contenuti votati per calcolare il gusto; preferenze e vocabolario riusati nella transazione; lookup/candidati restituiscono già metadati; niente commit su semplice lettura di stato già inizializzato; editor non richiede tre GET aggiuntivi. Cache utente confinata alla transazione e al proprietario, non globale.

Ulteriore ottimizzazione d'ingresso implementata **dopo** il campione: `/profile?include_discovery=true` opzionale restituisce bootstrap della stessa identità; handoff in RAM, una volta, massimo 5s, invalidato su mutazioni/Auth. Test confini/expiry/persistenza passati; beneficio reale della navigazione da misurare, non incluso nei percentili sopra.

Configurazione verificata: asyncpg, transaction pooler Supabase, `NullPool`. Costo residuo dominante: connessione remota e round trip, senza indebolire TLS/Auth. Nessuna modifica cieca al pooling: [indicazioni ufficiali Supabase SQLAlchemy](https://supabase.com/kb/troubleshooting/using-sqlalchemy-with-supabase-FUqebT), [connessioni Postgres](https://supabase.com/docs/guides/database/connecting-to-postgres), [dialetto asyncpg SQLAlchemy](https://docs.sqlalchemy.org/en/20/dialects/postgresql.html). Session/direct e pool applicativo sono alternative da valutare separatamente con limiti e compatibilità.

**Transazione chat:** advisory lock transazionale mantenuto durante la chiamata modello. La strumentazione misura connessione, SQL, prepare, search, model, persist, commit e durata transazione; non c'è nuova misura live Gemini finale. Separare chiamata esterna e scrittura con solo CAS eviterebbe l'overwrite ma potrebbe duplicare costi di due chat concorrenti; senza sostituire la garanzia di esclusione non è una correzione equivalente. Nessun lock locale di processo presentato come garanzia distribuita, nessuna nuova tabella/lease. Test: seconda chat rifiutata prima del modello; risposta tardiva non sovrascrive filtri o preferenze confermate. Restano connessione e transazione lunghe durante Gemini.

## F. Affidabilità chat per operazione

Protocollo finale esistente conservato: strumenti allowlist, un'operazione per risposta, massimo un lookup e due passaggi modello; SQL parametrizzato e lookup TMDB limitato. Nessun modello locale simulato mostrato come Gemini. Nessun cambio provider, aumento budget o retry automatico aggiunto.

| Operazione | Verifica finale possibile in questo sprint | Limite reale |
|---|---|---|
| Prima apertura dal profilo | Fixture personalizzata; handoff identità/stato | Account reale aveva già ricerca, non resettato per simulare primo accesso |
| Completa / cambio genere e categoria / globale fuori snapshot | Suite ricerca globale e hard filter | Realizzate nella prova reale precedente; non ripetute dopo consolidamento |
| Vaga / chiarimento | Protocollo tipizzato e test risposta chiarimento/consenso | Nessun nuovo campione Gemini vago osservato |
| Informazione card / altro titolo | Test conservano intent/revisione/candidati e usano fatti corretti | Prove reali precedenti in parte sul trasporto intermedio, non ricertificate tutte sul finale |
| Riferimento e lookup esterno | Test locale→TMDB limitato, ambiguo→chiarimento, niente import | Riferimento Interstellar reale precedente conservato |
| Altre proposte | Test criteri invariati, candidati globali non consegnati | Prova reale finale precedente: prima pagina senza sovrapposizioni; non nuova misura |
| Filtri manuali | No-op invariato; nuove revisioni; deroga non inventabile/trascinabile | Nuova regressione isolata, non nuovo giro reale |
| Preferenza permanente / abbandono | Solo consenso esatto, duplicato no-op, editor estraneo non accetta | Nuovo profilo finale ancora da osservare dopo consenso reale |
| Deroga | Divieto conservato, consenso, scadenza ambito, revoca se cambia divieto | Test finale aggiornato; prova reale precedente distinta |
| Reset | Storia >20 messaggi e preferenze conservate; nuova ricerca | Nessun reset live per facilitare il test |
| Impossibile / zero risultati | Vincoli rigidi, risposta vuota senza inventare candidati | Soddisfazione/formulazioni naturali non certificate |
| Errori e ripresa | Simulati 502/503/504, tool invalido, conflitti; stato/history invariati; bozza/Feed conservati dalla logica esistente | Nessun carico indotto o guasto volontario; precedente 503 Gemini e timeout DB restano cause distinte |

Le nuove regressioni finali sono automatiche con Gemini simulato. Non certificano comprensione linguistica o disponibilità del provider reale. Codici distinti: `ai_transport_error`, `ai_timeout`, `ai_unavailable`, `ai_request_invalid`, `ai_invalid_response`; conflitti 409 non equivalgono a guasto modello. Nessuna conferma di nuove card prima della pagina coerente.

## G. Telefono, rete e account

Preview HTTPS privata `https://<IP_LOCALE>:8443`, proxy al backend loopback, API pubbliche permesse limitate, nessuna esposizione admin o `.env`. Certificato temporaneo autofirmato: nessuna installazione di CA, modifica firewall, disattivazione verifica TLS o tunnel pubblico. La prosecuzione dell'avviso iPhone spetta all'utente. Certificato rigenerato quando i processi sono stati interrotti dall'ambiente: l'avviso può ricomparire. Build aggiornata senza reinstallare/trust di sistema.

Confermato dall'utente su iPhone: app accessibile; eseguito uno swipe; scrittura bozza chat e chiusura/riapertura con testo conservato. Non osservati direttamente titolo/ricevuta dello swipe, quindi non viene trasformato in una prova completa F. Non confermati: invio chat fisico, zoom/font grandi, safe area, separazione gesto verticale/orizzontale, background, ricarica con pendenti, ripresa rete e scelta finale dopo sync.

Risposta utente alla prova offline: “senza wifi non va”. La preview web non dispone di una shell offline installabile: pagina non caricabile senza rete **non prova perdita della coda**. Coda owner-scoped, reload, ricevute prima del retry e confini account sono coperti da simulazioni; la prova fisica resta aperta. L'utente ha chiesto di continuare e rimandare l'analisi dell'esperienza; non richiesti ulteriori passi fisici.

Secondo account reale: utente ne dichiara l'indisponibilità. Nessun account creato. Fixture a due utenti verifica query owner-scoped, non prova completa fra account reali di profilo/chat/coda/Vault e RLS.

## H. File, avvio e verifiche

Percorsi sotto la base del repository indicata sopra; elenco completo con confronto dei 113 file in `gaas-consolidation-changes.json` nella cartella GAAS.

| Gruppo | File principali | Natura |
|---|---|---|
| Fonte dati | `backend/app/discovery/signals.py` nuovo; `store.py`, `ranking.py`, `decisions.py`; `api/routes/profile.py` | Dichiarati/derivati condivisi, aggregazione, invalidazione contributi |
| Concorrenza / chat | `api/routes/discovery.py`, `discovery/ai.py` | Digest editor, proposta corretta, deroga, errori/correlazione |
| Prestazioni | `discovery/catalog.py`, `search.py`, `db.py`, `timing.py`, `main.py` | Riuso dati e idratazione; misure numeriche; parametri SQL nascosti |
| Profilo / editor | `frontend/app/tabs/profile.tsx`, `components/DiscoveryPreferences.tsx`, `services/profile-data.ts` nuovo | Riepilogo leggibile, segni, fonte, nessun archetipo, editor condiviso |
| Cache / ingresso | `app/_layout.tsx`, `tabs/favorites.tsx`, `services/{api,discovery,session-manager}.ts`, `user-data.ts` nuovo | Invalidazioni, account boundary, focus, handoff breve |
| Diagnostica | `ContentCard.tsx`, `tabs/feed.tsx`, `services/diagnostics.ts` e `app/diagnostics.tsx` nuovi | Eventi bounded; mount/immagine separati dalla consegna; harness opt-in |
| Test | `test_profile_learning.py` nuovo; `test_global_discovery.py`, `test_discovery_ai.py`; `profile-data.test.cjs` nuovo; `session-manager.test.cjs` | Apprendimento/sostituzione, alias, concorrenza, privacy, bootstrap |
| Supporto locale fuori repo | `gaas_phone_preview.py`, script read-only, confronti aggregati e report | Preview LAN e ricognizione; niente segreti tracciati |

Risultati: **106/106 test backend** in 107,445s, PostgreSQL Docker locale `gaas-sprint2-test`, porta 55432, fixture che rifiuta altri DB. **50/50 frontend**, TypeScript superato. Esportazioni Expo web production desktop e telefono con cache Metro svuotata; diagnostica opt-in disabilitata nelle finali. I primi tentativi interrotti dall'ambiente non vengono conteggiati come test riusciti: suite completa ripetuta e terminata in `gaas-consolidation-tests-completed.log`; frontend in `gaas-consolidation-frontend-tests.log`.

Backend riavviato con `DATABASE_CREATE_TABLES=false`, nessuna migrazione. `/health` e `/health/db`: HTTP 200, ok=true. `/profile/taste` senza credenziale: HTTP 401. Queste verifiche non dimostrano nuovo login/isolamento. Log operativo redatto `gaas-consolidation-live-server.log`.

Preview desktop finale: `http://localhost:8081`; export `frontend/build/consolidation-final-20261118`. Telefono: export `consolidation-phone-final-20261118`, copiato nella directory già servita per non riavviare ancora il certificato. La build web non è una build nativa iOS distribuibile. Le vecchie esportazioni e schermate sono conservate; nessuna schermata nuova con dati personali pubblicata.

## I–J. Accettazione e blocchi di distribuzione

Completati: mappa dati, fonte coerente, separazione dei segnali, regressioni gusto/ranking/consenso/concorrenza, riduzione misurabile del lavoro SQL, benchmark reale prima/dopo, diagnostica contenuta, preparazione preview fisica. I miglioramenti di tempo osservati includono variazioni di rete: non si dichiara una riduzione causale di tutta la latenza né una chat finalmente veloce.

Blocchi concreti prima di dichiarare una beta distribuibile:

1. **Collaudo finale controllato A–L e navigazione completa** con strumenti UI disponibili: nuovo riepilogo/editor/consenso/giudizi, ricevute e reload. Criterio: prima/dopo attribuibili alle operazioni, profilo e ranking coerenti, una riga corrente per coppia e nessun doppio gusto, risultato visibile dopo reload/logout/login. Nessun token estratto per simulare l'interfaccia.
2. **Prestazioni residue**: Feed p95 2,557s e connessioni remote circa 1,2s mediana; prima card calda entro 2s non provata. Chat mantiene transazione durante Gemini. Occorre nuova misura del percorso completo finale prima di cambiare pooling/lock.
3. **Fisico/rete/isolare account**: secondo account assente; offline shell non disponibile; coda fisica/rete/gesti/safe area/font restano aperti. Non serve un reset dei dati per proseguire.
4. **Distribuzione**: preview dipende dal PC, IP LAN e certificato locale; occorrono scelta e verifica della modalità di distribuzione, ambiente pubblico HTTPS/configurazione callback, build/asset e gestione credenziali appropriate. Nessun deploy o modifica Supabase eseguiti in questo sprint.

Il prossimo lavoro operativo è completare il punto 1 sulla build finale, mantenendo gli aggregati privati prima/dopo e senza ripetere una decisione dall'esito incerto. Il rapporto viene lasciato esplicitamente parziale; non sono chiusi artificialmente i casi reali, il problema storico LONG_VIEW + Like, l'isolamento fra due account o i target prestazioni.


## Controlli finali dell'artefatto

Entrambe le build finali Expo sono terminate correttamente; TypeScript superato. Telefono aggiornato copiando i nuovi asset nella directory servita e conservando quelli precedenti, senza un secondo riavvio HTTPS. GET desktop `/tabs/feed` HTTP 200; telefono `/tabs/feed` HTTP 200; health DB diretto e via proxy HTTP 200 con ok=true. Senza sessione `/profile/taste` e `/api/profile/taste` HTTP 401. `/api/admin/ingestion/run` e `/.env` nella preview telefono HTTP 404. Questi sono controlli HTTP e non prove visive di card o isolamento account.

Scansione di 13 file testuali dei bundle desktop/telefono/control e della directory effettivamente servita: nessuna corrispondenza con i valori sensibili dei file locali; solo nomi delle variabili nel risultato `gaas-consolidation-bundle-check.json`, mai valori. Non è una prova universale di assenza di ogni possibile segreto. `git diff --check` superato con soli avvisi CRLF sui file preesistenti. Nessun cambiamento ai file `.env` durante questo sprint.

Apertura della preview richiesta tramite strumento desktop: risposta queued, non certifica che il pannello sia stato effettivamente mostrato. Nessun nuovo screenshot o evento UI viene dedotto da tale risposta.
