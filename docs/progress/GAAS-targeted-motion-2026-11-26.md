# GAAS — Match, onboarding e Per te, 26 novembre 2026

## Esito

Interventi implementati nel frontend esistente. **Il collaudo visivo finale non
è completato.** Sono disponibili prove di versioni intermedie: morph completo del
Match in fixture, ingresso e paginazione di Per te, navigazione e conferma simulata
dell'onboarding. Le catture dell'introduzione e del completamento coprono solo
le prime fasi, non il rispettivo assestamento finale.

L'ultima azione Computer Use, destinata al testo grande, non è stata eseguita:
il controllo automatico ha negato l'azione per limite d'uso, dichiarando che non
si trattava di una valutazione di pericolosità. Non sono stati usati browser
alternativi, script di automazione o renderer per aggirare il blocco. Test,
compilazione, preparazione degli artefatti già acquisiti e letture HTTP/DB sono
proseguiti come verifiche indipendenti. Nessuna nuova cattura viene attribuita
alla build finale.

**155 test frontend passati**, TypeScript pulito. Nessuno script lint configurato.
Export desktop e telefono separati; identificazione e riscontro del bundle
effettivamente servito nel file locale `final-verification.json` del collaudo.
Una risposta HTTP positiva non viene considerata un collaudo dell'interfaccia.

[Galleria: 29 fotogrammi già acquisiti](GAAS-targeted-motion-evidence-2026-11-26.html).
La galleria etichetta versioni intermedie, viewport e sequenze parziali. Non è
un video a frequenza costante e non certifica 60 FPS.

## Base e protezione del lavoro precedente

Repository `gaas-recovered`; ramo `codex/beta-ui-2026-11-25`, commit
`58a8564ddb3d59e867124cfa0272eb5d6b109da7`. I cambiamenti del precedente recupero
delle dieci animazioni erano già locali: preservati insieme al file non tracciato
dal nome anomalo. Nessun `AGENTS.md` applicabile trovato nei percorsi controllati.
Letto il [rapporto precedente](GAAS-ten-motion-sources-2026-11-26.md), senza
ripetere l'inventario completo. Nessun cambio ramo, reset, commit, push o deploy.

Versioni ricontrollate nei pacchetti installati: Expo **52.0.49**, React Native
**0.76.6**, Reanimated **3.16.7**, Gesture Handler **2.20.2**. Skia assente.
Nessuna dipendenza o lockfile modificato. Configurazione Metro ordinaria,
backend, schema, policy e configurazione di sicurezza non modificati.

## A. Match — prima priorità

### Difetto e modifica

Il reveal precedente era presente, ma dimensionava la superficie sulla finestra
e usava una rotazione monotona 14° → 0°. Non aveva una fase di uscita della card
precedente. La prima modifica ha riprodotto un problema aggiuntivo: una larghezza
percentuale dentro il wrapper celebrativo non vincolato si restringeva
progressivamente. Corretto il contenitore corretto, senza restringere le altre
schermate: `MatchSelection` ha composizione centrata di massimo 520 px;
`PresentationPop` riceve una larghezza esplicita soltanto in quell'istanza.

`CinematicPoster` misura il contenitore e anima **la stessa superficie**:
larghezza iniziale 88% del contenitore, finale 62% con limite 300 px; altezza
190 → 1,5×larghezza del poster; raggio 36 → 14; traslazione verticale 24 → 0;
prospettiva 1000; rotazione Y 25° → −8° → 0°. Poster a proporzioni fisse e
`contain`, rivelato dall'opacità insieme al ritaglio del contenitore. Palette
GAAS: nessuna nuova estrazione di colori o attesa di artwork. In assenza o errore
dell'immagine resta il fallback e le azioni restano accessibili.

Timeline esistente riutilizzata: **un clock `elapsed` da 0 a 1750 ms**, equivalente
a un progresso normalizzato. Nessun secondo registro di presentazione.

