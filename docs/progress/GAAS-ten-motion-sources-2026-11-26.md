# GAAS — dieci animazioni: sorgenti e verifica, 26 novembre 2026

## Risultato e perimetro

Tre interazioni migliorate: universo dei gusti, traguardi, maniglia del Vault.
Le altre sette implementazioni sono state confrontate e conservate. Non sono
dieci animazioni riscritte da zero, né una certificazione di fluidità nativa.

Base: `codex/beta-ui-2026-11-25`, commit
`58a8564ddb3d59e867124cfa0272eb5d6b109da7`. All'inizio risultava soltanto
un file locale non tracciato dal nome anomalo, preservato. Nessun `AGENTS.md`
applicabile trovato negli antenati o nel frontend. Nessun commit/push/deploy.

Runtime effettivo: Expo 52.0.49, React Native 0.76.6, Reanimated 3.16.7,
Gesture Handler 2.20.2. Skia assente. Nessuna dipendenza aggiunta o aggiornata.
Plugin Reanimated fornito dal preset Expo esistente; movimento verificato
effettivamente nel browser, non dedotto dalla presenza della configurazione.

## Mappa delle dieci interazioni

| # | Interazione | Prima: problema osservato | Intervento | Verifica e limite |
|---|---|---|---|---|
| 1 | Header Wabi | Collasso già continuo e reversibile | Conservato | Fixture e Profilo autenticato: 216 → 80, ritorno a 216, un solo avatar. iPhone non provato |
| 2 | Bolle Apple Music | Composizione per righe, non organica | Packing finito, retargeting delle coordinate/dimensioni, ingresso dopo lettura della preferenza motion, due soli cicli iniziali | Prima/dopo mobile in fixture; sei gusti reali nel Profilo. Test geometria, etichette lunghe e ciclo di vita |
| 3 | Capsule Moods | Pressione, colore e spunta già presenti | Conservate | Draft e Annulla in fixture e app autenticata; nessun salvataggio reale |
| 4 | Traguardi Duolingo | Onda/overshoot presenti; particelle assenti; fondo attivo immediatamente | Otto particelle deterministiche per evento, 650 ms, fondo sincronizzato al colore | Sequenza del nuovo traguardo sintetico osservata. Nuovo traguardo reale non forzato |
| 5 | Riassetto Family | Spostamento misurato già presente | Conservato | Sequenze prima/dopo del riordino in fixture; virtualizzazione e griglia conservate. Nessun riordino dei dati reali |
| 6 | Pannello Canopi | Apertura/profondità funzionanti; due drag dalla maniglia web non muovevano il pannello | Cattura esplicita sulla sola maniglia, area 28 → 44, `touchAction: none` sul web | Gesto breve: pannello aperto; gesto lungo: chiuso. Escape/focus e apertura reale controllati. Touch iOS resta aperto |
| 7 | Swipe Shuffles | Movimento, indicatore, card successiva e uscita già presenti | Conservato | Gesto incompleto: zero decisioni simulate; completo: una. Fotogrammi del ritorno e dell'uscita. Continuità nativa al rilascio non certificata |
| 8 | Poster verso Vault | Traiettoria misurata già funzionante | Conservato; nessuna nuova lettura del Vault | Attesa simulata → poster in viaggio → arrivo. Errori/esiti incerti senza viaggio. Nessun bookmark reale eseguito |
| 9 | Card Play | Livelli e prospettiva già collegati allo swipe | Conservata | Matrici 3D e livelli distinti osservati durante ritorno: poster +1,6875 px, riflesso +3,375 px/opacità 0,03375, testo −0,590625 px in un campione. Nessun sensore aggiunto |
| 10 | Match Revolut | Morph, ritaglio e sequenza già presenti | Conservato | Superficie ~324 → 211 px e altezza ~217 → 316 px nella fixture mobile; skip, CHOSEN simulato e riapertura senza replay. Nuovo READY reale non forzato |

Tutte le prove con decisioni, bookmark, traguardi freschi e nuova scelta sono
**fixture dichiarate, senza API**, che montano i componenti di produzione nel
contenitore con navigazione. Non certificano scritture o idempotenza server.
Il Profilo e il Vault autenticati sono stati consultati separatamente.

