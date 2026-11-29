# Protocollo prima della valutazione — candidate-support-v2

Variante richiesta: conservare ranking, formula degli archi, P>=2, P-N>=2,
P/(P+N)>=0,75, minimi 8 decisioni/2 interessi idonei e stabilità 2.
Il primo classificato originario deve superare **tutti** questi controlli.
Non cercare un vincitore più in basso se il primo è insufficiente.

La seconda e terza posizione originarie vengono mostrate soltanto se hanno
supporto sufficiente. Non riempire i posti rimasti e non ricalcolare i punteggi.
READY può quindi produrre 1–3 titoli. La rivalidazione deve controllare il
leader e ogni titolo esposto, anche prima della scelta. Un cambiamento del
leader rende obsoleto il risultato salvato: GET non seleziona un nuovo vincitore.

Nuova firma, nessuna stabilità ereditata dal cambio policy. GET/retry non la
incrementano. CHOSEN e ledger delle celebrazioni restano conservati.
Rollback: candidate-support-v1 oppure dimensions-v2, senza modifiche dati.
Default v1 fino al completamento del confronto e delle regressioni dedicate.

Confronto: casi held-out v1 già congelati, più controlli specifici leader
insufficiente/alternative forti, leader valido/alternative deboli, 1/2/3
risultati, contraddizioni, metadati mancanti, poche evidenze e gusti diversi.
V1 deve restare identica ai suoi risultati di riferimento; v2 non deve produrre
READY in alcun controllo negativo. Qualunque titolo mostrato deve essere
sostenuto; ranking uguale. I casi reali storici si ricostruiscono soltanto
quando le ricevute consentono un confronto fedele; eventuali limiti si dichiarano.

I miglioramenti sui casi sintetici non misurano precisione su persone. Nessun
ritocco delle soglie per fare passare il campione reale. Domanda utile: deve
separare candidati e avere un effetto verificabile dopo la risposta, non
conferire supporto per il solo fatto di essere stata proposta.

## Esito prima dell'attivazione

26 casi conformi: i 16 precedentemente congelati e 10 con nuovo seed e metadati,
zero READY nei controlli negativi. Ranking identico nei due bracci. Test di gate
su una/due/tre proposte e leader debole con alternative forti passati. 46 prove
backend isolate, compresa scelta con una sola proposta, rifiuto di un'alternativa
non sostenuta, rivalidazione, cambio versione e conservazione CHOSEN.

Ricostruite esattamente 157 evidenze e 97 interessi dalle ricevute e dalle righe
ereditate ancora identificabili; sui tre ID originali delle ricevute si ritrovano
10/3, 13/7, 15/7. Sono rispettivamente 76,9%, 65%, 68,2%: soltanto il primo
supera il 75%. Il confronto offline a stabilità uguale permette una proposta
con v2, nessuna con v1. Non è una promozione runtime: nuova firma e GET restano
a stabilità zero. Il catalogo/preferenze storici completi non sono versionati;
non viene dichiarata una riproduzione identica dell'intero ranking di allora.
Fixture anonima di metadati/ordine originale salvata per la regressione.

Tre risposte di genere soltanto ipotetiche: Fantascienza e Animazione producono
tre candidati sostenuti; Avventura sostiene soltanto il primo (v1 resta bloccata,
v2 ne permette uno). Il chiarimento può cambiare l'esito, ma richiede una risposta
reale, nuova sessione compatibile e stabilità reale: non garantisce READY da solo.

Adottato il default v2 dopo questi controlli. Formula, minimi e ranking invariati.
Limiti aperti: utilità dopo visione, latenza remota equivalente, Safari fisico.
Rollback operativo: MATCH_READINESS_POLICY=candidate-support-v1 e riavvio;
nessuna modifica di schema/ricevute o ripristino dei dati.


## Controesempio reale successivo all'attivazione

La prova successiva della build autenticata non ha completato un nuovo Match:
10 interessi confermati, primo classificato «Aprile», 37 Film italiani
1990–2020 entro110minuti, Commedia richiesta. Leader0/0, seconda3/0,
terza0/0; stabilità2. Anche ipotizzando offline tutti i titoli interessanti,
il leader resta con zero ancore: unico genere Commedia escluso perché presente
nel100% del sottoinsieme; keyword senza archi sufficienti. La domanda reale
sul genere non ha risolto l'esito. Fixture anonima e controllo negativo
`test_real_filtered_comedy_counterexample_stays_blocked_even_with_all_possible_anchors`
congelati. Nessuna alterazione di soglie/ranking per superarlo. V2 elimina il
veto delle alternative deboli, non risolve la scelta del riferimento statistico
dopo filtri forti. Il rapporto finale espone questa limitazione e non dichiara
chiuso il nuovo percorso reale.
