> Copia per il repository: dati personali, identificativi e percorsi della macchina rimossi. I risultati restano riferiti alla data del rapporto.

# GAAS — ricognizione verificata del 15 novembre 2026

## A. Base identificata e conservazione

- Workspace della chat: `<WORKSPACE>`. All'inizio conteneva solo `.git`: ramo `master`, nessun commit, nessun remote, nessun file applicativo.
- Copia storica con Git: `C:\Users\aless\Documents\Codex\2026-06-08\https-github-com-gaasdev1-gaas-final\work\gaas-final`.
- Ramo: `codex/supabase-backend`; commit `fa88825556204d1ccd9b1da912a8759431ce354a` (`Map swipe action enum`). Remote `origin`: `https://github.com/gaasdev1/gaas-final.git`.
- La copia storica ha **12 file modificati, non committati**, con 729 inserimenti e 139 eliminazioni rispetto al commit. È stata preservata senza modifiche.
- Copia di lavoro recuperata: `<WORKSPACE>`. Contiene gli stessi file tracciati, verificati byte per byte dopo le prove, e la configurazione locale ignorata da Git. Mantiene ramo, commit e le 12 modifiche storiche.
- Riferimento remoto separato: `gaas-final-reference`, clone del ramo indicato, sullo **stesso commit**. Il clone non include le 12 modifiche locali: il remoto da solo perderebbe quel lavoro.
- Seconda copia storica: `C:\Users\aless\Documents\Codex\2026-06-08\tu-hai-accesso-al-mio-git\gaas-final-codex-supabase-backend`. Non ha `.git`. Presenta 14 file sorgente diversi dal riferimento remoto dopo normalizzazione dei fine riga; non è stata sovrapposta alla base recuperata.
- Nessun `AGENTS.md` applicabile trovato negli antenati controllati o nel codice dei due progetti. Le istruzioni nelle dipendenze non sono istruzioni del progetto.

Le 12 modifiche conservate sono:

```text
.env.example
backend/.env.example
backend/app/api/routes/feed.py
backend/app/api/routes/onboarding.py
backend/app/api/routes/swipes.py
backend/app/api/routes/top3.py
backend/app/recommendation/engine.py
backend/app/schemas.py
frontend/app/tabs/favorites.tsx
frontend/app/tabs/feed.tsx
frontend/components/ContentCard.tsx
frontend/types/content.ts
```

## B. Inventario delle implementazioni

I percorsi seguenti sono relativi a `gaas-recovered`. Le tabelle sono quelle **referenziate dal codice**, non uno schema live verificato.

