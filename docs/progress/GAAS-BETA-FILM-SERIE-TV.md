> Copia per il repository: dati personali, identificativi e percorsi della macchina rimossi. I risultati restano riferiti alla data del rapporto.

> Ripresa tecnica del 23 novembre 2026: percorso reale completato dall’interfaccia fino a scelta e rilettura dopo ricarica. Otto decisioni, otto ricevute, proposta su catalogo compatibile e vecchia intenzione incerta recuperata mantenendo ID/payload. Ridotti round trip decisionali e recupero sessione; alternative rese leggibili nel contenitore reale. Feedback locale 21–35 ms; Feed caldo p95 660 ms su 20 letture; ingresso ancora variabile (3,01 s caldo, 17,43 s dopo riavvio). Restano connessione occupata durante AI, TLS DB, isolamento fra due account reali e collaudo fisico iPhone. [Rapporto con mappa, evidenze e limiti](GAAS-RIPRESA-TECNICA-2026-11-23.md). Il precedente 6/12 non viene usato per certificare il lancio.
> Aggiornamento 23 novembre: completata la pulizia mirata di Scopri e delle piattaforme; 70 test frontend, 5 backend mirati, TypeScript e build passati nel collaudo descritto. Otto provider principali verificati; Hulu senza ID locale verificato. Decisione incerta e prova fisica iPhone restano aperte. [Rapporto, mappa e screenshot autenticati](GAAS-PULIZIA-SCOPRI-PIATTAFORME-2026-11-23.md). Barra tecnica 6/12 invariata.

> Aggiornamento 20 novembre: poster verticale proporzionato e cinque viste verificate nel client autenticato ai viewport richiesti. Match pronto e collaudo fisico restano aperti. [Rapporto e screenshot reali](GAAS-COLLAUDO-VISIVO-2026-11-20.md). La correzione precedente della card a fascia è superata da questo intervento.

<!-- live-layout-fix-20261119 -->
> Aggiornamento urgente: Scopri e Profilo corretti e verificati nelle pagine autenticate desktop. Coda preservata: 0 riconciliate, 1 incerta; READY verificato nella ricerca 32, ora ricerca 34 ACTIVE senza riuso dello stato obsoleto. Telefono e zoom non certificati. Screenshot reali e diagnosi: [GAAS-CORREZIONE-SCOPRI-PROFILO-2026-11-19.md](GAAS-CORREZIONE-SCOPRI-PROFILO-2026-11-19.md). Le tavole isolate sottostanti restano documentazione del precedente sprint.

<!-- cinema-design-20261119 -->
> Direzione “Cinema da esplorare”: sei composizioni aggiornate e osservate nel browser in renderer isolato con poster reali, navigazione inclusa dove presente nel prodotto. 53 test frontend, TypeScript ed export passati. Preview PC attiva; HTTPS telefono precedente non attivo, certificati invariati. Collaudo fisico e app autenticata ancora da completare. Barra beta tecnica 6/12 invariata. Rapporto: [GAAS-DIREZIONE-VISIVA-2026-11-19.md](GAAS-DIREZIONE-VISIVA-2026-11-19.md).

# GAAS — esperienza centrale: stato operativo

**19 novembre 2026. Implementazione locale e verifiche backend completate; accettazione dell'interfaccia reale ancora aperta.** Il percorso completo non viene dichiarato collaudato usando soltanto test o letture SQL.

Base: `<WORKSPACE>`, ramo `codex/supabase-backend`, HEAD `fa88825556204d1ccd9b1da912a8759431ce354a`. Nessun AGENTS.md applicabile trovato. Tutti i **117 sorgenti censiti prima dello sprint** sono presenti: 32 modificati, 7 nuovi, oltre al contratto tipi e ai file di configurazione indicati. Modifiche precedenti e dati conservati; nessun reset, cambio ramo, migrazione condivisa, ingestion, push o deploy. Nessun acquisto o incremento budget. L'account già dedicato ai test rimane tale; non ne sono state estratte credenziali.

