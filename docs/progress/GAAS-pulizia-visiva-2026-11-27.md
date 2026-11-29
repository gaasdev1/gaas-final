# GAAS — pulizia visiva mirata

Implementazione completata; verifica finale nella build autenticata **bloccata
dal limite d'uso del controllo automatico browser**. Confronti e interazioni nelle
fixture acquisiti prima del blocco. Non attribuire a questi confronti una prova
su iPhone fisico o di persistenza reale.

Base conservata: ramo `codex/gaas-motion-consolidation-2026-11-26`, con tutte le
modifiche locali precedenti. Nessun reset, cambio ramo, commit, push o deploy.
Nessuna nuova dipendenza, modifica backend, migrazione o decisione reale.

## Prima → sostituzione → informazione conservata

| Testo precedente | Sostituzione visiva | Dove resta l'informazione |
|---|---|---|
| Vault: “Apprezzato” | Badge pollice su sul poster | Nome accessibile, tooltip al focus/hover e giudizio esplicito nel dettaglio |
| Vault: “Non apprezzato” | Badge pollice giù | Stessi accessi; pulsanti di modifica originali conservati |
| “Guardato · senza giudizio” | Occhio con piccolo tratto neutro, contorno tratteggiato | Nome “Guardato senza giudizio”, tooltip e dettaglio |
| “Raggiunto” sotto ogni traguardo | Icona attiva e check; lucchetto per traguardi ancora chiusi | Stato nel nome accessibile; tocco sul traguardo apre direttamente criterio e conteggio reale |
| “Prende forma con la tua attività” | Rimosso il sottotitolo generico ripetuto | Criterio e valore/obiettivo nel pannello del traguardo; riepilogo attività conservato |
| “Popolare nel catalogo” come intestazione Per te | Nessuna intestazione sovrapposta permanente | Etichetta di selezione effettivamente fornita dal backend inclusa nelle ragioni consultabili; nessuna popolarità inferita dal client |
| “4 / 5” | Cinque indicatori, attuale allungato | Annuncio accessibile “Proposta 4 di 5”; la forma distingue la posizione senza affidarsi solo al colore |
| “La tua selezione” isolato nel Match | Rimosso | Contesto del risultato e conferma effettiva della scelta conservati |
| “Un'altra possibilità”, “Alternativa 1/2” | Un'unica intestazione “Alternative” e righe compatte | Poster, titolo, anno/tipo/durata, motivo breve e spiegazione completa |
| “Scelgo questo titolo” ripetuto su ogni alternativa | “Scegli”, associato al titolo nel nome accessibile | Azione principale invariata sulla prima proposta; salvataggio indipendente per ogni alternativa |
| “Riferimento facoltativo” | Miniatura, titolo, “Su questo titolo” e rimozione accessibile | Focus e fence di cancellazione già esistenti conservati; nessuna nuova ricerca implicita |
| “Cinema, a modo tuo” nell'header Chat | Rimosso | Nome GAAS e navigazione di ritorno conservati |
| “Ricerca aggiornata con i criteri confermati” | “Ricerca aggiornata”, circa tre secondi | Conferma solo dopo l'esito strutturato già verificato; errori/esiti incerti esclusi dal timer |

Il badge dei giudizi è informativo: il suo tocco ferma la propagazione e non
invoca né rating né apertura automatica della scelta. Il poster/titolo conserva
l'apertura del dettaglio. Il cuore dell'interesse in Scopri non è stato cambiato.

Le alternative hanno tre callback distinte: dettaglio, salvataggio e scelta.
Toccare il poster apre il dettaglio; scegliere richiede il comando esplicito.
Il comando per la motivazione compare una sola volta nel blocco.

## Mappa di avanzamento e limiti

| Area | Stato ed evidenza | Cosa resta |
|---|---|---|
| Vault | Badge implementati; tre stati verificati nei test; stato neutro e tooltip al focus osservati nel browser; tocco badge non apre il dettaglio | Tre stati da controllare nella build autenticata finale |
| Profilo | Traguardi compatti, conteggi conservati e criterio diretto osservati nella fixture | Ultima eliminazione del titolo ripetuto nel pannello verificata nel codice/TypeScript, senza nuova cattura browser |
| Conflitti | Avviso compatto già condizionato a `declared_conflicts.length>0`, con “Risolvi”; logica lasciata intatta | Controllo finale con un conflitto reale, senza modificarlo |
| Per te | Indicatori e annuncio sequenza osservati; test confermano motivi conservati | Ultimo miglioramento di contrasto degli indicatori non ricatturato; verifica autenticata aperta |
| Match | Alternative osservate nella stessa composizione con dati invariati; test dei callback indipendenti | Risultato reale, senza fabbricare un nuovo READY |
| Chat | Header alleggerito osservato; riferimento compatto verificato nel rendering | Riferimento attivo e bozza da ricontrollare nell'app autenticata |
| Conferme | Timer effettivo testato: solo successi, cleanup e protezione da cancellazione di un errore più recente; conferma fuori dal flusso sul poster | Una conferma autentica da osservare in un collaudo autorizzato successivo |
| Scopri | Layout esistente mantiene ScrollView per card/header e spazio separato per azioni/Chat/navigazione; notifica assoluta non aggiunge altezza | Verifica finale a schermo basso e testo grande, bloccata dal browser; nessun nuovo screenshot dopo dichiarato |

