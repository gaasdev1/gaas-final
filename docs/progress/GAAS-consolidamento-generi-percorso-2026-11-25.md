# GAAS consolidamento generi e percorso reale

Il percorso reale è riuscito: ingresso con sessione recuperata, card Film,
otto decisioni confermate, READY, scelta di **Totò Sapore e la magica storia
della pizza**, scelta riletta dopo ricarica. I tempi restano variabili: questa
verifica non dichiara la beta pronta.

## Base e versioni verificate

Repository `gaas-recovered`, ramo `codex/supabase-backend`, commit
`88efe32417c8c9b5f25404e1bf58700666b62dfb`. Modifiche preesistenti conservate;
nessun cambio ramo, reset, push o deploy. Nessun AGENTS.md applicabile trovato.

Baseline raccolta il 24 novembre sul bundle `entry-f19353df6ca528078f3c480c2bf4b7f5.js`.
Scritture e percorso reale del 25 novembre sul bundle
`entry-45cb6f49bbd977c9b4060b028b874ae7.js`; backend aggiornato durante il collaudo
per correggere il rifiuto delle proposte. Le successive modifiche frontend
riguardano deduplicazione dei metadati e testo delle motivazioni, senza cambiare
invio, ricevute, scelta o ranking.

Export finale effettivamente servito: `frontend/build/generi-finale-20261125`,
bundle `entry-ddb9ee68e661f685bc4a0823a94bba1e.js`. Index confrontato byte per byte
con HTTP e bundle osservato nel browser. Sulla build finale verificati recupero
sessione, card con controlli attivi, Profilo, selettori e filtri Film/TV.
Le nuove motivazioni sono verificate nei test; non è stata ripetuta un'altra
sessione di otto decisioni per osservarle su un nuovo READY finale.

## Generi senza duplicati

Causa dimostrata: il vocabolario del catalogo contiene 36 nomi; il vecchio editor
li usava come identità e traduceva soltanto l'etichetta. Nove etichette comparivano
due volte. La tassonomia comprende inoltre generi specifici Film/TV e composti:
non tutti i nomi vicini sono equivalenti.

| Origine catalogo → prima | Identità condivisa → etichetta → salvataggio e filtro |
|---|---|
| Animation + Animazione → due Animazione | `animation` → Animazione; un'opzione; il backend risolve il nome catalogo esistente, matching `animation` |
| Science Fiction + Fantascienza → due Fantascienza | `science-fiction` → Fantascienza; matching storico `fantascienza` conservato |
| Adventure + Avventura → due Avventura | `adventure` → Avventura; matching `adventure` |
| Action e Action & Adventure | `action` e `action-adventure` distinti; Azione e Azione e avventura; espansione storica del composto conservata |

Fonte unica `backend/app/config/genres.json`, letta da `discovery/genres.py` e
`frontend/services/genres.ts`. Identità, etichetta italiana e chiavi di matching
sono separate. Nessun record o UUID del catalogo è stato cancellato o sostituito.
La beta resta italiana; non è stato aggiunto un sistema multilingue.

Profilo reale: **27 opzioni, 27 etichette uniche**. Filtri reali: **19 Film** e
**17 Serie TV**, unici all'interno di ciascun gruppo inclusione/esclusione.
Onboarding, Chat, riepiloghi, card e classificazione usano lo stesso contratto.
Onboarding verificato in isolamento, senza riavviare quello dell'account reale.
Valori storici sconosciuti restano nell'editor e sono conservabili; nuovi valori
inventati sono rifiutati. Nuove inclusioni/esclusioni incompatibili sono impedite
con un messaggio, osservato anche nell'editor reale. Il conflitto storico
Fantascienza preferita/evitata resta leggibile e non viene risolto automaticamente.

## Mappa azioni e dati

| Azione | Dato persistito | Effetto verificato |
|---|---|---|
| Interesse / scarto | `swipes`, `decision_receipts`, `discovery_session_decisions` | Segnali della ricerca; non giudizi di consumo né preferenze permanenti |
| Salva nel Vault | `watchlist` | Un salvataggio indipendente; salvati da 5 a 6 |
| Già guardato | Ricevuta di consumo e stato guardato | Nessun giudizio positivo automatico; Vault conservato |
| Apprezzato → non apprezzato | Una riga corrente `swipes`, versioni e ricevute distinte | Il contributo precedente viene sostituito; Profilo da 3 apprezzati a 2 apprezzati e 1 non apprezzato |
| Ricerca temporanea | `discovery_states` e operazione Chat | Cambia intento, candidati e revisione; gusti invariati |
| Consenso permanente | `user_preferences.discovery_settings` e proposta accettata | Aggiunto soltanto il concetto Storico, riletto dopo ricarica; nessun altro concetto rimosso |
| Scelta | `discovery_sessions.chosen_content_id` | CHOSEN persistente, senza creare un interesse artificiale |