## Mappa e barra verso la beta

**■■■■■■□□□□□□ — 6/12 aree verificate tecnicamente nel nuovo contratto; 6 con collaudo restante.** La barra misura le aree elencate qui, non percentuale del codice, qualità delle raccomandazioni o autorizzazione al lancio. I precedenti 8/12 riguardavano un perimetro diverso e non certificano soglia, match e nuovo salvataggio. **Beta distribuibile non ancora accettata.**

| Area | Stato della verifica | Fatto e come | Non fatto |
|---|---|---|---|
| 1. Accesso / isolamento | Collaudo restante | Auth e owner verificato conservati; endpoint privati rifiutano richieste senza credenziale | Nuovo giro UI con logout/login; due account reali |
| 2. Scopri / chat / quattro sezioni | Collaudo restante | Build e TypeScript; layout con spazio per chat, card e navigazione | Osservazione completa dell'interfaccia finale, telefono/iPad |
| 3. Catalogo | Verificato in sola lettura | 1.012 Film e 515 Serie; 5 proposte reali serializzate nella lettura live | Qualità editoriale e dati mancanti restano limiti del catalogo |
| 4. Profilo / consenso | Collaudo restante | Fonte condivisa e invalidazioni, regressioni isolate e riepilogo live coerente | Editor → consenso reale → profilo visibile → reload finale |
| 5. Assi delle azioni | Verificato in isolamento | Consumo neutro, interesse, giudizio e segnalibro separati; ricevute e sostituzioni | Nuova sequenza controllata sull'account reale dall'interfaccia |
| 6. Soglia adattiva | Verificato in isolamento | Quantità, dimensioni, interessi, sostegno e stabilità; oltre 20 conferme senza chiusura numerica | Taratura con uso reale e pertinenza percepita |
| 7. Match globale / spiegazioni | Verificato in isolamento | Candidato mai mostrato primo; esclusioni e contributi tracciati; scelta distinta | Nuovo risultato reale osservato dopo soglia |
| 8. Vault | Verificato in isolamento | Salvataggio normale senza quota, Da guardare/Guardati, giudizio modificabile, dati conservati | Nuovo giro UI finale con salvataggi e ricarica |
| 9. Per te | Verificato con test e lettura live | 5 titoli distinti, ordine stabile alla rilettura; ruoli solo se sostenuti dai dati | Valutazione soggettiva e osservazione UI finale |
| 10. Chat finale | Collaudo restante | Ricerca globale, consenso e concorrenza conservati; affinamento senza perdere evidenze compatibili | Nuovo campione Gemini reale sull'intero percorso finale |
| 11. Prestazioni complete | Collaudo restante | Confronti controllati connessioni e query reali; pool locale limitato attivato | Auth → rendering → immagini → swipe → scelta misurati insieme |
| 12. Dispositivi / rete / distribuzione | Collaudo restante | Preview privata riattivata; simulazioni coda e confini account | Tastiera/safe area/font/gesti/rete fisici finali, CA DB verificata, distribuzione |

La [matrice dati aggiornata](GAAS-MATRICE-DATI-UTENTE-2026-11-19.md) dettaglia raccolta, API, owner, archivio, profilo, ranking, cache e modifica/reset. Il documento del 18 novembre resta un alias aggiornato per i riferimenti già esistenti; la sua versione precedente è conservata separatamente.

## A. Percorso dell'utente implementato

