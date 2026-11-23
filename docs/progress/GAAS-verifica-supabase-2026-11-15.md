> Copia per il repository: dati personali, identificativi e percorsi della macchina rimossi. I risultati restano riferiti alla data del rapporto.

# GAAS — accesso Supabase e compatibilità DB, 15 novembre 2026

## Esito

**Criterio di accettazione raggiunto:** Auth raggiungibile con la configurazione caricata dall'app; backend collegato al progetto indicato dall'utente; `/health/db` restituisce HTTP 200 e `ok=true`; schema confrontato in sola lettura. Nessuna modifica alla configurazione o al codice applicativo è stata necessaria.

Questo documento aggiorna le evidenze del rapporto `GAAS-ricognizione-2026-11-15.md`, che rimane conservato come ricognizione precedente.

## A. Causa dimostrata e incertezze

Il progetto previsto è quello del link dashboard fornito dall'utente. URL Auth, riferimento nel nome utente Postgres e claim delle chiavi JWT anon/service-role risultano coerenti con tale progetto. La chiave publishable è opaca: la sua appartenenza è stata verificata operativamente attraverso il servizio Auth di quel progetto.

Durante questo passaggio il DNS ha risolto correttamente tramite resolver locale, Google e Cloudflare. Auth ha inizialmente restituito HTTP 521 e successivamente HTTP 200, **senza modificare file, chiavi o destinazione**. La connessione DB effettiva dell'app ha poi avuto successo. Il blocco precedente non è quindi più riproducibile con la configurazione recuperata.

Non è stata accertata la causa amministrativa degli errori originari: non si può concludere se il progetto fosse sospeso, in ripristino o temporaneamente indisponibile. Il browser integrato richiedeva l'accesso al dashboard; il controllo amministrativo dello stato non è stato completato. Il progetto è ora operativo per le verifiche Auth e Postgres eseguite.

Un controllo diagnostico intermedio del DB era stato eseguito dalla cartella superiore: `get_settings()` caricava i default, non il `.env` recuperato. Il relativo errore di connessione è stato scartato come prova sul progetto Supabase. Tutte le verifiche DB conclusive e l'avvio Uvicorn sono stati eseguiti dalla root `gaas-recovered`.

## B. Base e file

- Repository: `<WORKSPACE>`.
- Ramo: `codex/supabase-backend`; commit `fa88825556204d1ccd9b1da912a8759431ce354a`.
- Le 12 modifiche locali preesistenti sono conservate. Rimane l'ambiente `.venv-audit/` non tracciato già presente.
- Nessun `AGENTS.md` applicabile trovato negli antenati o nel codice del progetto.
- Nessun file applicativo, `.env`, esempio di configurazione o lockfile modificato. Confronto hash dei 125 file tracciati prima/dopo: nessuna differenza.
- Nuovi artefatti fuori dal repository applicativo: questo rapporto, `gaas-live-schema.json`, `gaas-live-policies.json`, `gaas-live-grants.json` e `gaas-access-before-hashes.json`. Contengono metadati strutturali o hash, non credenziali o righe utente.

### Caricamento configurazione

| Componente | Caricamento e precedenza verificati |
|---|---|
| Backend diretto | `backend/app/config/settings.py`: variabili di processo prevalgono su `.env`; il file è relativo alla directory corrente; `get_settings()` è in cache |
| Avvio conclusivo | Directory corrente `gaas-recovered`; `uvicorn app.main:app --app-dir backend`; creazione tabelle disabilitata anche nel solo processo |
| Docker Compose | `backend/docker-compose.yml` inietta `../.env`; non è stato avviato in questo passaggio |
| Frontend | `frontend/services/api.ts` legge `EXPO_PUBLIC_API_BASE_URL`; se assente usa il fallback locale; invia il token utente a FastAPI |

| Variabile/file | Presenza e coerenza, senza valori |
|---|---|
| `.env` nella root recuperata | presente; usato nell'avvio conclusivo |
| `backend/.env`, `frontend/.env` | assenti |
| `SUPABASE_URL` | presente; HTTPS; progetto coerente |
| `DATABASE_URL` | presente; host pooler, porta, nome utente, password e database presenti; riferimento progetto coerente; connessione riuscita |
| `SUPABASE_PUBLISHABLE_KEY` | presente; formato riconosciuto; Auth la accetta |
| `SUPABASE_ANON_KEY` | presente; claim progetto/ruolo coerenti; Auth la accetta; JWT non scaduto |
| `SUPABASE_SERVICE_ROLE_KEY` | presente; claim progetto/ruolo coerenti; JWT non scaduto, ma richieste HTTP rifiutate con 401 |
| `DATABASE_CREATE_TABLES` | presente e disabilitata |
| `EXPO_PUBLIC_API_BASE_URL` | assente nel processo verificato; fallback del client applicabile |
| Override Supabase/DB/Expo iniziali nel processo | assenti |

La service-role non è usata dalle route Auth correnti: il backend usa publishable con fallback anon. Il suo rifiuto non impedisce le verifiche conclusive; non ne è stata ipotizzata la causa né effettuata una rigenerazione. Nessuna modifica viene proposta a questa chiave per sbloccare il percorso attuale.

Nel sorgente frontend non sono state trovate copie letterali della service-role o della password DB recuperate; non sono presenti variabili pubbliche Supabase/DB nel processo verificato. Le credenziali privilegiate restano nel componente backend. Questa ricerca è limitata alla copia e al processo esaminati, non ad altri deploy.

Il plugin Supabase aggiunto dall'utente risulta installato e la sua skill è stata letta. Gli strumenti di interrogazione Supabase non risultavano esposti fra quelli disponibili in questo turno; le verifiche sono state completate con la connessione già prevista dal progetto. Nessuna configurazione MCP o autorizzazione esterna è stata creata.

