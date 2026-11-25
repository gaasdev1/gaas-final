# GAAS — Match e Profilo personale, 24 novembre 2026

Implementazione collegata all'app autenticata. Verificati realmente cambio avatar,
rilettura dopo ricarica, Profilo con dati correnti, apertura delle proposte esistenti
e messaggio della coda rifiutata. Non è certificato il passaggio reale da ACTIVE a
un nuovo READY, né una nuova scelta: non sono state generate decisioni per forzarlo.
Il collaudo finale della beta rimane in pausa.

## Base e confini

Ramo `codex/supabase-backend`, base `88efe32417c8c9b5f25404e1bf58700666b62dfb`.
Nessun AGENTS.md applicabile trovato. Conservate tutte le modifiche già presenti,
compresi test Chat e lavoro artistico precedente. Vault, Per te e struttura della
Chat conservati; in Chat cambia soltanto l'accesso alle proposte effettivamente pronte.

Nessuna migrazione condivisa, ingestion, acquisto, AI reale, push o deploy.
Il solo nuovo tipo di scrittura è l'avatar confermato esplicitamente dall'utente,
nel campo `profiles.avatar_url` già esistente. Nessun nuovo contenuto o giudizio reale.

## Mappa del lavoro

| Area | Cosa è stato fatto e come | Evidenza | Resta aperto |
|---|---|---|---|
| Arrivo READY | Attesa della preferenza di movimento, rivendicazione serializzata e chiave proprietario/sessione/revisione | Codice e test; accesso reale su READY esistente | Osservare un nuovo passaggio reale ACTIVE → READY |
| Apertura Match | Sequenza fino a 800 ms; poster .92 → 1; azioni disponibili; apertura registrata una volta | Due fotogrammi reali a circa 284–400 ms; scelta abilitata | Fluidità fisica su iPhone |
| Scelta | Feedback distinto dopo CHOSEN; nessuna celebrazione al montaggio di una scelta storica; poster della scelta alternativa | Codice, fixture, regressione | Nuova conferma reale non eseguita |
| Profilo | Avatar 88, attività, identità, traguardi, tre righe di editor | App reale e screenshot con nome mascherato | Testo aumentato fisico |
| Avatar | Sei personaggi vettoriali, selezione e PUT autenticata | Robot salvato e riletto dopo ricarica | Nessun ulteriore cambio automatico |
| Identità | Titoli distinti apprezzati, alias normalizzati, criteri e fonti ricostruibili | Test puri, PostgreSQL isolato, caso reale insufficiente | Nessuna passione inventata per l'account attuale |
| Traguardi | Prima lettura come baseline, nuovi riconoscimenti una sola volta per proprietario/dispositivo | Test; fixture dedicata | Sblocco reale non forzato |
| Sincronizzazione | Rifiuto e incertezza separati; messaggi transitori nascosti nel risultato | Una rifiutata e zero incerte osservate realmente | Nessun reinvio/rimozione effettuato |

Barra dell'implementazione del perimetro: **████████ 8/8 aree intervenute**.
È una mappa degli interventi, non una percentuale di completamento estetico o di
lancio. Restano distinti collaudi reali, test isolati e prove fisiche mancanti.

## Riferimenti

Sono state aperte le quattro pagine e osservati fotogrammi dei relativi player,
oltre alle descrizioni pubbliche. Non è uno studio fotogramma per fotogramma né
una misurazione delle loro prestazioni. Nessun asset originale è stato copiato.