La galleria accosta fotogrammi realmente catturati: [sequenze prima/dopo](GAAS-ten-motion-evidence-2026-11-26.html).
Gli intervalli fra catture non costituiscono una misura di frame rate o durata.
Un'immagine finale da sola non viene usata come prova della qualità del movimento.

## 1. Header: Wabi

[Riferimento visivo](https://60fps.design/shots/wabi-app-detail-top-sheet-swipe-down-morph-interaction).
Letti i sorgenti di pawicao/react-native-header-motion, commit
`3c902f1b0bdfc4ea570aaa58e328abcb30e3882b`:
[`useMotionProgress`](https://github.com/pawicao/react-native-header-motion/blob/3c902f1b0bdfc4ea570aaa58e328abcb30e3882b/src/hooks/useMotionProgress.ts)
e [`useCollapsibleHeader`, `scrollToProgress`](https://github.com/pawicao/react-native-header-motion/blob/3c902f1b0bdfc4ea570aaa58e328abcb30e3882b/src/collapsible/useCollapsibleHeader.ts).
MIT, versione 2.0.0-alpha.0; richiede Reanimated 4 e Worklets: non installato.

Alternativa compatibile studiata: JassiSingh08/react-native-collapsible-tab
0.1.4, commit `cbcc6f4cd76055fa585dd235f14c3e85e972059e`, MIT;
[`ProfileHeader`](https://github.com/JassiSingh08/react-native-collapsible-tab/blob/cbcc6f4cd76055fa585dd235f14c3e85e972059e/example/src/realworld/ProfileScreen.tsx)
e [`useCollapseProgress`, `useHeaderMeasurements`](https://github.com/JassiSingh08/react-native-collapsible-tab/blob/cbcc6f4cd76055fa585dd235f14c3e85e972059e/src/hooks.ts).
Il progresso normalizzato condiviso guida scala, posizione e testo. GAAS usa già
la stessa tecnica in `ProfilePage.tsx`, `PersonalIdentity.tsx`,
`services/profile-motion.ts`: nessun file modificato per questa interazione.
Conservati 136 dp di collasso, scala avatar circa 0,45 e testo secondario nel
primo 70%. Test `profile-motion` e `profile-rendering` passati.

## 2. Universo: Apple Music

[Riferimento visivo](https://60fps.design/shots/apple-music-replay-2025-artist-bubble-animation).
Letti d3/d3-hierarchy, commit `41f11f82647566c90150272210c50188dec4071b`, ISC:
[`pack`, `packChildrenRandom`](https://github.com/d3/d3-hierarchy/blob/41f11f82647566c90150272210c50188dec4071b/src/pack/index.js),
[`place`, `intersects`, `packSiblingsRandom`](https://github.com/d3/d3-hierarchy/blob/41f11f82647566c90150272210c50188dec4071b/src/pack/siblings.js),
[documentazione pack](https://d3js.org/d3-hierarchy/pack).
Tecnica recuperata: candidati tangenti, controllo delle collisioni e composizione
compatta. Implementata una variante deterministica con larghezza vincolata,
senza importare D3 o attivare una simulazione continua. Avviso ISC conservato
nel [file delle attribuzioni](GAAS-motion-source-notices-2026-11-26.txt).

Modificati `services/profile-universe.ts` e `TasteIdentity.tsx`. Le dimensioni
112/136 restano associate rispettivamente a una o due fonti di evidenza; nessun
punteggio casuale. Il calcolo è memorizzato e avviene al cambio dati/larghezza.
Coordinate e dimensioni si retargetizzano con spring 220/24; ingresso da scala
0,35, stagger 70 ms; fluttuazione ±2, due cicli da 5,2 s, poi riposo. Cleanup su
uscita e movimento ridotto; la riattivazione non ripete ingresso o fluttuazione.
Capsule per testo grande/lungo e accesso agli altri gusti conservati.
Test: assenza collisioni, contenimento 180/288/358/588, font scale 1/1,4/2,
27 elementi, ordine invertito, dimensioni fondate sulle evidenze, startup motion
e mancato replay. Confronto visivo nel Profilo della fixture, viewport mobile.

## 3. Capsule: Moods Faster

[Riferimento visivo](https://60fps.design/shots/moods-faster-pills-morph-expand-interaction).
Letto [`ToggleControl`](https://github.com/NativeAnimation/react-native-animations/blob/555fb6c57e7cc045242012281b9a6a6766f15ce5/animations/base-toggle-group/BaseToggleGroup.tsx),
commit `555fb6c57e7cc045242012281b9a6a6766f15ce5`, e `piece.json`.
L'esempio dichiara Reanimated 4.7.1; il LICENSE della singola animazione è MIT,
mentre quello radice impone restrizioni alla pubblicazione del sorgente.
Nessun codice di questa raccolta incorporato. Usate come riferimento tecnico
le API già installate di Reanimated 3.16.7, MIT,
[layout transitions 3.x](https://docs.swmansion.com/react-native-reanimated/docs/3.x/layout-animations/layout-transitions/).

`ProfileCategories.tsx` conservato: scala 0,95, spring 220/18, colori 210 ms,
spazio della spunta animato. Film/Serie TV operative, categorie future disabilitate.
Draft, conferma, annullamento e controllo revisione invariati. Test
`profile-categories`, rendering e verifica locale Annulla nell'app passati.

## 4. Traguardi: Duolingo

[Riferimento visivo](https://60fps.design/shots/duolingo-16-day-streak-animation).
Letti [`ExplosionConfettiPiece`, `ConfettiExplosion`](https://github.com/encore-ai-labs/react-native-confetti-explosion/blob/daddb8de05d760ba24d754eee535e4f5c8fbab64/src/index.tsx),
commit `daddb8de05d760ba24d754eee535e4f5c8fbab64`, versione 0.1.0, MIT,
peer Reanimated >=3.0.0. Studiati pre-calcolo delle direzioni, durata finita,
opacità finale e cleanup. Implementazione GAAS propria, otto flecks geometrici
con un solo clock; non importati cento elementi o il modello fisico completo.
Avviso MIT conservato nelle attribuzioni per prudenza.

Letto anche [`Confetti`, `ConfettiFidget`](https://github.com/akshayjadhav4/confetti-playground/blob/d9c88084c84b42977206d041d456633462e3af93/components/Confetti.tsx):
commit `d9c88084c84b42977206d041d456633462e3af93`; nessuna licenza individuata,
richiede Skia, quindi non riutilizzato.

Modificato solo `ProfileAchievement.tsx` per la presentazione: fondo interpolato,
particelle dopo 220 ms per 650 ms; onda 550 ms, overshoot 1,13 e ingresso testo
esistenti. Decorazioni senza input/accessibilità, cancellate insieme al resto.
Baseline, identità dell'account, criteri e registro degli eventi invariati.
Dieci test pertinenti a traguardi/attività passati; fotogrammi mostrano onda,
colore e particelle del solo nuovo traguardo sintetico.

## 5. Riassetto: Family

[Riferimento visivo](https://60fps.design/shots/family-wallet-grouping-sort-animation).
Consultate [layout transitions](https://docs.swmansion.com/react-native-reanimated/docs/3.x/layout-animations/layout-transitions/)
e [list layout animations](https://docs.swmansion.com/react-native-reanimated/docs/3.x/layout-animations/list-layout-animations/).
Letti i sorgenti **installati 3.16.7, MIT**:
[`LinearTransition.build`](https://github.com/software-mansion/react-native-reanimated/blob/3.16.7/packages/react-native-reanimated/src/layoutReanimation/defaultTransitions/LinearTransition.ts)
e [`FlatList`, `createCellRendererComponent`](https://github.com/software-mansion/react-native-reanimated/blob/3.16.7/packages/react-native-reanimated/src/component/FlatList.tsx).
Il sorgente conferma il vincolo a una colonna di `itemLayoutAnimation`.

Conservati `VaultCollection.tsx` e `services/vault-motion.ts`: FLIP con coordinate
misurate soltanto degli elementi montati, chiavi tipo:id, retargeting dalla
presentazione corrente, spring 220/24, ingressi 0,96, uscite 0,94/180 ms.
Nessuna conversione in lista singola. Griglia virtualizzata, riciclo e ripristino
offset conservati. Riordino sintetico osservato prima/dopo; dodici test Vault
passati comprendono identità, riciclo, proprietario e retargeting.

## 6. Pannello: Canopi

[Riferimento visivo](https://60fps.design/shots/canopi-create-collection-sheet).
Letti gorhom/react-native-bottom-sheet 5.2.14, commit
`9bfbeb521b90d525791a3400a68eec523ad7e444`, MIT:
[`BottomSheet`, `handleClose`, gestione posizione/tastiera](https://github.com/gorhom/react-native-bottom-sheet/blob/9bfbeb521b90d525791a3400a68eec523ad7e444/src/components/bottomSheet/BottomSheet.tsx),
[`BottomSheetBackdrop`, `containerAnimatedStyle`](https://github.com/gorhom/react-native-bottom-sheet/blob/9bfbeb521b90d525791a3400a68eec523ad7e444/src/components/bottomSheetBackdrop/BottomSheetBackdrop.tsx),
[`useGestureEventsHandlersDefault`, destinazione e distinzione content/handle](https://github.com/gorhom/react-native-bottom-sheet/blob/9bfbeb521b90d525791a3400a68eec523ad7e444/src/hooks/useGestureEventsHandlersDefault.tsx).
Peer Reanimated >=3.16.0; nessuna installazione. Consultati anche
[custom backdrop](https://gorhom.dev/react-native-bottom-sheet/custom-backdrop)
e [esempio Reanimated](https://docs.swmansion.com/react-native-reanimated/examples/bottomsheet/).

Conservata la tecnica locale a progresso condiviso: sfondo 0,96, overlay 0,30,
apertura 350 ms, chiusura 240 ms, contenuti 10 dp, spring 240/26. Modificata
`VaultSheet.tsx`: acquisizione iniziale/capture limitata alla maniglia e superficie
44 dp. Corpo e navigazione non catturati/scalati insieme al gesto.
La prova web dalla posizione assestata misurata passa da nessuna risposta a
ritorno del gesto breve e chiusura del lungo. Escape ripristina il focus alla
card originaria. Test su close singolo, annullamento, blur e reduced motion passati.

## 7. Swipe: Shuffles

[Riferimento visivo](https://60fps.design/shots/shuffles-left-right-swipe).
Letti [`TinderCard`](https://github.com/pakenfit/tinder-swipe/blob/f6425476c6e7d6605d81bb8151988322dc0db5b5/components/tinder-card.tsx)
e [`TinderSwipe`](https://github.com/pakenfit/tinder-swipe/blob/f6425476c6e7d6605d81bb8151988322dc0db5b5/components/tinder-swipe.tsx),
commit `f6425476c6e7d6605d81bb8151988322dc0db5b5`: nessuna licenza individuata,
uso di Worklets; nessun codice copiato.

Alternativa compatibile: Refacto-Studio/react-native-swipeable-stack 1.0.1,
commit `418e2fd070741c3e51c758a0874da5ac0c14058d`, MIT, Reanimated >=3:
[`useSwipeAnimation`, `useNextCardAnimation`](https://github.com/Refacto-Studio/react-native-swipeable-stack/blob/418e2fd070741c3e51c758a0874da5ac0c14058d/src/hooks/useSwipeAnimation.ts)
e [`useSwipeGesture`](https://github.com/Refacto-Studio/react-native-swipeable-stack/blob/418e2fd070741c3e51c758a0874da5ac0c14058d/src/hooks/useSwipeGesture.ts).
Studiata interpolazione direzionale, ritorno e card successiva; **non** adottati
soglia/velocità dell'esempio o invio dopo fine animazione.

Letti anche [`resolveSwipeDeckDirectionTranslation`](https://github.com/react-native-motion-kit/react-native-swipe-deck/blob/71c71929fa1522e26f781237b632b2fffcf5ff59/src/motion/motionGeometry.ts)
e [`useSwipeDeckGestureRuntime`](https://github.com/react-native-motion-kit/react-native-swipe-deck/blob/71c71929fa1522e26f781237b632b2fffcf5ff59/src/hooks/useSwipeDeckGestureRuntime.ts),
commit `71c71929fa1522e26f781237b632b2fffcf5ff59`, 1.5.0, MIT; richiede
Reanimated 4/Worklets, non installato.

GAAS conserva `SwipeDeck.tsx`, `DecisionActions.tsx`, `DeckMotion.tsx` e geometria:
10° Z, prossima card 0,95 → 1, bagliore 0,25, pulsante 1,12, ritorno 250/23,
uscita 260 ms. Accettazione a 80 e ambito account/card/revisione invariati.
Il gesto incompleto non decide; quello completo anticipa soltanto la
presentazione prevista dalla coda, senza certificare il commit. Fotogrammi
e tre test delle soglie; nessuno swipe reale nel collaudo corrente.

## 8. Salvataggio: Longevity Deck

[Riferimento visivo](https://60fps.design/shots/longevity-deck-swipe-cards-down-stack-interaction).
Tecnica richiesta direttamente dal mandato: curva quadratica fra rettangoli
misurati. Riferimento di runtime: [`withTiming`, `timing`, `onStart`](https://github.com/software-mansion/react-native-reanimated/blob/3.16.7/packages/react-native-reanimated/src/animation/timing.ts),
Reanimated installato 3.16.7, MIT, sorgente letto.

Conservati `CinematicMotion.tsx`, `NavigationBar.tsx`, `collectionPoint` e il
collegamento `bookmark` in Feed: viaggio 440 ms, scala finale 0,16, rotazione
12°, dissolvenza nell'ultimo 15%, destinazione fino a 1,18. Copia decorativa
fuori dai limiti della card, nascosta all'accessibilità e senza input.
In fixture osservati attesa, volo e arrivo; errori/incerti senza volo, card
non avanzata dal bookmark. Test conferma/assenza precedente e coordinate passati.

**Limite contrattuale preesistente:** il POST conferma `ok`, ma non espone un
risultato atomico `created`. Il frontend già leggeva `/favorites` prima del
salvataggio e sopprime prudentemente la celebrazione quando l'assenza precedente
non è nota. Nessuna lettura completa aggiunta qui. Questa guardia non certifica
la distinzione atomica fra nuovo salvataggio e creazione concorrente da altro
client: limite consegnato al responsabile tecnico, backend non modificato.

## 9. Card spaziale: Play

[Riferimento visivo](https://60fps.design/shots/play-spatial-card-gyroscope).
Letto [`TiltCard`, `rStyle`, `gradientStart/End`, listener e cleanup](https://github.com/DongGukMon/TiltHologramCard/blob/d18fa0600e820c84569d7a348b0afdd8b971ce2a/src/components/TiltCard.tsx),
commit `d18fa0600e820c84569d7a348b0afdd8b971ce2a`, versione 1.0.0.
È TypeScript React Native, richiede expo-sensors/Skia e Reanimated 3.17;
nessuna licenza individuata: nessun codice incorporato.
Consultati [sensori Reanimated 3.x](https://docs.swmansion.com/react-native-reanimated/docs/3.x/device/useAnimatedSensor/),
il sorgente installato `src/hook/useAnimatedSensor.ts` e
[Skia animations](https://wcandillon.github.io/react-native-skia/v2/docs/animations/animations/).

Conservati `DiscoverCard.tsx`, `DeckMotion.tsx` e `SwipeDeck.tsx`: prospettiva
1000, tilt Y limitato a 5° coordinato con i 10° dello swipe, X limitato a 2°,
parallasse 6 dp, riflesso massimo 0,12 e testo in direzione opposta. Ampiezza
più contenuta del riferimento per evitare somma eccessiva di inclinazioni.
Palette GAAS, proporzioni e artwork conservati; nessun sensore o permesso.
Fotogrammi e valori DOM campionati dimostrano livelli distinti nel browser;
non dimostrano tracking giroscopico o fluidità su telefono fisico.

## 10. Match: Revolut

[Riferimento visivo](https://60fps.design/shots/revolut-card-ready-animation).
Consultati [esempi Reanimated](https://docs.swmansion.com/react-native-reanimated/examples/),
[transizioni 3.x](https://docs.swmansion.com/react-native-reanimated/docs/3.x/layout-animations/layout-transitions/),
[Skia hooks](https://wcandillon.github.io/react-native-skia/v2/docs/animations/hooks/).
Il link alle custom shared-element transitions non era accessibile allo
strumento web; non è stato considerato una prova di compatibilità. Alternativa
verificata: timeline locale con `withTiming`, il cui sorgente installato
3.16.7/MIT è stato letto insieme a `LinearTransition.build`.

Conservati `MatchCinema.tsx`, `MatchSelection.tsx`, `ReadySignal.tsx` e registro
esistente: apertura volontaria, stato CHOSEN distinto e nessuna interruzione
automatica del Profilo/Chat. La pagina precedente lascia spazio al risultato
senza una dissolvenza separata; superficie 0–280 ms, morph 200–800, poster
340–690, testi e informazioni 700–1390, clock totale 1450 ms. Il contenitore
cambia larghezza, altezza, raggio e prospettiva mentre ritaglia il poster a
proporzioni fisse. Non è soltanto una dissolvenza.

In fixture osservati morph e comparsa progressiva, skip con azioni subito
disponibili, scelta simulata distinta, riapertura e riattivazione motion senza
replay. Test di timeline, annullamento, storico e registro passati. Non forzato
un nuovo READY/CHOSEN reale, né certificata sul dispositivo la continuità dello
stacco iniziale. Nessun cambiamento a ranking, ordine, soglia o scelta persistente.

## Verifiche finali, build e dati

- **144/144 test frontend**, TypeScript ed esportazioni web desktop/telefono
  riusciti dopo l'ultima modifica. Il precedente errore del mock statico, privo
  di `useMotionPreferenceReady`, è stato corretto nel solo test e la regressione
  completa ripetuta.
- Build finale desktop: `frontend/build/ten-motion-final-20261126`; telefono:
  `frontend/build/ten-motion-final-phone-20261126`. Export eseguiti in sequenza
  con pulizia cache, non in parallelo con configurazioni diverse.
- Preview desktop su `http://localhost:8081`, serve l'export finale; URL del
  bundle osservato nel DOM corrispondente al file esportato. Fixture finale
  separata su 8095, copia precedente immutata su 8094, asset sintetici su 8090.
  Le fixture non sono entrypoint delle build ordinarie.
- App autenticata: accesso recuperato, Feed reale, sei gusti leggibili, header
  continuo/reversibile e avatar singolo, modifica draft/Annulla, Vault e dettaglio
  consultati. Non eseguiti salvataggi, giudizi, swipe o scelte reali.
- `/health/db`: `ok=true`. Configurazione caricata: creazione tabelle false,
  verifica TLS del certificato e hostname true. Nessuna configurazione modificata.
- Transazioni esplicite READ ONLY prima/dopo: hash identici di preferenze, stato
  intento/conversazione, avatar, ricevute, scelte e Vault dell'account controllato.
  Conteggi del campione corrente: 339 ricevute, 45 sessioni, 8 elementi nel Vault.
  Nessun identificativo personale, token o segreto incluso in questo rapporto.
- Backend, contratti API, schema/policy, dipendenze, lockfile, algoritmo, soglia
  READY e registri di idempotenza non modificati. Nessuna ingestion/AI a pagamento.

## File modificati

Produzione: `frontend/components/TasteIdentity.tsx`,
`frontend/services/profile-universe.ts`, `frontend/components/ProfileAchievement.tsx`,
`frontend/components/VaultSheet.tsx`.

Test: `profile-universe.test.cjs`, `taste-motion-lifecycle.test.cjs`,
`vault-motion.test.cjs`, aggiornamento del mock in `profile-rendering.test.cjs`.
Documentazione: questo rapporto, attribuzioni, galleria, fotogrammi e indice stato.

## Mappa verso la beta

| Criterio misurabile di questo passaggio | Stato |
|---|---|
| Fonti/runtime/licenze delle dieci interazioni | 10/10 esaminate |
| Interazioni presenti e confrontate nel browser | 10/10; tre migliorate, sette conservate |
| Regressione frontend | 144/144 passati |
| Build ordinarie | 2/2 esportate; desktop realmente servito/osservato |
| Conservazione dati controllati | 6/6 gruppi con hash invariati |
| Collaudo iPhone fisico, VoiceOver e frame time nativi di queste modifiche | Aperto |
| Isolamento con secondo account reale | Aperto; non dimostrato dalle fixture |

**Barra del collaudo visivo in browser: `[██████████] 10/10` interazioni osservate.**
Non è una percentuale di completamento della beta. L'equivalenza ai riferimenti
su iPhone, la fluidità nativa e l'accessibilità con VoiceOver non sono certificate.
Le animazioni dei nuovi eventi reali restano verificate visivamente soltanto
nelle fixture: non si attribuisce loro un collaudo autenticato inesistente.

Prossimo intervento unico: collaudo fisico iPhone della build finale, concentrato
su maniglia, scorrimento del Profilo, movimento ridotto e sequenza Match senza
nuove decisioni reali non autorizzate. Criterio: nessun conflitto fra drag/scroll,
controlli sempre raggiungibili, nessun replay o overlay residuo; campionare i
frame time nativi prima di dichiarare raggiunto il target 60 FPS.
