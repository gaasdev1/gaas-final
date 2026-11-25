# GAAS Phase 02 — Swipe e Match cinematografici

Implementate le quattro interazioni sul frontend esistente. Base `88efe32`, ramo
`codex/supabase-backend`; 84 file già modificati/non tracciati all'inizio, tutti
preservati. Nessun AGENTS.md applicabile trovato. Nessuna modifica backend,
schema, ranking, soglie, coda, ricevute, retry o semantica delle azioni.
Nessuna nuova dipendenza, decisione reale, scrittura applicativa, AI, ingestion,
migrazione, commit, push o deploy in questa fase.

## Mappa e progresso

**`████` 4/4 interazioni implementate.** È l'avanzamento di questa fase, non
una percentuale della beta. Il collaudo nativo resta aperto.

| Area | Come | Verifica |
|---|---|---|
| Shuffles | Spostamento continuo, rotazione limitata a 10°, bagliore fino a 0,25, pulsante fino a 1,12, prossimo poster reale da 0,95 a 1; uscita 260 ms e ritorno stiffness 250/damping 23 | Gesto breve reale annullato; gesto accettato e annullato su fixture; controlli distinti e guardie esistenti nei test |
| Play | Prospettiva 1000, tilt Y massimo 5° e X 2°, parallasse poster fino a 6 dp e testo in controfase; riflesso fino a 0,12 | Card reale autenticata su tre viewport, campioni del ritorno e fallback di artwork/metadati nei test |
| Longevity Deck | Copia decorativa del poster lungo curva misurata verso l'icona Vault; viaggio 440 ms, scala finale 0,16, rotazione 12° e reazione dell'icona fino a 1,18 | Salvataggio confermato, doppio click, titolo già salvato, errore ed esito incerto su fixture; nessun nuovo save reale |
| Revolut | Superficie sfumata che cambia dimensioni/raggio e rivela il poster senza deformarlo; prospettiva, titoli e gruppi sfalsati, alternative nello stesso ordine; composizione 1450 ms, saltabile | Sequenze campionate, ritorno stabile, scelta sintetica confermata, movimento ridotto e navigazione/cancellazione nei test isolati |

Cuore/destra resta interesse per la ricerca; croce/sinistra resta scarto per
questa ricerca. Segnalibro resta indipendente. Occhio e giudizi sul già visto
restano separati. Nessun Superlike o nuovo gesto. Soglia del gesto invariata:
80 px; acquisizione orizzontale e confronto della direzione restano nel servizio
esistente `discovery-gesture.ts`.

La card può avanzare dopo l'accodamento locale previsto dal contratto corrente:
l'uscita non certifica il commit. Nessun invio aspetta la fine dell'animazione.
L'avviso reale dei salvataggi da verificare resta presente; non è stato nascosto
né risolto da questo intervento.

## Conferma del Vault e limiti del contratto

`POST /favorites/{id}` restituisce `ok=true` anche se il titolo era già salvato.
Per non celebrare come nuovo un save esistente, una lettura autenticata
`GET /favorites` parte in parallelo al POST, senza ritardarne l'invio. Il viaggio
si attiva solo dopo `ok===true` e solo se la lettura valida non contiene il titolo.
Se la lettura fallisce, è incompleta (limite di 1000 righe) o vede già il titolo,
resta la normale conferma testuale. Questo può omettere prudentemente
l'animazione di un nuovo save, ad esempio se la lettura osserva già il commit.
Non introduce nuove garanzie transazionali o di isolamento.

Nessun viaggio o rimbalzo per errore/esito incerto; nessun reinvio automatico.
Il salvataggio non avanza la card. Origine e destinazione sono misurate; cambio
account, revisione, schermata, card o posizione della card può sopprimere il
viaggio tardivo. Copia e luci sono decorative e non intercettano input.
La scrittura del Vault, l'unsave e gli aggiornamenti dei dati restano quelli
esistenti. La lettura aggiuntiva serve esclusivamente alla presentazione.

## Match e accessibilità

READY conserva il suo segnale e l'azione esplicita di apertura; non apre
automaticamente il risultato e non toglie le azioni Swipe. Il reveal riusa la
claim esistente `gaas_match_open_v1` per proprietario/sessione/revisione.
Nessun secondo registro. CHOSEN resta la conferma distinta del backend;
la proposta primaria non diventa una scelta automatica.

Un solo clock condiviso governa gli stadi sovrapposti. Il poster mantiene
dimensioni/proporzioni proprie dentro una superficie che cambia forma. I gruppi
interattivi non vengono montati finché sono nascosti. «Mostra subito» porta al
risultato finale; le azioni eseguono una sola callback e assestano il reveal.
Navigazione e movimento ridotto fermano/assestano la sequenza. Riabilitare il
movimento non riproduce una celebrazione soppressa.

## Verifiche finali

- **126 test frontend superati**, 13 nuovi rispetto ai 113 della Phase 01:
  geometria, conferme conservative, traiettoria misurata, clock/stadi, salto,
  ritorno, movimento ridotto, cancellazione, ordine dei risultati, artwork
  assente e instradamento distinto dei quattro controlli. Inclusa la regressione
  esistente di coda, sessione, Profilo e Vault.
- **TypeScript superato**; nessuno script lint configurato. `git diff --check`
  superato; l'avviso sui fine riga di un file backend preesistente non è una
  modifica eseguita in questa fase. Nessuna regressione backend attribuita a
  questo intervento: il backend non è stato modificato.
- **App autenticata reale**: sessione recuperata, card Film reale e controlli
  visibili; due trascinamenti brevi sotto soglia tornano alla stessa card senza
  decisione. Vault esistente letto, Profilo e universo personale caricati.
