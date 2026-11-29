# GAAS — card, dettaglio, Chat e Per te

27 novembre 2026. Repository `gaas-recovered`, ramo `codex/gaas-motion-consolidation-2026-11-26`, base `e1687f6`. Modifiche preesistenti conservate. Nessun commit, push, deploy, nuova ingestion o migrazione condivisa. Nessuna decisione, giudizio, preferenza o conversazione reale aggiunta per preparare screenshot.

## Mappa verificabile

`[██████] 6/6` passaggi con implementazione e almeno una verifica documentata. Questa barra misura lo sprint, non una percentuale di completamento della beta. Restano aperti il collaudo fisico Safari/iPhone, la tastiera del dispositivo e l'isolamento con due account reali; non sono certificati dalle fixture.

| Passaggio | Fatto e come | Verifica | Limite |
|---|---|---|---|
| 1. Geometria/poster | Header fuori dallo scroll della card; larghezza utile fino a 416 px; azioni/Chat in aree riservate. URL immagini scelto per contesto e densità; prefetch solo dei due successivi eleggibili. | App autenticata desktop; fondo della card raggiungibile; dimensioni sorgente osservate nel DOM. | Su display bassi serve scorrere la card; la risoluzione della fonte può essere insufficiente. |
| 2. Dettaglio | Un corpo condiviso per Scopri, Per te, Vault, Match e Chat. Hero con banner reale o poster proporzionato, trama espandibile, offerte per tipo, fonte su richiesta, ricerca trailer veritiera e salvataggio indipendente. | Scheda reale e pannello Vault osservati in r2; fixture 320×568 con titolo effettivo a 48 px e fallback immagine. Chiusura fissa r4 verificata nei test di lifecycle. | Cast, recensioni esterne e correlati omessi: il DTO attuale non fornisce una fonte utilizzabile per questi elementi. |
| 3. Chat | Conservati operation ID e coordinatore; invio da tastiera, composer recuperabile, bolla utente subito opaca, ritorno alle card solo per revisione confermata e contesto ancora valido. | Componente/hook reali con trasporto sintetico: 36,2 / 19 / 14,4 ms alla comparsa locale; risposta informativa, nuova ricerca e timeout osservati. | Nessuna nuova chiamata Gemini o conversazione reale; misure su browser PC, non Safari fisico. |
| 4. Per te | 15 distinti, 10 affini + 5 popolari quando possibile; pool e rotazione deterministica di 6 ore. Categoria esplicita, vincoli e consumo rispettati. Stato Salvato letto dalla stessa query del Vault. | Tutte le 15 pagine percorse nell'app reale r2; 5 motivazioni popolari; fixture DB per scarsità, categorie, proprietari e stabilità. Stato Salvato r4 implementato e controllato da TypeScript; ultimo controllo visivo bloccato. | La rotazione riguarda un pool limitato, non l'intero catalogo; non promette i cinque titoli più popolari in assoluto. |
| 5. Giudizi | Viaggio decorativo dal poster all'icona del consumo, dopo `interaction_saved=true`, con colori/rotazione distinti. Nessun bookmark creato. | Entrambi i viaggi osservati in fixture, timeout senza viaggio, movimento ridotto senza viaggio; test del contratto della risposta. | Nessun nuovo giudizio reale inviato durante lo sprint. |
| 6. Pulizia/build | Invito ordinario “Che cosa ti va stasera?”, domanda specifica nella Chat quando pertinente; motivazioni naturali, dettagli tecnici a richiesta; Da guardare non ripetuto sui poster del Vault. | App autenticata, regressioni, TypeScript e verifica dei byte serviti. | L'avviso autentico dei salvataggi da verificare resta visibile; la coda non è stata azzerata. |

## Prove visive

Le catture dell’app autenticata provengono dall’export **r2**, prima delle ultime due correzioni: chiusura ancorata al viewport e lettura iniziale dei salvataggi in Per te. La struttura dei poster, il corpo della scheda, il mix backend e la pulizia Vault sono gli stessi; queste catture non certificano quelle ultime due correzioni della r4. Le prove della Chat e dei giudizi sono fixture separate.

Il prima/dopo di Scopri confronta la geometria alla medesima dimensione desktop; il titolo è cambiato durante i normali caricamenti. Non è una comparazione della qualità di due poster diversi. La misura della qualità più sotto usa invece lo stesso asset.

