> Copia per il repository: dati personali, identificativi e percorsi della macchina rimossi. I risultati restano riferiti alla data del rapporto.

# GAAS — Sprint 1: accesso reale e ritorno nell’app

Data: 16 novembre 2026. **Sprint non completato: implementazione e verifiche locali concluse, criteri obbligatori con account reali ancora bloccati.**

## A. Problemi e cause

Base: `gaas-recovered`, ramo `codex/supabase-backend`, commit `fa88825556204d1ccd9b1da912a8759431ce354a`. Nessun cambio ramo, reset, commit o push. Nessun AGENTS.md applicabile trovato nella ricognizione. Letti i rapporti precedenti di ricognizione, Supabase, interfaccia, Like e salvataggio UI.

Il confronto con `gaas-sprint1-before-hashes.json` conferma che i file preesistenti sono ancora presenti. Le modifiche originarie sono state conservate; gli interventi dello sprint sono aggiunte ai file pertinenti. I file autonomi del salvataggio decisioni e i relativi test conservano gli hash precedenti. Il diff rispetto a HEAD include anche lavoro antecedente allo sprint e non va attribuito interamente a questo intervento.

Cause accertate nel codice precedente:

- Dopo login la navigazione puntava sempre all’onboarding, senza leggere il flag persistente del profilo.
- Era conservato soltanto il token di accesso: mancavano rinnovo, bootstrap centralizzato, logout e separazione delle cache al cambio account.
- Il caricamento di un profilo assente poteva creare implicitamente un profilo durante una lettura.
- Il Feed ripartiva con categoria `book`.
- La conferma email non era rappresentata come fase distinta dall’accesso riuscito. Durante la prova reale, una registrazione riuscita mostrava anche un vecchio messaggio di sessione scaduta, inducendo a interpretarla come fallita.

Prova reale attuale: l’utente ha registrato un account dedicato, ricevuto la mail e confermato l’indirizzo. Una lettura aggregata ha confermato un nuovo account con profilo e conferma email. Il tentativo successivo nell’app ha mostrato «Email o password non corrette». Anche l’utente ha confermato l’errore sulla password e chiesto di andare avanti. **Non è dimostrato perché la credenziale non coincida; non è dimostrato un difetto Supabase.** Nessun ulteriore tentativo o reset effettuato dall’agente.

La lentezza segnalata non è stata quantificata con una prova autenticata riuscita: non si dichiara risolta. L’attesa ora ha un messaggio visibile; questo non equivale a una riduzione dei tempi.

## B. Comportamento implementato

- Accesso e registrazione separati; attesa, errori e conferma email visibili. Nessun accesso simulato o fallback automatico tra registrazione e login.
- All’avvio si recupera la sessione e si verifica il profilo prima di scegliere login, onboarding o Feed.
- Il flag esistente `onboarding_completed` decide la destinazione. Il completamento è confermato rileggendo il profilo; un onboarding già completato non riscrive le preferenze.
- L’assenza del profilo è un 404 esplicito `profile_missing`; soltanto tale risposta consente l’inizializzazione autenticata. Errori di rete/DB non diventano “profilo assente”.
- Sessione con access token, refresh token e scadenza; rinnovo condiviso tra richieste concorrenti, al ritorno in primo piano e prima della scadenza. Le letture possono essere ripetute una sola volta dopo 401. **Le mutazioni non vengono reinviate automaticamente.**
- Logout locale immediato, cancellazione cache, annullamento delle richieste del precedente account e rifiuto delle risposte tardive. Un errore remoto di logout viene segnalato.
- Destinazione iniziale Film. Non è stata introdotta la memorizzazione generale della categoria scelta.
- Collegamento di recupero password predisposto; resta indisponibile con spiegazione finché manca un redirect verificato. Il callback verifica la sessione prima di presentare il cambio password. Nessun recupero reale eseguito.

## C. File e configurazione

Percorsi relativi alla base `<WORKSPACE>`.

