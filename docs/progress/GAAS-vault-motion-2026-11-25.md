# GAAS — Vault UI e motion design

Le due interazioni sono implementate nel Vault esistente. Ramo
`codex/supabase-backend`, base `88efe32`; modifiche precedenti preservate.
Nessun AGENTS.md applicabile trovato. Nessuna modifica backend, Auth, database,
ranking, coda, ricevute o animazione di salvataggio in Scopri. Nessuna nuova
scrittura applicativa reale, dipendenza, ingestion, AI, migrazione, commit,
push o deploy.

## Mappa e progresso

**`██` 2/2 interazioni implementate.** È il progresso di questo intervento,
non una percentuale della beta. Il collaudo nativo resta aperto.

| Area | Implementazione | Verifica |
|---|---|---|
| Family — collezione | Riassetto delle sole card montate, posizioni misurate, molle stiffness 220/damping 24; ingresso scala 0,96 e fade di 190 ms, uscita 180 ms fino a scala 0,94 | Cambi rapidi delle due viste nell'app reale; riordino sintetico campionato, liste lunghe e riciclo in fixture |
| Canopi — dettaglio | Un'unica modale sale dal basso in 350 ms, Vault fino a scala 0,96, overlay 0,30; immagine e informazioni sfalsate, chiusura 240 ms | Apertura, pulsante, Escape, tap esterno, focus e scroll verificati nel browser; maniglia coperta da test isolati, prova UI gestuale non conclusiva |

Il Vault esistente offre **Da guardare** e **Guardati**, la griglia a 1/2/3 colonne
e il dettaglio con le azioni già presenti. Non sono stati trovati controlli di
ordinamento o filtri per categoria nel Vault attuale; non sono stati aggiunti
per creare un trigger animato. Film e Serie TV restano i tipi operativi. Il
riordino della fixture è un aggiornamento sintetico dei dati, non un nuovo
ordinamento nell'app.

Salvataggio, consumo e giudizio restano indipendenti. Appartenenza alle due
viste e richieste delle azioni non sono cambiate. Nessun nuovo comando di
rimozione o gestione collezioni, nessun Superlike e nessun contatore inventato.

## Riassetto e virtualizzazione

`FlatList`, parametri di virtualizzazione e ordine dei dati restano conservati.
La chiave è `content_type:id`, mai indice o titolo. Si misurano solo i nodi
montati. Le card mantenute ripartono dalle posizioni visibili precedenti;
gli elementi rimossi lasciano brevi copie decorative, non interattive e fuori
dall'accessibilità, limitate a quelli visibili nel viewport.

Il layout di misura è separato dal livello trasformato: una seconda misura
non azzera la molla. Le risposte di misura obsolete vengono ignorate; una nuova
vista sostituisce il piano precedente. Lo scorrimento assesta le transizioni,
senza bloccare la lista. Il normale riciclo non viene presentato come un nuovo
salvataggio. Refresh con gli stessi ID e ritorno alla schermata non rilanciano
l'ingresso dell'intera collezione.

Non viene scaricato il Vault per calcolare l'animazione e non viene aggiunto
un controllo «era già salvato?». Non ci sono chiamate API dal progresso delle
animazioni. Query, cancellazione via signal, proprietario della cache e refetch
al focus restano quelli esistenti.

## Pannello, scroll e accessibilità

Il contenuto Vault trasformato resta separato dalla modale e dal backdrop;
la navigazione globale non viene scalata. Durante la modale, il Vault è
inaccessibile agli input e allo scorrimento. Il dettaglio condivide il corpo
di `DiscoverDetails` tramite presentazione embedded, senza annidare modali.
La presentazione normale di Scopri conserva header, chiusura e modale originali.

Solo immagine e informazioni non interattive hanno ingresso sfalsato. I comandi
restano opachi e disponibili, senza azioni invisibili ma raggiungibili da tastiera.
Il pannello ha larghezza massima 640 px, safe area, contenuto scorrevole e
chiusura sempre raggiungibile. Focus containment, Escape e restituzione del
focus riutilizzano la modale React Native Web già installata.

Aprire o chiudere non modifica la collezione. Lo scroll viene ricordato
all'apertura e ripristinato dopo la restituzione del focus, con clamp se i dati
o la dimensione disponibile rendono l'offset non valido. Nella fixture lunga:
**1688 → apertura → chiusura → 1688**, focus tornato alla stessa card.

Il trascinamento è confinato alla maniglia: scorrere il corpo non lo acquisisce.
Accettazione, annullamento e chiusura ripetuta sono coperti dai test isolati.
Il tentativo automatico di trascinamento nel browser non ha consentito una
verifica affidabile del targeting della maniglia: **non viene dichiarato
verificato dall'interfaccia**. Pulsante, Escape e tap esterno sono osservati.

Movimento ridotto: niente riassetto spaziale, scalatura dello sfondo o viaggio
del pannello. Le interfacce si assestano; riabilitare il movimento non riproduce
effetti soppressi. Nessun nuovo modello di draft o persistenza.

## Verifiche finali

- **140 test frontend passati**, inclusi 14 nuovi rispetto ai 126 precedenti:
  identità e semantica degli stati, snapshot visibili, retargeting, cache e
  navigazione inattiva, cambio proprietario, clamp, movimento ridotto, chiusure
  e cancellazioni; regressione del dettaglio normale ed embedded.
- **TypeScript superato** e `git diff --check` superato. Nessuno script lint
  configurato. L'avviso sui fine riga del file backend preesistente non è una
  modifica di questa fase. Backend non modificato né nuovamente certificato.
