# GAAS — supporto delle proposte e tempo al Match, 28 novembre 2026

Implementazione integrata e attiva, con regressioni e collaudo reale circoscritto. **Il tempo completo al nuovo Match su Safari non è certificato e la latenza remota resta troppo alta.** Non si dichiara chiuso il problema perché aumentano i READY sintetici.

## 1. Problema e cause dimostrate

Base preservata: ramo `codex/gaas-motion-consolidation-2026-11-26`, HEAD `e1687f6cf6cdc0ff27923bbce17da766f9e40b20`; 170 voci locali iniziali, nessun reset/cambio ramo/commit. Nessun AGENTS applicabile trovato. Inventario iniziale e hash: `../gaas-readiness-20261128/git-status-before.txt`, `before-hashes.json`. Le modifiche di altri sprint restano presenti; il diff Git complessivo non coincide con questo intervento.

Tre cause distinte:

- La policy delle dimensioni richiede evidenze comuni globali: famiglie di gusto diverse possono non superarla, anche con molti interessi. Due interessi soddisfano il minimo numerico ma l'inferenza delle dimensioni parte da tre. I campi espliciti ampi non dimostrano pertinenza.
- Il percorso della decisione contiene round trip seriali. Nel singolo Like reale finale il server impiega 3742 ms, di cui 2628 ms nelle query; ranking 31,9 ms e readiness 5,1 ms. Sono intervalli annidati: non vanno sommati.
- Il primo chiarimento reale ha riprodotto un errore di focus: chiedendo solo una durata, `independent` forniva al modello un intento pulito. Cambiavano anche genere e mood; la sessione successiva conservava zero evidenze. I vecchi dati erano ancora nello storico, non cancellati. Corretto il collegamento e introdotta una regola circoscritta per risposte numeriche complete sulla durata.

L'ultima sessione Film del campione remoto iniziale aveva 157 decisioni e 97 interessi idonei. Vecchia policy: una sola dimensione. Nuova: supporto positivo/contrario delle prime tre pari a 10/3, 13/7, 15/7; soltanto la prima soddisfa la formula. La domanda proposta riguarda il genere. Questo campione non è automaticamente la sessione aperta sul telefono: manca la correlazione diretta con Safari.

Il browser di collaudo aveva invece 114 decisioni e 58 interessi: nessuna delle prime tre proposte superava il supporto; domanda sulla durata. Non si chiedono altri Like per supplire a un minimo già soddisfatto.

## 2. Policy precedente e nuova

Formula e soglie congelate prima della valutazione: [protocollo](GAAS-readiness-support-protocol-2026-11-28.md). Ranking e diversificazione non modificati in questo sprint; confrontati sullo stesso ordine.

`dimensions-v2`: almeno 8 decisioni, 2 interessi, 2 dimensioni e 2 aggiornamenti stabili; leader con score positivo. Una dimensione inferita richiede almeno 3 interessi, quota >=60% e almeno 10 punti sopra la frequenza nel catalogo idoneo. I campi espliciti canonici contribuiscono al conteggio delle dimensioni.

`candidate-support-v1`: stessi minimi 8/2 e stabilità 2; sostituisce il gate delle dimensioni con il supporto di tutte le prime `min(3, candidati)` proposte, senza saltarne una per ottenere READY. Gli 8 sono titoli idonei distinti; gli ID registrati sono diagnosticati separatamente.

Per ciascuna proposta, P e N sono titoli esterni distinti interessati/scartati collegati dai metadati:

`P >= 2 AND P-N >= 2 AND P/(P+N) >= 0,75`.

L'arco richiede almeno 3 assi noti, tema condiviso e contesto compatibile. Tema: coseno generi >=0,5, oppure almeno due keyword specifiche comuni con coseno >=0,25. Genere discriminante: frequenza <=80%; keyword <=20%, esclusi termini generici e alias di genere/mood. Contesto: almeno due assi noti fra lingua, fascia di durata e decennio, almeno metà concordanti. Genere/keyword non diventano molte prove indipendenti: l'unità resta un titolo.

