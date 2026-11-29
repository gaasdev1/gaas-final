# GAAS — errore al termine dell'onboarding

## Causa dimostrata

Il proxy inoltra già `/onboarding`. Il traceback del backend mostra invece `AttributeError: 'UserPreference' object has no attribute 'discovery_settings'` in `save_onboarding`, quando viene letto il campo per salvare le piattaforme. Anche una selezione vuota invia `platform_ids=[]` e percorre questo ramo.

Il modello ORM non mappava la colonna aggiunta dalla migrazione Discovery già applicata. Verifica live in transazione di sola lettura: `user_preferences.discovery_settings` esiste, tipo JSONB, NOT NULL; la SELECT ORM corretta senza righe viene compilata ed eseguita con successo. Nessuna migrazione necessaria.

Il punto osservato fallisce prima di impostare `onboarding_completed` e prima del commit. Non sono stati estratti token da Safari o identificati utenti per attribuire una lettura del profilo alla sessione iPhone. Il controllo `already_completed` continua a impedire che una conferma ripetuta sovrascriva preferenze già completate.

## Correzione

- `backend/app/models/entities.py`: aggiunta la sola mappatura JSONB `UserPreference.discovery_settings`, con default vuoto coerente con la colonna esistente.
- `backend/tests/discovery_database.py`: il fixture usa e getta rimuove questa colonna dalla baseline costruita con ORM, prima di provare la migrazione storica che la aggiunge. Questa operazione riguarda esclusivamente il database fisso di test `127.0.0.1:55432/gaas_sprint2`; nessuna modifica alla migrazione o allo schema Supabase.
- `backend/tests/test_onboarding_persistence.py`: persistenza reale nel PostgreSQL isolato con nuova riga e piattaforme vuote, riga preesistente e piattaforma selezionata, rilettura da nuova sessione, nessun duplicato e preservazione delle scelte dopo conferma ripetuta.

## Verifiche e applicazione

- **33 test pertinenti superati**, senza skip: onboarding, contratti Auth, proxy e apprendimento/profilo. Database reale soltanto nel container usa e getta; vocabulary sintetico nei nuovi test.
- Regressione estesa esplorativa: 50 passati su 52; due test storici Chat falliscono perché inviano `ChatRequest` senza il `request_id` ormai obbligatorio e ricevono `chat_reload_required`. Falliscono prima del percorso preferenze modificato. Documentati, senza ampliare questo intervento al contratto Chat; non si dichiara verde l'intera suite.
- Riavviato il solo backend tramite lo stesso launcher, dopo verifica dell'identità del processo. Parametri runtime confrontati con i precedenti e invariati: creazione tabelle disabilitata e TLS con verifica certificato/hostname conservati.
- Backend diretto e proxy iPhone `/health/db`: HTTP 200, `ok=true` dopo riavvio.
- Nessuna modifica frontend: build e TypeScript non ripetuti. Preview e certificato iPhone invariati in questo intervento.
- Nessuna scrittura applicativa reale eseguita dall'agente, migrazione, modifica delle credenziali, ingestion, chiamata AI, commit, push o deploy. Modifiche precedenti preservate.

## Esito e prossimo controllo

Implementato e verificato in isolamento; l'utente deve ancora confermare dalla schermata reale già compilata. Non è necessario registrarsi nuovamente né rifare volontariamente gli step: premere una sola volta Conferma preferenze. Accettazione reale: conferma del salvataggio, profilo riletto con onboarding completato e accesso al Feed.

Log senza nuove credenziali: `../gaas-varied-evidence-20261127/onboarding-targeted-tests.log`, `onboarding-tests.log`, `onboarding-runtime-verification.json`.
