# GAAS — filtri condivisi, presentazione Match e affinità

Base: ramo `codex/gaas-motion-consolidation-2026-11-26`, HEAD `e1687f6`. Modifiche locali preservate; nessun commit, push, deploy o migrazione condivisa.

## Mappa del lavoro

| Area | Ottenuto | Verifica e limite |
|---|---|---|
| Anni | Slider a due maniglie, campi minimo/massimo, reset; min_year/max_year riutilizzati | Intervallo reale 1990–2020 applicato e recuperato; intervallo invertito respinto senza invio |
| Voto pubblico | Slider 0–10, passo 0,5, nessuna soglia come default distinto da zero | Trascinamento senza chiamate; Applica aggiorna la ricerca |
| Condivisione | Stesso controllo in Filtri, onboarding facoltativo, Profilo e Chat | Filtri/Chat/editor Profilo osservati; nuovo onboarding e salvataggio permanente verificati solo nel DB isolato |
| Backend | Validazione, SQL, candidati, sessione, ricerca Chat e rivalidazione Match | Tre proposte reali READY rispettano anni e voto; storia utilizzabile separata dall'insieme proponibile |
| Permanenza | Preferenze nel JSON esistente; Chat temporanea, proposta permanente subordinata al consenso | Chat reale ha portato il minimo a 7 conservando 1990–2020; preferenze permanenti rimaste vuote |
| Match ripetuti | Una presentazione automatica per sessione/revisione; ritorno al Feed persistito e riapertura esplicita | Continua → ricarica verificato realmente; nessuna nuova decisione o scelta |
| Etichette | ≥80 Affinità eccellente; ≥70 Ottima affinità; ≥60 Buona affinità; sotto 60 Da esplorare | Etichetta e indice 85,8/100 nel dettaglio osservati nella build finale; evidenze limitate: Affinità da capire |

## Fonte, dati mancanti e regole

Il catalogo conserva voto pubblico TMDB normalizzato su 10 e numero di voti. Il nuovo campo nullable richiede fonte e conteggio verificabili: voto mancante non equivale a zero. Con soglia attiva, anche zero, il dato mancante è escluso. Aiuto e dettaglio distinguono voto pubblico da indice GAAS. Ricognizione aggregata: 1012 Film (1011 voti utilizzabili) e 515 Serie TV (514 voti utilizzabili), anni disponibili per tutti. Nessuna ingestion.

Filtri non allentati in assenza di risultati. Override espliciti permettono di rimuovere temporaneamente anche una restrizione permanente. Le risposte Chat conservano gli altri criteri; le richieste permanenti producono una proposta, senza scrittura automatica.

## Perché il Match ricompariva

La readiness può legittimamente passare READY → ACTIVE → READY mentre si consolidano nuove evidenze. Il client cancellava il riferimento alla presentazione precedente e riapriva il risultato. Ora la presentazione è distinta dalla validità corrente; la rinuncia all'apertura viene mantenuta localmente per proprietario, sessione e revisione. Il risultato valido resta riapribile con “Torna al Match”. Una risposta tardiva non deve sottrarre la schermata a Chat o pannelli già aperti.

Nessuna modifica a pesi, ranking o soglie di READY. La soglia proposta di 85 non è stata introdotta: un caso con richiesta, preferenze dichiarate e soli interessi può arrivare al massimo a 82,5. Nei test contributi informativi portano 75 → 78,8 → 82,5, un interesse ridondante resta a 82,5 e un segnale negativo pertinente abbassa l'indice. Non si fabbrica un incremento a ogni swipe. Le etichette sono fasce di presentazione, non precisione scientifica o probabilità di gradimento.

## File coinvolti

- Frontend: `components/CatalogFilterControls.tsx`, `DiscoveryFilters.tsx`, `DiscoveryPreferences.tsx`, `DiscoveryChat.tsx`, `ContentDetails.tsx`, `CompatibilityBadge.tsx`, `MatchSelection.tsx`; `app/onboarding.tsx`, `app/tabs/feed.tsx`; servizi `catalog-filters.ts`, `compatibility-label.ts`, `discovery.ts`, `feed-response.ts`, `match-presentation.ts` e test pertinenti.
- Backend: `discovery/contracts.py`, `catalog_filters.py`, `catalog.py`, `store.py`, `guided.py`, `feed_page.py`, `ranking.py`, `search.py`, `ai.py`; `schemas.py`, route `discovery.py` e `onboarding.py`, test pertinenti. In ranking cambia l'ammissibilità ai filtri, non il calcolo del punteggio.

## Prove e build

- Suite frontend finale: 249/249; TypeScript finale superato; diff check superato (soli avvisi preesistenti LF/CRLF).
- Backend: 51 test nel primo passaggio; dopo l'ultima correzione Chat, 32 controlli mirati superati. Non sommare le suite, che si sovrappongono. DB test esclusivamente isolato.
- Prove reali web: trascinamento, applicazione, errore intervallo, ricarica, Chat temporanea senza chiamata LLM, lettura Match filtrato, dettaglio voto, ritorno al Feed e riapertura. Nessun Like, giudizio, scelta o salvataggio permanente eseguito in questo passaggio.
- Export finali: `frontend/build/catalog-final-web-20261129` e `catalog-final-phone-20261129`. Byte del bundle web servito confrontati con export: corrispondenti, SHA256 `be2f1868f9133f4c1bebaa16807f4088445a710f7ff2776067ffa51c4e19ef13`.
- Preview telefono su `https://192.168.1.32:8443`: HTTP200, certificato locale e hostname verificati dal controllo, bundle identico all'export telefono (SHA256 `dd44ab873441f0a1e2602ddd94d19b3f8ca89168fee67ac21f9952172de676b9`). Il precedente indirizzo .31 non era più assegnato; nessuna modifica firewall o trust del sistema. Disponibilità dal PC non certifica Safari fisico.
- Screenshot dell'app autenticata in `../gaas-filters-20261128/`: `filters-real.jpg`, `chat-controls-real.jpg`, `public-vote-real.jpg`, `match-dismiss-reload-real.jpg`. Le prime immagini precedono la sola rifinitura finale delle etichette; i controlli descritti sono stati ricontrollati nella build finale. Non sono prove Safari fisico.

## Limiti e prossimo intervento

Restano aperti Safari iPhone fisico, nuovo onboarding reale, consenso e salvataggio permanente reale: queste ultime scritture non sono state effettuate per collaudo. Nessuna nuova garanzia prestazionale o di precisione dell'algoritmo dedotta dai test. Le variazioni dell'indirizzo DHCP richiedono il link LAN aggiornato.

Prossimo intervento minimo: collaudare su Safari fisico trascinamento di entrambe le maniglie, Applica, ricarica e riapertura Chat, verificando valori conservati e contenuti compatibili senza nuovi swipe.

Barra beta sui criteri A–F già documentati: `[█░░░░░] 1/6 chiuso (B)`. Nessuna percentuale complessiva dell'app: questo intervento non chiude distribuzione, secondo account o collaudo fisico.
