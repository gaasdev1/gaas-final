# GAAS — evidenze sufficienti per gusti diversi

## Risposta verificata

Non esiste ancora un numero di swipe validato come garanzia di utilità per persone con gusti diversi. La readiness attuale è una regola di arresto verificabile, non una probabilità di gradimento.

Le prove isolate mostrano due cose distinte: un utente con generi diversi può già arrivare a READY se altre dimensioni hanno supporto; un utente con interessi distribuiti senza dimensioni comuni può restare bloccato anche con molti interessi e candidati coerenti con le etichette sintetiche. Aggiungere swipe equilibrati non risolve necessariamente questo secondo caso.

Nessuna regola di produzione modificata. Nessuna nuova decisione, chiamata AI, lettura di dati personali, migrazione, ingestion, commit, push o deploy.

## Accesso iPhone

- URL: https://192.168.1.29:8443, stessa rete Wi-Fi del PC, PC acceso.
- Preview esistente, nessun riavvio necessario. Certificato locale autofirmato: l'eventuale prosecuzione dell'avviso Safari compete all'utente sul dispositivo.
- HTTP 200 per HTML e JavaScript, entrambi identici all'export `frontend/build/cinematic-content-phone-r4-20261127`.
- HTTPS verificato con certificato locale e controllo hostname attivi.
- Backend `/health/db` e proxy `/api/health/db`: HTTP 200, `ok=true`.
- Questo verifica il servizio dal PC; non certifica un nuovo collaudo fisico Safari.
- Un controllo iniziale nel sandbox aveva prodotto WinError 10013. Il controllo autorizzato fuori da tale restrizione ha confermato che i processi erano già attivi: non era un guasto della preview.

## Regola attuale e configurazione

`adaptive.readiness` richiede almeno 8 decisioni distinte, 2 interessi idonei, 2 dimensioni, leader con punteggio positivo e 2 aggiornamenti stabili. I dati accettati solo nella coda locale non sono evidenze confermate.

Le dimensioni inferite iniziano da **3 interessi**, anche se il minimo di interessi per READY è **2**. Una caratteristica deve comparire in almeno il **60%** degli interessi idonei e superare di almeno **10 punti percentuali** la sua frequenza nel catalogo idoneo. Il confronto usa tutti gli interessi, non un gruppo locale di gusti.

Esempio: due famiglie equilibrate al 50%, diverse su ogni asse, non raggiungono il 60%. Se condividono lingua e durata, possono invece ottenere due dimensioni e READY. Non basta quindi dire «gusti vari = nessun Match».

Le risposte esplicite contano sugli assi canonici, ma il codice non richiede che ciascun vincolo restringa ulteriormente il catalogo. Il punteggio somma contributi euristici; non è confidenza calibrata.

`guided.current_policy()` caricato dalla directory del repository restituisce 8 / 2 / 2 / 0,6 / 2. `Settings` carica `.env` relativo alla directory di avvio, con precedenza delle variabili d'ambiente. Creazione automatica tabelle disabilitata. Questa verifica riguarda il loader eseguito per l'analisi; non è un'ispezione della memoria o dell'ambiente privato del processo backend già avviato.

## Casi riproducibili

Catalogo sintetico di 120 Film, quattro famiglie da 30, seed fisso. Nessuna rete o database. Si usano filtro, ranking, diversificazione e readiness reali; la storia è elaborata per prefissi successivi di decisioni distinte. Le risposte esplicite sono input sintetici presenti dall'inizio del caso: non viene simulato né certificato il flusso reale di cambio intento a metà sessione.

| Caso | Decisioni / interessi idonei | Dimensioni | Esito finale |
|---|---:|---|---|
| Gusto concentrato Drama | 8 / 3 | 5 | READY alla decisione 8 |
| Gusto concentrato Horror | 8 / 3 | 5 | READY alla decisione 8 |
| Due gusti equilibrati, assi distinti | 8 / 6 | 0 | Bloccato solo dalle dimensioni |
| Due generi, lingua e durata comuni | 8 / 6 | 2 | READY |
| Quattro gusti equilibrati | 8 / 8 | 0 | Bloccato solo dalle dimensioni |
| Due gusti + risposta sulla durata | 8 / 6 | 1 | Ancora bloccato dalle dimensioni |
| Due gusti + durata e generi espliciti | 8 / 6 | 2 | READY |
| Quattro gusti + limiti molto ampi di durata/anno | 8 / 8 | 2 | READY senza riduzione del catalogo |
| Più swipe equilibrati sugli stessi due gusti | 32 / 24 | 0 | Ancora bloccato solo dalle dimensioni |
| Soli scarti | 8 / 0 | 0 | Nessun READY: mancano anche interessi e supporto |