| Riferimento | Parte osservata utile | Traduzione GAAS e adattamento |
|---|---|---|
| [Revolut](https://60fps.design/shots/revolut-card-ready-animation) | Superficie colorata, carta assestata, testo e azione finali | Poster e gerarchia in sequenza; niente 3D complesso o attesa artificiale |
| [Bevel](https://60fps.design/shots/bevel-health-personality-avatar-animation) | Stati Guardian/Friend con personaggio, colore e testo distinti | Sei silhouette originali, selezione reattiva; niente diagnosi o personalità psicologiche assegnate |
| [Duolingo](https://60fps.design/shots/duolingo-sparkle-sculpt-pop-interaction) | Blocco e statua, piccole scintille nello sblocco | Breve scala elastica e scintille; nessun premio al caricamento dello storico |
| [Runmo](https://60fps.design/shots/runmo-readiness-meter-interaction) | Indicatore e valore finale di uno stato | Progresso concreto di un solo traguardo; niente tachimetro o percentuali di compatibilità inventate |

## Trigger, persistenza della presentazione e layout

Il percorso tecnico resta ricevuta decisionale/sessione → `useGuided` → fusione
per sessione e revisione in `guidedView` → `resultAvailable` → controllo proposte.
Non sono state cambiate soglia, ordinamento o condizioni server di prontezza.

Nel codice precedente `ReadySignal` memorizzava “seen” anche quando la preferenza
di movimento era ancora al valore iniziale prudente. Poteva quindi consumare il
segnale senza animarlo. È un difetto identificato nel codice; non dimostra da solo
che fosse la causa esclusiva dello screenshot segnalato. Ora si attende la lettura
della preferenza, si verifica visibilità/focus, si serializza la rivendicazione e
si conserva la chiave esistente. Nessun reset dei segnali già osservati.

L'apertura ha una chiave distinta per proprietario/sessione/revisione. La seconda
apertura dopo ricarica è stata osservata con opacità 1 e trasformazioni finali.
La rivelazione non equivale a un nuovo sblocco. Un CHOSEN riletto non anima una
conferma; una transizione a CHOSEN confermata può farlo. Le animazioni di feedback
si fermano quando la schermata perde focus e non ripartono al semplice ritorno.

Sequenza: contenitore 0–180 ms; poster da 100 a 550 ms; titolo 250–550 ms;
motivazione 300–600 ms; azioni 400–750 ms; alternative 450–800 ms. Callback e
controlli non aspettano la fine. Con movimento ridotto si usa lo stato finale.

Il risultato usa il contenitore di scorrimento esistente. Chat ha una zona esterna
che non può restringersi nel contenuto; navigazione rimane una zona distinta.
Nella viewport reale 874×678 titolo, motivazione e azioni sono stati raggiunti
scorrendo: il bordo del poster può uscire dalla viewport, senza essere un overlay
che copre comandi irraggiungibili. I messaggi locali non pertinenti non restano
sotto il Match.

In Profilo viene offerto un accesso discreto soltanto per una sessione READY della
revisione corrente, letta dalla route autenticata esistente. In Chat il controllo
proposte dipende da READY valido, non da una generica notifica. Nessuna navigazione
automatica interrompe l'utente.

## Avatar, attività e identità

`CharacterAvatar.tsx` contiene sei illustrazioni SVG originali: Astronauta,
Investigatore, Robot, Drago, Esploratore e Popcorn. Nessuna nuova libreria.
La conferma usa `PUT /profile/avatar`, accetta solo questi identificatori e ricava
il proprietario da `current_user`. Scrive il prefisso `gaas-avatar:` nel campo
esistente; non accetta URL arbitrari né un proprietario fornito dal client.

Il client verifica `ok` e identificatore, poi rilegge `/profile/taste`. Distingue
conferma mancante da scrittura confermata con rilettura fallita. Nessun reinvio
automatico. Nell'app reale Robot è apparso dopo HTTP 200 ed è stato riletto dopo
ricarica. Successivamente un'altra lettura mostrava Popcorn: i log dell'app aperta
contengono due PUT riuscite, mentre la sequenza dell'agente ne ha eseguita una.
Non viene attribuita senza prova l'origine della seconda; nessun ripristino.

Attività: Guardati somma giudizi positivi, negativi e consumo senza giudizio,
con categorie disgiunte; Salvati conta i titoli correnti del Vault; Scelte conta
sessioni CHOSEN, non titoli guardati. Nell'app corrente: 3 Guardati, 5 Salvati,
7 Scelte. I contatori non sono pulsanti e non sono basati sulle card consegnate.

Identità `current_positive_genres_v1`: almeno cinque titoli distinti con giudizio
corrente `watched_liked` nel genere; almeno il 40% dei positivi con genere noto.
Alias IT/EN e generi composti usano il normalizzatore esistente, senza duplicare
titoli. Interessi, salvataggi, giudizi negativi e sconosciuti non dimostrano passione.
La risposta rende ricostruibili versione, fonte, contenuti conteggiati e denominatore.
Nessuna AI né modifica alle preferenze o al ranking. Modifica/rimozione del giudizio
ricalcola l'identità; la lista delle decisioni recenti limitata a 100 non limita
questi conteggi. L'account reale non soddisfa il criterio e mostra solo preferenze
dichiarate, con spiegazione prudente verificata nell'interfaccia.

Traguardi: Prima scelta ≥1 sessione confermata; La tua raccolta ≥5 salvati attuali;
Gusti più chiari ≥5 giudizi correnti. Sono criteri consultabili, non eventi storici
inventati. Tre riconoscimenti compatti, un solo prossimo progresso. La prima lettura
stabilisce una baseline senza celebrare lo storico. Le chiavi locali separano i
proprietari e conservano quanto già celebrato anche se un requisito corrente viene
meno e poi ritorna. Non costituiscono un registro globale tra dispositivi.

## Sincronizzazione e preservazione

Osservato realmente: 0 queued, 0 sending, 0 uncertain, 1 rejected. Il pannello
indica un rifiuto confermato e offre la revisione della card; non usa la spiegazione
del salvataggio incerto. Il motivo operativo del catalogo viene conservato se
disponibile. Le sole ricevute 404 continuano a non dimostrare assenza di commit.
Test separati coprono messaggi misti e messaggi incerti rimasti memorizzati.

Nessuna richiesta, payload, ricevuta o ID decisionale modificato per nascondere
l'avviso. Nessun reinvio, cancellazione o nuova decisione. I log del backend
riavviato non registrano POST swipe o choose durante la verifica dell'agente.
Letture SQL aggregate: scelta storica CHOSEN, otto ricevute e relativi hash,
preferenze e ricevuta originaria conservati. La revisione corrente era già 42 e la
versione 53 prima del collaudo UI e resta tale; non viene riportata come invariata
rispetto al più vecchio checkpoint 41/52. TLS e hostname verificati dalla
configurazione reale restano abilitati; creazione tabelle disabilitata.

## Test, build, tempi e limiti

- **164 test backend** isolati superati, nessuno saltato; fixture esclusivamente
  `127.0.0.1:55432/gaas_sprint2`. Comprendono identità, alias, soglia, denominatore,
  sostituzione giudizi, proprietà della lettura e avatar committato/riletto.
- La prima suite aveva ereditato il flag Chat reale: 20 esiti negativi perché i
  vecchi test non inviano un operation ID. Rieseguita con il flag del solo processo
  di test disabilitato; i test specifici delle operazioni lo abilitano esplicitamente.
  Nessuna disabilitazione nel servizio reale, nessun modello reale nei test.
- **86 test frontend** e TypeScript superati. Copertura aggiunta per claim singolo,
  cambio scope, baseline storica e nuova acquisizione dei trofei, rifiuto/incertezza.
- Export desktop `match-profile-20261124`, script
  `entry-f19353df6ca528078f3c480c2bf4b7f5.js`, osservato dal browser; index HTTP uguale
  byte per byte all'export. Phone `match-profile-phone-20261124`, API relativa.
  Nessun mock della fixture nei bundle applicativi.
- Bundle desktop: 3.681.533 byte, contro 3.670.953 prima; +10.580 byte, +3.436 gzip.
- Nello stesso processo e database, la prima implementazione con una query in più
  costava circa 121–123 ms contro 65–69 ms a caldo. Dopo fusione nella query esistente,
  campioni caldi finali baseline 65.1–87.9 ms e nuovi 66.1–81.0 ms. Primi campioni
  esclusi da questo intervallo: 1.304,6 ms baseline e 147.3 ms nuovo. Sono letture
  interne, non tempi HTTP: nell'app Auth, rete e pool hanno prodotto anche richieste
  Profilo più lente, nell'ordine di 0.55–2.84 s. Nessuna garanzia di latenza universale.
- Ingressi effettivi registrati dopo ricariche: 3.105,1 ms, 1.366 ms, 1.334,3 ms.
  Un precedente ingresso dopo navigazione richiese 5.704,8 ms. Escluso un evento
  223.398 ms: misurava tempo dalla pagina aperta sul Profilo, non un avvio caldo.
  I campioni storici di un'altra sessione non sono una baseline causale identica.
- Profilo reale verificato in contenitori CSS 320×568, 390×844, 430×932,
  768×1024 e 1280×800 senza overflow orizzontale del documento. Nome mascherato.
  Il controllo viewport del browser non rispecchiava le dimensioni DOM: si usano
  solo dimensioni effettivamente lette dell'iframe, non un falso device emulato.
- Le interazioni nei frame mobili non sono affidabili con lo strumento corrente;
  l'apertura Match è stata verificata nel tab reale diretto. Non viene dichiarata
  osservata un'interazione mobile che lo strumento ha rifiutato.
- Fotogrammi reali di apertura Match, screenshot della coda e del Profilo;
  sblocco trofeo e testo aumentato usano fixture dichiarate. Nessun video continuo
  né prova di 60 fps. Tastiera/animazioni fisiche iPhone restano da verificare.

I fotogrammi isolati del trofeo mostrano stato precedente, sblocco (cattura richiesta
a 287 ms e restituita entro 407 ms) e ritorno stabile con matrice identità. Movimento
ridotto: azione Match subito utilizzabile. Le composizioni statiche a testo 1,6×
sono state aperte: audit a 320 px senza overflow, controlli piccoli o fuori larghezza.
Non sostituiscono il testo aumentato di iOS. Anche i pulsanti del Profilo reale
visibile rispettano 44×44 nella lettura DOM mirata.

Il confronto prima/dopo include una schermata autenticata del checkpoint precedente
e il Profilo corrente, entrambi mascherati: i dati sono cambiati nel frattempo,
quindi non è un confronto estetico a dati identici. È inclusa anche la porzione
inferiore acquisita dalla vecchia build ancora aperta all'inizio della verifica.

Preview iPhone preparata sull'indirizzo LAN corrente: `https://192.168.1.26:8443`.
Index confrontato con l'export e proxy DB health riuscito, validando il certificato
con il solo certificato pubblico locale. Non è un collaudo su dispositivo fisico.
Il certificato è temporaneo e autofirmato: nessuna modifica alla fiducia del sistema
o al firewall, nessun superamento automatico degli avvisi Safari.

Artefatti locali nella cartella sorella `gaas-match-profile-20261124`: log, hash,
campioni e galleria. Nessun nome, token o identificatore personale nel rapporto.

## File di questo intervento

Backend: `app/api/routes/profile.py`, `app/discovery/{signals,personality}.py`;
test `test_profile_learning.py`, `test_personality.py`, `test_profile_avatar.py`.
Frontend: `app/tabs/{profile,feed}.tsx`, `components/{CharacterAvatar,
PersonalIdentity,TasteIdentity,ProfileActivity,ReadySignal,PresentationPop,
MatchSelection,DecisionQueueNotice,DiscoveryChat,Motion}.tsx`,
`services/{profile-data,profile-progress,presentation-events,achievement-events,sync-copy}.ts`;
test e fixture corrispondenti. I percorsi qui sono relativi ai rispettivi componenti.

## Prossima verifica minima

Collaudo su iPhone della build locale, includendo movimento ridotto e testo
aumentato; osservare il prossimo READY naturale senza alterare dati per forzarlo.
Criterio: segnale una volta, apertura leggibile con azioni raggiungibili e nessuna
celebrazione duplicata tornando o ricaricando. Nessuna dichiarazione di beta pronta.