1. Accesso reale tramite il percorso esistente; gusti permanenti nel **Profilo**.
2. **Scopri** mostra selettore Film/Serie TV, contenuto, azioni e riepilogo breve. Il pannello filtri non occupa la home; nessuna percentuale di compatibilità sulle card.
3. Cuore/destra significa interesse a guardare; sinistra significa non per questa ricerca. L'azione passa dalla coda locale alla conferma autenticata del backend. Il movimento locale non viene presentato come commit già avvenuto.
4. **Salva** è un segnalibro ordinario, indipendente da Super e giudizio. **Già visto** permette voto positivo/negativo oppure consumo senza voto e senza salvataggio obbligatorio.
5. La barra “Che cosa ti va di guardare?” apre la conversazione dedicata. Bozza, attesa, errori e ritorno alle card restano nello stesso percorso; lo spazio della barra è riservato sopra la navigazione.
6. Le conferme aggiornano deterministicamente la selezione. Stato “Esplora”, “Stiamo affinando”, poi “Proposte pronte”. Il risultato diventa disponibile senza interrompere il gesto; si può continuare a esplorare.
7. Risultato: prima proposta e fino a due alternative reali, motivazioni, dettagli, salvataggio, scelta e cambio direzione. Una scelta diretta viene indicata come manuale, non come match automatico. Solo il titolo scelto è marcato confermato.

Questa è la descrizione del comportamento implementato e coperto dalle prove indicate, non una dichiarazione di giro UI finale completato.

Card: poster, titolo, anno, categoria, durata pertinente, generi, offerte memorizzate con modalità, trama breve e dettaglio espandibile. Le spiegazioni personali sono in risultato/Per te. Il layout largo usa poster e testo affiancati, mantenendo una decisione principale. Drag, rotazione contenuta, direzione, prefetch della successiva e pulsanti equivalenti sono presenti; movimento ridotto evita rotazione/transizioni automatiche. Nessuna animazione continua necessaria al funzionamento. Chat con SafeArea/KeyboardAvoidingView, input e invio separati dalla navigazione; verifica fisica ancora da completare.

## B. Policy di prontezza

Versione **`adaptive-v1`**. Valori iniziali di prodotto, non probabilità calibrate:

| Variabile | Default | Significato |
|---|---:|---|
| `MATCH_MINIMUM_DECISIONS` | 8 | Contenuti distinti con decisione informativa nella ricerca |
| `MATCH_MINIMUM_INTERESTS` | 2 | Interessi positivi idonei; gli scarti da soli non bastano |
| `MATCH_MINIMUM_DIMENSIONS` | 2 | Dimensioni pertinenti sostenute dall'evidenza o vincoli espliciti |
| `MATCH_STABLE_UPDATES` | 2 | Aggiornamenti con evidenza diversa e selezione sufficientemente stabile |
| `MATCH_COHERENCE` | 0,6 | Concentrazione minima dei positivi su una caratteristica |

Servono inoltre almeno un candidato idoneo e sostegno positivo della classifica. Una caratteristica osservata deve superare di almeno 0,1 la propria prevalenza nel catalogo compatibile: una lingua presente ovunque non basta a dimostrare apprendimento. La coerenza osservata richiede almeno tre interessi; due interessi possono essere sufficienti se le dimensioni sono fornite da vincoli espliciti. Genere, durata, lingua, periodo e disponibilità obbligatoria sono informazioni utilizzabili; il mood non viene spacciato per un tratto personale.

Stabilità: stesso primo candidato e almeno due dei primi tre condivisi fra aggiornamenti; con uno/due candidati vale il numero effettivamente disponibile. Replay, ricevute ripetute, sola consegna, apertura e duplicati non fanno salire quantità o stabilità. Cambiare configurazione invalida la firma precedente. La selezione può essere pronta all'ottava decisione **solo se** anche tutti gli altri criteri sono già sostenuti dagli aggiornamenti precedenti; otto decisioni da sole non bastano.

La salvaguardia dei due interessi è stata aggiunta per evitare che soli scarti, filtri precisi e popolarità producano una falsa conclusione. Le sequenze controllate verificano il caso. Quando manca informazione viene proposta una domanda discriminante o un cambio direzione; nessun massimo numerico forza il match.

Un affinamento più stretto nella stessa direzione conserva le sole decisioni compatibili, con date/riferimenti originali, senza creare nuove ricevute o ereditare stabilità già acquisita. Reset/nuovo seed, cambio direzione e ricerca conclusa ripartono senza cancellare la storia precedente. Rispondere a una domanda di affinamento non richiede automaticamente altri otto swipe.

