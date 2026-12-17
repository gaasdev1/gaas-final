# Mascotte GAAS

Worktree su `codex/gaas-companion-2d` dalla base `5903c59`. Il worktree riproduce i sorgenti locali attuali per il collaudo. Il merge e lo staging precedenti sono nella copia `gaas-updated-20261205` originale.

## Asset

[Master RGBA](atlas-master.png) generato con ImageGen integrato usando come riferimento la «Scheda di produzione del Mascotte GAAS» allegata. Il master quadrato è 1254 × 1254 px. I PNG runtime hanno alfa reale e provengono da ritagli distinti, ridimensionati localmente.

| Livello | Rettangolo sul master x, y, l, h | PNG runtime | Posa sul palco |
| --- | --- | --- | --- |
| Braccio e mano | 752, 396, 462, 461 | 164 × 164 px | Dietro il corpo, spalla a 134, 123 e offset locale -10, -63 |
| Felpa e manica sinistra | 50, 642, 604, 536 | 236 × 209 px | 39, 83, larghezza 115, altezza 102 |
| Testa e cuffie | 70, 70, 599, 465 | 268 × 208 px | 34, 7, larghezza 125, altezza 97 |
| Fallback statico | Testa con volto neutro | 122 × 95 px | Centrato nello spazio riservato |

Il palco a mezzo busto misura 210 × 190 unità e si ridimensiona in modo uniforme. Il braccio parte dalla posa neutra a 82°. Il Play originale usa il tracciato `GLYPH.play` del wordmark, posizionato sul petto a 88, 133. Il display vettoriale usa un viewBox 100 × 62 nell’area della testa da 21% a 79% in larghezza e da 42% a 86% in altezza. La vista compatta usa la testa e lo stesso display.

## Componenti

- `frontend/components/brand/ChatCompanion.tsx` compone i livelli, disegna il volto SVG e anima le trasformazioni con valori condivisi. Il fallback mostra il ritratto statico o il marchio Play se anche il ritratto manca.
- `frontend/services/companion-expression.ts` decide l’espressione a partire dallo stato e verifica la revisione della pagina prima di mostrare nuove proposte o assenza di titoli.
- `frontend/services/use-chat-companion.ts` collega alla mascotte scrittura, invio, attesa, verifica, risposta e chiusura. La reazione scade senza ritardare la visualizzazione del messaggio.
- `frontend/services/discovery.ts` espone l’esito visuale soltanto dopo l’applicazione della risposta per l’account corrente. `frontend/components/DiscoveryChat.tsx` ospita il mezzo busto all’ingresso vuoto e il volto compatto accanto al logo durante la conversazione.
- `EXPO_PUBLIC_GAAS_CHAT_COMPANION=false` disattiva la mascotte in fase di build. Il prototipo include un controllo per il fallback statico. Riduci movimento, perdita di focus, background e chiusura governano l’animazione.

Il saluto dura 720 ms, i cambi di posa 240 ms e il battito 140 ms. Lo stato di attesa muove leggermente la testa solo mentre la richiesta è effettivamente in corso. Se la risposta aggiorna le card e il flusso di GAAS chiude la Chat, la navigazione prevale sulla reazione.

## Fonti tecniche

