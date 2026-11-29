# GAAS — The Perfect Alignment

**Aggiornamento successivo, su richiesta dell'utente:** riproduzione rallentata
da 1800 a **3000 ms**. Il clock di regia resta normalizzato a 1800: fasi, easing,
timer delle azioni e aptica si dilatano insieme di 5/3, senza pause artificiali.
I tempi dello storyboard e i campioni riportati sotto descrivono il checkpoint
precedente, non nuove misure della riproduzione rallentata. I 189 test frontend
e TypeScript sono stati ripetuti con successo dopo la modifica.
Playback completo rallentato osservato nella fixture, con chiusura dell'overlay.
Le preview PC e telefono servono i marker `slow-3000`, verificati byte per byte;
manifesti separati `slow-source-sha256.json` e `slow-build-verification.json`
conservano la distinzione dal checkpoint precedente.

Implementata la direzione del nuovo storyboard nella scena Match esistente.
Durata del clock visivo **1800 ms**. Nessuna modifica a backend, ranking, soglie,
decisioni, scelta esplicita o archivio dei Match già presentati. Nessun commit,
push, deploy, migrazione, ingestion o chiamata AI. Modifiche locali precedenti
preservate sul ramo `codex/gaas-motion-consolidation-2026-11-26`.

## Mappa: fatto e ancora aperto

| Area | Cosa è stato fatto | Evidenza | Cosa manca |
|---|---|---|---|
| Regia | Un solo shared value Reanimated, sette fasi sincronizzate | Test dei confini temporali e cinque pose nel browser | Validazione sul prossimo READY reale |
| Locandine | Fino a tre candidati effettivamente ricevuti; convergenza 3D, nessun titolo inventato se mancano alternative | Scena di produzione con tre elementi sintetici; caso con una proposta | Composizione con locandine del prossimo risultato reale |
| Flip e luce | Due facce con retro nascosto, prospettiva 1200, carta ossidiana, bordo lime finito, singolo sweep SVG/gradiente | Pose a 750/1100 ms e riproduzione completa | Resa GPU e aptica sul telefono fisico |
| Atmosfera | Colori della locandina reale diffusa con blur e gradienti sfumati ai bordi | Ispezione visiva; eliminato il rettangolo della luce e il vecchio alone lime pieno | Varietà di locandine reali nella scena autenticata |
| Testo e azioni | Manrope 700, annuncio 16 px/tracking 3, titolo 30 px; maschera e azione esistente dopo 1600 ms | Font effettivamente caricato verificato dal DOM; pulsante esplicito, nessuna scelta automatica | VoiceOver fisico |
| Integrità | READY/registro una sola volta conservati; skip, movimento ridotto e uscita conservati | Test lifecycle/ownership; overlay assente a completamento e skip; nessun replay dopo azione Dettagli nella fixture | Nuovo Match reale e prova nativa |
| Layout | Scena centrata e limitata; unico scorrimento per schermi bassi; arrivo sul poster misurato solo quando compatibile | Desktop, 390×844 e 390×568 con testo grande/titolo lungo; azione raggiungibile | Safari, safe area e zoom fisici |
| Build | Export app desktop e telefono aggiornati e realmente serviti | Confronto byte per byte e marker `-final`; Auth e card osservati nell'app reale | Reveal durante un READY reale |

**Avanzamento di questo intervento: [████░░] 4/6 gruppi chiusi**: implementazione
e fonti, regressione, collaudo visivo isolato, build servita. Restano Match reale
e iPhone fisico. Non è una percentuale del lancio beta dell'intera applicazione:
non viene inventata una misura complessiva senza checklist di rilascio verificata.

## Timeline e continuità

| Tempo | Scena |
|---|---|
| 0–180 ms | Oscuramento ease-out |
| 180–450 ms | Convergenza delle alternative, cubic in/out |
| 450–700 ms | Alternative e immagine frontale lasciano la carta in ossidiana |
| 700–1100 ms | Flip di 180°, ease-out quint; a 750 ms carta quasi di taglio |
| 1100–1350 ms | Un solo riflesso diagonale e segmento lungo il bordo; richiesta aptica leggera nativa |
| 1350–1600 ms | Annuncio dentro maschera, senza comparsa iniziale anticipata |
| 1600–1800 ms | Titolo e pulsante esistente; passaggio al risultato completo |

Il poster resta quello della prima proposta del risultato ordinato dal backend.
“Match” non equivale a una scelta salvata: il titolo viene scelto soltanto con
il pulsante già esistente. Nessuna nuova logica di vincitore o ranking.

Le immagini sono preparate in parallelo, con gli esiti congelati per tutta la
scena. Rimane il budget preesistente massimo di **350 ms prima del clock**;
il tempo totale READY→risultato comprende anche preparazione e letture client,
non viene dichiarato universalmente pari a 1800 ms. Un'immagine fallita o lenta
lascia il titolo reale e non compare improvvisamente a metà flip. Nessun retry
automatico o blocco indefinito. La cache di prefetch esistente viene riutilizzata.