| Prima | Dopo |
|---|---|
| ![Scopri prima](../images/cinematic-content-20261127/scopri-before.jpg) | ![Scopri osservato (r2)](../images/cinematic-content-20261127/scopri-final.jpg) |
| ![Dettaglio prima](../images/cinematic-content-20261127/detail-before.jpg) | ![Hero osservato (r2)](../images/cinematic-content-20261127/detail-final-hero.jpg) |

Sequenza reale della scheda: [inizio](../images/cinematic-content-20261127/detail-sequence-0.jpg), [espansione](../images/cinematic-content-20261127/detail-sequence-4.jpg), [aperta](../images/cinematic-content-20261127/detail-sequence-11.jpg), [essenziali](../images/cinematic-content-20261127/detail-final-essentials.jpg). Durata prevista: 360 ms apertura / 320 ms chiusura; coordinate misurate, fallback limitato a 120 ms se manca la misura. La chiusura è ancorata al viewport anche durante l'espansione; una misura tardiva non può riaprire la scheda già in chiusura.

Altre prove: [Per te reale](../images/cinematic-content-20261127/per-te-final.jpg), [Vault reale](../images/cinematic-content-20261127/vault-final.jpg), [corpo condiviso nel Vault](../images/cinematic-content-20261127/vault-detail-final.jpg), [Chat in attesa simulata](../images/cinematic-content-20261127/chat-sending-fixture.jpg), [timeout e nuova bozza](../images/cinematic-content-20261127/chat-timeout-fixture.jpg), [titolo grande nella fixture stretta](../images/cinematic-content-20261127/detail-small-large-text-fixture.jpg).

Giudizi esclusivamente simulati: [Apprezzato durante il viaggio](../images/cinematic-content-20261127/rating-liked-sequence-9.jpg), [Non apprezzato durante il viaggio](../images/cinematic-content-20261127/rating-disliked-sequence-9.jpg). Le sequenze complete di 18 fotogrammi per caso sono nella stessa cartella. Il badge informativo resta associato allo stato confermato, mentre la copia che viaggia è inerte e non crea altre operazioni.

## Per te: criterio semplice, separato dal Match

Il backend usa il ranking personalizzato esistente, senza cambiarne i pesi, e ne seleziona un pool massimo di 30. I popolari sono un pool massimo di 20 titoli eleggibili con popolarità reale positiva, ordinati per popolarità, poi score personalizzato e ID stabile. Nella stessa finestra UTC di 6 ore l'ordine è deterministico; alla finestra successiva cambia la porzione iniziale dei pool. La sequenza è personalizzato → personalizzato → popolare per cinque cicli. Un ID già scelto viene saltato; se un gruppo finisce si usa il successivo candidato eleggibile e la motivazione ne dichiara la provenienza. Con meno di 15 eleggibili se ne mostrano meno.

Vincoli comuni: categoria selezionata, pubblicazione e sicurezza del catalogo, esclusioni obbligatorie e disponibilità obbligatoria delle preferenze, consumo e scarti della ricerca corrente. I salvati non guardati restano candidati validi. Nessuna scrittura di preferenze per costruire il mix. Un interesse è un asse indipendente, non un giudizio dopo la visione: sono letti soltanto interessi della ricerca corrente dell'utente e della categoria pertinente, non quelli di altre persone.

Segnali/pesi effettivi riusati: preferenze dichiarate +4 per genere preferito / −5 per genere da evitare; giudizi correnti con contributo medio +3 apprezzato / −4 non apprezzato; evidenza della ricerca per generi 4, parole chiave 6, durata 1,5, lingua 1,5, anno 1; interesse diretto +1,5. Il contributo di popolarità ordinaria è `min(1, log1p(popolarità)/10)`. La formula completa resta in `adaptive.rank`: non è stata modificata. In assenza di supporto personale la proposta viene chiamata “Da esplorare nel catalogo”, non fortemente personalizzata.

Aggiornamento: al rientro nella sezione, dopo invalidazione conseguente a un giudizio, con “Aggiorna proposte” e ogni 6 ore mentre la query è attiva. Nuove preferenze, giudizi, consumo o metadati sono applicati alla successiva lettura. Non è una sottoscrizione live al catalogo. Il campo `refresh_after` espone il prossimo confine di finestra del backend.