| File | Intervento di questo sprint |
|---|---|
| `frontend/services/session-manager.ts` (nuovo) | Bootstrap, persistenza, rinnovo, profilo verificato, confine tra account, logout |
| `frontend/services/session-api.ts` (nuovo) | Bearer, annullamento e risposte obsolete, gestione 401 senza replay di mutazioni |
| `frontend/services/api.ts` | Client Auth separato e integrazione del gestore unico |
| `frontend/components/AuthGate.tsx` (nuovo) | Attesa, errori recuperabili e protezione della navigazione |
| `frontend/app/_layout.tsx` | Avvio sessione, rinnovo, pulizia cache e smontaggio dello stato precedente |
| `frontend/app/index.tsx`, `frontend/app/login.tsx` | Entrate distinte, registrazione, conferma email, errori e recupero |
| `frontend/app/auth/callback.tsx` (nuovo) | Ritorno da link Auth e modulo recupero; frammento rimosso dall’URL |
| `frontend/app/onboarding.tsx` | Conferma persistente, errori visibili, protezione invii |
| `frontend/app/tabs/_layout.tsx`, `frontend/app/tabs/profile.tsx` | Route protette, profilo verificato e logout |
| `frontend/app/tabs/feed.tsx` | Categoria iniziale Film e accessibilità del pulsante profilo; conservate le protezioni del salvataggio |
| `backend/app/api/routes/auth.py`, `backend/app/auth/supabase.py`, `backend/app/schemas.py` | Contratti sessione/registrazione, refresh/logout, recupero e identità verificata |
| `backend/app/api/deps.py`, `backend/app/api/routes/profile.py` | Lettura senza creazione implicita; inizializzazione esplicita per identità validata |
| `backend/app/api/routes/onboarding.py` | Protezione delle preferenze quando onboarding già concluso |
| `backend/app/config/settings.py` | Parametro opzionale `AUTH_REDIRECT_URL` |
| `backend/app/main.py` | Errori di validazione Auth senza riportare valori immessi |
| `frontend/tests/session-manager.test.cjs`, `session-api.test.cjs`, `auth-flow-server.cjs` (nuovi) | Test e server locale isolato per le prove UI |
| `backend/tests/test_auth_flow.py` (nuovo) | Contratti Auth e protezioni profilo/onboarding con dipendenze simulate |

Nessun aggiornamento di dipendenze o lockfile. Riparato soltanto il riferimento al Python installato nell’ambiente locale `.venv-audit`, mantenendo i pacchetti esistenti.

Configurazione: backend avviato dalla radice del repository, che carica `.env`; variabili di processo prevalgono. `DATABASE_CREATE_TABLES=false`. Frontend avviato da `frontend`, con `EXPO_PUBLIC_API_BASE_URL` diretto al backend locale reale. Nessuna modifica a `.env`, credenziali o impostazioni amministrative Auth. `AUTH_REDIRECT_URL` assente. Le chiavi Supabase sono usate dal backend; nessuna chiave privilegiata aggiunta al bundle frontend.

## D. Verifiche e criteri

“Simulato” significa interfaccia Expo reale con server locale di test, senza Supabase, email o database. Non vale come collaudo end-to-end reale.

| Criterio | Stato | Evidenza e limite |
|---|---|---|
| Apertura senza sessione | superato | UI locale: scelta accesso/registrazione; nessuna richiesta protetta anticipata nei test |
| Credenziali errate | superato | UI reale: messaggio comprensibile, nessun ingresso; riprodotto anche in simulazione |
| Registrazione e conferma email | superato | Account reale creato dall’utente, mail ricevuta, conferma verificata con aggregato; ritorno automatico nell’app non verificato |
| Login reale esistente senza onboarding ripetuto | bloccato | Credenziali valide non disponibili nella prova attuale; passaggio diretto al Feed verificato soltanto con account A simulato |
| Nuovo account: accesso e onboarding completabile | bloccato | Account reale confermato, login rifiutato; percorso completo verificato soltanto con account B simulato |
| Onboarding dopo ricarica | bloccato | Nel simulato: prima incompleto resta onboarding, dopo completamento resta Feed; prova reale non eseguita |
| Sessione valida e profilo dopo ricarica | bloccato | Superato in UI simulata e test unitari; prova precedente reale non sostituisce il collaudo del nuovo flusso |
| Scadenza/rinnovo | non verificato | UI simulata: refresh riuscito e refresh non valido; test single-flight e rotazione passano. Rinnovo reale non provato |
| Errore rete/backend durante lettura profilo | superato | Simulato: errore visibile, sessione conservata, zero creazioni di profilo; “Riprova” recupera senza login |
| Logout e route protette | superato | UI simulata: uscita, navigazione diretta protetta respinta, dati A rimossi. Logout reale del nuovo flusso non provato |
| Cambio account e risposta tardiva | superato | UI simulata A→B senza nome/gusto A; test di risposta tardiva e 401 tardivo senza alterare B. Isolamento reale tra due account non provato |
| Feed Film dopo il percorso | bloccato | Card sintetica visibile nella UI simulata; catalogo/Feed reali verificati nel passaggio precedente, non nuovamente dopo questo login |
| TypeScript e test | superato | `npm run typecheck`; 20 test frontend, inclusi 4 precedenti sul salvataggio; 12 test backend, tutti superati |
| Avvio e connessione DB | superato | Backend aggiornato avviato, `/health/db` HTTP 200 con `ok=true`; frontend aggiornato su 8081 e modulo reale Accedi osservato |
| Recupero password reale | bloccato | Redirect locale/allowlist progetto non verificati; endpoint restituisce errore esplicito senza inviare mail |

