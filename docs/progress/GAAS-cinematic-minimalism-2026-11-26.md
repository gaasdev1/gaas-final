# GAAS — Cinematic minimalism, 26 novembre 2026

## Esito e base

Rifinitura implementata nel frontend esistente. Non è una certificazione visiva
dell'app finale: il precedente controllo automatico di Computer Use ha rifiutato
il collaudo per limite d'uso, con indicazione di riprovare alle 15:19. Non sono
stati usati browser alternativi, CDP o script di cattura per aggirare il limite.
Nessun nuovo screenshot dopo quel blocco. Le immagini delle precedenti gallerie
restano prove delle rispettive versioni, non di questa.

Repository: `gaas-recovered`; ramo `codex/beta-ui-2026-11-25`, commit di base
`58a8564ddb3d59e867124cfa0272eb5d6b109da7`. Modifiche locali preesistenti
preservate, comprese quelle di Match/Onboarding/Per te, Profilo e Vault.
Nessun AGENTS.md applicabile trovato negli antenati o nei percorsi frontend
esaminati. Nessun cambio ramo, commit, push, deploy o reset.

Concept locale aperto e osservato:
`Concept UI mobile cinematografico GAAS.png (riferimento fornito in locale)`.
Consultati anche rapporto e fotogrammi del precedente intervento mirato.
La preview iniziale serviva l'export `targeted-motion-final-20261126`.

## Differenze concrete e interventi

| Area | Prima | Modifica effettiva | Conservato |
|---|---|---|---|
| Scopri / header | Riga permanente dei criteri, selezione con testo lime su superficie grigia | Logo compatto con punto; criteri nell'icona esistente; selettore con superficie lime misurata | Stessa selezione Film/Serie TV e stessi filtri |
| Scopri / poster | Fascia inferiore quasi opaca, anno prima del titolo | Titolo prima dei metadati; gradiente progressivo, poster 2:3 contenuto; chevron per trama/dettagli | Disponibilità, sinossi nel dettaglio, fallback, gesture |
| Scopri / azioni | Salva e Guardato senza superficie circolare | Cerchi secondari da 52 dp, cuore 64, scarto 54, gap 16 | Quattro significati distinti e animazioni esistenti |
| Navigazione | Capsula dietro l'icona attiva | Una sottolineatura lime; reazione dell'icona di 220 ms, massimo 5% e 1 dp | Quattro nomi visibili, eventi router, target Vault misurato |
| Per te | Bordo 26, marcatore lime decorativo, gap fisso 40 | Raggio condiviso 22, titolo condiviso, spazi ridotti sui viewport bassi, fallback neutro | Paging verticale, massimo cinque proposte, ordine, motivazione, animazioni |
| Vault | Due colonne anche a 390 px | Tre colonne da 390 px, due sotto; una con fontScale > 1,3 | FlatList, ID, riassetto, scroll/focus, dettaglio e stati |
| Match | Luce verde ampia, bordo colorato | Luce ambientale desaturata più contenuta, superficie scura e bordo sottile | Timeline 1750 ms, geometria, skip, alternative, scelta esplicita |
| Profilo / Onboarding | Composizioni appena completate | Nessuna nuova composizione; tipografia comune a valori equivalenti | Avatar, universo, traguardi, editor, intro e transizioni |

La Chat mantiene un unico invito vicino alle azioni: «Che cosa ti va stasera?».
Aiuto sulle azioni disponibile nel pannello dei criteri; senza configurazione,
l'header conserva direttamente l'aiuto. Il riepilogo «La tua ricerca» è stato
rimosso dalla schermata ordinaria, non dai dati o dall'editor.
Gli avvisi della coda restano collegati al componente di recupero precedente;
nessuna coda, ricevuta o richiesta è stata rimossa o reinviata per questa prova.

## Token e componenti

