# GAAS — direzione artistica e movimento, 24 novembre 2026

Implementazione presente; collaudo autenticato dell'export finale ancora aperto.
La ripresa successiva all'interruzione ha trovato i processi locali spenti e il
browser senza sessione. La build finale apre correttamente Accedi. Questo non
certifica le schermate autenticate: richiede l'accesso diretto dell'utente.
Il collaudo finale della beta rimane in pausa.

## Base conservata

Ramo `codex/supabase-backend`, base `88efe32417c8c9b5f25404e1bf58700666b62dfb`.
Nessun AGENTS.md applicabile trovato. Conservati i cambiamenti preesistenti al
test backend delle operazioni Chat e ai rapporti del consolidamento. Nessuna
modifica funzionale backend, migrazione, ingestion, decisione reale, salvataggio
reale, chiamata AI, push o deploy durante questo sprint visivo.

## Mappa e avanzamento

| Area | Implementato e come | Verifica disponibile | Resta |
|---|---|---|---|
| Scopri | Mazzo condiviso, trascinamento, rotazione, ritorno elastico, uscita dopo accettazione della coda esistente | Gesti e conferma in fixture; soglie e contesto nei test | Contenitore autenticato finale |
| Per te | Cinque contenuti esistenti, pagine verticali, motivazioni, dettaglio e conclusione finita | Pagina applicativa completa in fixture: snap verticale e conclusione dopo cinque titoli | Snap e cinque pagine nell'account reale |
| Vault | Griglia virtualizzata, dettagli senza smontare la lista | Fixture 60 elementi: 18 tessere montate; caricamento ed errore osservati | Ripetere ritorno nella build finale autenticata |
| Profilo | Identità, tre contatori e traguardi derivati dal contratto esistente | Criteri testati; editor/definizioni e liste lunghe in fixture | Screenshot finale con identità mascherata |
| Match | Ingresso progressivo, azioni subito disponibili, READY per proprietario/sessione/revisione | Reveal e movimento ridotto isolati | Contenitore reale con stato esistente, senza nuove decisioni |
| Chat | Bolle asimmetriche, ingresso dei soli nuovi messaggi, composer conservato | Scambio simulato e input desktop | Verifica finale autenticata e tastiera fisica |

Barra **implementazione delle sezioni: ██████ 6/6**. È una mappa del perimetro
visivo implementato, non una percentuale di qualità, accettazione o lancio beta.
La verifica finale autenticata e il dispositivo fisico sono ancora aperti.

## Riferimenti osservati e adattamento

Le immagini delle fonti seguenti sono state effettivamente aperte. Nessun asset,
logo o schermata proprietaria è stato copiato nell'app.