Comandi: `node --test tests/session-manager.test.cjs tests/session-api.test.cjs tests/decision-save.test.cjs`; `python -m unittest discover -s backend/tests -q`. Test backend con chiamate esterne e DB sostituiti. `git diff --check` senza errori di whitespace; soli avvisi Git LF/CRLF.

Verifica mirata del codice: il backend deriva l’identità dalla chiamata Supabase `/user` con Bearer; profilo/onboarding usano tale identità, non un `user_id` arbitrario del client. La connessione DB privilegiata continua a bypassare RLS: **nessuna prova completa di isolamento tra utenti o policy**.

## E. Dati di test

Un solo nuovo account reale dedicato, inserito e confermato dall’utente; profilo presente, onboarding non completato nell’ultima verifica. Nessuna password o identificativo personale riportato. Nessuna cancellazione. Nessuna modifica a preferenze/onboarding dell’account personale.

Account A/B, token e card sintetici confinati ai file di test e al server locale isolato su 18001, usato soltanto dall’istanza Expo di prova su 8082. Entrambi i processi di prova arrestati e scheda di prova chiusa. L’app lasciata aperta su 8081 usa il backend reale su 8000. Nessuna nuova decisione, Super o scrittura Vault.

## F. Limiti e dipendenze residue

1. Il primo blocco reale è il login rifiutato per credenziali non valide. Nessun bypass, reset o nuovo account aggiuntivo.
2. Il recupero richiede configurazione verificata: `AUTH_REDIRECT_URL` locale e URL corrispondente consentito nelle impostazioni Supabase. Proposta minima per sviluppo web: callback dell’app locale `/auth/callback`; verificare origine/porta effettive e allowlist prima di abilitarlo. Impatto: destinazione dei link di conferma/recupero, senza disabilitare conferma email o cambiare chiavi. Non applicato.
3. Callback e cambio password hanno test di contratto, non una prova reale da email. Il callback implementa il frammento di sessione del flusso implicit: flussi alternativi PKCE/code e mobile non sono certificati.
4. Scadenza reale del token, revoca/logout reale e isolamento tra account richiedono collaudi dedicati. La cache UI simulata non certifica RLS.
5. Expo segnala disallineamenti preesistenti delle versioni React Native e vector icons; non aggiornati in questo sprint. Nessun collaudo su dispositivo mobile.
6. **LONG_VIEW + Like e doppio aggiornamento del gusto restano aperti.** Nessuna idempotenza o semantica della decisione dichiarata risolta.

## G. Roadmap beta Film

Conservati: backend/DB avviabili, catalogo Film reale, percorso Like persistito/riletto verificato precedentemente e protezioni UI del salvataggio. Implementati ora ingresso, sessione, onboarding e separazione delle cache; superati i test locali, manca accettazione reale del nuovo flusso. Non ancora dimostrata una beta pronta: accesso reale completo, recupero configurato e aggiornamento gusto coerente restano passaggi concreti. Nessuna percentuale stimata.

## H. Prossimo intervento e Sprint 2

**Un solo prossimo intervento minimo:** rendere utilizzabile il recupero dell’account di test già confermato, verificando il redirect locale e l’allowlist Supabase, poi lasciando all’utente apertura mail e inserimento della nuova password direttamente nell’app. Criterio: link ricevuto e valido apre GAAS, l’utente imposta la password, accede con lo stesso account, completa onboarding e ricarica ritrovando sessione/profilo/Feed Film. Non richiede nuovi utenti, migrazioni o decisioni.

Prima di chiudere Sprint 1 occorre anche ripetere accesso dell’account esistente già completo e logout/cambio tra due account reali disponibili, senza modificare le sue preferenze. Nessuna chiusura basata soltanto sui test simulati.

Sprint 2 consigliato, dopo l’accettazione dell’accesso: circoscrivere LONG_VIEW + Like e gli effetti sul gusto. Dipendenza: definizione esplicita della semantica dei due eventi e stato precedente verificabile. Accettazione: una sequenza osservata non aggiorna due volte il gusto per lo stesso segnale intenzionale; test separati di retry e duplicati, senza chiamarli già risolti. Ranking, Top 3 e redesign restano fuori dal primo intervento.

Riferimenti tecnici ufficiali consultati: [sessioni Supabase](https://supabase.com/docs/guides/auth/sessions), [autenticazione e recupero password](https://supabase.com/docs/guides/auth/passwords), [contratto Auth](https://raw.githubusercontent.com/supabase/auth/master/openapi.yaml). Nessun push, deploy, migrazione, modifica policy, ingestion o chiamata LLM a pagamento.