| Area | Stato | Evidenza: file, route, tabelle | Cosa resta |
|---|---|---|---|
| Avvio backend | verificato funzionante | `backend/app/main.py`, `backend/Dockerfile`, `requirements.txt`; FastAPI avviato con Python 3.12; `GET /health` restituisce il servizio atteso; OpenAPI espone le route implementate | Avvio verificato senza Docker; dipendenza DB non funzionante |
| Avvio frontend | verificato funzionante | `frontend/package.json`, `package-lock.json`, `app.json`; `npm ci`, `npm run typecheck`; Metro avviato e bundle web compilato/servito | Non verificati interazione grafica, telefono fisico o build nativa |
| Auth e profilo | bloccato da accesso/configurazione | `backend/app/auth/supabase.py`, `api/deps.py`, `api/routes/auth.py`, `profile.py`; `frontend/app/login.tsx`, `services/api.ts`; `/auth/register`, `/auth/login`, `/auth/token`, `/profile`; Supabase Auth e `profiles` | Host Auth irrisolvibile; nessun account reale verificato; controllo/creazione profilo e refresh della sessione non provati |
| Catalogo | implementato ma non verificato | `models/entities.py`, `api/routes/search.py`, `trending.py`, `recommendations.py`; `/search`, `/search/semantic`, `/trending`, `/recommendations`; `content`, `genres`, `tags`, `content_genres`, `content_tags` | Contenuti effettivi, tassonomie, copertine, tipi e provenienza da verificare sul DB; semantic search delega alla ricerca testuale |
| Ingestion | parziale | `api/routes/ingestion.py`; `/admin/ingestion/run`, `/seed`, `/logs`; legge il conteggio di `content`. Restano `services/external_clients.py`, `ingestion/normalizers.py`, `seed_data.py` | Le route dichiarano ingestion disabilitata/skipped; nessun job attivo verificato; nessuna ingestion eseguita |
| Feed | implementato ma non verificato | `api/routes/feed.py`, `recommendation/engine.py`, `frontend/app/tabs/feed.tsx`; `/feed`, `/feed/next`; `content` e tassonomie, `swipes`, `watchlist`, `user_preferences` | Query reali e filtri implementati; senza token restituisce 401; impossibile caricare una card reale con configurazione attuale |
| Decisioni/swipe | implementato ma non verificato | `api/routes/swipes.py`, `interactions.py`, `schemas.py`, `frontend/app/tabs/feed.tsx`; `POST /swipes`, `POST /interaction`; upsert in `swipes`, aggiornamento `user_preferences`, eventuale `watchlist`, commit esplicito | Nessuna scrittura effettuata; verificare vincoli, enum, isolamento utente e rilettura. Lo stato UI delle decisioni è volatile; il Feed esclude gli ID già salvati. Non risulta una route dedicata alla cronologia degli swipe |
| Sessioni | parziale | `api/routes/sessions.py`; `POST /sessions`, `GET /sessions/active`, `POST /sessions/{id}/abandon`; nessuna tabella di sessione usata | ID generato a ogni risposta, conteggio 0, abbandono senza scrittura; non persistono sessioni |
| Top 3 | parziale | `api/routes/top3.py`, `recommendation/engine.py`; `GET /top3/{session_id}`; `content`, tassonomie, `swipes`, `watchlist`, `user_preferences` | Ranking e soglia implementati; session_id non caricato dal DB, conteggi globali dell'utente; nessuna persistenza del risultato o appartenenza alla sessione verificata |
| Gusto e preferenze | parziale | `api/routes/onboarding.py`, `profile.py`, `recommendation/engine.py`, `models/entities.py`; `/onboarding`, `/onboarding/status`, `/profile/taste`; `profiles`, `user_preferences` | Onboarding e aggiornamento pesi hanno commit; live non provato. Adapter legacy per tag/mood restituiscono dizionari vuoti e setter senza scrittura; motore recuperato scrive i segnali in `genre_weights` |
| Super e Vault | parziale | `api/routes/swipes.py`, `favorites.py`; `POST /swipes`, `GET/POST/DELETE /favorites`; `swipes`, `watchlist`; `frontend/app/tabs/favorites.tsx` | Salvataggio e rilettura Vault implementati ma non provati. Super collassa su action=like; quota backend conta aggiunte giornaliere a watchlist, UI conta Super nello stato locale |
| Intento e chat | parziale | `api/routes/ai_intent.py`, `services/ai_intent_service.py`, `frontend/app/tabs/feed.tsx`; `POST /ai/intent/chat`; nessuna tabella chat/intento usata | Parser locale e opzione OpenAI esistono; nessuna chiamata eseguita. `intent_session=None`; cronologia UI volatile; nel Feed boost/exclude vengono letti, `session_id`/`intent_session_id` inviati dal client non vengono elaborati |
| Database live | bloccato da accesso/configurazione | `app/db.py`, `models/entities.py`, `sql/migrations/README.md`; pooler raggiunto ma rifiuta il tenant configurato | Schema, vincoli, enum, policy e contenuti live non ispezionabili |
| Migrazioni versionate applicative | assente dopo ricerca | `git ls-files backend/sql`: solo `init.sql` e `migrations/README.md`; il primo crea soltanto l'estensione vector | Non esiste nel repository una migrazione che ricostruisca lo schema Supabase documentato; nessuna migrazione applicata |
| Suite di test applicativa | assente dopo ricerca | Ricerca dei file e dei manifest nelle basi esaminate; script frontend `typecheck` presente; nessuna suite backend/frontend trovata | Il typecheck non prova comportamento, persistenza o integrazione |