Nei casi equilibrati bloccati la stabilità è già sufficiente: 3 aggiornamenti nel caso 8/6 e 9 nel caso 32/24. Non è un'attesa del client o della coda in queste prove.

La domanda già prodotta dal codice è «Quanto tempo hai per questo titolo?». Dopo l'input sintetico sulla durata diventa «Che genere ti va per questa ricerca?». Mostrare la domanda non aggiunge evidenza. La prima risposta restringe il catalogo da 120 a 60, ma lascia una sola dimensione. Nel secondo caso, aggiungere i generi porta a READY pur lasciando gli stessi 60 candidati: la seconda dimensione non implica automaticamente qualità aggiuntiva.

## Quanto sono utili questi risultati?

Nel caso con due famiglie, i primi tre titoli non ancora valutati nell'ordine prodotto appartengono alle famiglie etichettate come pertinenti: 3/3, contro circa 48% nel pool non valutato. Dopo 32 decisioni restano 3/3 contro circa 41%. È una verifica interna della costruzione sintetica, **non** un risultato su utenti reali.

La misura esclude dall'ordine risultante i titoli già valutati; non sostituisce le tre proposte effettive, che possono comprendere titoli già interessati. Il JSON conserva separatamente `actual_result_top3` e `held_out_top3`. Non viene eseguito un nuovo ranking sui soli titoli non valutati.

Limiti: famiglie intenzionalmente separabili, metadati molto correlati, etichette pertinenti definite dal test, catalogo completo, nessuna simulazione della variabilità umana. Il caso quattro gusti etichetta tutto come pertinente: il suo 3/3 è banale e non misura capacità discriminante. Questi casi provano un limite della readiness globale, non una nuova soglia pronta per il rilascio.

## Quando possiamo proporre qualcosa con fondamento?

Oggi possiamo verificare rispetto dei vincoli, provenienza delle evidenze confermate, contributi al punteggio, stabilità e assenza di esclusioni. Non possiamo trasformare questi controlli in una garanzia di gradimento.

Il prossimo esperimento minimo è confrontare, **offline e senza cambiare READY**, il criterio globale con una diagnostica del supporto dei singoli candidati nei due gusti equilibrati. Usare titoli tenuti fuori dalle evidenze e giudizi indipendenti quando disponibili; includere controesempi con metadati simili ma titoli non apprezzati. Misurare pertinenza delle prime tre proposte, copertura dei gusti e numero di interazioni, separatamente. Il confronto deve segnalare anche i falsi positivi, non premiare soltanto un Match più rapido.

Solo dopo tale confronto si potrà proporre una modifica concreta della regola e il relativo criterio di accettazione. Per ora non si abbassano 8 decisioni, 2 dimensioni o 60%, né si attribuiscono risposte all'utente.

## Mappa e verifiche

`[██████████] 10/10 casi diagnostici eseguiti` — avanzamento di questa analisi, non percentuale della beta.

- Fatto: servizio iPhone e corrispondenza export verificati; 10 casi sintetici; controllo negativo; confronto tra due/tre interessi; controllo che una lettura non aumenti stabilità.
- Test: **28 superati**, **5 saltati** perché richiedono PostgreSQL isolato; totale 33 individuati. I 7 nuovi test e le regressioni pure adaptive/audit passano. Nessun test DB eseguito o presentato come passato.
- Non fatto: nuovo collaudo iPhone fisico, test con persone dai gusti diversi, misure di soddisfazione, modifica delle regole, nuova misurazione della sessione personale corrente.
- Modifiche di questo intervento: solo `backend/tests/test_varied_evidence.py` e questo rapporto. Tutte le modifiche precedenti preservate.
- TypeScript/build non ripetuti: nessuna modifica al frontend o al codice di produzione. Export esistente verificato via HTTP.

Riproduzione dalla radice del repository:

```powershell
$env:PYTHONUTF8='1'
$env:PYTHONPATH='backend;backend/tests'
.\.venv-audit\Scripts\python.exe -m unittest test_varied_evidence test_adaptive test_algorithm_audit -v
.\.venv-audit\Scripts\python.exe backend/tests/test_varied_evidence.py --output ..\gaas-varied-evidence-20261127\cases.json
```

Artefatti locali: `../gaas-varied-evidence-20261127/cases.json`, `tests.log`, `availability.json`. Non contengono dati personali o credenziali.