- **Viewport reali nel browser**: 390×844, 320×568 e 1280×800. A 320 px nessun
  overflow orizzontale; dopo lo scorrimento il pulsante Dettagli termina a
  y=342, prima delle azioni a y=368. Desktop: deck centrato, circa 307 px.
- **Fixture separata**: un gesto accettato produce una sola callback; un doppio
  click save produce un solo invio simulato. Card invariata dopo save. Viaggio
  assente per titolo già salvato, errore e incertezza. Ritorno al risultato senza
  reveal, salto, scelta confermata sintetica e movimento ridotto verificati.
  Nessun errore JS nella fixture finale. I mock non sono importati da route app.
- **Dati reali invariati**, verificati con conteggi e hash in transazioni READ
  ONLY per preferenze, intento/conversazione, avatar, ricevute, sessioni/scelte
  e Vault. Nessun reset o cancellazione di storage. Il risultato storico resta
  conservato nei dati; il nuovo READY/CHOSEN non è stato forzato nell'app reale.

## Export effettivamente serviti

Desktop: `frontend/build/swipe-phase02-final-20261125`, bundle
`entry-2fd317f9ad7cf7ce57a86ed890fdeb4e.js`, base pubblica locale corretta.
Telefono: `frontend/build/swipe-phase02-final-phone-20261125`, bundle
`entry-cd7a84c56edb30cc10e7262726e048d3.js`, base relativa `/api` corretta.
Index confrontati byte per byte e bundle controllati per assenza di fixture.

Nel primo export desktop era finita la base del proxy mobile: la prova reale
ha riprodotto l'errore di caricamento. Risolto rigenerando i due export in
sequenza e controllando esplicitamente la configurazione incorporata.
Nessun file `.env` modificato. `/health/db` finale restituisce `ok=true`.
Proxy telefono verificato con il certificato locale previsto, senza disattivare
la verifica TLS o intervenire su firewall/trust di sistema.

Preview: `http://localhost:8081/tabs/feed` e `https://192.168.1.27:8443`
(rete locale e certificato temporaneo autofirmato). Nessun deploy.

## Prestazioni, adattamenti e prove aperte

Confronto isolato a 1280×720, stesso browser e trascinamento breve, finestre di
circa 1,8 s: prima 55 intervalli RAF, mediana 33,3 ms/p95 33,7/max 33,7;
dopo 56 intervalli, mediana 33,3/p95 33,4/max 33,5 ms. Il browser campionava
circa 30 Hz durante questa prova; il precedente campione a riposo era circa
60 Hz. Questi numeri non misurano la latenza dito-pixel né certificano 60 FPS
nativi. Nessun miglioramento backend viene attribuito alla fase grafica.

Reanimated, Expo LinearGradient, React Native e le utilità di movimento ridotto
già installate sono riutilizzati. Nessuna nuova dipendenza, permesso sensori o
servizio a pagamento. PanResponder resta il riconoscitore esistente: aggiorna i
valori condivisi dagli eventi JS; stili e interpolazioni eseguono sul thread UI
dove supportato, senza aggiornamenti React a ogni frame. Non è una conversione
del gesto a un nuovo handler nativo.

Palette ambientale GAAS di fallback: non è stata aggiunta un'estrazione colori
dall'immagine, né un giroscopio o un'animazione continua a riposo. Il salvataggio
usa il bookmark, non un gesto in basso. L'apertura delle proposte conserva il
cambio vista esistente: non trattiene una copia interattiva dei vecchi controlli
per il loro crossfade. La trasformazione cinematografica avviene nel risultato.
Questi sono adattamenti dichiarati rispetto ai riferimenti, non copie esatte.

Restano aperti iPhone fisico, VoiceOver, fluidità nativa e prove con due account.
Le nuove animazioni di save/scelta non sono state dimostrate provocando scritture
reali. Il prossimo intervento minimo è **un collaudo su iPhone della stessa build**,
con card, gesto annullato, navigazione, movimento ridotto e risultato storico,
senza forzare nuove decisioni per una dimostrazione.

## File e sequenze

Produzione: `app/tabs/feed.tsx`, `app/tabs/_layout.tsx`, `SwipeDeck.tsx`,
`DiscoverCard.tsx`, `DecisionActions.tsx`, `NavigationBar.tsx`, `MatchSelection.tsx`,
nuovi `DeckMotion.tsx`, `CinematicMotion.tsx`, `MatchCinema.tsx` e
`services/cinematic-motion.ts`. Test: `cinematic-motion.test.cjs`, adattamenti
dei renderer, della fixture, della sua configurazione e builder dedicato
`tests/build-motion.cjs`. Profilo, schermata Vault e manifest/lockfile preservati.

Artefatti locali nella cartella sorella `gaas-swipe-motion-20261125`:
`galleria.html` presenta sequenze ordinate del gesto annullato/accettato, viaggio
confermato, trasformazione Match e ritorno stabile. Sono fotogrammi campionati
dal browser, non video né un filmato nativo. Le sequenze dinamiche sono marcate
come fixture sintetiche; le catture Scopri sono dell'app autenticata reale.
Log, confronti JSON e hash restano locali, senza token o dati personali.

Riferimenti pubblici consultati: [Shuffles](https://60fps.design/shots/shuffles-left-right-swipe),
[Longevity Deck](https://60fps.design/shots/longevity-deck-swipe-cards-down-stack-interaction),
[Play](https://60fps.design/shots/play-spatial-card-gyroscope),
[Revolut](https://60fps.design/shots/revolut-card-ready-animation).
Specifiche del prompt applicate con gli adattamenti indicati; nessun MCP 60fps,
chiave, licenza o servizio a pagamento.