## Configurazione effettivamente caricata

`SettingsConfigDict(env_file=".env", extra="ignore")` risolve `.env` rispetto alla **directory corrente**, non alla posizione di settings.py. Le variabili di processo prevalgono; `get_settings()` è memorizzato in cache.

- Il Compose previsto dal README inietta `../.env` nei servizi API/worker. Docker è installato ma il daemon Linux non è disponibile; Compose non è stato avviato.
- Per la prova diretta è stata usata la root `gaas-recovered` con `--app-dir backend`, quindi il `.env` recuperato viene caricato davvero. `DATABASE_CREATE_TABLES` è stato inoltre forzato disabilitato nel solo processo di avvio.
- `backend/.env` è assente. Lanciare direttamente da `backend` senza iniezione esplicita delle variabili userebbe i default, perdendo Auth e destinazione DB recuperati.
- Nel processo iniziale non erano presenti variabili Supabase/DB/Expo/OpenAI pertinenti. Nel frontend non c'è `.env`: `EXPO_PUBLIC_API_BASE_URL` è assente e il client usa il fallback localhost previsto dal codice.
- Il `.env` recuperato è byte-identico ai due `.env.example` locali modificati. I loro valori non sono stati riportati né copiati nel rapporto. Gli esempi del clone remoto sono differenti.

Presenza nel `.env` recuperato, senza valori:

| Nomi delle variabili | Presenza |
|---|---|
| `DATABASE_URL`, `DATABASE_SSL`, `DATABASE_SSL_VERIFY`, `DATABASE_CREATE_TABLES`, `DATABASE_POOL_SIZE`, `DATABASE_MAX_OVERFLOW`, `DATABASE_POOL_RECYCLE_SECONDS` | presenti |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | presenti; validità non dimostrata |
| `APP_ENV`, `APP_NAME`, `API_BASE_URL`, `REDIS_URL`, `JWT_SECRET_KEY`, `JWT_ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES` | presenti |
| `TMDB_BASE_URL`, `TMDB_IMAGE_BASE_URL`, `ANILIST_API_URL`, `JIKAN_API_BASE_URL`, `RAWG_BASE_URL`, `GOOGLE_BOOKS_BASE_URL`, `OPEN_LIBRARY_BASE_URL`, `SPOTIFY_TOKEN_URL`, `SPOTIFY_API_BASE_URL`, `OPENAI_EMBEDDING_MODEL` | presenti |
| `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` | presenti; non testati |
| `OPENAI_API_KEY`, `TMDB_API_KEY`, `RAWG_API_KEY`, `GOOGLE_BOOKS_API_KEY`, `POSTHOG_API_KEY` | dichiarati ma vuoti |
| `LLM_PROVIDER`, `OPENAI_MODEL`, `DATABASE_STATEMENT_CACHE_SIZE`, `EXPO_PUBLIC_API_BASE_URL` | assenti dal file; si applicano i default previsti dove esistono |
| `REFRESH_TOKEN_EXPIRE_DAYS`, `POSTHOG_HOST` | presenti ma non dichiarati in Settings; ignorati da questa configurazione |

Auth usa publishable key, con fallback anon; la service-role non è usata dal flusso Auth della base recuperata. Il vecchio generatore JWT in `auth/security.py` esiste ma non è chiamato dalle route Auth correnti. Il client salva il token Supabase in AsyncStorage: questo è storage del token reale, non un token demo. Non è implementato nel client esaminato un flusso di refresh token.

## C. Evidenze e limiti

