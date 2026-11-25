# GAAS — consolidamento finale, 24 novembre 2026

Il collaudo reale della Chat è riuscito dopo un solo cambio locale di modello.
Il modello precedente ha restituito sovraccarico e timeout; chiave, modello e
connettività erano validi. Nessuna migrazione è stata riapplicata.

## Base e configurazione

- Repository: `gaasdev1/gaas-final`, ramo `codex/supabase-backend`, base
  `88efe32417c8c9b5f25404e1bf58700666b62dfb`; al recupero Git era pulito.
- Nessun AGENTS.md applicabile trovato negli antenati e nel progetto.
- Backend avviato dalla radice del repository, con il virtualenv esistente.
  Settings legge `.env` nella directory corrente; le variabili di processo hanno
  precedenza. Il backend finale è stato riavviato dopo il cambio del modello.
- Auth, database e credenziali sono rimasti quelli già configurati. Nessun valore
  segreto è incluso in questo rapporto. Creazione automatica tabelle disabilitata;
  coordinamento persistente Chat abilitato; verifica TLS e hostname abilitate.

## Mappa del lavoro e avanzamento misurabile

| Controllo di questo consolidamento | Come è stato verificato | Esito |
|---|---|---|
| Regressione backend | 156 test su PostgreSQL locale isolato, inclusi coordinamento Chat e migrazioni locali di fixture | Verificato in isolamento |
| Frontend e build | 72 test, TypeScript, due export e confronto con le risposte HTTP della preview | Verificato |
| Chat reale | Informazioni, cambio temporaneo, card aggiornata e conversazione dopo ricarica | Verificato |
| Uso concorrente | Profilo ricaricato e Feed navigabile durante l'attesa Chat; saturazione con pool singolo simulata | Verificato, con limiti descritti sotto |
| Scelta e ricevute | Lettura autenticata della scelta storica; confronto in sola lettura di contenuto e hash delle otto ricevute | Verificato |
| TLS e ingresso | Connessione reale, controllo negativo hostname, health e campioni di ingresso finali | Verificato |
| iPhone fisico finale | Preview preparata; richiesta raggruppata inviata, utente ha dato priorità al blocco AI | Da completare |
| Secondo account reale | Non disponibile nelle prove precedenti; nessun nuovo accesso eseguito | Da completare |

Barra dei controlli sopra: **██████░░ 6/8 completati**.
Questa è una checklist del consolidamento, non una percentuale globale dell'app
né una certificazione di lancio. Le prove fisiche e tra account restano necessarie.

## Regressione e contratto AI

La prima esecuzione completa ha superato 154 test. Sono stati poi aggiunti due
test al coordinamento abilitato: un 503 deve chiudere l'operazione senza applicare
stato o riacquistare una chiamata con lo stesso ID; una risposta tardiva non deve
sovrascrivere preferenze confermate nel frattempo. La riesecuzione completa finale
ha superato **156 test in 70,72 secondi**, zero fallimenti e nessun test saltato.

Nel primo passaggio dei 156 test, il nuovo test sulle preferenze aveva
un'aspettativa errata: il salvataggio confermato aggiunge legittimamente un
messaggio alla conversazione. È stata corretta l'aspettativa per confrontare
versione, revisione, intento e conversazione con l'intero stato più recente.
Nessuna modifica al codice applicativo è stata necessaria per questo risultato.

La copertura comprende proprietà della ricevuta e del recupero, esclusione di una
seconda Chat, connessione restituita durante l'attesa, risposta salvata e replay
senza nuova chiamata al modello, cancellazione, timeout, crash, scadenza senza
subentro automatico, chiusura esplicita e blocco di risposte tardive, cambio
intento e preferenze più recenti. Modelli e autenticazione sono simulati nei test.
Non costituiscono una prova di isolamento tra due account Supabase reali.