Deduplicazione per ID corrente e titolo normalizzato+anno+tipo; il candidato stesso è escluso dal proprio supporto. Duplicati di provider in conflitto sono contrari. Popolarità, preferenze dichiarate e Like diretto restano nel ranking e nelle spiegazioni, ma non forniscono da soli supporto. Il rapporto non è una probabilità di gradimento calibrata.

Questioni strutturate: `no_candidates`, `insufficient_decisions`, `insufficient_interests`, `insufficient_candidate_support`, `unsupported_leader`, `unstable_result`. La domanda usa un asse ancora irrisolto che separa realmente le prime 30 proposte: dati noti >=80%, ciascun lato >=20%, massima impurità binaria. Nessuna domanda su un asse costante e nessuna risposta inventata. In mancanza di una domanda utile viene dichiarato il limite.

## 3. File e integrazione

Backend:

- `app/discovery/candidate_support.py`: supporto, deduplicazione, domanda discriminante.
- `app/discovery/adaptive.py`: dispatch versionato, formula, firma, motivi del blocco; conserva la policy precedente.
- `app/discovery/guided.py`: selettore effettivo, rivalidazione, stabilità solo da evidenza nuova, compatibilità/refinement e preservazione CHOSEN.
- `app/discovery/decisions.py`: validazione catalogo incorporata nella query dei controlli, un round trip in meno; misura ricevuta, osservazione dopo commit.
- `app/discovery/readiness_metrics.py`: contatori aggregati finiti, per processo, senza identità o conversazioni.
- `app/discovery/chat_focus.py`, `app/api/routes/discovery.py`: una risposta precisa sulla durata conserva tutti gli altri criteri, senza modello. Frasi ambigue/negate o con altri cambiamenti restano al percorso conversazionale esistente.
- `app/config/settings.py`, esempi `.env`: selettore e rollback. **Nessuna modifica ai file `.env` reali.**

Frontend:

- `services/diagnostics.ts`, `server-timing.ts`, `api.ts`: fasi, durate e correlazione con request ID esistenti anche per Chat.
- `services/decision-queue.ts`: misure separate di storage, attesa, richiesta e ricevuta validata; trasporto, payload e recupero non riscritti.
- `services/guided.ts`, `app/tabs/feed.tsx`: osservazione della sessione confermata, domanda/blocco reali, misura del feedback e del READY.
- `services/chat-presentation.ts`: la risposta al chiarimento rimane generale e conserva la ricerca; non allega automaticamente la card. «Nuova ricerca», risoluzione focus e riferimento esplicito conservano le rispettive regole.
- `components/MatchSelection.tsx`: inizio scena e disponibilità azioni misurati separatamente; nessun cambiamento all'animazione.

Test aggiunti: `test_candidate_readiness.py`, `test_candidate_sessions.py`, `test_readiness_metrics.py`, `test_readiness_evaluation.py`; riferimento completo `reference_support_v1.py`, precedente salvataggio `reference_decisions_pre_support.py`, valutazione `evaluate_candidate_readiness.py`, benchmark `benchmark_readiness_path.py`, `benchmark_readiness_pair.py`, `benchmark_support_cpu.py`. Estesi test Chat/focus, timing, coda, server timing e rivalidazione frontend. I riferimenti congelati sono importati soltanto dai test.

## 4. Fonti consultate e uso effettivo