La richiesta iniziale prevedeva coordinamento con Guido; la proposta è in `GAAS-per-te-15-coordinamento-2026-11-27.md`. L'utente ha poi disposto “fai tutto tu” e un algoritmo semplice aggiornato periodicamente: questo autorizza il cambiamento locale qui descritto. Non viene dichiarato un confronto esterno con Guido che non è avvenuto.

### Elenco reale osservato nella build esportata

Campione della finestra corrente al collaudo; può cambiare alla rotazione o a nuove evidenze. Fonte: DOM dell'app autenticata, non record fabbricati o inseriti per la prova.

| # | Titolo | Gruppo | Criterio osservato |
|---|---|---|---|
| 1 | Pokémon - Diancie e il bozzolo della distruzione | Personalizzato | Giudizi correnti sui guardati; ranking affine |
| 2 | Asoka | Personalizzato | Interesse espresso, asse indipendente |
| 3 | Il Gangster, il Poliziotto, il Diavolo | Popolare | Popolarità reale, pool dei primi 20 |
| 4 | The Moment You Fall in Love | Personalizzato | Giudizi correnti sui guardati; ranking affine |
| 5 | Il tempo delle mele | Personalizzato | Interesse espresso, asse indipendente |
| 6 | Burning - L'amore brucia | Popolare | Popolarità reale, pool dei primi 20 |
| 7 | Totò Sapore e la magica storia della pizza | Personalizzato | Giudizi correnti sui guardati; ranking affine |
| 8 | Sekai-ichi Hatsukoi Movie | Personalizzato | Giudizi correnti sui guardati; ranking affine |
| 9 | Mike & Nick & Nick & Alice | Popolare | Popolarità reale, pool dei primi 20 |
| 10 | Il cameraman | Personalizzato | Interesse espresso, asse indipendente |
| 11 | La guerra dei bottoni | Personalizzato | Giudizi correnti sui guardati; ranking affine |
| 12 | Valérie - Diario di una ninfomane | Popolare | Popolarità reale, pool dei primi 20 |
| 13 | Bambole russe | Personalizzato | Interesse espresso, asse indipendente |
| 14 | È arrivata la felicità | Personalizzato | Interesse espresso, asse indipendente |
| 15 | LEGO Star Wars: The Mandalorian | Popolare | Popolarità reale, pool dei primi 20 |

Il campione precedente era differente: ciò riflette il cambio di finestra trascorso durante il lavoro. Entrambi avevano 15 ID distinti e 5 slot popolari; non si è rimescolato a ogni render.

## Immagini: dati reali e costo

Configurazione pubblica delle dimensioni verificata il 27 novembre con una singola lettura autorizzata. Le trasformazioni accettano soltanto origine/percorso/dimensioni di quella configurazione; URL di altri provider, firmati o non riconosciuti restano invariati. Miniature, poster principale, artwork e Match usano dimensioni differenti. Il Match continua a preparare un insieme limitato e a congelare il fallback dopo il budget esistente, senza attese indefinite o comparsa tardiva di poster falliti.

Tre richieste CLI anonime dello stesso asset, un campione per variante; nessuna garanzia di tempo universale né misura Safari:

| Variante | Pixel effettivi | Byte | Richiesta completa |
|---|---:|---:|---:|
| 500 | 500×750 | 76.931 | 655,31 ms |
| 780 | 780×1171 | 153.336 | 552,84 ms |
| Originale | 751×1127 | 147.555 | 399,71 ms |

La dimensione originale osservata è inferiore a 780 px: il nome della variante non dimostra nuovo dettaglio o qualità HD. Una richiesta più grande non può recuperare dettaglio assente nella fonte. La variante principale pesa circa 75 KiB in più rispetto alla 500; il primo campione include anche l'apertura della connessione e i tempi non provano che il file maggiore sia più veloce. Non viene precaricato l'intero catalogo. I comandi non attendono le immagini secondarie.

## Correttezza preservata e controlli