Il database di test è solo `127.0.0.1:55432/gaas_sprint2`; la fixture verifica
host, porta e nome prima dei reset. Nessun reset o migrazione su Supabase.
La simulazione con una sola connessione ha riprodotto il vecchio timeout Profilo
e poi HTTP 200 per Profilo e Feed con il coordinamento nuovo. Le durate simulate
non sono prestazioni di produzione. I nove test del client AI sono stati inoltre
ripetuti con la configurazione locale finale: tutti superati, nessuna AI reale.

## Build effettivamente servita

- TypeScript superato; tutti i 72 test frontend superati, zero saltati.
- Desktop: `frontend/build/final-consolidation-20261124`, API locale, diagnostica
  esplicitamente abilitata per la sola lettura della scelta esistente.
- Mobile: `frontend/build/final-phone-20261124`, API relativa `/api`, diagnostica
  disabilitata. Nessuna modifica al frontend dopo questi export.
- Preview desktop su `http://localhost:8081`; il bundle osservato dal browser è
  `entry-d75f4716b548632d8784eaa07e1e517a.js`. I log del backend riportano il tag
  `final-consolidation-20261124` per le richieste reali.
- Gli index HTTP desktop e telefono corrispondono byte per byte agli export
  finali. La preview telefono inoltra al backend finale, non a un processo vecchio.

## Blocco AI e correzione minima

`gemini-3.1-flash-lite` risultava disponibile nei metadati, con la chiave esistente.
Una richiesta dall'app ha ricevuto HTTP 503; una successiva risposta informativa
è riuscita, ma la richiesta temporanea è terminata con HTTP 504 dopo il timeout
del modello. Anche una richiesta strutturata nativa ha restituito HTTP 503 con
stato `UNAVAILABLE` e messaggio di forte domanda sul modello. Questo dimostra un
blocco osservato a monte, non una chiave mancante o una migrazione assente.

Una verifica minima nativa era riuscita: da sola non dimostrava che cambiare
trasporto avrebbe risolto il problema. Nessun trasporto o fallback è stato aggiunto.
La [guida ufficiale Google](https://aistudio.google.com/docs/troubleshooting)
distingue gli errori transitori dagli errori di configurazione; GAAS conserva il
divieto di reinvio automatico, necessario per gli esiti incerti di questa prova.

Il modello leggero `gemini-3.5-flash-lite`, già elencato per la stessa chiave, ha
completato il contratto reale del client nel controllo diagnostico in circa 1,9 s.
È stato quindi aggiunto soltanto `GEMINI_MODEL=gemini-3.5-flash-lite` al `.env`
locale ignorato da Git. Nessuna chiave o altro parametro è stato cambiato.
Per ripristinare la configurazione iniziale basta rimuovere questo override:
prima era assente e veniva usato il default del codice. Nessuna copia di segreti
è stata creata per il ripristino. Non sono stati acquistati crediti.

## Collaudo reale con la configurazione finale

- Account già autenticato dedicato ai test; identità mantenuta dopo ricarica.
- Richiesta temporanea dall'interfaccia: Film di animazione entro 100 minuti,
  qualsiasi lingua e piattaforma, senza modificare gusti permanenti.
  `POST /discovery/chat`: HTTP 200, circa 6,04 s complessivi, fase Gemini 1,23 s.
  Revisione Feed 40 → 41 una sola volta; nuova card reale **Molletta il terribile**,
  1974, 94 minuti. Nessuno swipe eseguito.
- Richiesta informativa sulla nuova card: HTTP 200, circa 4,35 s complessivi,
  fase Gemini 1,36 s. Durata e trama mostrate; revisione rimasta 41.
- Le due risposte sono state rilette dalla conversazione dopo ricarica completa.
  Nessuna operazione pendente mostrata. Le durate sono campioni, non garanzie.
- Il Profilo è stato ricaricato e mostrato mentre l'interfaccia Chat indicava
  ancora l'attesa; Feed e card sono rimasti navigabili in una seconda scheda.
  `GET /profile`, `/profile/taste` e `/discovery/feed` hanno risposto HTTP 200.
  Non è una prova di carico o di tutti gli ordini temporali possibili. La garanzia
  di rilascio connessione durante il modello è verificata separatamente nei test
  isolati con pool di una sola connessione.
- Preferenze permanenti: hash identico prima, dopo il cambio temporaneo e dopo
  la risposta informativa. Nessuna conferma permanente eseguita.

La richiesta 503 è stata riletta dall'interfaccia con GET autenticato, risultando
`FAILED`, con bozza conservata e nessun replay. Quella in timeout è risultata
`UNCERTAIN`: dopo scadenza è stata chiusa esplicitamente dall'interfaccia con
`Chiudi l'attesa senza reinviare`, diventando `ABANDONED`. Solo dopo tale conferma
è stata inviata una nuova richiesta volontaria con il modello finale.
Nessuna ricevuta è stata cancellata. Nel riscontro finale del proprietario ci sono
3 operazioni `COMPLETED`, 2 `FAILED` (una già precedente alla prova) e 1
`ABANDONED`; nessuna `RUNNING` o `UNCERTAIN`. Le completate hanno risposta salvata.

In totale sono stati eseguiti cinque invii volontari dall'interfaccia (tre
completati, un 503, un timeout poi chiuso) e quattro richieste generative di
diagnostica circoscritta, senza dati personali o scritture applicative. Queste
ultime hanno confrontato endpoint e modello usando soli dati di prova. Nessuna
saturazione reale, nessun retry automatico e nessun acquisto.

