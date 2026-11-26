# Avvio del collaboratore — checkpoint 26 novembre 2026

Repository: `gaasdev1/gaas-final`.
Branch di lavoro: `codex/gaas-motion-consolidation-2026-11-26`.
Il branch principale `master` non viene aggiornato da questa consegna.

## Recuperare il codice

Nuova copia:

```powershell
git clone --branch codex/gaas-motion-consolidation-2026-11-26 https://github.com/gaasdev1/gaas-final.git
cd gaas-final
```

Se esiste già una copia, controllare prima `git status` e conservare eventuali
modifiche. Poi, senza reset:

```powershell
git fetch origin
git switch --track origin/codex/gaas-motion-consolidation-2026-11-26
```

Creare un proprio branch per gli interventi successivi e proporre una PR;
evitare di lavorare direttamente sul principale.

## Configurazione e avvio

Usare Python 3.12 e il lockfile npm del frontend. Creare `.env` nella radice
copiando `.env.example` **solo se il file locale non esiste**. I valori reali
vanno configurati attraverso un canale privato concordato: non sono nel repository
e non vanno inseriti in issue, commit, screenshot o messaggi di errore pubblici.
Nessuna chiave privilegiata deve diventare una variabile `EXPO_PUBLIC_*`.

Avviare il backend **dalla radice**, che è anche la directory del file `.env`
caricato da Settings. Le variabili già presenti nell'ambiente possono prevalere
sul file. Conservare `DATABASE_CREATE_TABLES=false` e la verifica TLS; nessuna
migrazione deve partire automaticamente. Il progetto database condiviso ha già
le migrazioni applicate: non ripeterle per preparare una nuova postazione.
Per abilitare il coordinamento Chat, verificare con il responsabile del backend
la configurazione `DISCOVERY_CHAT_OPERATIONS_ENABLED` e il relativo schema.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

In un secondo terminale:

```powershell
cd frontend
npm ci
$env:EXPO_PUBLIC_API_BASE_URL = 'http://localhost:8000'
npm run web:serve
```

Aprire `http://localhost:8081`. Accedere personalmente nell'interfaccia con il
proprio account consentito; non riutilizzare token o storage della postazione
precedente. `/health` e `/health/db` aiutano a distinguere avvio e connessione DB,
ma non certificano Auth, RLS o l'intero percorso utente.

## Cosa contiene questo checkpoint

- Profilo: universo dei gusti, traguardi e presentazione degli editor.
- Scopri: header compatto, selettore misurato Film/Serie TV, poster/gradienti,
  azioni distinte e Chat vicino ai controlli.
- Onboarding: scene finite e completamento legato alla conferma reale.
- Per te: proposte finite, paging verticale e animazione della pagina attiva.
- Vault: biblioteca compatta, riassetto e dettaglio, senza nuove categorie.
- Match: apertura diretta dal risultato confermato, senza «Vedi le proposte»;
  oscuramento, annuncio, morph/rotazione 3D e riflesso. Durata attuale **3 secondi**.
  Il registro viene scritto al completamento/skip, non durante la preparazione.

Il Match propone il primo titolo della selezione backend; non salva una scelta
automaticamente. Ranking, soglie, Auth, database, code e ricevute non sono stati
modificati in questo checkpoint frontend.

## Verifica ripetibile

```powershell
cd frontend
npm run typecheck
node --test tests/*.test.cjs
```

Risultato alla consegna: **166 test superati**, TypeScript ed export web desktop
e telefono riusciti. Test e fixture sono isolati: non fanno chiamate AI né
salvano decisioni reali. Il test del lifecycle verifica che la scena sia ancora
attiva a 1,8 secondi e termini entro 3,05 secondi.

Non eseguire vecchi script PowerShell, ingestion, test distruttivi o migrazioni
per riprodurre una schermata. Le build e i log locali non sono versionati:
devono essere rigenerati dai sorgenti. Non usare un export vecchio per collaudare
il nuovo codice.

## Da verificare per primi

1. Collaudo visivo del Match nella build corrente e nell'app autenticata: durata,
   poster corretto, rotazione, riflesso, skip e azioni finali; nessuna nuova
   decisione solo per forzare una dimostrazione.
2. Cinque viewport web, testo ingrandito e movimento ridotto su Scopri, Per te,
   Vault, Profilo e Onboarding. Le gallerie contengono fixture/versioni storiche,
   non certificano automaticamente il checkpoint corrente.
3. iPhone fisico e prova di isolamento con due account reali. Il secondo account
   non era disponibile nei collaudi precedenti.

L'utente ha osservato il reveal precedente e chiesto di rallentarlo. La nuova
durata è verificata nei test; il collaudo visivo diretto è rimasto aperto per un
limite d'uso dello strumento browser. Non dichiarare beta pronta o 60 FPS sulla
base del solo numero di test.

Stato aggiornato: [STATUS](STATUS.md).
Dettagli e limiti: [Match diretto e durata](progress/GAAS-match-direct-2026-11-26.md),
[rifinitura visiva](progress/GAAS-cinematic-minimalism-2026-11-26.md),
[Match/Onboarding/Per te](progress/GAAS-targeted-motion-2026-11-26.md).