### Prove eseguite

| Prova | Esito osservato |
|---|---|
| Clone ramo GitHub e confronto | Stesso commit della copia storica; 12 modifiche locali aggiuntive preservate |
| `npm ci --no-audit --no-fund` | Completato dal lockfile, 966 pacchetti; lockfile identico all'originale |
| `npm run typecheck` | Superato |
| Installazione `backend/requirements.txt` in ambiente isolato Python 3.12.14 | Completata; `pip check` senza dipendenze rotte |
| FastAPI con Uvicorn, senza creazione tabelle | Avviato; OpenAPI disponibile con le route dell'inventario |
| `GET /health` | 200, `ok=true`, servizio gaas; prova il processo, non il DB |
| `GET /feed` e `GET /profile` senza token | 401, Not authenticated; non è un test di account reale |
| `GET /health/db` | 500 |
| Connessione diretta Postgres con configurazione recuperata | `InternalServerError`, SQLSTATE `XX000`: `tenant/user … not found` |
| `GET` Supabase Auth settings con la chiave configurata | Nessuna risposta HTTP: risoluzione DNS fallisce (`getaddrinfo failed`, errore 11001) |
| Expo web, `GET /` | 200, documento HTML servito |
| Richiesta bundle Expo Router web a Metro | 200, bundle compilato di 9.850.082 byte |

I primi tentativi di connessione locale erano ostacolati dal contesto di esecuzione limitato; avvio e richieste sono stati ripetuti nello stesso contesto con rete abilitata. Gli errori Supabase sopra sono stati confermati anche con rete abilitata: non vengono attribuiti al sandbox.

I server di prova sono stati fermati. Sono rimasti le dipendenze frontend e `.venv-audit/` non tracciata nella copia recuperata. Il repository include già file bytecode Python tracciati: quelli rigenerati durante l'avvio sono stati ricopiati dagli originali dopo l'arresto. Verifica finale: **nessuna differenza byte per byte fra file tracciati recuperati e originali**. I 12 file modificati restano gli stessi.

### Parti provvisorie nella base recuperata

- `api/routes/sessions.py:12-28`: sessione con UUID nuovo e conteggio fisso, nessuna scrittura; abandon restituisce ok senza persistenza.
- `api/routes/interactions.py:46`: dopo il commit restituisce sempre `decision_count=1`, target 10, session_completed falso e Top 3 vuota. La scrittura dell'interazione esiste; il riepilogo sessione è provvisorio.
- `frontend/app/tabs/feed.tsx:462-482`: avanza lo stato locale prima di attendere lo swipe; la richiesta asincrona non ha gestione d'errore. La scomparsa di una card non dimostra il salvataggio.
- `frontend/app/tabs/feed.tsx`: decisions, session, chat e contatore Super sono in memoria; nessuna idratazione della cronologia dopo ricarica. Il Feed lato server può escludere gli swipe persistiti, da verificare appena il DB torna accessibile.
- `recommendation/engine.py:248` e `frontend/components/ContentCard.tsx:76-81`: messaggi su profili vicini, reazioni e ascolti sono generati senza query sociali. Non sono prove di comportamento della comunità.
- `frontend/app/tabs/search.tsx:31`: conteggi sociali calcolati con formule fisse sull'indice.
- `ContentCard.tsx:20-26` e funzioni analoghe nel Feed: piattaforme suggerite per categoria, senza verifica di disponibilità per titolo.
- `frontend/app/tabs/feed.tsx:14`: avatar fisso da Unsplash.
- I punteggi di compatibilità/confidenza del motore recuperato sono euristiche calcolate su segnali e conteggi, non misure validate. Non sono casuali nella versione recuperata; il vecchio motore remoto contiene invece rumore casuale. Questo non prova né invalida da solo il resto dell'app.
- `ingestion/seed_data.py` contiene un catalogo demo legacy; le route correnti non lo caricano e dichiarano seed/ingestion skipped. Il contenuto effettivo del catalogo live resta sconosciuto.
- `models/entities.py`: adapter legacy per proprietà non persistite; `api/routes/analytics.py` accetta eventi senza salvarli.

