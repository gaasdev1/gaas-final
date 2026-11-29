# GAAS — rifinitura mirata del reveal Match

## Risultato e limite della consegna

Implementata soltanto la rifinitura della scena Match: due facce con retro
nascosto, superficie metallica trasformabile, poster in rotazione tridimensionale,
riflesso diagonale e prefetch con attesa limitata. Riproduzione riportata a
**1750 ms**, come richiesto dal nuovo mandato, rispetto ai 3000 ms del checkpoint
precedente. Prima del clock è ammessa solo la preparazione effettiva del poster,
al massimo **350 ms**; normalmente riusa il prefetch già partito alla disponibilità
della proposta. Il risultato non rimane bloccato se l'immagine fallisce.

**La verifica visiva finale e la sequenza prima/dopo non sono completate.**
Prima del blocco è stata aperta l'app reale, autenticata: sessione ACTIVE,
revisione coerente, 20 decisioni confermate e zero proposte finali. Non è stato
forzato READY e non sono state generate decisioni per produrre un Match.
L'apertura della fixture è stata poi rifiutata dal controllo automatico per
limite d'uso. Il tentativo di ripresa è stato anch'esso respinto perché il
controllo considera ancora attivo il blocco precedente. Nessun percorso
alternativo, script di cattura o altro browser è stato usato per aggirarlo.

Lo screenshot disponibile è solo lo stato reale iniziale del Feed, **non** una
prova del reveal nuovo o una sequenza animata:

![App reale iniziale: sessione ACTIVE, nessuna proposta pronta](../images/match-refinement-20261126/real-before.jpg)

## Adattamento dei sorgenti richiesti

Repository consultato alla revisione
`ffbee07923ee3dbd38e64c28a3da8af638fe7617` di `ImCitizen13/quattro4maggi`.
Sono stati aperti sorgenti, manifest e dichiarazioni di licenza, oltre ai README.

