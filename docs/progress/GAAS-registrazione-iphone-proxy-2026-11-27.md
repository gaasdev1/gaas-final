# Registrazione iPhone: correzione del proxy locale

## Causa riprodotta

L'utente vede «Il servizio non è raggiungibile» premendo Crea account. La build mobile usa `/api/auth/register`, ma il proxy HTTPS locale autorizzava solo login, token, refresh e logout per le route Auth. La richiesta era respinta con 404 prima di arrivare al backend.

Prova senza scritture: POST con JSON vuoto `{}`. Prima della correzione: backend diretto `/auth/register` → 422 (validazione), proxy iPhone `/api/auth/register` → 404. Il modulo vuoto non supera la validazione e non chiama Supabase signup.

## Modifica circoscritta

- `tools/phone_preview.py`: completata la lista esplicita delle route Auth già implementate con register, user, recover e password. Le ultime tre servono ai flussi esistenti di conferma sessione e recupero; non viene aperto genericamente `/auth/*`.
- `backend/tests/test_phone_auth_proxy.py`: confronto con il router Auth effettivo, rifiuto delle route sconosciute/amministrative e verifica delle route applicative già consentite.
- Riavviato soltanto il processo del proxy dopo averne verificato l'identità. Backend e frontend non modificati; stessa build `cinematic-content-phone-r4-20261127`. Il proxy genera nuovamente il certificato temporaneo: Safari può richiedere nuovamente la gestione dell'avviso locale.

## Verifiche

16 test isolati superati: proxy e contratti Auth con upstream/database simulati. Il primo tentativo nel sandbox si è fermato nel test asincrono; interrotto e rieseguito fuori dalle restrizioni socket Windows, con esito positivo. Nessuna registrazione reale nei test.

Controllo del servizio realmente riavviato, con certificato e hostname verificati:

| Route proxy | Richiesta priva di credenziali | Esito |
|---|---|---|
| `/api/auth/register` | POST `{}` | 422, backend raggiunto |
| `/api/auth/recover` | POST `{}` | 422, backend raggiunto |
| `/api/auth/password` | POST `{}` | 401, autenticazione richiesta |
| `/api/auth/user` | GET senza token | 401, autenticazione richiesta |
| `/api/health/db` | GET | 200, `ok=true` |

HTML servito identico all'export precedente. Nessuna modifica frontend: TypeScript e build non ripetuti. Nessuna modifica di schema, account, credenziali o dati; nessun commit, push o deploy. Tutte le modifiche preesistenti preservate.

## Stato e unico prossimo passo

Collegamento registrazione corretto e verificato; creazione account e consegna/conferma email **non ancora verificate realmente**. L'utente deve ricaricare Safari e riprovare la registrazione direttamente su https://192.168.1.29:8443. Criterio: il modulo riceve la risposta Auth corretta e, se richiesta, mostra conferma email; completare l'accesso senza condividere credenziali in chat.

Artefatti senza dati personali: `../gaas-varied-evidence-20261127/phone-auth-verification.json` e `phone-auth-tests.log`.
