# GAAS — Obsidian & Acid Lime

## Perimetro e risultato

Rifinitura del tema esistente. Layout, gerarchia di navigazione, label, funzioni,
scelta esplicita, code e timeline Match sono conservati. Le modifiche Match del
passaggio precedente erano già nel working tree e non sono state annullate.
Nessuna modifica backend, dati, ranking, soglie, schema o sessioni. Nessun
Superlike, Skia, shader, Glass Effect, nuovo loop luminoso, commit, push o deploy.

Palette condivisa in `frontend/config/visual.ts`: background #08090B, surface
#101216, raised #191C22, border #30343B, text #F4F3EF, muted #9298A3, accent
#D5FF3F, reflection #8DA63A. Conservato il colore semantico degli errori/scarta.
I colori dei loghi delle piattaforme e delle illustrazioni non sono trasformati
in accenti generici del tema.

Sfondi di pagina e Profilo con gradiente scuro statico; superfici dei gusti
neutralizzate, indicatori decorativi attenuati. Bordi sottili, pannelli più vicini
allo sfondo senza nuovi contenitori. Chat mantiene bolle asimmetriche e mittente
a destra, ora con superficie neutra. Navigazione etichettata e quattro azioni
distinte conservate. Nessuna istruzione, motivazione, disponibilità o errore utile
rimosso per alleggerire la schermata. Non sono stati spostati controlli o scroll.

## Tipografia e compatibilità

Quattro file statici locali, non modificati: Manrope 400/500/700 e Space Grotesk
700. Verificato il peso reale nella tabella OS/2 dei TTF, non dedotto dal nome.
Verificata anche la presenza dei glifi È/è/é/à/ò/ù/ì nelle tabelle cmap.
Space Grotesk richiesto soltanto dall'annuncio Match. Il resolver traduce i
precedenti 600/800/900 nel 700 effettivamente disponibile; niente pesi sintetici.

`Typography.tsx` conserva componenti nativi, ref, accessibilità, input e scaling.
`AnimatedTypography.tsx` usa `createAnimatedComponent` di Reanimated esistente:
gli stili animati rimangono animati, senza ritoccare clock o gesture.
`FontProvider.tsx` avvia quattro caricamenti locali indipendenti. UI e Auth non
aspettano il font; fallback di sistema leggibile immediato, sostituzione soltanto
dopo successo. Un errore non nasconde l'app o gli altri pesi; nessun retry
automatico. Cleanup impedisce aggiornamenti dopo uscita del provider.

Expo 52 prevede expo-font ~13.0.4, già presente come dipendenza annidata di Expo.
Alla radice c'era invece expo-font 56.0.5, transitivo: reso diretto ~13.0.4 e
allineato il lockfile. Nessun upgrade di Expo, RN o Reanimated. LinearGradient
14.0.2 già installato, usato con l'API SDK52. Riutilizzate le capacità esistenti.

## Sorgenti e licenze effettivamente consultati