Otto ricevute per otto richieste e otto contenuti distinti, appartenenti alla
sessione corretta; zero righe duplicate per utente/contenuto. Alcuni titoli avevano
una vecchia decisione di un'altra ricerca: otto conferme non equivalgono a otto
nuove righe `swipes`. Il titolo usato per consumo e giudizio passa dalla versione
storica 1 alla 4 tramite interesse e due giudizi; resta salvato e guardato.
Commedia passa da peso 3 a 0,667; Animazione e Romantico da 3 a −0,5, secondo
la media dei giudizi correnti. Nessuna identità guadagnata prima o dopo: non è
stata inventata una celebrazione sotto la soglia prevista.

READY deriva da otto evidenze confermate, due dimensioni e stabilità sufficiente,
con policy invariata. Due delle tre proposte non erano tra gli otto titoli appena
valutati, inclusa la scelta. Le prove di giudizio successive invalidano il Feed
e portano alla nuova revisione: la scelta precedente resta nella sua sessione.
Scelta storica precedente e relative otto ricevute conservano gli hash iniziali.

LONG_VIEW osservativo, retry idempotente, doppio click, risposte tardive e cambio
account verificati nei test isolati pertinenti. Non sono stati provocati guasti
o reinvii duplicati sul database reale. Il segnale READY è apparso nel contenitore
reale; la garanzia di presentazione una volta è testata in isolamento, senza
certificare visivamente ogni fotogramma del transitorio reale.

## Chat reale e consenso

Provati: Animazione → Thriller entro 120 minuti; limite ridotto a 95; sostituzione
esplicita con sola Animazione entro 80; domanda informativa; proposta Musica
rifiutata; proposta Storico confermata e riletta. Candidati: 110 iniziali,
163 dopo il primo cambio, 44 dopo la sostituzione. La domanda informativa non
cambia intento, revisione o candidati; il modello dichiara indisponibile il dato
richiesto, senza inventarlo.

Difetto riprodotto: dopo il rifiuto testuale rimaneva il pulsante di consenso.
Correzione: operazione `decline_preference` che chiude la proposta nella storia,
senza cambiare gusti o ricerca; rifiuto breve esplicito deterministico, senza AI.
Verificato realmente che il pulsante scompaia e in isolamento che una vecchia
proposta non possa essere accettata dopo la chiusura. Nessuna preferenza viene
scritta prima del consenso. Storico rimane selezionato dopo ricarica; Musica no.

Nove operazioni Chat: otto COMPLETED, una FAILED per 503 del provider. Due
operazioni risolte per regole, sette hanno tentato il modello. L'errore è stato
riletto attraverso la route autenticata, senza reinviare il messaggio fallito;
nessun effetto applicativo. Una nuova proposta distinta è poi riuscita.
Nessun cambio modello o configurazione.

Navigazione a Profilo e ritorno a Scopri osservata con richiesta Chat in corso;
le azioni decisionali restano bloccate durante il cambio criteri. Il servizio
registra `model_db_released=1` dopo il rollback della sessione legata all'engine,
prima di Gemini. Il test con pool di una connessione verifica separatamente la
restituzione della connessione e le letture concorrenti; non è uno stress test
reale del provider.

## Tempi e limiti

Stesso PC, browser e viewport 874×678. La baseline è del 24 novembre, i campioni
finali del 25; stato utente e ricerca sono cambiati nel collaudo. Il confronto è
descrittivo e non dimostra un'accelerazione causata soltanto dalla modifica.
Tempi in secondi salvo indicazione; nessun p95 da campioni insufficienti.

| Misura | n | Mediana | Intervallo |
|---|---:|---:|---:|
| Ingresso caldo baseline, card e controlli | 3 | 2,99 | 2,40–3,61 |
| Ingresso caldo build finale, card e controlli attivi | 3 | 1,90 | 1,38–4,28 |
| Feedback swipe reale, inclusi storage locale e frame | 8 | 177,5 ms | 36–1.017 ms |
| Conferma decisione dal click, inclusa attesa in coda | 8 | 3,80 | 1,76–9,08 |
| API delle stesse otto decisioni | 8 | 2,86 | 1,72–4,54 |
| Tempo SQL cumulato nelle stesse decisioni | 8 | 2,00 | 1,13–3,29 |
| API Feed durante i cambi di ricerca | 4 | 0,636 | 0,457–0,771 |
| API Profilo, distinta dalla vista in cache | 8 | 1,39 | 0,675–2,64 |
| Profilo caldo visibile, limite superiore incluso controllo UI | 3 | 127 ms | 110–162 ms |
| Chat riuscita, totale API client, inclusi due casi deterministici | 8 | 3,55 | 1,92–7,41 |
| Scelta confermata | 1 | 4,57 | singolo campione |