| Intervallo configurato | Presentazione |
|---|---|
| 0–220 ms | Copia decorativa misurata della card precedente: spostamento −40/−12, scala 1 → 0,96 e uscita |
| 180–500 | Formazione della superficie illuminata |
| 400–1000 | Morph di dimensioni, raggio, posizione e prospettiva |
| 480–980 | Emergenza del poster nel ritaglio |
| 950–1250 | Riflesso diagonale discreto, opacità massima 0,12 |
| 1050–1330 | Annuncio e titolo |
| 1300–1520 | Metadati e disponibilità esistenti |
| 1370–1590 | Motivazione |
| 1440–1660 | Azioni |
| 1510–1750 | Alternative nell'ordine ricevuto |

L'uscita decorativa non blocca l'apertura: la misura è osservata in modo
asincrono e ignorata se tardiva rispetto ad account/sessione/revisione. Nessun
timer di attesa aggiunto. Non significa conferma di una scrittura.

### Trigger e contratti

`feed.tsx/openResult` mantiene `resultAvailable`, apertura volontaria e
`claimPresentation` con la chiave proprietario/sessione/revisione già esistente.
La nuova protezione contro doppie aperture è locale e limitata all'ambito
corrente; una conclusione tardiva non libera un'apertura di un ambito diverso.
Il componente è associato alla versione del risultato, con reveal disabilitato
per un ambito diverso da quello aperto. READY non interrompe Chat o Profilo.

Il montaggio del risultato smonta e assesta il deck esistente; la card decorativa
è senza input/accessibilità. Skip e comandi usano il `settle` esistente. I gruppi
invisibili non montano i loro controlli. CHOSEN usa il feedback esistente:
nessuna scelta automatica e nessuna interpretazione di un esito incerto come
confermato. Ranking, motivazioni, numero e ordine delle proposte invariati.

### Prove e limiti

- Fixture del contenitore mobile **390×844**, larghezza utile circa 358 px:
  trasformazione visibile, poster finale circa 222×333 px; prospettiva campionata.
- Catture a **216, 638, 990, 1243, 1474, 1688, 1955, 2191, 2388, 2581, 2836,
  3061 ms dal comando da tastiera**. Il tempo del comando comprende latenza dello
  strumento: non è il timestamp preciso del clock UI. Mancano catture esatte a
  0/250/500/750/1000 ms; non vengono inventate.
- Skip osservato: tre azioni di scelta disponibili immediatamente dopo lo skip,
  nessun comando Skip residuo. Nessuna scelta reale eseguita.
- Test su geometria bounded, rotazione/assestamento, storico, skip, reduced
  motion, navigazione e misure tardive/mancanti superati.
- **Uscita della card precedente, artwork mancante e integrazione autenticata
  della build finale: implementati ma non verificati visivamente.** Non forzato
  un nuovo READY con decisioni reali. I fotogrammi desktop intermedi precedono
  l'ultimo aumento del limite poster 270 → 300 px; la galleria lo dichiara.

## B. Onboarding

### Prima e integrazione

Il percorso esistente era un unico modulo: categorie, generi e piattaforme,
senza introduzione, passaggi coordinati o reveal conclusivo. Il modulo precedente
è stato osservato nella fixture della route prima della modifica. Il backend e
`OnboardingIn` sono stati letti per accertare i campi supportati, non modificati.

La route mantiene `AuthGate` **invariato**. L'introduzione è locale alla route
che il gate ammette per l'onboarding incompleto: un normale login o ricaricamento
di un account completato continua verso il Feed. Anche per un onboarding incompleto
si riusa claimPresentation per mostrare l'introduzione una sola volta per
proprietario: nessun registro parallelo del Match. Un errore dello storage salta
la decorazione; il comando Continua resta disponibile durante la lettura. Questo
ultimo comportamento è coperto dai test, non da una nuova prova visiva. Nessun
account è stato azzerato.

La nuova vista conclusiva può sostituire il gate solo con una ricevuta locale
di risposta `ok=true`, lo stesso proprietario e revisione della sessione e il
profilo riletto con `onboarding_completed=true`. La ricevuta non è persistita:
non crea un nuovo stato Auth né una celebrazione a ogni rientro. Errori e risposte
incerte non generano quella ricevuta. Il payload mantiene esattamente i sei campi
preesistenti; nessuna modifica permanente aggiunta per la grafica.

### Introduzione

Una scena originale near-black da **2600 ms**: slogan esistente “Smetti di
scorrere. Inizia a scegliere.”, dieci elementi decorativi con profondità, scala,
rotazione e velocità differenziate; spostamenti orizzontali circa 60–144 dp e
verticali fino a 130 dp. Artwork in uscita verso il logo GAAS, senza loop.

