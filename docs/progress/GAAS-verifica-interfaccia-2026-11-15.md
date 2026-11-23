> Copia per il repository: dati personali, identificativi e percorsi della macchina rimossi. I risultati restano riferiti alla data del rapporto.

# GAAS — login, profilo, Film e ricarica dall'interfaccia

Data: 15 novembre 2026. Base: `gaas-recovered`, ramo `codex/supabase-backend`, commit `fa88825556204d1ccd9b1da912a8759431ce354a`.

## A. Esito

| Passaggio | Esito | Evidenza essenziale |
|---|---|---|
| Login nell'app con account reale esistente | verificato con intervento umano | Schermata reale `/login` preparata; l'utente ha dichiarato di aver completato l'accesso; alla ripresa l'app era su `/tabs/feed` con una sessione poi validata dal backend. Lo stato HTTP della richiesta originale `/auth/login` non è stato acquisito |
| Credenziale di sessione inviata al backend | verificato | Richieste reali dell'interfaccia a `/profile`, `/profile/taste` e `/feed` con header Bearer presente, HTTP 200. Nessun valore del token registrato |
| Identità e profilo corretti | verificato | `/profile` HTTP 200; ID della risposta uguale all'ID restituito da Supabase `/auth/v1/user`; profilo già presente; nome coerente con DB ed email coerente con Auth. Nel browser la pagina profilo mostra il contenuto caricato, senza il nome segnaposto |
| Feed Film autenticato | verificato | Selezione del filtro Film dall'interfaccia; `/feed?category=movie` HTTP 200 con 10 elementi Film; ID, titoli e copertine della risposta corrispondono al catalogo |
| Card Film realmente visibile | verificato | Titolo `Greenland 2: Migration`, immagine TMDB visualizzata e caricata, non soltanto URL presente; screenshot della sola pagina Feed osservato, senza dati del profilo dell'account |
| Card corrispondente al catalogo | verificato | Query read-only: titolo visualizzato e URL immagine coincidono con un solo record `content` di tipo movie; confronto booleano registrato, nessun identificativo utente esposto |
| Profilo dopo ricarica completa | verificato | Ricaricata `/tabs/profile`; nuove richieste HTTP 200 con Bearer; identità ancora corrispondente; pagina profilo visibile senza richiesta di login |
| Feed dopo ricarica completa | verificato | Ricaricata `/tabs/feed`; filtro Film riselezionato; nuova richiesta autenticata HTTP 200; titolo e immagine della card tornano visibili, nessuna schermata login |
| Isolamento tra due account | non verificabile in questo passaggio | Nessun test con un secondo account; la connessione backend bypassa RLS |
| Rinnovo dopo scadenza del token | non verificabile in questo passaggio | Test limitato a ricariche nella sessione valida; non è stata attesa o simulata la scadenza |

Il criterio di accettazione è raggiunto per il percorso osservato, comprendente il login completato dall'utente. Questa conclusione usa interazione e rendering effettivi nel browser, insieme alle evidenze HTTP; non deriva dalle sole letture ORM.

## B. Percorso e scritture esaminati prima dell'accesso

- `frontend/app/login.tsx:28`: salva il token; riga 29: redirect incondizionato a `/onboarding`, anche per utenti esistenti.
- `frontend/app/onboarding.tsx:56-68`: nessuna scrittura al montaggio della schermata; il pulsante finale chiama `POST /onboarding`, modifica preferenze e flag del profilo, quindi porta al Feed. È stato chiesto all'utente di fermarsi prima di questo pulsante.
- `backend/app/api/deps.py:22-32`: gli endpoint protetti creano un profilo se manca. Prima dell'accesso, un conteggio aggregato read-only ha rilevato **zero account Auth esistenti senza profilo**. Il profilo dell'account usato è poi risultato presente nella verifica puntuale.
- `frontend/app/tabs/feed.tsx:230-240`: l'apertura del Feed chiama automaticamente `POST /sessions`; l'implementazione attuale genera soltanto un oggetto in risposta, senza persistenza. Queste richieste automatiche sono state osservate e non equivalgono a una decisione salvata.
- I gestori che inviano `/swipes`, `/interaction` o modifiche al Vault non sono stati attivati dall'agente. La permanenza sulla card da sola non invia LONG_VIEW: tale richiesta viene eseguita nel gestore dello swipe.