Primo ingresso dopo riavvio backend sulla build intermedia: 4,68 s; primo
ingresso finale dopo invalidazione del giudizio: 5,50 s. Casi diversi dagli
ingressi caldi. Nella prima ricerca: risposta Chat 7,41 s, Feed successivo 0,77 s
e sessione confermata circa 1 s dopo il Feed: l'effetto completo va oltre il
solo tempo modello (circa 1,2 s in quella richiesta). L'errore 503 dura 9,89 s.

Obiettivi non stabilmente raggiunti: due ingressi finali su tre sotto 2 s;
feedback swipe non sempre sotto 100 ms; Feed sotto 800 ms nei quattro campioni
raccolti, senza prova del p95. Le conferme eseguono 15–20 query e il tempo SQL
è dominante. La metrica del feedback non separa ancora storage e attesa frame:
nessuna causa unica attribuita senza misura. Restyling, ranking e soglie preservati.

## Verifiche finali e copertura

**172 test backend isolati, 94 frontend, TypeScript ed export desktop/telefono
superati.** Corretta anche la collocazione di quattro test asincroni nella classe
che li esegue realmente: il precedente conteggio senza tale correzione non è
usato come prova. Nessuna AI reale nei test automatici.

Auth e DB reali raggiungibili; health DB `ok=true`. TLS 1.3 verificato con CA e
hostname previsti, hostname errato rifiutato. Creazione tabelle disabilitata.
Identità backend derivata dal token Supabase verificato; nessun `user_id` client
arbitrario. Cache, coda, bozze, avatar e presentazioni controllati per proprietario
nel codice e nei test. Secondo account reale non disponibile: isolamento reale
tra due account non certificato. Nessuna nuova scrittura avatar; origine dei due
aggiornamenti storici non ricostruibile, difetto non riprodotto e nessun ripristino.

Copertura dei criteri consolidati di questo sprint: **`█████░░░` 5/8**.
Non è una percentuale di completamento dell'app o un'autorizzazione al lancio.

| Criterio | Esito |
|---|---|
| Ingresso e recupero sessione | Verificato realmente |
| Generi e filtri coerenti | Verificato realmente e in isolamento |
| Chat e consenso | Verificato realmente, con 503 transitorio documentato |
| Azioni, giudizi e scelta persistente | Verificato realmente; guasti/retry isolati |
| Build e TLS | Verificato |
| Prestazioni stabili negli obiettivi | Aperto |
| Isolamento con secondo account reale | Aperto |
| iPhone fisico e accettazione della distribuzione | Aperto |

L'utente non può provare ora l'iPhone. Export telefono servito su
`https://192.168.1.223:8443`, con API relativa e certificato locale temporaneo;
index e proxy health verificati dal PC. Non equivale a collaudo Safari fisico.

## File e prossimo intervento

Backend: configurazione generi, `discovery/{genres,catalog,signals,store,
chat_operations,contracts,ai}.py`, route `discovery.py` e `onboarding.py`;
test `test_genre_contract.py`, `test_profile_learning.py`, `test_global_discovery.py`.
Frontend: normalizzatore generi e presentazione motivazioni; onboarding, Feed,
helper generi Profilo, editor preferenze/filtri, Chat, identità, card e dizionario
visivo; test generi, motivazioni, renderer e adattatore del tema.
Nessuna modifica a `db.py`, impostazioni TLS, algoritmo adaptive o ranking.
Virtualenv locale ricollegato al runtime Python installato, pacchetti conservati.
Artefatti grezzi e identificativi fuori dal repository, nella cartella sorella
`gaas-consolidamento-generi-20261124`.

Un solo prossimo intervento: ridurre i passaggi SQL seriali della conferma swipe
in `backend/app/discovery/decisions.py` e `guided.py`, partendo dalle 15–20 query
osservate. Accettazione: stessa transazione, identità, ricevute e risultati dei
test idempotenza, con riduzione misurata della latenza a parità di fixture e
nessuna conferma anticipata. Il feedback locale resta una misura separata.

Nessuna migrazione, modifica policy, ingestion, cancellazione storica, acquisto,
push o deploy in questo intervento.