I metadata di policy e spiegazione sono serializzati nel campo testuale esistente `discovery_sessions.result_kind`; le vecchie stringhe sono gestite dall'adattatore. Nessuna migrazione. READY non chiude le decisioni: una sequenza isolata ha confermato venti contenuti, continuando dopo READY. La capacità locale di 24 **pendenti** è una protezione dello storage, non una soglia della ricerca.

## C. Semantica e persistenza

| Azione | Scrittura | Gusto duraturo | Effetto ricerca / archivio |
|---|---|---|---|
| Mi interessa | `swipes`, decisione della sessione, ricevuta | Nessun incremento implicito | Segnale positivo corrente; candidabile al risultato, escluso dal mazzo già deciso |
| Non per questa ricerca | Stesse strutture, kind `not_now` | Nessun dislike permanente | Titolo escluso nella ricerca pertinente; primo reset/cambio ricerca lo libera |
| Già visto senza voto | Ricevuta immutabile kind `consumption`, ultimo stato derivato | Nessun voto | Esclude dal catalogo proponibile; non crea riga Vault |
| Correzione non ancora visto | Nuova ricevuta di consumo `false` | Non cancella un giudizio esistente | Corregge consumo neutro; non equivale a interesse o scarto |
| Visto apprezzato / non apprezzato | Giudizio corrente in `swipes`, ricevuta | Media +3/−4 per genere canonico | Sostituisce contributo precedente; non salva automaticamente |
| Salva ordinario | Upsert `watchlist` | Nessun voto | Nessuna quota giornaliera. Se già consumato entra in Guardati |
| Super precedente | Kind e ricevute conservati, Vault | Non nuovo apprendimento permanente | Quota dedicata separata dai normali segnalibri |
| Guardato nel Vault | Stato consumo e `watchlist.watched` | Nessun voto finché non espresso | Rimane nell'archivio; può ricevere giudizio modificabile |
| Scelta / apertura trailer / LONG_VIEW | Scelta esplicita o osservazione prevista | Non inventano visione o voto | La scelta non fabbrica Like; osservazioni non contano per soglia |

Un interesse non può sovrascrivere un giudizio dopo consumo; il backend rifiuta la richiesta contraddittoria. L'asse della ricerca precedente resta nella sua tabella, insieme alle ricevute, quando viene espresso un giudizio. Le mutazioni owner-scoped sono serializzate anche rispetto a salvataggio/consumo concorrenti. Il vecchio input API `unseen` senza semantica esplicita non viene più convertito silenziosamente in scarto: indica di usare l'asse di consumo separato.

Le ricevute di consumo usano un kind testuale già consentito dallo schema: controllo live **nessun CHECK enumerativo sul kind**. Il Profilo rilegge i visti senza giudizio, anche se non salvati nel Vault; i recenti permettono di aggiungere il voto successivamente. Nessun dato storico eliminato o riscritto per facilitare le prove. LONG_VIEW + decisione è coperto in isolamento; **non ricertificato sul percorso reale finale**, né usato per dichiarare idempotenza universale.

## D. Catalogo, classifica e spiegazioni

La classifica finale interroga il catalogo compatibile, non soltanto i Like e non soltanto gli ID consegnati. Esclude consumati, legacy dalla semantica non certificata, scarti pertinenti e incompatibilità obbligatorie. Un titolo interessato non viene eliminato dai candidati finali solo perché non deve ricomparire nel mazzo. Una fixture DB con keyword complementari dimostra un contenuto mai mostrato/interessato che arriva primo.

Fonti separate: preferenze dichiarate effettive, giudizi storici correnti, intento esplicito, interessi/scarti della sessione, metadati e diversità. Nessun modello invocato per ogni swipe. Coefficienti iniziali dell'adattivo: dichiarati +4/−5 per genere; giudizi dalla media condivisa +3/−4; sessione normalizzata per generi 4, keyword 6, durata 1,5, lingua 1,5, periodo 1, con negativi deboli ×0,18; interesse diretto +1,5. Mood da euristica esplicita sui generi, popolarità limitata e coerente con l'intento; piccole penalità di ripetizione per alternative simili. `explore` ignora dichiarati/giudizi, conservando vincoli e segnali della ricerca.