- **225 test backend passati**, PostgreSQL locale isolato con guardia su host/porta/database. Nessuna modifica backend successiva a quel run.
- **212 test frontend passati**, ultimo run con elenco esplicito dei file; TypeScript passato. Coperti anche chiusura ripetuta, misura tardiva, origini mancanti, errori risolti come valori, risposta ritardata, scope e movimento ridotto.
- F1–F3, CHOSEN e merge delle ricevute: oltre alle regressioni, hash dei sette sorgenti pertinenti uguali a quelli dello sprint precedente. Ranking, soglie e readiness non modificati.
- Le scritture dei test sono solo nelle fixture. Nel collaudo reale: navigazione e letture; nessuna nuova decisione, preferenza, Chat o bookmark. I caricamenti ordinari del Feed mantengono il tracciamento di consegna già previsto dall'applicazione; non sono stati manipolati dati per costruire le immagini.
- Testi sintetici, trasporto simulato e adattatori di font/movimento restano sotto `frontend/tests`; non fanno parte degli export dell'app.

## File operativi modificati

Frontend: `DiscoverCard.tsx`, `ContentDetails.tsx` (nuovo corpo condiviso), `SwipeDeck.tsx`, `MatchCinema.tsx`, `PremiumMatchReveal.tsx`, `useMatchPoster.ts`, `MobileUI.tsx`, `VaultCollection.tsx`, `DiscoveryChat.tsx`, `ForYouPage.tsx`, `DecisionActions.tsx`, `CinematicMotion.tsx`, `app/tabs/feed.tsx`, `app/tabs/search.tsx`, `types/content.ts`, `services/poster-source.ts`, `detail-motion.ts`, `confirmed-rating.ts`, `for-you-reasons.ts`, `cinematic-motion.ts`, `config/catalog-images.ts`.

Backend: `app/discovery/curation.py` e le sole opzioni della route `/discovery/for-you` in `app/api/routes/discovery.py`. Nuovi test del mix in `test_curation_mix.py`; aggiornato `backend/tests/test_core_experience.py`; il precedente test che richiedeva esattamente cinque elementi ora richiede quindici, mantenendo stabilità e controllo delle esclusioni.

I file contenevano in parte lavoro precedente: questo elenco non attribuisce allo sprint l'intero diff Git. Nessun cambio di ramo, reset dello storage, cancellazione della coda, modifica di chiavi o schema.

## Fonti, build e limiti finali

[Sorgenti effettivamente letti, licenze e compatibilità](GAAS-cinematic-content-sources-2026-11-27.md). Nessuna libreria nuova e nessun aggiornamento automatico dello stack.

Gli export finali sono `cinematic-content-web-r4-20261127` e `cinematic-content-phone-r4-20261127`; gli export intermedi non costituiscono la verifica della versione finale. HTML e JavaScript serviti coincidono byte per byte con gli export r4; HTTP 200, marker di build e target API verificati (desktop localhost:8000; telefono /api). Dati e hash in `GAAS-cinematic-content-validation-2026-11-27.json`. Bundle: 3.858.831 byte contro 3.842.352 precedenti; gzip 742.338 contro 738.141 byte, incremento **4.197 byte compressi**. Nessuna dipendenza aggiunta. Backend reale: health DB con ok=true, creazione automatica tabelle disabilitata e verifica TLS/hostname preservata.

La CLI segnala disallineamenti preesistenti di patch per React Native e vector-icons; non sono stati aggiornati automaticamente.

Non dichiarati verificati: ultimo controllo visivo della r4, Safari/tastiera su iPhone fisico, isolamento fra due account reali, nuova conversazione Gemini reale e un nuovo Match reale generato da swipe. Non sono stati creati giudizi o nuovi Match per ottenere screenshot. I livelli del dettaglio privi di dati restano omessi anziché inventati.

Ultimo controllo browser: la ricarica della r4 è stata respinta dal controllo automatico per limite d'uso degli strumenti. Non è stata eseguita. Nessun tentativo tramite browser alternativi, CDP o altri aggiramenti. Restano implementati e verificati nei test, ma non osservati nell'app finale, il nuovo riconoscimento iniziale di “Salvato” in Per te e la chiusura ancorata durante l'espansione.

**Un solo prossimo controllo minimo, senza scritture:** ricaricare GAAS, verificare in Per te un titolo già nel Vault (deve mostrare lo stato Salvato), poi aprire e chiudere subito un dettaglio in Scopri. Accettazione: nessuna seconda scrittura di salvataggio necessaria, chiusura raggiungibile anche durante l'espansione, nessuna riapertura o overlay residuo. Non premere Salva, Mi interessa o i giudizi. Il collaudo fisico iPhone resta distinto e potrà essere svolto quando il dispositivo sarà disponibile.