La luce deriva direttamente dall'artwork sfocato, senza palette inventata,
lettura dei pixel via canvas o servizio esterno. SVG e gradienti sono un
adattamento grafico: **non sono il Liquid Metal shader né un rendering Skia**.
Il bordo compie un solo passaggio; nessun loop permanente. Su web l'aptica non
viene invocata; sul dispositivo nativo è best effort e non blocca la scena.

È stato rimosso il pannello lime pieno che ricompariva dietro il poster statico.
L'arrivo finale può seguire il rettangolo misurato del risultato durante gli ultimi
200 ms. Se la destinazione è fuori schermo o invaderebbe titolo/azioni, la scena
mantiene la propria geometria: in quel caso il risultato riprende la sua normale
impaginazione al termine. Non è certificata una continuità pixel-perfect per
ogni scroll, dispositivo o contenitore autenticato.

## Verifiche effettuate

- **189/189 test frontend**, TypeScript `npx tsc --noEmit` e `git diff --check`
  superati sulla versione finale. Non è stata ripetuta la regressione backend:
  cinque file backend del manifesto precedente hanno hash invariato.
- Timeline: fasi, stato finale, facce distanti 180°, convergenza simmetrica,
  uscita delle alternative prima del flip e riflesso limitato alla sua finestra.
- Ciclo di vita: solo READY corrente ammissibile; presentazione una volta,
  completamento/skip, nessun replay dopo rientro, nessun completamento inventato
  su abbandono e gestione del movimento ridotto.
- Immagini: prefetch riusato, errori, timeout, preparazione parallela di tre
  elementi, esiti congelati e risultati tardivi non applicati a un altro Match.
- Rendering strutturale: candidato reale passato al componente, azioni originali,
  fallback senza artwork e nessuna scelta automatica.
- Browser: scene controllate, playback effettivo di `MatchSelection`, fine senza
  overlay, skip e azione Dettagli senza replay. Una proposta/immagine assente e
  movimento ridotto controllati nella fixture; viewport stretta/testo grande
  verificati separatamente dal telefono fisico.
- Font della scena effettivamente osservato: `GAAS-Manrope-700`, annuncio 16 px,
  tracking 3 px. Fallback leggibile preservato.

Campione finale nel browser desktop, con codice finale e senza catture durante
il playback: **121 intervalli rAF**, mediana **16,7 ms**, p95 **17,1 ms**, massimo
**17,3 ms** in circa due secondi. È una misura della cadenza rAF del collaudo,
non una traccia GPU o una garanzia di 60 fps su Safari/iPhone.

La fixture usa SVG sintetici, caricamento locale e nessuna API/Auth. Gli esiti
simulati restano nei test. Non è stata prodotta una nuova decisione o una sessione
reale per fabbricare READY. Nell'app autenticata aggiornata è stato osservato
il recupero dell'accesso e una card, con un avviso di sincronizzazione esistente;
non sono stati cancellati storage, ricevute o dati per rimuoverlo.

## Evidenze visive

[Cinque fotogrammi e accesso al playback](../../../gaas-perfect-alignment-20261127/storyboard.html).
Sono pose controllate del componente di produzione, non un video accelerato o
una prova di persistenza. La fixture interattiva è su `http://localhost:8093`:
premere **Riproduci 1800 ms** per il ciclo completo.

![Scena finale — locandina sintetica, viewport telefono](../../../gaas-perfect-alignment-20261127/final-pose-1800.jpg)

Evidenze e log: cartella `GAAS/gaas-perfect-alignment-20261127`. Le immagini
senza prefisso `final-` includono verifiche intermedie e non certificano tutti
i dettagli della versione finale. `source-sha256.json` identifica i sei file
di produzione; `build-verification.json` identifica gli export serviti.

## Sorgenti effettivamente aperti e adattamento

Consultati file TypeScript, manifest e licenze, oltre ai README:

| Sorgente | Studio e adattamento |
|---|---|
| [AnimatedPortalCard.tsx](https://github.com/ImCitizen13/quattro4maggi/blob/main/src/components/scale-flip-card/AnimatedPortalCard.tsx), blob `08ea35fe371ed990522427d33f688ece6b09531d` | Misura della destinazione e due facce sovrapposte con Y opposte/retro nascosto; prospettiva portata a 1200 e lifecycle GAAS conservato |
| [ExpoLiquidMetalShader.tsx](https://github.com/ImCitizen13/quattro4maggi/blob/main/src/components/liquid-metal/ExpoLiquidMetalShader.tsx) | Clock, coppia luce/ombra, rim e uniformi studiati; riflessi finiti autonomi con gradienti, senza shader/Perlin/refrazione |
| [AdaptableSkiaLiveBorderCard.tsx](https://github.com/ImCitizen13/quattro4maggi/blob/main/src/components/live-border-card/AdaptableSkiaLiveBorderCard.tsx), blob `9bc501b3434a72d524705d7eeb84d64fa80d32e9` | Separazione bordo/alone e dimensionamento studiati; segmento SVG mosso dal clock comune, senza Canvas, pulsazione o rotazione infinita |
| [TextCanvas.tsx / KineticText](https://github.com/ImCitizen13/quattro4maggi/blob/main/src/components/text-flyin/TextCanvas.tsx), blob `4c14badfeef99534c1e2348573130268298c30bb` | Progress condiviso e trasformazione del testo studiati; qui maschera del gruppo tipografico Manrope, senza introdurre spring separati o timer durante il render |
| `node_modules/expo-haptics/src/Haptics.ts`, 14.0.1 | `impactAsync`, stile Light, gestione indisponibilità; invocazione nativa una volta al passaggio di fase |
| [Expo Image SDK52](https://github.com/expo/expo/blob/sdk-52/packages/expo-image/src/Image.tsx) e [documentazione](https://docs.expo.dev/versions/latest/sdk/image/) già verificate nel passaggio precedente | Non installato: riutilizzato `Image.prefetch` React Native, con budget e deduplicazione già presenti |

Il [manifest del riferimento](https://github.com/ImCitizen13/quattro4maggi/blob/main/package.json)
usa Expo 57, React 19, RN 0.86, Reanimated 4.5 e Skia 3.8. GAAS installato:
Expo 52.0.49, React 18.3.1, RN 0.76.6, Reanimated 3.16.7, LinearGradient 14.0.2,
Haptics 14.0.1 e SVG 15.15.5. Né Skia né Expo Image sono installati. Non è stato
importato lo stack del riferimento e non sono state aggiunte dipendenze.

Il [README principale](https://github.com/ImCitizen13/quattro4maggi/blob/main/README.md)
dichiara MIT; nella radice consultata non compare LICENSE e il metadato GitHub
license è nullo. Il [README Liquid Metal](https://github.com/ImCitizen13/quattro4maggi/blob/main/src/components/liquid-metal/README.md)
riporta specificamente PolyForm Shield 1.0.0. Nessun sorgente terzo o shader è
stato vendorizzato: tecniche adattate con implementazione locale autonoma.
Le primitive installate Reanimated/Expo/SVG sono MIT. Non viene attribuita
automaticamente una licenza uniforme a tutto il repository di riferimento.

## File e build

Produzione: `components/PremiumMatchReveal.tsx`, `components/MatchCinema.tsx`,
`components/MatchSelection.tsx`, `components/useMatchPoster.ts`,
`services/cinematic-motion.ts`, `app/tabs/feed.tsx` (solo prefetch delle tre proposte).
Il resto del lavoro Chat/tema/performance già presente è conservato.

Test: `premium-match.test.cjs`, `visual-layout.test.cjs`, nuovo
`match-artworks.test.cjs`, `perfect-alignment-harness.tsx`,
`build-perfect-alignment.cjs`. Corretto soltanto nell'adapter dei test
`motion-fixtures/native.tsx` il re-export wildcard che impediva il caricamento
del bundle di collaudo; nessuna modifica a React Native o node_modules.

| Export realmente servito | JS non compresso | SHA-256 |
|---|---:|---|
| `perfect-alignment-web-20261127-final` | 3.835.023 byte | `23f7580659b2dd7d6456313fe8f57d7a4feda1e1c69d47904639d1c30c98081d` |
| `perfect-alignment-phone-20261127-final` | 3.835.008 byte | `dbd9b85d3291ce0434cb02211df0ddcdc335d6227f6dc6d4ee4227db0592a812` |

Incremento rispetto all'export Chat finale precedente: **9392 byte di JS** per
variante, circa 0,25%; nessun nuovo font, poster o SVG sintetico nell'app.
Marker e file serviti verificati byte per byte; dati/controlli di test assenti
dai bundle di produzione. `/health/db` HTTP 200, `ok=true`, controllo in sola lettura.

App PC: `http://localhost:8081`. Telefono sulla Wi-Fi già prevista:
`https://192.168.1.223:8443`. Certificato locale temporaneo verificato con CA
pubblica locale e hostname attivo; eventuale avviso Safari da gestire direttamente
sul dispositivo. Nessuna modifica a fiducia di sistema, firewall o TLS del DB.

## Un solo prossimo intervento

Collaudare **il prossimo READY reale su iPhone**, senza cancellare il registro
dei Match storici per rivedere l'effetto. Criterio: poster pronto, flip e riflesso
visibili, titolo/azione raggiungibili, niente replay o overlay dopo uscita,
scelta salvata soltanto tramite il comando esplicito. Questo collaudo resta aperto;
la fixture non lo sostituisce.