Unico sistema condiviso: `config/visual.ts`, con compatibilità in `theme.ts`.
La palette quasi nera/lime precedente è stata mantenuta come equivalente già
adeguato: nessuna sostituzione globale dei colori che alteri Profilo o editor.
Aggiunti bordo decorativo tenue e colore della luce ambientale, distinti dal
bordo leggibile dei controlli e dagli errori. Tipografia condivisa: hero 30/35,
schermata 26/32, sezione 18/25, corpo 16/24, metadati 14/21. Aggiunti spazi
12 e 32, raggio poster 22 e gradiente della copia. Nessuna nuova ombra pesante
o animazione continua. Durata tab 220 e molla selezione 240/22 con overshoot
bloccato nel sistema `config/motion.ts` esistente.

`CategorySwitch` è un controllo presentazionale estratto dall'header, non un
secondo sistema di selezione. Opzioni e indicatore condividono il contenitore
misurato con `onLayout`; anche y/altezza sono misurate per testo su più righe.
La posizione iniziale viene assegnata senza viaggio da zero. Resize, cambi
di scala, movimento ridotto e unmount annullano le animazioni obsolete.
Il callback continua a usare la logica di categoria già presente in Feed.

Riusati `MotionPressable`, preferenza di movimento condivisa, `DiscoverDetails`,
`DecisionQueueNotice`, `VaultMotionTarget`, `VaultCollection`, `MatchCinema` e
`ForYouPage`. Nessuna dipendenza installata; manifest e lockfile invariati.

## Fonti effettivamente consultate

Non solo README: aperti file e funzioni degli esempi e delle librerie installate.
Versioni: Expo 52.0.49, RN 0.76.6, Reanimated 3.16.7,
expo-linear-gradient 14.0.2, @react-navigation/bottom-tabs 7.16.2.