| Fonte ufficiale | Pattern osservato | Adattamento GAAS | Escluso |
|---|---|---|---|
| [Tinder, articolo storico 2017](https://www.tinderpressroom.com/tap-into-a-new-look-on-tinder) | Proposta fotografica centrale e azioni distinte | Poster dominante e zona decisionale | Branding, socialità; non è una prova della UI attuale |
| [TikTok, immagini App Store del produttore](https://apps.apple.com/us/app/tiktok-videos-shop-live/id835599320) | Contenuto verticale con azioni associate | Una proposta per pagina, cinque titoli | Video automatici, follower, contatori e feed infinito |
| [Raindrop.io](https://raindrop.io) | Griglia di immagini con metadati brevi | Vault come raccolta di poster | Cartelle e tag non supportati |
| [Xbox Wire](https://news.xbox.com/en-us/2026/04/08/xbox-insiders-may-2026-console-features/amp/) | Notifica compatta di un traguardo | Criteri espliciti derivati da attività reale | Punti, streak e ricompense inventate |
| [Apple Messaggi](https://support.apple.com/en-ie/104970) | Bolle opposte e composer stabile | Chat compatta, risposta completa immediatamente leggibile | Fuochi d'artificio, formattazione e streaming simulato |

## Specifica del movimento

Token comuni in `frontend/config/motion.ts`; easing out cubic, trasformazioni e
opacità. Nessuna nuova libreria o tema parallelo.

| Trigger | Durata | Inizio → fine | Movimento ridotto |
|---|---|---|---|
| Pressione | 110 ms | Scala 1 → .94 → 1; callback immediata | Scala 1 |
| Nuovo contenuto/messaggio | 220 ms | Opacità 0 → 1, spostamento 8 → 0 | Stato finale diretto |
| Pannello | 260 ms | Opacità e spostamento 18 → 0 | Stato finale diretto |
| Drag Scopri | Segue il gesto | Spostamento reale, rotazione limitata a 7° | Spostamento senza rotazione |
| Rilascio sotto soglia | Molla damping 19, stiffness 230, mass .8 | Posizione corrente → centro | Ritorno diretto |
| Decisione accettata dalla coda esistente | 180 ms | Copia visiva in uscita, dissolvenza | Nessuna copia animata |
| READY valido non ancora segnalato | Due segmenti da 180 ms | Scala lieve 1.04 → 1 | Nessun impulso |
| Apertura Match | Passi da 90 ms, ingressi 220/260 ms; fine prevista entro 670 ms | Intestazione, poster .96 → 1, titolo, azioni, alternative | Tutto disponibile direttamente |

La chiave del solo segnale READY contiene proprietario/sessione/revisione. Non
apre il risultato. Il Match già scelto non ripete la rivelazione. Le azioni non
attendono l'animazione. Nessuna scansione o percentuale di compatibilità inventata.

Il mazzo conserva la semantica attuale: animare l'accettazione locale durevole
non equivale a dichiarare un commit server. Errori, esiti incerti, ricevute e
riconciliazione restano quelli della coda esistente. Non si certificano con questo
sprint idempotenza o duplicazione degli effetti LONG_VIEW + Like.

## Dati di attività e traguardi

Fonte unica: risposta esistente `/profile/taste`, riutilizzata dal Profilo.

- Salvati: `vault.saved`, titoli attualmente nel Vault, inclusi i guardati.
- Guardati: `activity.watched_liked + watched_disliked + watched_unrated`;
  categorie disgiunte del riepilogo esistente, non card consegnate.
- Scelte: `confirmed_choices`, sessioni CHOSEN, non titoli unici.
- Prima scelta: almeno una scelta confermata.
- La tua raccolta: almeno cinque salvati attuali; non un primo salvataggio storico.
- Gusti più chiari: almeno cinque giudizi correnti positivi o negativi.

Mostrato al massimo un prossimo traguardo con numeratore effettivo. Dati mancanti
rimangono sconosciuti, senza convertirli in zero. Nessun nuovo sistema economico.
Nella verifica reale precedente al rebuild finale: 4 salvati, 2 guardati, 7 scelte;
questi valori non certificano il rendering dell'export finale.

## Verifiche e limiti delle evidenze

- TypeScript superato e **79 test frontend superati**, zero fallimenti o saltati.
  Sette test aggiunti coprono conteggi/criteri e soglia/direzione/contesto del gesto.
- Regressione backend precedente: 156 test isolati, riportati nel consolidamento;
  non rieseguiti né attribuiti come nuova prova di questo sprint frontend.
- Export desktop e telefono completati con cache pulita e tag
  `art-motion-20261124-final`. Un primo rebuild riutilizzava erroneamente lo stesso
  bundle per due API base diverse: rilevato e rigenerato prima della consegna.
- Desktop: `entry-cebec008f79cf12a42e46523525fd42e.js`, API loopback.
  Telefono: `entry-2235fa41ed26fcc71991303ae21dc8bd.js`, API relativa.
  Nessun marcatore della fixture nei bundle applicativi.
- Dopo la ripresa: riparato soltanto il riferimento del virtualenv ignorato al
  Python bundled disponibile; dipendenze conservate, nessuna installazione.
  Backend e preview locali riavviati; `/health/db` HTTP 200, `ok=true`.
- Confronto SQL in transazione READ ONLY: scelta CHOSEN, otto ricevute, hash della
  scelta e delle ricevute, preferenze, revisione 41 e versione 52 invariati.
  TLS e controllo hostname abilitati, creazione automatica tabelle disabilitata.
  Non è una nuova prova completa di isolamento tra account.
- Fixture completa osservata a 320×568, 390×844, 430×932, 768×1024 e 1280×800:
  nessun overflow orizzontale del documento. Non equivale a controllare ogni
  schermata autenticata a tutte le dimensioni.
- Per te: pagina applicativa completa in fixture, CSS `scroll-snap-type: y mandatory`,
  altezza 512 px, seconda pagina circa 512.8 px e conclusione a 2560 px;
  nessuna chiamata reale o decisione al cambio pagina.
- Stati loading/error e liste lunghe osservati in fixture. Movimento ridotto
  osservato con contenuto immediatamente disponibile. Testo ingrandito finale
  ancora da completare nel contenitore autenticato.
- Campione RAF isolato normale: 108 intervalli, mediana circa 16.7 ms,
  p95 17 ms, massimo 17.4 ms. Sono callback JS su PC, non fotogrammi compositati
  misurati su telefono; nessuna dichiarazione di 60 fps o engagement aumentato.

Le sequenze locali riportano istante richiesto e ritorno dello screenshot
rispetto all'azione; non sono video né prova della fluidità fisica. Gesto,
salvataggio, READY/Match e Chat usano dati sintetici e nessuna API reale.
Le sequenze Vault reali precedenti conservavano scrollTop 389.6 prima/dopo il
dettaglio, ma vanno ripetute sull'export finale. Le sei viste della galleria
isolata sono anteprime di collaudo, non screenshot autenticati finali.

## File coinvolti

Applicazione: `app/tabs/{feed,search,favorites,profile}.tsx`;
`components/{Motion,SwipeDeck,ForYouPage,ProfileActivity,ReadySignal}.tsx` nuovi;
`components/{DecisionActions,DiscoverCard,DiscoveryChat,MatchSelection,MobileUI}.tsx`;
`config/motion.ts`; `services/{discovery-gesture,profile-progress}.ts`.
Tutti questi percorsi sono relativi a `frontend/`.

Test: `frontend/tests/{discovery-gesture,profile-progress,visual-layout}.test.cjs`,
`motion-harness.tsx`, `motion.metro.cjs`, `motion-fixtures/`. Il resolver dei mock
è esclusivo del bundle di test; le API della fixture vietano chiamate reali.

Artefatti locali nella cartella sorella `gaas-art-motion-20261124`: build e test
log, confronto bundle, ancoraggi aggregati, screenshot, `sequences.json`,
campioni RAF, matrice viewport e galleria. Gli identificativi privati rimangono
nei soli file locali non pubblicati, non nel rapporto.

## Unico prossimo passo

Ripristinare il login nell'interfaccia locale finale usando l'account dedicato,
poi completare le letture e gli screenshot delle sei viste nello stesso export.
Nessuna nuova decisione necessaria. Criterio: sessione recuperata, Scopri/Profilo/
Vault/Per te accessibili, snap finito e ritorno dettagli verificati, Chat leggibile
senza invio AI. La tastiera iPhone e il testo aumentato fisico restano prove
dedicate; nessuna conclusione di beta pronta al lancio.