### Differenze storiche da non applicare alla cieca

La seconda copia, senza Git, contiene `DEMO_TOKEN` e `DEMO_USER_ID` in `backend/app/api/deps.py`: accetta anche richieste senza token come utente demo. `frontend/services/api.ts` forza sempre quel token, ignorando l'access token reale. `swipes.py` e `favorites.py` ritornano ok senza scrittura per quell'utente; `interactions.py` ha un ramo demo analogo. Questi bypass **non sono presenti nella base recuperata**.

La stessa copia contiene anche lavoro distinto da valutare separatamente: alias film/movie e serie/tv, messaggi Auth più precisi, azioni watched/unseen e un diverso motore di ranking. `auth/supabase.py` aggiunge creazione utenti confermati tramite service-role. Nessuna di queste varianti è stata applicata. Non è dimostrato quale fosse cronologicamente l'ultima versione desiderata.

Non sono stati trovati file patch/diff o script PowerShell di progetto nelle basi esaminate. `infra/Nuovo Documento di testo.txt` è vuoto; `GAS.zip` contiene nove PNG, non codice. Nessuno script storico è stato eseguito.

### Lavoro da conservare

Adattamento ORM allo schema Supabase; Auth reale tramite Supabase; tassonomie caricate con selectin/join; gestione del transaction pooler; upsert swipe/watchlist; onboarding e aggiornamento pesi; motore di ranking locale recuperato; Feed e Vault collegati alle API; interfaccia Expo e lockfile. La seconda variante va conservata come fonte separata, senza incorporare automaticamente i bypass.

### Verifiche DB ancora bloccate

Non è stato possibile leggere `information_schema` né confrontarlo con i modelli. Restano sconosciuti: presenza/tipi/nullabilità delle colonne; enum `swipe_action`; vincoli `swipes_user_id_content_id_key` e `watchlist_user_id_content_id_key`; FK verso utente/contenuti; trigger profilo; RLS/policy e ruolo effettivo della connessione; contenuti, provenienza, copertine e tassonomie reali. Non è stata verificata alcuna scrittura o rilettura di swipe, preferenze o Vault. Non è stato generato uno snapshot schema live.

### Primo blocco del percorso richiesto

**Configurazione/accesso al progetto Supabase indicato dal `.env` recuperato.** L'host Auth non si risolve e il pooler rifiuta il tenant. Il blocco precede l'account reale; non è corretto diagnosticare ora come primo blocco Feed, swipe o schema. Non è dimostrato se il progetto sia stato rimosso, rinominato o se la configurazione sia diventata obsoleta.

Percorso osservato: account reale **bloccato** → card reale **non verificata** → decisione salvata **non verificata** → decisione riletta dopo ricarica **non verificata**.

## D. Un solo prossimo intervento

**Riallineare il solo `.env` locale della copia recuperata al progetto Supabase attivo.** File coinvolto: `gaas-recovered/.env`; nessuna modifica funzionale o migrazione prevista. Mantenere disabilitata la creazione automatica delle tabelle. Usare i dati corretti del progetto attuale attraverso la configurazione locale, senza riportare segreti in chat o nel repository.

Criterio di accettazione: riavviare dalla root recuperata; l'host Auth si risolve e `/auth/v1/settings` risponde con la chiave prevista; `/health/db` restituisce `ok=true`; una transazione di sola lettura consente di confrontare tabelle/colonne, enum e vincoli usati da Auth/Feed/swipe senza creare o modificare oggetti. Questo rimuove il blocco attuale e consente poi di verificare il percorso con un account reale.

Nessun push, deploy, cambio ramo, reset, migrazione, ingestion, chiamata LLM o modifica a dati reali effettuati.