## Percorso preservato e TLS

La scelta storica **Le avventure di Taddeo l'esploratore** è stata riletta tramite
il client autenticato con `GET /sessions/{session_id}`: HTTP 200, stato scelto e
otto decisioni confermate mostrate. È una lettura diagnostica esplicita della
sessione posseduta, non una nuova schermata ordinaria di storico.

Hash di scelta, otto ricevute e preferenze sono identici ai riscontri iniziali e
al precedente checkpoint; la ricevuta originale controllata è ancora una sola.
Nessun nuovo swipe, giudizio, modifica Vault o ripetizione della scelta. Soglie e
ranking non modificati; la nuova Chat non ha riapplicato effetti alla storia.

`/health/db`: HTTP 200 con `ok=true`, anche attraverso il proxy telefono.
TLS database negoziato realmente con CA e hostname corretti: TLS 1.3.
Lo stesso controllo con hostname errato viene rifiutato con errore di verifica
certificato. Nessuna disattivazione delle verifiche. Il certificato autofirmato
della sola preview telefono è distinto da quello usato per il database.

Campioni finali di ingresso caldo, fino a card caricata e controlli disponibili:
**3,17 s; 1,42 s; 1,44 s**. Primo ingresso di questa prova, con refresh Auth:
**6,39 s**. I precedenti 1,29–1,63 s e 5,33 s restano campioni storici, non vengono
attribuiti a questa esecuzione. La variabilità osservata va conservata nel report.

## File e prossimo intervento

- `.env` locale ignorato: solo override del modello, come descritto sopra.
- `backend/tests/test_chat_operations.py`: due regressioni isolate aggiunte.
- Questo rapporto e aggiornamento dello stato documentale; nessuna modifica al
  codice funzionale. Log grezzi e identificativi restano fuori dal repository.

Restano aperti il collaudo iPhone della build finale e l'isolamento con un secondo
account reale. È stata preparata una sola richiesta raggruppata; l'utente ha
chiesto di risolvere prima l'AI. Non sono dichiarati superati per simulazione.

Un solo prossimo intervento: completare il collaudo fisico iPhone sulla preview
finale, verificando accesso, Film, Profilo, chat e recupero dopo ricarica. Criterio:
schermate utilizzabili e conversazione recuperata, senza perdere stato o bozze.
La disponibilità futura del provider non è garantita dai due successi osservati.

Nessuna ingestion, nuova migrazione, cancellazione storica, acquisto, push o deploy.