Ogni proposta porta versione, contributi numerici e motivazioni dagli stessi calcoli. Il frontend mostra motivazioni, **non percentuali di gradimento**. La scelta manuale ha una spiegazione propria. Il mazzo iniziale conserva l'ordinamento preesistente con esplorazione; la selezione finale viene aggiornata a ogni conferma senza riordinare improvvisamente la card già sotto il dito.

Per te restituisce fino a cinque titoli distinti, su entrambe le categorie dichiarate: vicino ai gusti quando esiste contributo personale positivo, esplorazione sostenuta dai generi, uscita nell'ultimo anno se disponibile, popolarità effettiva del catalogo e alternative pertinenti. In assenza di dati non inventa né novità né tendenze. Non è un sistema “utenti simili”; la popolarità non è una serie temporale di trend. Ordine deterministico e cache owner-scoped, non nuova casualità a ogni apertura.

## E. File e verifiche tecniche

Percorsi sotto la base del repository; confronto completo nel file `gaas-core-changes-20261119.json` della cartella GAAS.

| Gruppo | File principali | Modifica |
|---|---|---|
| Soglia / ranking | `backend/app/discovery/adaptive.py`, `guided.py` | Policy, evidenze, stabilità, catalogo globale, spiegazioni e affinamento |
| Semantica | `consumption.py`, `quota.py`, `decisions.py`, `signals.py` | Consumo neutro, assi indipendenti, quota separata, rilettura profilo |
| API / letture | `api/routes/{swipes,favorites,sessions,discovery,top3}.py`, `discovery/{store,feed_page,curation}.py` | Consumo, Vault, Per te, scarti scoped, snapshot SELECT separato dalla consegna |
| Connessioni | `backend/app/db.py`, `config/settings.py`, esempi env | Modalità sessione esplicita, classificazione corretta delle porte, pool limitato e configurazione soglia |
| Scopri / card / chat | `frontend/app/tabs/{feed,_layout}.tsx`, `components/{ContentCard,DiscoveryChat}.tsx` | Quattro sezioni, barra chat, azioni, poster/dettaglio, drag e movimento ridotto |
| Profilo / Vault / Per te | `tabs/{profile,favorites,search}.tsx`, `DiscoveryPreferences.tsx`, `services/profile-data.ts`, `types/content.ts` | Nuove sezioni, visti neutri, giudizi, salvataggio ordinario e proposte spiegate |
| Coda / cache / diagnostica | `decision-queue.ts`, `guided.ts`, `guided-state.ts`, `user-data.ts`, `api.ts`, `diagnostics.ts`, root layout | Nessun tetto di dieci; timestamp contro ricevute tardive; invalidazioni e tracciamento limitato |
| Test | `test_adaptive.py`, `test_core_experience.py`, `test_connection_mode.py`, regressioni esistenti e test frontend | Sequenze, neutralità, quota, candidato mai mostrato, rilettura e risposte tardive |

**134/134 test backend** passati nella suite finale in 63,212s; **51/51 frontend**, TypeScript e build web passati. Log: `gaas-core-chat-validation-final-20261119.log`, `gaas-core-frontend-verified-20261119.log`. Le prove DB vengono eseguite solo su PostgreSQL Docker locale, porta 55432, con fixture che rifiuta altri endpoint: i reset di schema delle fixture **non riguardano Supabase**. I log finali distinguono suite complete e regressioni mirate. Gli errori iniziali erano aspettative rimaste al contratto precedente e una fixture senza ID; sono stati corretti, senza eliminare il controllo su categorie future e persistenza.