Si riusa la query autenticata `/discovery/for-you`, già finita a massimo cinque
record, e la stessa chiave cache per proprietario. Gli artwork sono riutilizzati
decorativamente nella composizione; non viene scaricato il catalogo e non nasce
un endpoint pubblico. Nessuna query dipende dai frame dell'animazione. Se mancano
o ritardano immagini, la scena usa forme/gradienti GAAS e prosegue senza attendere.
Poster senza input o annunci separati. Continua e Salta disponibili da subito;
riduzione del movimento e uscita dalla route assestano/cancellano la scena.

### Selezioni e domande

`MotionChoice` è usato nelle categorie e nei generi e attivato come opzione del
**selettore piattaforme condiviso**, senza cambiarne il comportamento ordinario
nel Profilo. Pressione 1 → 0,92 in 70 ms; rilascio verso 1,06 in 90 ms e spring
420/22/massa 0,5 verso 1. Colori/bordo 210 ms, spunta animata, icona indipendente
300 ms; movimento annullato fuori focus. Slot della spunta riservato per non
spostare il bersaglio successivo a ogni selezione; transizioni layout 280 ms per
riassetti reali. Non vengono create categorie operative o liste parallele di ID.

Restano operative soltanto Film e Serie TV, dal manifest condiviso. Generi,
normalizzazione, etichette italiane e piattaforme provengono dai contratti
esistenti. Le categorie future restano disabilitate; nessun nuovo editor di
esclusioni, tassonomia o significato delle preferenze. Le distinzioni fra gusti,
generi da evitare ed esclusioni obbligatorie del Profilo non sono modificate.

Le tre domande esistenti ora usano passi locali nella stessa route: uscita di
40 dp e ingresso inverso, **330 ms**, titolo e selezioni sfalsati di circa 50 ms,
indicatore continuo. All'indietro si inverte la direzione. L'uscita resta montata
e non interattiva; anche “Altre opzioni” rispetta il blocco del selettore.
Il lock sincrono impedisce salti per doppio tap e mantiene il draft. La sola
conferma finale esegue il POST esistente.

### Anni e durata: limite accertato

`OnboardingIn` e il payload attuale contengono piattaforme, generi preferiti,
generi non graditi, titoli, mood e pesi categorie. **Non contengono anni,
decadi o durata.** Non sono stati aggiunti slider, campi, payload o persistenza
per simularne il supporto. Il riferimento slider è stato studiato, ma non usato
per introdurre preferenze nuove. I metadati di Per te continuano a distinguere
durata Film e durata episodio delle Serie TV.

### Completamento e verifiche

Scena finita da **1600 ms** con forme dei soli generi/categorie effettivamente
selezionati: ingresso, convergenza, trasformazione in bolle, titolo. Il testo
parla di gusti scelti, non di identità apprese. Nessun punteggio, percentuale o
traguardo inventato. Testo grande/etichette lunghe passano a capsule in flusso;
l'azione finale è utilizzabile senza aspettare la decorazione.

Osservati nella fixture della route: doppio tap senza salto, avanti/indietro,
genere mantenuto nel draft, selettore piattaforme, errore simulato con **zero**
completamenti e successiva conferma simulata con una vista conclusiva e azione
disponibile. Non sono POST reali.

Le catture introduzione coprono **0–504 ms** dall'inizio della raccolta dopo
l'azione; quelle completamento **0–474 ms**. Non documentano l'ultimo stadio del
logo o delle bolle/titolo. **Sequenze finali, comportamento con artwork tardivo,
testo grande e prova su un account reale da inizializzare: implementati ma non
verificati visivamente.** L'account esistente non è stato resettato per forzarli.

## C. Per te

La route autenticata precedente è stata consultata prima delle modifiche; la
composizione in fixture era statica. La pagina conserva query, selezione finita
di massimo cinque titoli, ordine, spiegazioni, salvataggi e navigazione verticale.
Non esiste un selettore categorie in questa route: non è stato aggiunto.