| Riferimento | Verifica e uso |
|---|---|
| [Manrope](https://github.com/davelab6/manrope/tree/f521bf8a764ebc8d6b0c1ac6d1df75503441eba5) | `license.txt`, directory `ttf format (legacy)` e tre binari statici; OFL 1.1, Copyright 2018 Manrope Project Authors, nome riservato Manrope |
| [Space Grotesk](https://github.com/floriankarsten/space-grotesk/tree/03507d024a01282884232081fc6011c09ff4e849) | `OFL.txt`, `fonts/ttf/static/SpaceGrotesk-Bold.ttf`; OFL 1.1, Copyright 2020 Space Grotesk Project Authors |
| [Expo LinearGradient SDK52](https://github.com/expo/expo/blob/sdk-52/packages/expo-linear-gradient/src/LinearGradient.tsx) | Letta implementazione, tuple colors/locations e differenze web/native dei punti. LICENSE Expo MIT/650 Industries. Nessun codice del pacchetto copiato nell'app |
| [Expo Font SDK52](https://github.com/expo/expo/blob/sdk-52/packages/expo-font/src/Font.ts) | Letto `loadAsync`; letti anche loader installati native/web e attesa FontObserver. Caricamento tramite modulo compatibile |
| [LiveBorderCard.tsx](https://github.com/ImCitizen13/quattro4maggi/blob/ffbee07923ee3dbd38e64c28a3da8af638fe7617/src/components/live-border-card/LiveBorderCard.tsx) | Letti sorgente e README: SkiaColorWheel, worklets `scheduleOnRN`, `withRepeat(-1)` e glow. Non importato: stack diverso e loop esclusi dal mandato. Usato solo come riferimento per separare bordo e superficie |
| [Liquid Metal](https://github.com/ImCitizen13/quattro4maggi/tree/ffbee07923ee3dbd38e64c28a3da8af638fe7617/src/components/liquid-metal) | Sorgenti e shader già letti nel passaggio precedente, documentati nel rapporto Match. Mantenuta l'approssimazione autonoma a gradienti soltanto nel Match, con nuova reflection condivisa |

OFL complete e attribuzioni conservate accanto ai font in `frontend/assets/fonts`.
Nessun font convertito/subsettato e nessuna dipendenza da CDN a runtime.
Il README generale quattro4maggi dichiara MIT ma manca LICENSE alla radice;
Liquid Metal dichiara specificamente PolyForm Shield 1.0.0. La discrepanza non è
stata interpretata come permesso di copiare gli shader. Nessun sorgente di quei
componenti o shader è stato vendorizzato.

## Contrasto e verifiche isolate

TypeScript superato e **173/173 test passati** sull'ultima versione sorgente.
Test di lifecycle Match/gesture, Chat, Profilo e layout grande testo conservati.
Nuovi test: mapping dei pesi statici, fallback/face caricata su testo e input,
conservazione dello scaling, errore di un font indipendente dagli altri,
provider non bloccante e risposta tardiva dopo cleanup. I mock dei vecchi test
di animazione sono aggiornati per il componente tipografico condiviso; i test
nuovi esercitano il wrapper reale. Queste prove non sostituiscono il browser.

| Testo / fondo | Background | Surface | Controlli |
|---|---:|---:|---:|
| Principale | 17,94:1 | 16,88:1 | 15,37:1 |
| Secondario | 6,87:1 | 6,47:1 | 5,89:1 |

Testo sul lime: 17,27:1. Bordi #30343B su superficie: 1,50:1, intenzionalmente
decorativi; non certificati come indicatore autonomo di stato. Focus web resta
lime con outline 3 px, label e stati selezionati conservati. Non dichiarata una
conformità WCAG completa dell'app: richiede anche la verifica interattiva reale.

## Collaudo reale e confronti

Confronto dei token nel codice, **non screenshot del rendering**:

| Elemento | Prima | Dopo |
|---|---|---|
| Sfondo | #0B0D10 | #08090B |
| Superficie / controlli | #15191F / #1E242C | #101216 / #191C22 |
| Bordi | #536071 | #30343B |
| Testo / secondario | #F5F7FA / #A7B0BC | #F4F3EF / #9298A3 |
| Accento | #D7FF3F | #D5FF3F |
| Testi e annuncio Match | Font di sistema | Manrope; Space Grotesk solo annuncio |

**Non completati in questo passaggio.** Il precedente controllo automatico ha
rifiutato apertura e ripresa del browser; non sono stati ripetuti tentativi o
usati browser/script alternativi per aggirarlo. Nessun confronto prima/dopo a
pari viewport acquisito. Il vecchio screenshot reale nel rapporto Match è una
baseline precedente, non una prova del nuovo tema.

Non dichiarati osservati: rendering delle quattro face nel browser/iPhone,
coerenza finale nelle pagine autenticate, wrapping con testo ingrandito, assenza
di clipping del nuovo font. Test isolati e byte della build non certificano
questi aspetti. Nessuna decisione o modifica dati creata per una cattura.

Unico collaudo rimanente, quando il browser è nuovamente utilizzabile: stesso
account/stato e viewport 390×844 e desktop, confronto dell'export precedente
`match-polish-20261126` con il nuovo export; Scopri, Chat, Per te, Vault e Profilo,
poi testo al 160% e controllo font caricati/fallback. Match soltanto se già
disponibile nel normale uso, senza forzare READY o cancellare il registro.

## File del tema

- `frontend/config/visual.ts`, `config/typography.ts`.
- `frontend/components/Typography.tsx`, `AnimatedTypography.tsx`, `FontProvider.tsx`.
- `frontend/assets/fonts/*`: quattro TTF, due OFL, attribuzioni.
- `frontend/app/_layout.tsx`: provider e focus dal token.
- Import Text/TextInput sostituiti nelle schermate/componenti esistenti; nessun
  handler applicativo cambiato. `OnboardingMotion`, `ProfileCategories`,
  `SwipeDeck`: stesso testo animato attraverso il wrapper.
- Ritocchi di soli stili: `MobileUI`, `Surface`, `ActionButton`, `PersonalIdentity`,
  `TasteIdentity`, `DiscoveryChat`, `PremiumMatchReveal`, navigazione e colori
  precedentemente duplicati nelle pagine di accesso/Feed/ContentCard.
- `frontend/package.json`, lockfile: solo expo-font compatibile reso diretto.
- Test tipografici/contrasto e adattamento mock pertinenti; documentazione.

## Mappa

| Parte | Stato |
|---|---|
| Token, palette e gradienti statici | Implementati |
| Font locali, licenze e compatibilità | Verificati; rendering reale aperto |
| Contrasto dei token e regressioni isolate | Verificati |
| Build e misura bundle | Risultati registrati nella sezione seguente |
| Confronti reali a pari viewport/testo ingrandito | Non verificati, blocco browser |

Progresso del passaggio: `[███░]` implementazione e verifiche automatiche;
collaudo visivo ancora aperto. Nessuna percentuale complessiva della beta: non
esiste una base misurabile aggiornata per certificarla.

## Build e impatto sul bundle

Baseline preservata: `frontend/build/match-polish-20261126`.
Desktop finale: `frontend/build/obsidian-web-20261126`, API localhost:8000,
marker `obsidian-web-20261126`; servito localmente sulla porta 8081.
Export mobile finale: `frontend/build/obsidian-mobile-final-20261126`, API
relativa `/api`, marker `obsidian-mobile-20261126` (artefatto, non deploy).
Le variabili reali del client sono `EXPO_PUBLIC_API_BASE_URL` e
`EXPO_PUBLIC_GAAS_BUILD`; `.env` escluso dall'export tramite EXPO_NO_DOTENV.

Rilevata durante la verifica una cache Metro che conservava la configurazione
desktop nell'export mobile preliminare: rigenerazione mobile con `--clear`.
Gli export preliminari non sono la build finale da collaudare.

| Misura | Prima | Dopo | Delta |
|---|---:|---:|---:|
| Bundle JS minificato | 3.789.342 B | 3.813.788 B | +24.446 B |
| Stesso JS compresso gzip localmente | 723.887 B | 732.499 B | +8.612 B |
| Font locali aggiunti | 0 B | 302.892 B | +302.892 B |

Gzip è una misura locale, non una garanzia di compressione del server. I font
sono asset separati dal JS; nessuna stima di tempi su telefono o rete reale.
HTML/bundle/font statici della preview sono confrontati con i file dell'export;
questa prova identifica i byte serviti, senza simulare il browser bloccato.
Verifica finale riuscita per HTML SPA, bundle e ciascuno dei quattro TTF via
HTTP loopback: identici ai file finali; pesi presenti anche nell'export mobile.
Marker mobile e API `/api` verificati nel JS rigenerato. Audit con SHA256 e
dimensioni: `GAAS/gaas-obsidian-20261126/bundle-audit.json` fuori dal repository.
