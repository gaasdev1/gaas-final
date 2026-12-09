# GAAS — consolidamento da GitHub

1 dicembre 2026. Repository: https://github.com/gaasdev1/gaas-final.
Clone nuovo: `C:/Users/aless/OneDrive/Documents/ChatGPT/GAAS/gaas-consolidated-20261201`.
Branch dedicato: `codex/gaas-consolidamento-github-2026-12-01`, senza upstream per evitare push accidentali verso un ramo originale.

## Provenienza e base

Fetch effettivo di tutti i rami. Nessun AGENTS.md trovato nel clone, nei due alberi remoti o nei genitori applicabili.

| Riferimento verificato da GitHub | SHA |
|---|---|
| Analitica beta | `6b8a87a8c309c7ad83dd2e05ed64d907e81caf06` |
| Filtri / Match / modifiche Guido | `1cea864086665fd0c86dd050a2676186dd736d8a` |
| Antenato comune | `c81673046ca4d496c7bbe3f1f74f7f181d12cee6` |
| master, non scelto come base | `9a0534b9945037a0f9a5e6164bff76f9ccb6296e` |

I due rami hanno ciascuno un commit esclusivo dopo l'antenato comune. Master è indietro di11 commit rispetto a1cea864. La base scelta è1cea864 per conservare le modifiche applicative di Guido; su di essa è integrato6b8a87a. La data non è stata usata come criterio di completezza.

Unione a tre vie su branch dedicato. Nessun conflitto testuale. Revisionati i due file modificati da entrambi, `frontend/app/tabs/feed.tsx` e `frontend/services/discovery.ts`: conservati drain della coda, ampliamento dei generi e presentazione Chat; aggiunti gli osservatori analitici senza sostituire handler o interi file. Il codice applicativo backend risultante è identico a1cea864; è corretto soltanto un fixture di test descritto sotto. Nessuna risoluzione tramite selezione dell'intero file da un ramo.

## Funzionalità conservate

| Area | Origine / comportamento conservato | Verifica |
|---|---|---|
| Analitica separata | Collector e admin distinti, SQLite analitico, consenso per account, revoca, buffer volatile limitato, errori non bloccanti | Suite adattatore/HTTP e servizio; raccolta reale OFF |
| Compatibilità / Match | Motore compatibility-v2, supporto candidati, rivalidazione, scelta, ricevute e protezioni della presentazione ereditate dall'antenato comune | Regressioni backend e frontend; nessun peso o soglia modificati |
| Filtri | min_year/max_year e voto pubblico, validazione, Chat, preferenze, sessioni e rivalidazione | TypeScript e regressioni dedicate |
| Vault | Da guardare separato da Guardati; giudizi watched_* visibili anche senza bookmark, saved distinto, lettura di categorie non attive soltanto per ID posseduti | Test route e categorie, nessuna lettura live |
| Chat | Messaggio locale immediato, chiarimento readiness nella conversazione, riferimento esplicito, protezione da snapshot storici; osservazione analitica senza testo | Suite Chat e contratti |
| Coda / giudizi | drain prima del giudizio quando necessario, ricevute e ID conservati, esiti incerti non reinviati automaticamente | Test coda e nuovo test fra i due rami |
| Generi | Ampliamento previsto da Guido quando Feed vuoto per filtri restrittivi, senza eliminare gli altri criteri o reintrodurre decisioni escluse | Test di conservazione degli altri filtri |

Nota di prodotto: l'ampliamento automatico rimuove i generi positivi richiesti quando il caso previsto si verifica. È comportamento del ramo1cea864, conservato in questo consolidamento; non equivale a garantire che un genere esplicito resti un vincolo rigido in ogni stato. Eventuale modifica di questa scelta richiede intervento distinto, non è stata introdotta durante il merge.

## Verifiche sulla versione consolidata

- 264 test frontend passati, inclusa una nuova prova del confine drain/analitica.
- 8 test del servizio analitico passati: HTTP/SQLite sintetici, accesso admin, limiti e validazione.
- TypeScript passato; build Expo web riuscita.
- 50 regressioni backend pertinenti passate in20,937s sul DB isolato (zero skip): filtri, generi, Vault, giudizi, compatibilità, snapshot Chat, scelta e commit.

Il primo controllo frontend HTTP è stato bloccato dai permessi socket della sandbox; rieseguito con accesso locale autorizzato e passato. La suite backend generale di380 casi è stata avviata e poi interrotta per concentrare la validazione sui percorsi modificati: non viene dichiarata completata. La regressione mirata ha riprodotto un errore del test introdotto da Guido: avvio di guided.start senza preparare la migrazione guidata nel fixture disposable (503 guided_migration_required). Aggiunta la sola preparazione del fixture, con invalidazione della sua capability cache; nessuna modifica al codice applicativo o migrazione condivisa.

Dipendenze npm installate con `npm ci --ignore-scripts --no-audit --no-fund`, lockfile invariato; nessun nuovo pacchetto. Ambiente Python separato con requisiti del repository e pip check senza incompatibilità. Usato Python3.12 già installato: il tentativo iniziale su3.14 è stato interrotto per mancanza di wheel compatibili con le versioni bloccate, senza cambiare requisiti. Avvisi di deprecazione delle dipendenze npm esistenti non corretti fuori perimetro.

Export web finale `frontend/build/consolidated-github-20261201`, bundle3907157byte, SHA256 `366b379c13caa248ef610090bd687136d74e75847ffa79c262acebca0eb39a2e`. Flag pubblico analitica=false; build marker dedicato. Non è stato sostituito il processo di preview precedente e non si attribuiscono a questo clone le vecchie prove UI.

Nessun file .env o segreto copiato. Compatibility-v2 è verificabile con configurazione esplicita del processo e creazione automatica tabelle=false; il default del codice resta legacy. Non è stata inventata una configurazione di produzione nel clone. Il fatto che il bundle compili non dimostra quale policy caricherà un futuro backend: servirà impostare e verificare MATCH_COMPATIBILITY_POLICY=compatibility-v2 nell'ambiente scelto.

Le prove DB usano soltanto il contenitore esistente `gaas-sprint2-test`, immagine pgvector/pgvector:pg16, porta127.0.0.1:55432 e database disposable gaas_sprint2, con guardia nel fixture. Ricreazione schema e migrazioni esclusivamente in quel fixture sintetico. Nessuna scrittura o migrazione Supabase reale, nessuna chiamata AI a pagamento o ingestion.

Aggiunto soltanto un test di integrazione del confine fra analitica e drain: attesa della ricevuta indipendente da guasto analitico e conservazione dell'invio incerto. Le misure analitiche rigenerate dai test sono conservate negli artefatti locali esterni al clone; i file storici di evidenza importati da GitHub sono preservati.

## Cosa non è importato / verificato

Branding V11, logo e quattro icone: soltanto locali nella copia gaas-recovered, non presenti nei rami GitHub esaminati e non importati. Non richiesto qui il kit, nessuna importazione indiscriminata delle altre modifiche locali, comprese le successive correzioni delle interazioni del30novembre.

Restano aperti: collaudo autenticato reale del clone consolidato, Safari iPhone fisico, AI reale, configurazione di distribuzione e prerequisiti privacy/retention per raccogliere analitica sui tester. I test su account sintetici non certificano queste prove. Nessun push, deploy o aggiornamento dei rami originali.

Mappa: consolidamento sorgenti e controlli isolati completati; ambiente reale e dispositivo ancora da collaudare. Beta `[█░░░░░]`1/6 criteri A–F precedentemente chiuso(B), invariato; nessuna percentuale complessiva dedotta dal merge.