Expo 52 con Reanimated 3.16.7 e react-native-svg 15.8.0. Verificati i sorgenti installati `src/animation/timing.ts` e `src/elements/Path.tsx` e i relativi file MIT. La prima fonte illustra le transizioni temporizzate della serie 3.16 e la seconda i modificatori usati dal renderer. [Sorgente Reanimated 3.16.1](https://raw.githubusercontent.com/software-mansion/react-native-reanimated/3.16.1/packages/react-native-reanimated/src/animation/timing.ts) · [Guida Reanimated 3.x](https://docs.swmansion.com/react-native-reanimated/docs/3.x/fundamentals/applying-modifiers/) · [react-native-svg](https://github.com/software-mansion/react-native-svg)

## Prompt ImageGen

> Stylized concept / production sprites. Create NEW, polished physically rendered transparent RGBA source layers for the GAAS mobile Chat companion, using the attached production sheet only as a character/material reference. Output one clean square sprite atlas with exactly THREE unconnected isolated parts and large transparent gutters. No words, frames, labels, lighting backdrop, floor, shadow cast onto background, tiny extra pieces, texture card or illustration layout. Use centered straight-on frontal camera for all parts, same soft key warm left above and restrained lime rim on the right, matching common scale. Upper LEFT quadrant: COMPLETE head straight on, display completely black and BLANK (no facial features and no obvious strong reflections), chunky soft ivory rounded horizontal bezel, graphite over-ear headphones arch and lime inner earcups like reference, no neck. Lower LEFT quadrant: COMPLETE upper torso in same charcoal pullover with hood and drawstrings, a relaxed small ivory left hand attached at the viewer-left edge and its sleeve visible, viewer-right shoulder rounded and fully rendered under future overlap. Torso chest plain unobstructed with NO logo (the exact GAAS play mark will be composited). Crop at waist as a soft rounded silhouette, no legs. Centered in RIGHT half: separate COMPLETE bent raised arm for the viewer's right side, puffed graphite hoodie sleeve proceeding from rounded shoulder at lower-left up and right to a clearly readable small five-finger open waving ivory hand facing camera; full rounded shoulder surface and sleeve, no holes. Parts must never touch inside atlas. Scale of torso shoulder width approximately same as head/bezel width excluding headphones; arm total length in neutral matches about two thirds of torso height. Premium playful short robot, 2.5D animated cinematic toy, clean realistic soft-plastic texture, obsidian #08090B and graphite #191C22 with ivory #F4F3EF and acid lime #D5FF3F highlights. True transparency in gutters and around each part, nothing behind the art. Reference is character only; do not reproduce the presentation sheet.


## Verifica del 14 dicembre 2026

Il [prototipo interattivo](http://localhost:8093) gira su loopback con una pagina indipendente. Nella demo si osservano saluto del braccio, espressioni del volto, fallback e modalità compatta. La prova in browser ha rilevato 32 trasformazioni distinte del braccio durante il saluto e una sola posa durante la sospensione. È una verifica del comportamento della scena.

Nella Chat con trasporto sintetico sono passati risposta rapida, risposta lenta, conferma delle proposte, pagina finale vuota, errore definitivo, timeout con esito incerto, riapertura durante l’attesa e invio con l’asset testa assente. I test a 320 e 390 px includono testo ingrandito e compositore raggiungibile. I test del flusso coprono anche la risposta tardiva dopo il cambio account. Nella Chat autenticata della build finale sono stati osservati saluto, sprite caricato e compositore, aprendo la ricerca attiva senza inviare messaggi.

| Misura Chromium locale, 8 campioni per versione | Prima | Dopo |
| --- | ---: | ---: |
| Apertura Chat fino al compositore, mediana / p95 | 15,1 / 27,8 ms | 15,8 / 16,8 ms |
| Tocco di invio fino al layout della bolla locale, mediana / p95 | 33,7 / 35,6 ms | 32,5 / 34,1 ms |
| JavaScript web minificato | 4.038.665 B | 4.050.360 B |
| JavaScript web gzip | 804.249 B | 807.809 B |
| PNG della mascotte | 0 B | 172.471 B |
| Pixel RGBA di tutti e quattro i PNG | 0 B | 574.216 B |

Le misure sono della fixture Chromium su PC e il p95 corrisponde al massimo osservato con otto campioni. I tempi riguardano il compositore e la bolla locale. La stima RGBA è la somma di larghezza × altezza × quattro byte, prima di eventuali copie del decoder o della GPU. Il valore gzip è calcolato sul bundle esportato.

TypeScript, 65 regressioni mirate, export web ed export iOS Hermes riusciti. Il file iOS finale è un bundle bytecode da 6.649.887 B e contiene i riferimenti agli asset inclusi nell’export. La build installabile e il collaudo con tastiera di iPhone fisico restano aperti.

[Saluto](../../../frontend/build/companion-evidence/01-saluto.png) · [Proposte](../../../frontend/build/companion-evidence/02-proposte.png) · [Fallback](../../../frontend/build/companion-evidence/03-fallback.png) · [Chat a 320 px](../../../frontend/build/companion-evidence/chat-320-accoglienza.png) · [Attesa a 320 px](../../../frontend/build/companion-evidence/chat-320-attesa.png) · [Campioni](../../../frontend/build/companion-evidence/timings.json)