| Fonte / revisione | File e funzioni lette | Licenza | Tecnica e adattamento |
|---|---|---|---|
| [Reanimated 3.16.7](https://github.com/software-mansion/react-native-reanimated/tree/3.16.7) | `apps/common-app/src/examples/AnimatedTabBarExample.tsx`: `Button`, `ActiveIcon`, `Bar`; blob `905c718db91d806693bfddfc04d34dcb993fb2d0` | MIT, Software Mansion | Un valore guida trasformazioni limitate; in GAAS icone Lucide, niente emoji, SVG o d3-shape |
| [Misura 3.16.7](https://github.com/software-mansion/react-native-reanimated/blob/3.16.7/apps/common-app/src/examples/MeasureExample.tsx) | `MeasureExample`, `handleMeasureFromJS`, `handleMeasureFromUI`; blob `f84c042e8884f37368ba2c002e2c5376eef33685` | MIT | Confronto misure JS/UI; selettore usa onLayout relativo, non coordinate schermo |
| [BottomTabs 3.16.7](https://github.com/software-mansion/react-native-reanimated/blob/3.16.7/apps/common-app/src/examples/LayoutAnimations/BottomTabs.tsx) | `TabA`, `TabB`, `BottomTabsExample`; blob `60e8da8d6817c9b7068b3cf940b7e14665cacd81` | MIT | Studiata integrazione navigator/layout; nessun nuovo navigator o effetto Bounce importato |
| Reanimated installato 3.16.7 | `src/animation/spring.ts`: `withSpring`; `src/layoutReanimation/defaultTransitions/LinearTransition.ts`: `build` | [MIT](https://github.com/software-mansion/react-native-reanimated/blob/3.16.7/LICENSE) | Molla cancellabile per indicatore; transizioni precedenti conservate |
| [Switch](https://docs.swmansion.com/react-native-reanimated/examples/switch/) e [Accordion](https://docs.swmansion.com/react-native-reanimated/examples/accordion/), consultati 26/11 | `Switch`, stili track/thumb e `onLayout`; `AccordionItem`, altezza misurata | Esempi/documentazione Software Mansion; nessun file vendorizzato | Switch informa il controllo misurato; Accordion studiato, nessuna seconda espansione aggiunta ai dettagli |
| React Navigation installato 7.16.2 | `src/views/BottomTabBar.tsx`: `onPress`, `onLongPress`, gestione label | MIT | Eventi e destinazioni esistenti conservati; sola presentazione modificata |
| RN installato 0.76.6 | `Libraries/Components/Pressable/Pressable.js`: Pressable, stato/accessibilità; `Libraries/Utilities/useWindowDimensions.js`: sottoscrizione e cleanup | MIT, Meta | Target tattili, focus, selected e aggiornamento fontScale/width |
| Expo LinearGradient installato 14.0.2 / SDK52 | `src/LinearGradient.tsx`: render, `_normalizePoint`; `src/NativeLinearGradient.web.tsx`: `getLinearGradientBackgroundImage`, `onLayout` | MIT, 650 Industries | Gradienti proporzionati e stop ordinati; niente CSS incompatibile o nuove librerie |

Il percorso `apps/common-app/src/apps/reanimated/examples` della revisione attuale
non coincide con quello del tag installato: dopo un 404 è stato individuato e
letto il percorso corretto `apps/common-app/src/examples` nel tag 3.16.7.

Altri riferimenti tecnici richiesti, aperti e conservati:

- [Repository Reanimated](https://github.com/software-mansion/react-native-reanimated), [licenza main](https://github.com/software-mansion/react-native-reanimated/blob/main/LICENSE), [esempi](https://docs.swmansion.com/react-native-reanimated/examples/).
- [Layout corrente](https://docs.swmansion.com/react-native-reanimated/docs/layout-animations/layout-transitions/), [interpolate corrente](https://docs.swmansion.com/react-native-reanimated/docs/utilities/interpolate/), [layout 3.x](https://docs.swmansion.com/react-native-reanimated/docs/3.x/layout-animations/layout-transitions/), [interpolate 3.x](https://docs.swmansion.com/react-native-reanimated/docs/3.x/utilities/interpolate/).
- [Tab bar](https://reactnavigation.org/docs/customizing-tabbar/), [bottom tabs](https://reactnavigation.org/docs/bottom-tab-navigator/).
- [Pressable](https://reactnative.dev/docs/pressable), [accessibilità](https://reactnative.dev/docs/accessibility), [dimensioni](https://reactnative.dev/docs/useWindowDimensions).
- [Gradienti latest](https://docs.expo.dev/versions/latest/sdk/linear-gradient/). L'URL v52 reindirizza alla documentazione più recente: per la compatibilità è stato letto anche il [sorgente della documentazione SDK52](https://github.com/expo/expo/blob/sdk-52/docs/pages/versions/v52.0.0/sdk/linear-gradient.mdx) e il pacchetto 14.0.2 installato.

Riferimenti visivi richiesti aperti come pagine: [Cosmos](https://60fps.design/shots/cosmos-theme-switcher-interaction),
[Must](https://60fps.design/shots/must-movie-detail-sheet),
[Play](https://60fps.design/shots/play-spatial-card-gyroscope),
[Netflix](https://60fps.design/shots/netflix-poster-reflection-on-bottom-tabs-interaction),
[Bottom tabs](https://60fps.design/snippets/bottom-tabs-active-tab-expansion-interaction),
[Cred](https://60fps.design/shots/cred-tab-icons-animation).
Non si dichiara riprodotta/osservata integralmente ogni sequenza video:
l'accesso testuale alle pagine non equivale a riproduzione del movimento.
Nessun artwork, titolo, filtro futuro, cornice telefono o barra iOS trasferito dal concept.

## File di questo intervento

- `frontend/config/visual.ts`, `frontend/config/motion.ts`: token condivisi.
- `frontend/components/CategorySwitch.tsx`: nuovo controllo misurato.
- `frontend/components/DiscoverChrome.tsx`, `DiscoverCard.tsx`, `DecisionActions.tsx`: Scopri.
- `frontend/components/NavigationBar.tsx`: presentazione delle quattro destinazioni.
- `frontend/components/MobileUI.tsx`: riuso della stessa tipografia, con valori invariati.
- `frontend/components/ForYouPage.tsx`, `MatchCinema.tsx`: armonizzazione circoscritta.
- `frontend/app/tabs/feed.tsx`: accesso criteri/aiuto; logica dati precedente conservata.
- `frontend/app/tabs/favorites.tsx`: sola soglia delle colonne.
- `frontend/tests/category-switch.test.cjs`: quattro prove di lifecycle/misura.
- `frontend/tests/navigation-bar.test.cjs`, `targeted-motion.test.cjs`: mock aggiornati per i nuovi import/token, asserzioni precedenti conservate.
- Questo rapporto e `docs/STATUS.md`.

Gli altri file già modificati nel worktree appartengono agli interventi precedenti.
Non sono stati attribuiti nuovamente a questa rifinitura.

## Verifiche e limiti

159/159 test frontend passati e TypeScript superato dopo le modifiche al codice.
Quattro nuove prove simulate verificano prima posizione misurata Film/TV,
cambio e inversione rapidi, resize/fontScale, movimento ridotto e cleanup.
Le regressioni precedenti coprono ancora code, conferme, gesture, scelta distinta,
semantica delle quattro azioni, dettagli, Vault e presentazioni.
Sono prove isolate: non dimostrano assenza di sovrapposizioni nel browser.

Export desktop e telefono e controllo del bundle servito sono registrati in
`gaas-cinematic-minimalism-20261126` accanto a frontend/backend.
Entrambi gli export conclusi dopo i 159 test e TypeScript, senza modifiche
successive ai sorgenti. Desktop: `frontend/build/cinematic-minimalism-20261126`,
bundle `entry-257761f977cb91c565f06713a059cee3.js`. Telefono:
`frontend/build/cinematic-minimalism-phone-20261126`, bundle
`entry-8fb5a1694bbf4771b89ca4c8917ca01c.js`; prodotto, non dichiarato collaudato
o servito su un iPhone. La preview `http://localhost:8081` serve l'export desktop
nuovo: indice e JavaScript verificati byte per byte via HTTP. Marcatori corretti,
banner e identità dei mock assenti. Bundle grezzo 3.775.684 byte, precedente
3.770.440 (+5.244, circa 0,14%); nessuna deduzione su FPS o latenza.
Il server precedente è stato fermato solo dopo averne verificato comando e PID;
backend e altri servizi non sono stati riavviati.

Confronto hash con il manifesto finale precedente: nove file mirati identici,
compresi `app/onboarding.tsx`, `app/tabs/search.tsx`, `MatchSelection.tsx`,
`PresentationPop.tsx`, `OnboardingMotion.tsx`, `MotionChoice.tsx`,
`PlatformSelector.tsx`, `services/cinematic-motion.ts`,
`services/onboarding-presentation.ts`. Nessun diff Git su backend, AuthGate,
API/session manager, code, discovery, coordinamento del volo Vault o dipendenze.
`git diff --check` superato.

Nessuna chiamata applicativa reale, nuova decisione, modifica preferenze,
migrazione, ingestion o chiamata AI è stata necessaria.

| Verifica | Stato |
|---|---|
| Test e TypeScript | Superati |
| Screenshot prima/dopo app autenticata a pari viewport | Non eseguiti: limite Computer Use |
| Sequenza selettore / navigazione nella build finale | Simulata nei test; non osservata nel browser |
| 320×568, 390×844, 430×932, 768×1024, 1280×800 | Collaudo visivo finale ancora aperto per tutti e cinque |
| Testo ingrandito e movimento ridotto | Rami e lifecycle verificati in isolamento; resa finale non osservata |
| iPhone fisico, safe area reale, tastiera, VoiceOver | Non verificati in questo intervento |

Non sono stati generati finti screenshot finali né presentati renderer isolati
come prova di una sessione autenticata. Non è dichiarato un risultato a 60 FPS.

## Mappa e progresso

**Rifiniture previste nel codice:** `[█████] 5/5` — Scopri, navigazione, Per te,
Vault e Match. Profilo e Onboarding conservati.

**Viewport finali osservati:** `[░░░░░] 0/5`.

Questi contatori misurano questo intervento. L'avanzamento globale al lancio
della beta non viene convertito in percentuale senza un elenco completo dei
criteri di rilascio e delle prove ancora aperte.

Unico prossimo intervento: collaudo visivo della stessa build finale, a cinque
viewport, con testo grande e movimento ridotto, senza decisioni o modifiche
ai dati. Accettazione: screenshot comparabili dell'app reale, poster/titoli
leggibili, azioni/Chat/tab separati, selettore misurato corretto e dettaglio,
profilo e scroll Vault utilizzabili. Prova fisica separata da quella web.