Ogni ID viene animato soltanto la prima volta che è attivo nella collezione
montata per quel proprietario: **460 ms**, artwork 0,88 → 1 con 32 dp verticali,
label con spring 220/18, metadati successivi con 26 dp. Set locale per proprietario
e chiavi stabili preservano il riciclo; non è un registro persistente del Match.
Le pagine fuori vista si assestano e hanno controlli disabilitati/nascosti
all'accessibilità. La visibilità usa copertura del viewport, così un elemento
alto con testo ingrandito può diventare attivo senza richiedere che sia visibile
la maggioranza della sua intera altezza.

Pressione sul poster: prospettiva 1000, tilt 3,5°/−1,5°, parallasse 4/−2 dp,
bordo illuminato massimo 0,12; rilascio spring 300/26. Nessun PanResponder,
sensore o nuovo drag decorativo: lo scorrimento resta della FlatList.
Azioni utilizzabili durante l'ingresso; un comando assesta la decorazione e
mantiene la propria azione. Fallback immagine esplicito, nessun punteggio inventato.
Testo grande libera altezza fissa e clamp delle righe; TV mantiene `min/ep.`.

Nella fixture mobile da 390×844 sono stati osservati ingresso fino allo stato
leggibile, passaggio da Orbite a La notte blu con PageDown e stato finale statico
con movimento ridotto. I test verificano assenza di replay per riciclo, refresh
immutato e riattivazione motion. Il ritorno fra schermate della fixture smonta la
route e non è stato trattato come prova di semplice cambio focus dei Tabs reali.

**Pressione/parallasse reale, testo ingrandito e navigazione della build finale
autenticata: implementati ma non verificati visivamente.** Nessuna nuova scrittura
reale nel Vault per provare questi effetti.

## Fonti lette e adattamenti

Tutte le versioni sono quelle effettivamente consultate; gli esempi open source
non sono presentati come il codice proprietario dei riferimenti visivi.