| Sorgente consultato | Funzioni/parti lette | Adattamento GAAS |
|---|---|---|
| [Scale Flip / AnimatedPortalCard.tsx](https://github.com/ImCitizen13/quattro4maggi/blob/ffbee07923ee3dbd38e64c28a3da8af638fe7617/src/components/scale-flip-card/AnimatedPortalCard.tsx), blob `08ea35fe371ed990522427d33f688ece6b09531d` | `open`, misura dell'origine, `expandedAnimatedStyle`, `frontAnimatedStyle`, `backAnimatedStyle`, render delle due facce | Facce sovrapposte con prospettiva e rotazioni distanti 180°, `backfaceVisibility: hidden`. Modal e lifecycle GAAS conservati; nessuna dipendenza Portal aggiunta |
| [Scale Flip / Card.tsx](https://github.com/ImCitizen13/quattro4maggi/blob/ffbee07923ee3dbd38e64c28a3da8af638fe7617/src/components/scale-flip-card/Card.tsx), blob `a4579d1a00a9cf90cea8f18330bb96e4268e40ca` | `Card`, bordo in gradiente e superfici interne | Studiati bordo e contrasto; nessun contenuto finanziario, controllo Swap o Pressto introdotto |
| [LiquidMetalShader.tsx](https://github.com/ImCitizen13/quattro4maggi/blob/ffbee07923ee3dbd38e64c28a3da8af638fe7617/src/components/liquid-metal/LiquidMetalShader.tsx), blob `278e9a616504bd0580db5d390f35fa1e0ddcb9af` | `LiquidMetalShader`, uniformi dal clock, compilazione RuntimeEffect e render Canvas | Studiata struttura dei riflessi; shader non importato |
| [ExpoLiquidMetalShader.tsx](https://github.com/ImCitizen13/quattro4maggi/blob/ffbee07923ee3dbd38e64c28a3da8af638fe7617/src/components/liquid-metal/ExpoLiquidMetalShader.tsx), blob `6c477dbb07e20eb41b511f519aa29bab59a0e066` | `ExpoLiquidMetalShader`, uniformi highlight/shadow, angolo, rim, DPR e refrazione | Bande chiare/scure finite e bordo luminoso con LinearGradient/Reanimated esistenti |
| [ExpoLiquidMetal.ts](https://github.com/ImCitizen13/quattro4maggi/blob/ffbee07923ee3dbd38e64c28a3da8af638fe7617/src/lib/shaders/ExpoLiquidMetal.ts) | `getColorChanges`, Perlin, `getShapeEdge`, rim, brightness e clip rounded-rect | Studiato il linguaggio della superficie. Implementazione GAAS autonoma: niente SkSL, noise, refrazione o aberrazione cromatica |
| [ColorsLiquidMetal.tsx](https://github.com/ImCitizen13/quattro4maggi/blob/ffbee07923ee3dbd38e64c28a3da8af638fe7617/src/lib/shaders/ColorsLiquidMetal.tsx) | `METAL_PRESETS`, `getMetalColors`, `interpolateMetalColors` | Coppia luce/ombra adattata alla palette GAAS, senza importare il sistema dei preset |

### Licenze riscontrate

Il README principale dichiara MIT; la directory radice consultata non contiene
un file LICENSE e il metadato GitHub `license` è nullo. La dichiarazione del
progetto è registrata come tale, senza dedurne che ogni file abbia la stessa
provenienza. **Il README Liquid Metal indica specificamente PolyForm Shield
1.0.0 e attribuisce lo shader a Paper Design.** Il LICENSE del repository
upstream Paper Design consultato oggi riporta Apache 2.0: non è stato attribuito
retroattivamente a questa variante, la cui provenienza storica non è accertata.
Nessuno shader, pacchetto sorgente o asset del repository è stato vendorizzato.
L'effetto GAAS usa primitive generiche e codice autonomo; fonti riconosciute qui.

Riferimenti di licenza effettivamente aperti:
[README principale](https://github.com/ImCitizen13/quattro4maggi/blob/ffbee07923ee3dbd38e64c28a3da8af638fe7617/README.md),
[attribuzione Liquid Metal](https://github.com/ImCitizen13/quattro4maggi/blob/ffbee07923ee3dbd38e64c28a3da8af638fe7617/src/components/liquid-metal/README.md),
[LICENSE upstream](https://github.com/paper-design/shaders/blob/main/LICENSE).

### Compatibilità ed Expo Image

GAAS installato: Expo 52.0.49, React 18.3.1, RN 0.76.6, Reanimated 3.16.7,
RN Web 0.19.13, Expo LinearGradient 14.0.2. Il manifest del riferimento richiede
Expo 57, React 19.2, RN 0.86, Reanimated 4.5 e Skia 3.8, oltre a dipendenze
assenti in GAAS. Non è stato importato quello stack.

Consultata [Expo Image latest](https://docs.expo.dev/versions/latest/sdk/image/)
e verificata la versione del sorgente SDK52:
[package.json 2.0.7](https://github.com/expo/expo/blob/sdk-52/packages/expo-image/package.json),
[Image.tsx](https://github.com/expo/expo/blob/sdk-52/packages/expo-image/src/Image.tsx),
in particolare `Image.prefetch`, politica cache e risoluzione false su errore.
Licenza MIT di 650 Industries. Expo Image non è installato in GAAS: rispettato
il vincolo di riuso, senza aggiungerlo al manifest o lockfile.

Usato `Image.prefetch` già disponibile in React Native. Letti i sorgenti
installati `Libraries/Image/Image.ios.js` (`prefetch`) e
`react-native-web/dist/modules/ImageLoader/index.js` (`prefetch`, `load`,
attesa di `image.decode` quando supportata), entrambi MIT. Il loader considera
successo sia `true` nativo sia il valore void del web e gestisce false/reiezione.

## Comportamento implementato

- Prefetch alla disponibilità della proposta confermata, con lavoro deduplicato
  e cache applicativa limitata a 16 riferimenti, senza nuovi endpoint.
- Preparazione della scena con budget 350 ms e cleanup del consumer: un risultato
  tardivo non riapre una scena saltata o abbandonata.
- Poster pronto: faccia posteriore precaricata, resa tramite rotazione. Non viene
  animata la sua opacità come sostituto del flip.
- Immagine assente, fallita o oltre budget: fallback con titolo reale mantenuto
  per tutta la scena. Un download tardivo può scaldare la cache, ma non cambia
  quel risultato di preparazione né provoca una comparsa improvvisa nel reveal.
- Faccia luminosa 0→187°, poster −180→7°→0°. La superficie cambia dimensioni e
  raggio durante il flip; fasce metalliche e sweep usano lo stesso clock finito.
- Movimento ridotto, skip, uscita, annullamento dei timer e completamento restano
  nel lifecycle precedente. Il registro completamento e la scelta esplicita
  non sono stati modificati.

La resa dei gradienti è **un'approssimazione grafica** del metallo, non il
Liquid Metal shader originale. Nessun loop, sensore, rumore GPU o nuovo Canvas.

## File modificati e verifica

- `frontend/components/PremiumMatchReveal.tsx`
- `frontend/components/MatchCinema.tsx`
- `frontend/components/MatchSelection.tsx`
- `frontend/components/useMatchPoster.ts` (nuovo)
- `frontend/services/cinematic-motion.ts`
- `frontend/services/match-poster.ts` (nuovo)
- `frontend/app/tabs/feed.tsx`: solo import e useEffect per il prefetch Match.
- Test pertinenti e questo rapporto / stato documentato.

**170/170 test passati e TypeScript superato** dopo l'ultima modifica sorgente.
Export completati: `frontend/build/match-polish-20261126` (desktop) e
`frontend/build/match-polish-phone-20261126` (telefono). La preview loopback
`http://localhost:8081` serve il primo export: HTML e bundle ricevuti via HTTP
confrontati byte per byte con i file finali, con marker build corretto.
Questo controllo identifica la build, senza certificare il rendering visivo.

Verifiche isolate: cache condivisa, successo web/native, asset mancante, false,
reiezione, eccezione, timeout, risposta tardiva, preparazione senza consumare il
reveal, skip/uscita durante preparazione, due facce e fallback, durata 1750 ms.
Le prove precedenti continuano a coprire READY, scoping, completamento, azioni
e risultati storici. Nessuna deduzione di isolamento account o prestazioni native.

Il trigger READY, la chiave di completamento, ranking, backend, Auth, code,
schema e dipendenze risultano senza modifiche. Base
`e1687f6cf6cdc0ff27923bbce17da766f9e40b20`, branch
`codex/gaas-motion-consolidation-2026-11-26`; file locale anomalo preservato.
Nessun commit, push, deploy, ingestion, chiamata AI, nuova decisione o reset.

## Mappa della consegna

| Parte | Stato |
|---|---|
| Studio sorgenti, licenze e compatibilità | Verificato |
| Flip, superficie metallica e prefetch | Implementati, test isolati passati |
| App reale prima dell'intervento | Osservata autenticata, ACTIVE senza Match pronto |
| Reveal nuovo nell'app reale | Non verificato |
| Sequenza breve prima/dopo | Non acquisita: blocco browser e nessun READY disponibile |
| iPhone fisico / assenza replay reale | Ancora da verificare |

Implementazione: `[██] 2/2` (scena + preparazione poster).
Collaudo visivo della nuova scena: `[░░] 0/2` (confronto + percorso reale).
Questi contatori non esprimono una percentuale globale della beta.

Prossimo intervento unico: con browser nuovamente autorizzato e un READY reale
disponibile nel normale uso, acquisire la sequenza, verificare il poster dalla
prima faccia visibile, skip, ricarica senza replay e assenza di overlay residui.
Non creare dati o cancellare il registro per forzare la prova.