Avanzamento **di questa verifica**: **[███░░] 3/5** — implementazione, regressione
e build chiuse; collaudo visivo finale parziale, iPhone fisico aperto. Non è
una percentuale globale di completamento della beta.

## Scopri: spazi e notifiche

La card continua a scorrere nel proprio contenitore; azioni e accesso Chat sono
fuori dallo ScrollView e la navigazione occupa il proprio spazio. Su altezze
ridotte resta possibile scorrere invece di sovrapporre i controlli o comprimere
ulteriormente titolo e metadati. Non è stato introdotto padding aggiuntivo per
mascherare un difetto non riprodotto.

La conferma temporanea sta nella zona artwork, in posizione assoluta e con
`pointerEvents="none"`: non sposta l'impaginazione durante uno swipe e non copre
titolo, metadati o pulsanti. Senza card, può apparire nel contesto vuoto dove
non sono possibili swipe. Errori ed esiti incerti mantengono il messaggio
persistente esistente. Il timer verifica anche che il testo non sia stato
sostituito da un errore più recente prima di cancellarlo.

L'icona di attenzione era già correttamente condizionata a errore, esiti incerti,
rifiuti o coda satura e apre il recupero esistente. Nessuna coda, ricevuta o
preferenza è stata cancellata per eliminare l'avviso.

## Verifiche

- **195/195 test frontend**; TypeScript e `git diff --check` superati.
- Sei test mirati nuovi: badge/assenza di mutazioni, criteri accessibili,
  sequenza/ragioni effettive, callback delle alternative, classificazione dei
  successi e timer reale con errore sopraggiunto protetto.
- Regressioni di motion, recupero Chat, conferme, Vault, profilo e Match incluse.
  Il reveal Match resta a **3000 ms**, con logica e presentazione una volta invariati.
- Fixture nel contenitore applicativo di collaudo a **390×844**, con prima/dopo
  sugli stessi dati; dettaglio traguardo e tooltip attivati senza API reali.
- Il confronto desktop/testo grande finale e l'app autenticata non sono stati
  dichiarati osservati: il blocco del browser è intervenuto prima di completarli.
- Nessun nuovo benchmark di prestazioni reali: nessuna affermazione di aumento
  degli FPS. Non sono introdotti loop animati, richieste o caricamenti aggiuntivi.

[Confronti prima/dopo](../../../gaas-visual-cleanup-20261127/confronti.html).
Gli screenshot sono del checkpoint visivo osservato, precedente agli ultimi
ritocchi di contrasto/timer e alla rimozione di un titolo ripetuto nel pannello
del criterio. Questi ultimi hanno superato test e build, ma non un nuovo collaudo
visivo. Nessun dato personale o credenziale nei confronti.

## File coinvolti

- `components/RatingBadge.tsx`, `components/MobileUI.tsx`.
- `components/ProfileAchievement.tsx`, `components/ProfileActivity.tsx`.
- `components/ForYouPage.tsx`, `services/for-you-reasons.ts`, `app/tabs/search.tsx`.
- `components/MatchAlternative.tsx`, `components/MatchSelection.tsx`.
- `components/DiscoveryChat.tsx`.
- `components/FeedConfirmation.tsx`, `app/tabs/feed.tsx`, `services/discovery.ts`
  (quest'ultimo solo il testo della conferma restituita al client).
- Test: nuovo `visual-cleanup.test.cjs`; aggiornati gli assert delle etichette e
  la risoluzione del helper nei test `visual-layout`/`targeted-motion`.

Nessuna modifica a handler HTTP di salvataggio, versioni, consenso, invalidazioni,
query o backend. I file backend del manifesto precedente restano invariati.

## Build servita

| Variante | JS non compresso | SHA-256 |
|---|---:|---|
| `visual-cleanup-web-20261127-final` | 3.840.330 byte | `f77f0ac64f2979de7211697c553041957f91fb8761d55f9f7a56cff1db008b4e` |
| `visual-cleanup-phone-20261127-final` | 3.840.315 byte | `24cd0f52db60fab65ff52032540a06d35a849825b76751c5dd60ca7a3df60608` |

File serviti confrontati byte per byte con gli export; HTTP 200 e marker finali
verificati. Questa è verifica degli asset, non prova del comportamento UI.
PC: `http://localhost:8081`. Telefono nella stessa Wi-Fi:
`https://192.168.1.223:8443`, certificato locale temporaneo con hostname verificato.
Nessuna modifica alla fiducia del sistema o al TLS del database.

Il primo export nella cartella precedente ha incontrato un blocco filesystem
OneDrive. Gli export finali sono in cartelle nuove `build/visual-cleanup-*`, senza
forzare eliminazioni. Manifesti e log: `GAAS/gaas-visual-cleanup-20261127`.

## Unica verifica manuale ancora necessaria

Aprire la build aggiornata su telefono e percorrere **Vault → Profilo → Per te →
Scopri/Chat**, senza inviare messaggi o premere salvataggi/scelte: verificare
badge e dettaglio, criterio di un traguardo, spiegazione della proposta e
riferimento Chat; in Scopri aumentare il testo e scorrere fino ai metadati,
controllando che azioni e navigazione non coprano il contenuto. Il Match reale
si controlla quando è naturalmente disponibile; non creare decisioni per forzarlo.

Il controllo automatico ha rifiutato l'apertura di `http://localhost:8081` per
limite d'uso degli strumenti browser. Nessun browser alternativo, screenshot
indiretto o accesso applicativo via token è stato usato per aggirare il rifiuto.