- **App autenticata reale:** sessione recuperata; quattro titoli da guardare e
  due guardati leggibili, con giudizi esistenti preservati. Cambi di vista,
  dettaglio reale, Escape e restituzione del focus osservati. Nessun save,
  rimozione, consumo, giudizio o scelta eseguito per la dimostrazione.
- **Viewport browser:** 320×568, 390×844 e 1280×800. Nessun overflow
  orizzontale osservato a 320 px. Griglia desktop centrata entro 700 px,
  pannello limitato e contenuto scorrevole. Screenshot reali completi locali.
- **Fixture sintetica separata:** riordino, cambi rapidi, vuoto/caricamento/
  errore distinti; 120 titoli, 80 nella vista Da guardare, con 16 card montate
  nel campione a offset 1688. Apertura/chiusura preservano offset e focus.
  Film e Serie TV presenti nella fixture; nessun nuovo filtro applicativo.
- **Movimento ridotto nel browser:** scala sfondo 1 e traslazione pannello 0;
  nessuna copia di uscita ricreata dopo riabilitazione. Nessun errore JS
  osservato nella fixture finale.
- **Regressione reale mirata:** Profilo e header caricati; dettaglio di Scopri
  ancora nella modale originale, senza un pannello Vault sovrapposto. Swipe,
  Match, Chat, Per te e salvataggio verso Vault non sono stati modificati.
- **Dati invariati**, confrontando conteggi e hash in transazioni READ ONLY:
  preferenze, intento/conversazione, avatar, ricevute, sessioni/scelte e Vault.
  Nessun reset di storage o dati. `/health/db` finale: `ok=true`.

## Build e prestazioni

Desktop effettivamente servito: `frontend/build/vault-final-20261125`, bundle
`entry-ee3c7226aba94e7cc1cebdb6b9af1cc6.js`, base pubblica locale verificata.
Index confrontato byte per byte con la risposta della preview.
Export telefono: `frontend/build/vault-final-phone-20261125`, bundle
`entry-a6e86b0fd9cf0586bdec0ad5aa9ff4f2.js`, base `/api` verificata.
Entrambi privi delle fixture; nessun `.env`, manifest o lockfile modificato.

Preview desktop: `http://localhost:8081/tabs/favorites`. In questa sessione non
è stato rilevato l'indirizzo LAN precedente: il proxy telefono non è stato
avviato su un indirizzo presunto. L'export telefono è prodotto, non collaudato
su dispositivo. Verifica certificato e hostname DB mantenuta; creazione
automatica delle tabelle confermata disabilitata.

Campione isolato a 1280×720 durante il cambio vista, finestra circa 1,8 s:
**108 intervalli RAF, mediana 16,6 ms, p95 17,1 ms, massimo 17,3 ms**.
È una misura browser, non una certificazione di 60 FPS nativi, latenza input,
memoria o prestazioni di un iPhone. La lista lunga è stata verificata per
montaggio parziale e scorrimento, non come benchmark nativo.

Riutilizzati React Native, Reanimated, modale/FocusTrap, Lucide e utilità per
movimento ridotto già installati. Nessun MCP, chiave, licenza o servizio pagato.
La griglia usa misure limitate ai nodi montati e valori condivisi; niente stato
React o richieste di rete per frame. Il gesto della maniglia riutilizza il
PanResponder disponibile, senza un riconoscitore sul corpo scorrevole.

## File, adattamenti e limiti

Produzione: `app/tabs/favorites.tsx`, nuovi `components/VaultCollection.tsx`,
`components/VaultSheet.tsx`, `services/vault-motion.ts`; modifica strettamente
necessaria a `components/DiscoverCard.tsx` per condividere il dettaglio embedded.
Test: `vault-motion.test.cjs`, `visual-layout.test.cjs`, `motion-harness.tsx`
e `motion-fixtures/query.ts`. Rapporti e indice aggiornati.

Adattamenti: nessun raggruppamento in nuove collezioni, filtro o ordinamento
aggiunto. Si anima l'aggiornamento delle viste esistenti. Il pannello è il
dettaglio attuale, non un editor di nuove collezioni. Informazioni non
interattive sfalsate, azioni subito leggibili. La griglia multicolonna conserva
FlatList e usa misure/trasformazioni delle card montate: non forza una lista
monocolonna né rende tutta la collezione per usare itemLayoutAnimation.

Restano aperti iPhone fisico, VoiceOver, fluidità nativa e targeting reale del
gesto sulla maniglia. Nessuna prova di isolamento con due account viene
attribuita a questo intervento. **Un solo prossimo intervento minimo:**
collaudare su iPhone apertura, scorrimento, annullamento e chiusura dalla
maniglia, confermando ritorno alla stessa card e posizione, senza nuove scritture.

Cartella locale sorella `gaas-vault-motion-20261125`: `galleria.html`, screenshot
autenticati, sequenze campionate di riassetto e apertura/chiusura, JSON e log.
Le sequenze dinamiche sono etichettate come fixture sintetiche; non sono video
o prove fisiche. Nessun token o dato personale nei rapporti e screenshot.

Riferimenti pubblici consultati:
[Family](https://60fps.design/shots/family-wallet-grouping-sort-animation) e
[Canopi](https://60fps.design/shots/canopi-create-collection-sheet).
Specifiche del prompt adattate al contratto GAAS esistente, senza servizi pagati.