Build desktop `frontend/build/core-20261119-v2`, telefono `frontend/build/core-phone-20261119-v2`; diagnostica opt-in disabilitata. Copia telefono nella directory già servita conservando gli asset precedenti. Nessun riferimento/link promozionale del fornitore richiesto nell'interfaccia modificata.

## F. Prestazioni: costo effettivo e configurazione

Documentazione ufficiale consultata: [SQLAlchemy con Supabase](https://supabase.com/kb/troubleshooting/using-sqlalchemy-with-supabase-FUqebT), [modalità di connessione](https://supabase.com/docs/guides/database/connecting-to-postgres), [dialetto asyncpg](https://docs.sqlalchemy.org/en/20/dialects/postgresql.html). Per il processo locale persistente, la modalità sessione sul pooler condiviso consente un pool applicativo; non è stato attivato un pool sopra la modalità transaction raccomandata con NullPool.

Verificati sullo stesso host/tenant/credenziali: endpoint sessione documentato, database/ruolo coerenti, limite osservato 60 connessioni con 16 presenti al controllo. Prova limitata a due connessioni: 80 query parametrizzate corrette, backend stabile nella transazione, un prepared statement osservato per connessione. Dato puntuale, non garanzia di capacità globale futura.

### Confronto connessioni

n=20 per variante, chiamate seriali, ordine delle varianti ruotato per ridurre il bias temporale. SELECT di conteggio reale in transazione READ ONLY, nessuna scrittura. Tempi in ms; fasi sovrapposte non vanno sommate.

| Modalità | Acquisizione p50 / p95 | Totale p50 / p95 |
|---|---:|---:|
| Transaction + NullPool | 527 / 587 | 932 / 1.012 |
| Session + NullPool | 526 / 950 | 923 / 1.381 |
| Session + pool di prova 1 | 247 / 265 | 594 / 637 |

### Query applicative equivalenti

Stesso codice di riepilogo/snapshot, catalogo e account, **n=20 per operazione per modalità**, ordine alternato, transazioni READ ONLY, concorrenza=1. La misura include acquisizione, letture e rollback. Esclude Auth, risposta HTTP, commit di consegna, rendering e immagini.

| Percorso di lettura | Transaction + NullPool p50 / p95 | Session + pool 2 p50 / p95 |
|---|---:|---:|
| Riepilogo Profilo | 991 / 1.270 | 376 / 522 |
| Snapshot Feed | 1.030 / 1.116 | 381 / 441 |

Artefatti: `gaas-core-connection-comparison-20261119.json`, `gaas-core-pool-compatibility-20261119.json`, `gaas-core-application-read-benchmark-20261119.json`. La rete è variabile: questi confronti non trasformano il precedente p95 API Feed 2,557s in un nuovo p95 API di 441ms. **Target API completo 800ms e prima card calda 2s non certificati.** Feedback locale swipe circa 100ms non misurato sul dispositivo finale.

Configurazione locale pertinente: aggiunta `DATABASE_CONNECTION_MODE=session`, pool_size=2, max_overflow=0, recycle=120s. `DATABASE_URL` e credenziali non riscritti: il codice deriva soltanto la porta della modalità verificata. `DATABASE_CREATE_TABLES=false`. Ripristino delle sole quattro variabili non riservate registrato in `gaas-core-config-rollback-20261119.json`; nessuna copia di password o stringhe di connessione. Il limite è per processo: una futura distribuzione con più worker richiede nuovo budget connessioni.

Auth non indebolita. **TLS DB:** l'impostazione preesistente cifra la connessione senza verifica del certificato server. La prova esplicita con verifica abilitata è fallita con `SSLCertVerificationError`; il flag non è stato cambiato e la causa della catena non è diagnosticata. La CA/chain va verificata prima della distribuzione. Il certificato autofirmato della preview telefono è un tema distinto.

Chat: la transazione e l'advisory lock rimangono durante Gemini. Separare il solo commit con CAS eviterebbe overwrite ma non necessariamente costi duplicati o chat concorrenti dopo crash; non è stata sostituita una garanzia distribuita con un lock locale. Con due connessioni una chiamata lunga occupa uno slot: limite residuo esplicito. Nessuna nuova misura Gemini finale, nessun percentile inventato da pochi campioni, nessun retry incontrollato o modello a ogni swipe.

## G. Prove reali, simulate e mancanti

**Reali, in sola lettura:** connessioni e compatibilità sessione, query applicative campionate, riepilogo v2, schema compatibile con il nuovo kind di ricevuta, cinque proposte distinte e stabili su rilettura. Preferenze uguali al riferimento precedente. Al checkpoint: 31 interessi, 40 scarti storici, 1 Super, 30 decisioni legacy; nessun giudizio watched_* o consumo neutro corrente; 3 titoli nel Vault. La divisione scarti recenti/scaduti cambia col tempo, non prova nuove azioni. Nessuna nuova mutazione applicativa reale avviata dall'agente per simulare il collaudo UI.

**Isolate:** assi indipendenti, neutro→voto, voto sostituito, niente voto da bookmark, salvataggi oltre quota Super, Vault conservato, owner, replay, perdita risposta, oltre 20 conferme e prosecuzione READY, negativi/coerenti/divergenti/insufficienti/precisi/cambio direzione, candidato mai mostrato primo, scarti liberati, affinità spiegata, timestamp contro ricevuta vecchia, consenso e proposta abbandonata. Provider simulato soltanto nei test automatici; nessuna nuova chiamata reale al modello avviata dall’agente. Le chiamate arrivate dall’app durante l’uso sono riportate separatamente sotto.

**UI finale non completata:** nel tentativo precedente lo strumento Computer Use si è fermato perché non poteva verificare con sufficiente certezza l'URL del browser. Non è stato aggirato il limite estraendo sessioni, fabbricando token o automatizzando altri canali. Questa ripresa completa il lavoro indipendente, ma non dichiara osservati click, poster, tastiera o ricariche che non ha potuto controllare.

**Telefono:** precedenti conferme dell'utente riguardavano accesso, uno swipe non tracciato e bozza mantenuta dopo chiusura; non certificano questa build. Preview corrente sul nuovo IP LAN **https://<IP_LOCALE>:8443**; il vecchio `.19` non apparteneva più al PC. Nessun cambio firewall/CA di sistema/tunnel pubblico. Nuova origine e certificato possono richiedere login e conferma manuale dell'avviso sul dispositivo. iPad fisico non disponibile. Font grandi, safe area, separazione gesti, background, coda pendente dopo reload, interruzione/ripresa rete e scelta dopo sync restano prove fisiche. Pagina web non caricabile offline non dimostra perdita della coda.

Secondo account reale non disponibile, come già dichiarato dall'utente. Le fixture non certificano isolamento completo reale o RLS della connessione privilegiata.

## H. Blocchi residui verso la distribuzione

1. Giro UI finale controllato con account test: editor/consenso, card reale, interesse/scarto, consumo neutro, giudizio sostituito, bookmark/Vault, match pronto, scelta, reload e nuovo accesso; prima/dopo e ricevute attribuibili. Non ripetere una richiesta incerta prima della rilettura.
2. Verificare la catena TLS del database con una CA affidabile del progetto; poi collaudo dell'ambiente destinato alla distribuzione. La preview locale non è una build iOS distribuita.
3. Misurare il percorso completo Auth→prima card→chat→nuove card→swipe→scelta→Vault→ritorno, inclusi rendering/immagini e costo della transazione durante modello.
4. Prove fisiche rete/gesti/accessibilità e isolamento con un secondo account reale quando disponibile; mantenere le richieste all'utente limitate agli interventi personali/fisici necessari.

L'implementazione del nuovo contratto è disponibile localmente; l'accettazione beta rimane aperta sui punti sopra. Nessuna cronologia è stata cancellata per rendere più facile il risultato e nessun successo viene dedotto dal solo HTTP 200.


## Verifica finale dei servizi e degli artefatti

Backend finale attivo su loopback porta 8000, preview desktop su **http://localhost:8081/tabs/feed**, telefono su **https://<IP_LOCALE>:8443**. Verificato che il desktop serva proprio l'HTML dell'export finale, non solo una pagina HTTP 200 generica.

Health diretto e via proxy telefono: HTTP 200 con ok=true sul database. Senza credenziale, `/profile/taste` e `/discovery/for-you` restituiscono 401; nuove route registrate. Preview telefono `/tabs/feed` 200, file ambiente e API admin bloccati con 404. TLS della preview controllato contro il certificato locale previsto, senza disattivare il controllo del client di prova. Esiti in `gaas-core-final-health-20261119.json`; l'errore del vecchio IP resta nell'evidenza precedente. Questi controlli non certificano login, sessione utente o rendering delle card.

Scansione di 11 file testuali dei bundle finali/directory servita contro 9 valori riservati locali: nessuna corrispondenza. Il risultato riporta solo conteggi, non valori. Nessuna garanzia universale di scansione di ogni segreto possibile. Diagnostica ordinaria e probe automatico del Feed disabilitati; `git diff --check` passato con soli avvisi di normalizzazione CRLF preesistenti. Nessun file sorgente del censimento eliminato.

L'applicazione è pronta per il **collaudo UI del nuovo contratto**, non dichiarata pronta alla distribuzione. I controlli reali ancora mancanti restano espliciti nella mappa, senza sostituirli con i test passati.


## Attività reale osservata durante l'attivazione

Dopo la build finale sono arrivate **19 richieste `/swipes` HTTP 200** con metadata della build telefono. Confronto READ ONLY sull'owner test già individuato: **19 ricevute corrispondenti, 19 contenuti distinti, 19 righe correnti**, kind 9 `interested` e 10 `not_now`, tutte con conferma di salvataggio. Non sono click avviati dall'agente; build e operation ID correlano richieste e ricevute, senza certificare da soli l'attore o il gesto fisico. Evidenza: `gaas-core-live-receipt-check-20261119.json`.

La sessione più recente osservata conteneva 11 decisioni informative, una dimensione sostenuta e stato ACTIVE: la policy non ha forzato un match al raggiungimento di dieci. Non si attribuiscono automaticamente tutte le 19 richieste alla stessa ricerca. Sono state osservate anche riletture autenticate HTTP 200 di Profilo, bootstrap e sessione; non provano ciò che Safari abbia effettivamente disegnato né una ricarica controllata.

Due richieste chat osservate, senza leggere o pubblicare il messaggio: una HTTP 422 in **4.024 ms** (prepare 1.212 ms, Gemini 1.788 ms), una HTTP 200 in **8.866 ms** (prepare 659 ms, Gemini 7.064 ms, transazione 8.764 ms). Campione n=2, nessun percentile e nessuna attribuzione automatica all'operatore. Le fasi si sovrappongono. La disponibilità e la qualità del modello non sono certificate da un singolo successo; la latenza complessiva della chat resta visibile.

Il 422 è avvenuto dopo il modello: nel percorso corrente quel rifiuto appartiene alla validazione di vocabolario/conflitti dei termini generati, non alla sola validazione iniziale del messaggio. Il sottocodice del caso passato non era registrato e non viene inventato. Correzione locale finale: questi rifiuti vengono classificati `502 ai_invalid_response`, con sottocodice ammesso e log senza termini, massimo 50 diagnostiche per processo. Il client conserva la bozza e non reinvia automaticamente. Tre casi simulati verificano genere sconosciuto, piattaforma sconosciuta e conflitto di alias, lasciando preferenze, revisione e cronologia invariati. Nessun nuovo invio reale della formulazione fallita per ripetere il costo; comportamento della patch sul provider resta da ricollaudare.

Queste evidenze reali rafforzano la verifica di persistenza, senza chiudere artificialmente il giro UI, la prova LONG_VIEW completa, l'isolamento fra due account o la distribuzione.