Il login manuale iniziale è avvenuto prima dell'installazione dell'osservatore HTTP. Alla ripresa l'utente aveva già raggiunto il Feed: non è disponibile una traccia delle sue azioni intermedie, quindi **non si attesta l'assenza di una sua eventuale conferma onboarding o di altre azioni manuali in quell'intervallo**. Durante le verifiche condotte dall'agente non sono state osservate richieste di scrittura a onboarding, decisioni, interazioni o Vault.

## Identità backend

In `backend/app/api/deps.py`, `current_user` estrae il Bearer, chiama `get_auth_user(token)`, che interroga Supabase `/auth/v1/user`, e ricava l'UUID dall'identità verificata. Il profilo viene caricato con quell'UUID.

`api/routes/profile.py` restituisce il profilo dipendente da `current_user`; `api/routes/feed.py` filtra swipe, watchlist e preferenze attraverso `user.id`. Queste route non ricavano l'identità da un `user_id` arbitrario inviato dal client. Anche i gestori di scrittura già esaminati usano l'utente della dipendenza, ma non sono stati eseguiti durante questa prova.

La verifica puntuale su `/profile` ha confermato la corrispondenza fra identità Supabase, risposta API e record DB. Non è una prova completa di autorizzazione fra utenti o di RLS.

## C. Modifiche e diagnostica

Nessun file applicativo o configurazione del repository è stato modificato. Le 12 modifiche locali sono preservate; il confronto degli hash dei file tracciati prima/dopo non rileva differenze. Nessun cambio ramo, reset o esecuzione di script storici.

È stato aggiunto fuori dal repository `gaas_ui_observer.py`: un involucro ASGI temporaneo attorno alla stessa app FastAPI. Inoltra richieste e risposte senza modificarle, registra metodo/percorso/stato e presenza del Bearer, confronta in memoria la risposta profilo con Supabase e DB, e le risposte Feed con il catalogo. I controlli DB dell'osservatore sono in transazione read-only. Non registra payload di login, credenziali, token, ID utente, email o nomi del profilo.

Evidenze aggregate e sanitizzate: `gaas-ui-evidence-sanitized.json`. Il journal grezzo, anch'esso senza valori personali o credenziali, contiene inoltre le richieste CORS OPTIONS. Alcune mostrano `observer_error_class=JSONDecodeError`: l'osservatore aveva tentato di interpretare il corpo vuoto della risposta preflight, dopo averla già inoltrata correttamente. Non è un errore applicativo di login o Feed; le richieste GET successive sono riuscite.

Non sono state effettuate chiamate LLM, ingestion, migrazioni, modifiche di schema/policy/chiavi/password, push o deploy. La service-role non è stata utilizzata.

Al termine l'osservatore è stato arrestato e il backend è stato riavviato con il comando ordinario, senza diagnostica aggiuntiva; health HTTP 200. Backend e frontend sono lasciati disponibili localmente.

## D. Blocchi e limiti residui

Nessun blocco residuo per profilo e Feed durante le ricariche osservate.

Limiti riscontrati nel flusso esistente:

- Il login porta sempre all'onboarding: il passaggio iniziale dell'utente non prova una corretta distinzione automatica fra utente nuovo e utente già configurato. Per provare il profilo senza scrivere preferenze è stata aperta direttamente la route UI esistente `/tabs/profile`, poi si è tornati al Feed dalla tab Scelte.
- La categoria del Feed è in memoria: dopo una ricarica torna inizialmente a Libri ed è stato necessario riselezionare Film. Questo non ha richiesto un nuovo login.
- La sessione valida è recuperata dalle richieste tramite AsyncStorage. Non sono implementati nel client esaminato il rinnovo con refresh token o una gestione completa della scadenza; questo comportamento non è stato testato dopo scadenza.
- Non è stato provato il riavvio dalla splash `/`, che non è la stessa operazione del ricaricare la route corrente.
- Nessuna conclusione sull'isolamento fra due account o sulla persistenza delle decisioni.

## E. Un solo prossimo intervento

**Verificare un solo Like dall'interfaccia e la sua persistenza dopo ricarica**, in un passaggio successivo autorizzato a scrivere quella decisione. Prima della prova rilevare lo stato iniziale per l'account e il Film scelto; dopo il gesto confrontare l'esito API con la riga `swipes` e ricaricare il Feed.

Criterio di accettazione: la scelta appartiene all'utente Supabase verificato, il record ha l'azione attesa, resta leggibile dopo ricarica e il Feed applica coerentemente l'esclusione; nessun successo dedotto dalla sola animazione. Nessuna modifica funzionale proposta prima di aver riprodotto un eventuale errore.