## C. Verifiche conclusive

| Verifica | Risultato |
|---|---|
| DNS Auth e pooler | risoluzione locale e tramite due resolver pubblici riuscita |
| Pooler: TCP e negoziazione TLS | connessione riuscita; TLS accettato |
| Auth `/auth/v1/health` | HTTP 200 |
| Auth `/auth/v1/settings` con chiave publishable caricata dall'app | HTTP 200 |
| Stesso controllo con anon recuperata | HTTP 200 |
| Backend avviato: `/health` | HTTP 200, `ok=true` |
| Backend avviato: `/health/db` | **HTTP 200, `ok=true`** |
| Backend `/feed?category=movie` senza token utente | HTTP 401; nessun bypass |
| Transazione di ricognizione | `SET TRANSACTION READ ONLY`; stato verificato `on` |
| Modelli ORM | tutte le 9 tabelle e le colonne richieste presenti; SELECT di tutti i modelli validate |
| Film | 20 righe `type=movie`, `source=tmdb`, con titolo non vuoto e copertina non vuota; nessuna riga `type=film` nel conteggio pubblico |
| Lettura ORM Film e tassonomie | 20 righe caricate con successo; 10 con collegamenti ai generi, nessuna con collegamenti ai tag |
| Schema API delle card | tutte le 20 righe superano `ContentOut.model_validate` |
| Trigger profilo | presente `on_auth_user_created`, evento INSERT su `auth.users`, funzione `handle_new_user()` |

Il controllo dei Film attesta dati di catalogo leggibili e serializzabili, con provenienza dichiarata TMDB. Non attesta disponibilità sulle piattaforme, validità remota di ogni immagine o verifica indipendente dell'ingestion.

### Compatibilità strutturale

Le tabelle usate dal codice sono presenti: `profiles`, `content`, `genres`, `tags`, `content_genres`, `content_tags`, `swipes`, `watchlist`, `user_preferences`.

Confrontati tipi e nullabilità con `backend/app/models/entities.py`: UUID, stringhe/text, date/timestamp con timezone, numerici, booleani, array di stringhe, JSONB ed enum risultano compatibili con i mapping esaminati. Le query ORM di lettura e la serializzazione Film sono riuscite.

- Enum `swipe_action`: `like`, `dislike`, `not_interested`, come nel modello.
- Vincoli richiesti dagli upsert presenti: `swipes_user_id_content_id_key`, `watchlist_user_id_content_id_key`.
- Unicità preferenze per utente presente; unicità username presente.
- FK di profilo, swipe, watchlist e preferenze verso `auth.users` presenti; FK dei contenuti presenti.
- Nel repository le migrazioni restano il README descrittivo e `init.sql` che crea l'estensione vector: non costituiscono uno storico completo dello schema esistente. Nessun file SQL o migrazione è stato eseguito.

### Policy e isolamento

RLS risulta abilitata su tutte le nove tabelle utilizzate dall'ORM. Sono state lette le policy e i grant accessibili:

- Catalogo e tassonomie: policy di lettura pubblica.
- `swipes`, `watchlist`, `user_preferences`: policy con predicati sull'uguaglianza tra `user_id` e `auth.uid()`; controlli di ownership per inserimento.
- `profiles`: lettura dei profili pubblici o propri; inserimento e aggiornamento del proprio profilo.

La connessione Postgres del backend ha **BYPASSRLS**, pur non essendo superuser. La riuscita delle query attraverso questa connessione **non prova l'isolamento fra utenti**: nelle route SQLAlchemy il filtro sull'utente autenticato rimane determinante. Non sono stati impersonati utenti, alterati ruoli/policy o provate scritture. Le policy sono state esaminate come metadati, non dichiarate funzionanti end-to-end.

## D. Incompatibilità e limiti residui

Nessuna incompatibilità strutturale bloccante trovata per le query e i mapping esaminati. Non è stata testata una INSERT/UPDATE/DELETE: enum e vincoli coerenti non dimostrano ancora la persistenza delle decisioni.

La service-role recuperata viene rifiutata dai servizi HTTP. È un problema distinto, documentato senza allargare l'intervento: non viene utilizzata dal percorso Auth corrente e la connessione DB prevista funziona.

Auth raggiungibile non significa login reale verificato. Non sono state fornite o utilizzate credenziali di un utente finale; `/profile`, Feed autenticato, salvataggio e rilettura di decisioni restano da verificare. L'eventuale creazione automatica di un profilo in `current_user` non è stata attivata.

## E. Un solo prossimo intervento minimo

**Verificare un accesso reale con profilo già esistente e caricare una card Film tramite il backend.** Usare il login dell'app, senza incollare password o access token in chat; verificare `/profile` e `/feed?category=movie` con la sessione reale. File da osservare: `frontend/app/login.tsx`, `frontend/services/api.ts`, `backend/app/api/deps.py`, `backend/app/api/routes/feed.py`; nessuna modifica funzionale prevista a priori.

Accettazione del prossimo passaggio: identità Supabase e profilo esistente corrispondenti; Feed autenticato restituisce almeno una card Film del catalogo che supera lo schema API; nessun bypass e nessun segnale di salvataggio dedotto dal solo movimento della UI. Il salvataggio/rilettura di una decisione richiederà un successivo test esplicitamente autorizzato a scrivere quel dato.

Il backend di prova è stato arrestato. Nessuna scrittura applicativa, migrazione, modifica di schema/policy, ingestion, chiamata LLM a pagamento, push o deploy è stata effettuata.