- [SQLAlchemy performance](https://docs.sqlalchemy.org/en/20/faq/performance.html) e [AsyncSession](https://docs.sqlalchemy.org/en/20/orm/extensions/asyncio.html): round trip, profilazione separata, niente task concorrenti sulla stessa sessione. Installato 2.0.36; documentazione consultata della serie 2.0. Nessun aumento del pool.
- [PostgreSQL EXPLAIN](https://www.postgresql.org/docs/current/using-explain.html), confrontato con la [versione 16](https://www.postgresql.org/docs/16/using-explain.html). Database isolato 16.14. `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` della query reale dei controlli, soltanto nel DB usa e getta.
- Recommenders, commit `cc47866b0599721f8544d1cc850a5a1db091acb3`, MIT: letto [python_evaluation.py](https://github.com/recommenders-team/recommenders/blob/cc47866b0599721f8544d1cc850a5a1db091acb3/recommenders/evaluation/python_evaluation.py), in particolare precision/recall/nDCG. Formule riprodotte nell'harness leggero; framework non installato. TF-IDF non necessario e non usato.
- [Conversational Contextual Bandit, arXiv 1906.01219v2](https://arxiv.org/abs/1906.01219): sezione 3.1 e selezione delle domande come riferimento metodologico. GAAS non implementa ConUCB e non ne rivendica risultati o garanzie.
- Vowpal Wabbit, commit `00196b35f63bcb8a6d66966e2b4cf67d6a2bd335`, BSD revised: letto [cb_explore_adf_greedy.cc](https://github.com/VowpalWabbit/vowpal_wabbit/blob/00196b35f63bcb8a6d66966e2b4cf67d6a2bd335/vowpalwabbit/core/src/reductions/cb/cb_explore_adf_greedy.cc), distribuzione di esplorazione e predict/learn. Non importato nel runtime: nessuna esplorazione casuale aggiunta alla readiness.

Licenze e SHA dei sorgenti scaricati: `../gaas-readiness-20261128/sources/manifest.json`. Nessuna nuova dipendenza.

## 5. Valutazione tenuta da parte

Seed e metadati distinti dai casi di sviluppo, 16 casi, parametri non ritoccati dopo l'apertura. Etichette **sintetiche**, non giudizi umani. Metriche held-out sui primi tre titoli non usati come evidenza; i tre effettivamente restituiti sono salvati separatamente. Un titolo non valutato non viene chiamato negativo.

| Caso positivo | Prima decisione READY precedente | Nuova | Precision@3 held-out | Copertura famiglie@3 |
|---|---:|---:|---:|---:|
| Gusto concentrato | 8 | 8 | 1 | 1 |
| Due famiglie equilibrate | nessuna nella sequenza | 8 | 1 | 0,5 |
| Tre famiglie | nessuna nella sequenza | 10 | 1 | 0,667 |
| Gusti vari con contesto comune | nessuna nella sequenza | 8 | 1 | 0,5 |
| Refinement con evidenze compatibili | nessuna nella sequenza | 8 | 1 | 1 |

Tutti i 16 esiti attesi verificati; zero READY negli 11 controlli negativi. Inclusi soli scarti, due interessi deboli, contraddizioni, popolarità, tag generici, metadati mancanti, campi espliciti ampi, zero/pochi candidati e duplicati. La precedente policy produceva READY in due controlli negativi: contraddizioni e perdita di metadati.

Sensibilità leave-one-out: supporto sopravvive in 5/8 rimozioni nel caso minimo con tre interessi; in 10/10 nel caso ridondante con cinque interessi. Togliere uno dei tre interessi può eliminare il secondo titolo esterno di supporto: limite riportato, non corretto abbassando la soglia. Perturbazione contributi +/-5%: supporto conservato e Jaccard delle prime tre =1 nei due casi. Nessun leave-one-out nel runtime.

Output ripetibile: `../gaas-readiness-20261128/heldout-evaluation.json`. Nessuna violazione dei vincoli nei casi verificati; il ranking prima/dopo è uguale.

## 6. Limiti e falsi positivi

Zero falsi READY nei controlli definiti non implica zero falsi positivi reali. Metadati corretti, gusti a più famiglie e pertinenza umana richiedono altra valutazione. La copertura a tre proposte può essere soltanto metà delle famiglie. Un catalogo omogeneo o incompleto può non fornire archi discriminanti; la policy resta conservativa. Le soglie sono una regola verificabile, non una garanzia scientifica di utilità.

Non valutati realmente: soddisfazione dopo visione, isolamento fra due account Supabase, Safari fisico e un nuovo percorso completo fino a READY/celebrazione/scelta. Le simulazioni non sostituiscono questi controlli. Non certificata l'assenza di crescita della coda sulla rete remota a quattro swipe al secondo.

## 7. Prestazioni prima/dopo e tracciamento

Route reale `POST /swipes` tramite ASGI e Auth simulata, PostgreSQL locale usa e getta, 12 decisioni per catalogo + replay ricevuta. Ritardo **simulato** di 15 ms per query, non una misura della rete Supabase. Un campione freddo dopo dispose, undici caldi. Risposte normalizzate equivalenti con stessa policy precedente; ricevute/evidenze 12/12.

| Titoli | Mediana calda prima ms | Ottimizzazione equivalente ms | Policy nuova, campione separato ms |
|---:|---:|---:|---:|
| 200 | 316,379 | 282,008 | 251,177 |
| 2.000 | 489,712 | 470,022 | 446,534 |
| 10.000 | 1235,530 | 1288,990 | 1254,132 |

Query da 13/14 a 12/13 (ACTIVE/READY). Campioni freddi prima 594/572/1242 ms, dopo equivalente 527/582/1244 ms. La nuova policy cambia gli esiti READY: la sua colonna non è un confronto equivalente del solo trasporto.

Ripetizione a 10.000 durante export concorrente: 1393,830 ->1565,001 ms, digest risposta uguale. **Nessun guadagno totale dimostrato a 10.000**, né causalità dal campione sotto carico. Piani isolati della nuova query: esecuzione circa 0,43–0,94 ms, una riga, nessun blocco temporaneo scritto. Il grosso costo del catalogo/ranking a 10.000 resta visibile.

CPU senza DB, 25 ripetizioni: mediana vecchia/nuova readiness 0,241/0,371 ms (200), 3,282/2,482 (2.000), 22,408/11,325 (10.000). L'ottimizzazione del solo supporto prepara soltanto le tre proposte e i titoli-evidenza: 39,539 ->9,394 ms a 10.000, equivalente al riferimento completo. Niente cache persistente: indice locale alla singola computazione, O(catalogo+evidenze), catalogo già limitato a 10.000; invalidazione naturale alla richiesta successiva, nessuna condivisione fra utenti/processi o TTL capace di mantenere READY. Tracce per candidato limitate a otto ancore per segno.

**Singolo Like reale finale, desktop con DB remoto, r2:**

| Fase | Risultato osservato |
|---|---|
| Gesto accettato | evento con request ID esistente |
| Feedback visivo | 50,9 ms dal gesto, misura RAF del percorso reale |
| Conservazione locale | 13,4 ms |
| Attesa in coda | 14,3 ms dall'accettazione locale, include storage; non sommabile allo storage |
| Invio | a circa 44 ms dall'accettazione locale |
| Auth / acquisizione DB | 586,1 /233,7 ms, durate server separate |
| Query / lock account / lock sessione | 2628,1 /130,2 /157,1 ms, lock inclusi nelle query |
| Ranking / readiness | 31,9 /5,1 ms |
| Inserimento ricevuta / commit | 109,5 /53,9 ms |
| HTTP completo client | 3800,6 ms; HTTP 200 confermato anche dalla lettura della ricevuta |
| Ricevuta validata | 3846 ms dall'accettazione locale |
| Presentabile / scena / azioni Match | non emessi: minimi e supporto non soddisfatti |

Nessuna sottrazione fra orologi client/server e nessuna ricostruzione del totale sommando mediane. L'obiettivo locale 100 ms passa in questo campione desktop; **non** dimostra il valore su Safari. Manca una baseline remota equivalente della decisione: la riduzione reale della conferma non è dimostrata.

Chiarimento reale r1: messaggio locale 535 ms, risposta Chat 7693 ms, Feed 9453 ms e sessione confermata 9530 ms dallo stesso messaggio. Il tempo umano di risposta alla domanda (circa 102 s durante il collaudo) è separato. R1 è la versione che ha perso la compatibilità e non è presentata come prova della correzione.

R2: risposta precisa, nessun modello: Chat HTTP 4142,5 ms, Feed pronto 4967,7 ms dal messaggio; creazione sessione compatibile HTTP 5246 ms, 18 query. Non è lo stesso caso della r1: durata e stato iniziale diversi. Non si dichiara da questi due campioni un'accelerazione end-to-end. La sessione con ereditarietà resta un costo concreto da ridurre.

Ingressi finali r2: campione dopo riavvio/refresh sessione 4858,9 ms; ricarica successiva 3295,6 ms. Il vecchio campione r1 freddo 11703 ms non viene attribuito alla versione finale. Sono campioni, non garanzie.

Test coda: 20 gesti a 4/s con conferme simulate da 80 ms, massimo una richiesta in coda, 20 ricevute, nessuna perdita/duplicato. Non prova la sostenibilità del backend remoto a quel ritmo: il campione da 3,8 s richiede ulteriore lavoro.

## 8. Collaudo reale e regressione finale

- **257 test backend passati** sul DB isolato in 187 s. Suite legacy con coordinatore disabilitato solo nell'ambiente test; suite dedicate Chat lo abilitano esplicitamente, comprese connessione singola, concorrenza, timeout, risposta tardiva e proprietario. Runtime reale: coordinatore abilitato.
- **226 test frontend passati**; dopo l'ultima estensione del mantenimento esplicito dei criteri, rieseguiti i 10 test Chat interessati. TypeScript finale passato. Nessun dato sintetico nel runtime.
- Export finali `readiness-web-r2-20261128`, `readiness-phone-r2-20261128`. Verificata uguaglianza byte/hash fra file esportati e risposte realmente servite, marcatori build, API desktop corretta e API telefono `/api`. Health DB HTTP 200, `ok=true`.
- Sessione reale recuperata senza login manuale. Osservato un 401 seguito da refresh 200 e recupero; non equivale a una suite completa sulla scadenza dei token.
- Eseguito **un solo Like** di collaudo sul conto dedicato e due messaggi temporanei complessivi (r1 e r2). Nessuna scelta/Vault/giudizio aggiunti. Le normali scritture di consegna Feed restano quelle esistenti.
- Ricevute dell'account 747 ->748, tutte uniche; zero coppie duplicate; ricevuta del Like coerente con decisione corrente e proprietario. Nove scelte storiche preservate, hash delle preferenze identico prima/dopo.
- R2: revisione 76 ->77, cambia soltanto `max_minutes`, stesso seed, refinement valido; una evidenza confermata ereditata, zero stabilità inventata. Operazione Chat `COMPLETED`, provider `rules`, modello `explicit-duration-v1`. Dopo reload sessione e Feed accessibili; lettura DB conferma decisione ed evidenza. Non si certifica una nuova celebrazione reale.
- Due vecchie intenzioni locali rifiutate di altre ricerche conservate; nessun invio/retry/reset su di esse. Ricevute GET 404, senza dedurne mancato commit. La nuova richiesta ha lasciato la coda senza alterare le due precedenti.

Screenshot completo del contenitore autenticato a 414x750: [Feed finale](../images/readiness-20261128/feed-final-r2.jpg). È un viewport desktop simulato, non Safari fisico. Nessun nome, token o conversazione nello screenshot. Report/artefatti numerici locali: `../gaas-readiness-20261128`, soprattutto `served-build-r2.json`, `ui-r2-events.json`, `ui-account-final.json`, `backend-final-r2.log`.

## 9. Configurazione, compatibilità e rollback

Default e runtime verificato: `MATCH_READINESS_POLICY=candidate-support-v1`; minimi 8 decisioni, 2 interessi, 2 aggiornamenti stabili. `MATCH_MINIMUM_DIMENSIONS` e `MATCH_COHERENCE` restano applicabili alla sola modalità precedente.

Precedenze esistenti conservate: `Settings` legge `.env` dalla directory di avvio root; variabili di processo prevalgono. Runner finale avviato dalla root del progetto, verifica fail-closed `database_create_tables=false`, certificato DB obbligatorio e hostname. Health riuscita con questi controlli attivi; nessun bypass TLS. HTTPS telefono verificato dal PC usando il certificato locale specifico, senza disattivare hostname/validazione né installare trust globale.

Rollback: impostare localmente `MATCH_READINESS_POLICY=dimensions-v2`, riavviare backend e rileggere. Nessuna migrazione o ripristino dati. Firma legacy ricostruita uguale a quella precedente; nuova firma include formula e stopset. Il cambio versione non crea ricevute.

Vecchie ACTIVE con metadata: ricalcolo in lettura, mai promozione da GET. READY sempre rivalidato; firma diversa non eredita stabilità. Nuova evidenza confermata può avanzarla, stesso giudizio/retry no. Refinement eredita soltanto evidenze compatibili, senza stabilità automatica. CHOSEN resta storico scelto; sessioni SUPERSEDED/ABANDONED non vengono riattivate. Ledger client della celebrazione conservato, nessun replay intenzionale introdotto.

## 10. Mappa, continuità e controlli aperti

`[██████░░] 6/8 verifiche di consegna del presente sprint`; non è una percentuale dell'intera beta.

| Area | Stato | Come |
|---|---|---|
| Formula/versione/rollback | verificato in isolamento e selettore reale | protocollo congelato, firma, configurazione caricata |
| Casi held-out/negativi/robustezza | verificato in isolamento | 16 casi, leave-one-out, perturbazione, metadati mancanti |
| Ottimizzazione equivalente | verificato in isolamento | stessa risposta, un round trip in meno, riferimento completo |
| Correlazione e feedback locale | verificato realmente, campione desktop | Like singolo, 51 ms, commit/ricevuta correlati |
| Chiarimento/intento/evidenze/storico | verificato realmente e in isolamento | r2 conserva solo durata, una evidenza reale e otto isolate |
| Build finale/TLS/health | verificato realmente | export/hash serviti, CA e hostname obbligatori |
| Miglioramento remoto fino a nuovo Match/scelta | aperto | una conferma resta 3,8 s, nuova celebrazione non collaudata |
| Safari fisico e secondo account reale | aperto | simulazioni e un account non li certificano |

Contatori backend: insieme finito di motivi/assi e sorgenti read/committed/replay, per processo, log aggregato ogni 50 osservazioni. Sono conteggi di valutazioni, non utenti o domande uniche. Frontend: offerta domanda, messaggio, intento/sessione/READY confermati; buffer massimo 200 eventi, mappe a 32 scope, reset account, nessun testo/identità registrato. Non è ancora analitica longitudinale di produzione.

Per valutare l'utilità futura usare separatamente esposizione (`match_presented`), scelta persistente, visione dichiarata e giudizio successivo già distinti nel modello. Non interpretare scelta/interesse come gradimento dopo visione. Servono denominatori di esposizione e risposte indipendenti, con aggregazione minima e consenso appropriato; non aggiunti nuovi campi personali o tabelle analitiche in questo intervento.

Prova manuale unica preparata per quando disponibile: su iPhone nella stessa rete aprire `https://192.168.1.30:8443`, usare l'account dedicato, rispondere a una domanda della ricerca corrente, osservare conferme e Match senza aprire una nuova ricerca; avvisare prima di retry se esito incerto. Certificato locale autofirmato: eventuale avviso gestito direttamente dall'utente. Secondo account non disponibile nell'ultima conferma ricevuta; prova reale di isolamento rimane aperta.

**Prossimo intervento minimo:** ridurre i round trip della creazione di sessione con ereditarietà (`guided.start`), misurata a 18 query/5,25 s, riusando lo snapshot idoneo già necessario a filtrare le evidenze e rivalidare. Prima/dopo sulla stessa route e sullo stesso caso di refinement con ricevute e risultati equivalenti; niente parallelismo sulla stessa AsyncSession, promozioni GET o stabilità aggiunta. Accettazione: meno query e minore latenza misurata, identiche evidenze/filtri/storico e ripetizione del collaudo Safari. Non è stato avviato un refactoring ulteriore per nascondere il limite emerso.

Nessuna migrazione condivisa, ingestion, cancellazione storica, acquisto, commit, push o deploy. Documentazione disponibile localmente per Guido; nessun messaggio esterno inviato a suo nome.