| Fonte | File/funzioni letti | Versione/licenza e compatibilità | Adattamento |
|---|---|---|---|
| [Reanimated](https://github.com/software-mansion/react-native-reanimated) | [`interpolation.ts`: `getVal`, `internalInterpolate`, `interpolate`](https://github.com/software-mansion/react-native-reanimated/blob/3.16.7/packages/react-native-reanimated/src/interpolation.ts) | Tag installato 3.16.7, MIT | Fasi clamped e interpolazioni di dimensioni/posizione sul clock esistente |
| Reanimated | [`timing.ts`: `withTiming`, `timing`, `onStart`](https://github.com/software-mansion/react-native-reanimated/blob/3.16.7/packages/react-native-reanimated/src/animation/timing.ts) | 3.16.7, MIT | Scene finite, timeline e assestamento/cancellazione; nessun ciclo illimitato |
| Reanimated | [`spring.ts`: `withSpring`, configurazione`](https://github.com/software-mansion/react-native-reanimated/blob/3.16.7/packages/react-native-reanimated/src/animation/spring.ts) | 3.16.7, MIT | Risposta tattile delle opzioni, label e ritorno della card |
| Reanimated | [`Slide.ts`: `SlideInRight.build`](https://github.com/software-mansion/react-native-reanimated/blob/3.16.7/packages/react-native-reanimated/src/layoutReanimation/defaultAnimations/Slide.ts) | 3.16.7, MIT | Traslazioni locali di 40 dp, con direzione e lock: non l'intera larghezza finestra dell'esempio |
| Reanimated | [`LinearTransition.ts`: `build`](https://github.com/software-mansion/react-native-reanimated/blob/3.16.7/packages/react-native-reanimated/src/layoutReanimation/defaultTransitions/LinearTransition.ts) | 3.16.7, MIT | Riassetti delle capsule; nessuna sostituzione della griglia o paginazione |
| [Skia, link originale Shopify](https://github.com/Shopify/react-native-skia) | [`InterpolationWithEasing`, `mix`](https://github.com/wcandillon/react-native-skia/blob/d0e4075fba759bbbb5c8950cf05d70157b9d1315/apps/example/src/Examples/Reanimated/InterpolationWithEasing.tsx); [`interpolateVector`, `mixVector`](https://github.com/wcandillon/react-native-skia/blob/d0e4075fba759bbbb5c8950cf05d70157b9d1315/packages/skia/src/animation/functions/interpolateVector.ts) | Commit `d0e4075fba759bbbb5c8950cf05d70157b9d1315`, MIT verificata nel LICENSE; repository ora reindirizzato a wcandillon. Skia non installato | Studiate più proprietà da uno stesso progresso. Composizioni proprie con Reanimated; non copiato il loop infinito dell'esempio né introdotto Canvas |
| [Slider](https://docs.swmansion.com/react-native-reanimated/examples/slider/) | Esempio `Slider`, `pan.onStart`, `onChange`, clamp dello shared offset | Pagina consultata il 26/11/2026, datata 20/11/2026; verifica API rispetto a 3.16.7 | Studiato; slider di anni/durata non introdotti perché il contratto onboarding non li supporta |

Nessuna libreria d'esempio installata, nessuna applicazione dimostrativa importata.
Non è stato incorporato codice Skia. I file di licenza delle dipendenze restano
quelli esistenti; le tecniche sono adattamenti locali originali e API già presenti.

### Documentazione conservata e consultata

- [Esempi Reanimated](https://docs.swmansion.com/react-native-reanimated/examples/).
- [Interpolate corrente](https://docs.swmansion.com/react-native-reanimated/docs/utilities/interpolate/) e [3.x](https://docs.swmansion.com/react-native-reanimated/docs/3.x/utilities/interpolate/).
- [Customizing corrente](https://docs.swmansion.com/react-native-reanimated/docs/fundamentals/customizing-animation/) e [3.x](https://docs.swmansion.com/react-native-reanimated/docs/3.x/fundamentals/customizing-animation/).
- [Layout transitions corrente](https://docs.swmansion.com/react-native-reanimated/docs/layout-animations/layout-transitions/) e [3.x](https://docs.swmansion.com/react-native-reanimated/docs/3.x/layout-animations/layout-transitions/).
- [Entering/exiting corrente](https://docs.swmansion.com/react-native-reanimated/docs/layout-animations/entering-exiting-animations/) e [3.x](https://docs.swmansion.com/react-native-reanimated/docs/3.x/layout-animations/entering-exiting-animations/).

Le funzionalità CSS/API delle versioni correnti non sono state trasferite alla
3.x senza compatibilità. Il risultato usa l'architettura già installata.

### Riferimenti visivi conservati

[222 intro](https://60fps.design/shots/222-intro-video-sequence),
[Queue splash](https://60fps.design/shots/queue-splash),
[Mindllama goals](https://60fps.design/shots/mindllama-choose-goals),
[Moods Faster](https://60fps.design/shots/moods-faster-pills-morph-expand-interaction),
[Ahead slider](https://60fps.design/shots/ahead-onboarding-slider),
[Not Boring onboarding](https://60fps.design/shots/not-boring-vibes-onboarding),
[Zomato For You](https://60fps.design/shots/zomato-for-you-toggle-animation),
[Revolut card ready](https://60fps.design/shots/revolut-card-ready-animation).
Definiscono intenzione e sequenza, non la provenienza proprietaria del codice.

## File modificati in questo intervento

Produzione:

- `frontend/app/onboarding.tsx` — collegamento delle scene, tre domande e conferma.
- `frontend/app/tabs/feed.tsx` — apertura singola/scoped, uscita decorativa senza attesa.
- `frontend/app/tabs/search.tsx` — pagina visibile, set locale degli ID e accessibilità.
- `frontend/components/MatchCinema.tsx` — timeline, misura, morph e riflesso.
- `frontend/components/MatchSelection.tsx` — contenitore, scope e misura della decorazione.
- `frontend/components/PresentationPop.tsx` — `style` opzionale; default precedente invariato.
- `frontend/components/OnboardingMotion.tsx` — intro, domande e conclusione finite.
- `frontend/components/MotionChoice.tsx` — scelte animate, cleanup e layout.
- `frontend/components/PlatformSelector.tsx` — opzione animata e rispetto di `disabled`.
- `frontend/components/ForYouPage.tsx` — ingresso visibile, pressione, fallback, testo grande.
- `frontend/services/cinematic-motion.ts` — fasi/geometria e osservazione non bloccante della misura.
- `frontend/services/onboarding-presentation.ts` — payload invariato e verifica ricevuta/profilo.

Test: `targeted-motion.test.cjs`, aggiornamento delle durate in
`cinematic-motion.test.cjs`, `motion-harness.tsx`, `motion.metro.cjs` e i soli mock
`motion-fixtures/api.ts`, `auth.tsx`, `native.tsx`. Quest'ultimo adatta fontScale e
testo **solo nella fixture**; non è risolto dal Metro ordinario.

Documentazione: questo rapporto, galleria/fotogrammi e `docs/STATUS.md`.
I cambiamenti già locali di Profilo, Vault e Swipe non sono stati riscritti.

## Verifiche e consegna tecnica

155/155 test frontend superati, inclusi undici nuovi casi mirati. Coprono:
geometria del Match e overshoot, misura opzionale senza blocco e ambiti tardivi,
ricevuta/profilo/stessa sessione, payload senza campi nuovi, doppio tap,
avanti/indietro, reduced motion, cancellazione, riciclo e rami per testo grande.
La regressione precedente di preferenze, registri, coda, gesture, ranking visuale
e scelta distinta rimane passata. Nessuna prova di isolamento fra due account,
retry server o scadenza token viene dedotta da questi test.

TypeScript e build ordinari eseguiti dopo l'ultima modifica, in sequenza e con
cache pulita per evitare contaminazione fra export desktop e telefono. I percorsi
sono `frontend/build/targeted-motion-final-20261126` e
`frontend/build/targeted-motion-final-phone-20261126`.

Verifica finale dell'export: desktop
`entry-c2ff2e2edefdb38740c4ada268022d15.js`, telefono
`entry-9447005cf887d3b0ebf417c4b9aa5d18.js`. La risposta HTTP della preview
su `http://localhost:8081` contiene il riferimento desktop corretto e il bundle
scaricato coincide byte per byte con l'export. I marcatori della fixture sono
assenti dal bundle di produzione. JavaScript grezzo: 3.770.440 byte contro
3.746.261 della baseline (+24.179 byte, circa 0,65%); non è una misura di tempo
di ingresso, memoria o fluidità. `/health/db` restituisce `ok=true`.

La verifica HTTP del bundle servito e il confronto READ ONLY prima/dopo sono
registrati negli artefatti locali del collaudo. Non sono una certificazione del
comportamento visivo finale. Il confronto conclusivo conferma invariati tutti
i sei gruppi controllati: preferenze, stato conversazione/intento, avatar,
ricevute, scelte e Vault. Nessuna chiamata LLM, ingestion, migrazione,
reset, modifica policy o nuova scrittura applicativa reale è stata eseguita per
produrre la dimostrazione.

Non completata una misura prestazionale prima/dopo a parità di ambiente. Gli
intervalli delle catture sono tempi dello strumento, non frame time nativi. Non
si dichiara raggiunto il target 60 FPS. iPhone fisico e VoiceOver non verificati.

## Mappa e barra di avanzamento verificabile

| Area | Implementato | Osservato | Ancora da fare |
|---|---|---|---|
| Match | Timeline, morph, misura, scope, skip | Reveal e skip in fixture; contenitore mobile web | Uscita decorativa, artwork mancante e percorso reale sull'export finale |
| Onboarding | Intro, scelte, passi, completamento confermato | Prime fasi, avanti/indietro, draft, errore e conferma simulati | Finale intro/completamento, testo grande, account reale da inizializzare |
| Per te | Ingresso attivo, profondità tattile, riciclo e paging | Ingresso e seconda pagina in fixture mobile; baseline autenticata | Tocco/scroll, ritorno nei Tabs e testo grande sull'export finale |

**Implementazione delle tre aree:** `[███] 3/3`.
**Collaudo visivo completo dell'export finale:** `[░░░] 0/3`.
Sono due criteri distinti di questo intervento, non una percentuale di beta pronta.

Unico prossimo intervento: riprendere il collaudo della **stessa build finale**
quando Computer Use è nuovamente disponibile. Accettazione: filmare/campionare
introduzione fino al logo e completamento fino al titolo, verificare Match con
uscita/skip/immagine assente, Per te con paging/tocco/testo grande e ritorno nei
Tabs; distinguere fixture e account reale senza azzerare l'onboarding o creare
scritture per forzare le prove.
