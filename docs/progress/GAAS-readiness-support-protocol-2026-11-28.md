# Protocollo congelato — candidate-support-v1

Definito prima dell'implementazione e dell'apertura della valutazione tenuta da parte. Ranking invariato; nessuna preferenza o soglia numerica ritoccata dopo aver visto la valutazione. La candidata rimane disattivata fino al superamento dei controlli. Coordinamento: area interessata `adaptive`, nuova funzione di supporto, `guided`, percorso decisioni e diagnostica. Tutte le modifiche locali iniziali sono preservate in sito e inventariate con hash in `../gaas-readiness-20261128/before-hashes.json`. Nessun messaggio o modifica remota a nome di Guido; proposta/risultati disponibili localmente per revisione.

## Formula e parametri fissi

Minimi invariati: 8 decisioni distinte, 2 interessi idonei, 2 aggiornamenti stabili. Il requisito globale di 2 dimensioni viene sostituito, nella sola candidata, dal supporto di **tutte** le prime `min(3, candidati validi)` proposte. Nessun riordino o salto di candidati per far superare il gate.

Un'unità di evidenza è un titolo distinto, non una caratteristica. Si deduplicano ID e titolo normalizzato + anno + tipo. Il candidato stesso non può fornire supporto. Giudizio dopo visione, interesse e scarto restano distinti; si considerano solo gli interessi/scarti idonei della sessione corrente, compresi quelli ereditati secondo le regole già esistenti.

Precisazione prima della valutazione: anche il minimo di 8 usa titoli idonei distinti, non copie di provider o ID ormai fuori dai vincoli. Gli ID registrati sono riportati separatamente come diagnostica. La lista iniziale fissa di keyword generiche comprende film/movie/cinema/story/journey/friendship/love/character/life/drama/comedy/adventure/dark/light, oltre ad alias di generi e mood. Non viene appresa o modificata sui casi tenuti da parte.

Per candidato `c` e titolo valutato `e`, un arco di affinità affidabile richiede:

1. Metadati disponibili su almeno 3 assi fra genere, keyword, lingua, durata, decennio, per entrambi.
2. **Tema**: coseno binario dei generi informativi ≥ 0,5, oppure almeno 2 keyword specifiche comuni e coseno binario delle keyword specifiche ≥ 0,25. I generi informativi compaiono al massimo nell'80% del catalogo idoneo; le keyword specifiche al massimo nel 20%. Keyword equivalenti a generi o mood non diventano un secondo canale di prova; il tema resta un solo blocco, qualunque sia il numero di tag.
3. **Contesto compatibile**: almeno 2 assi congiuntamente noti fra lingua, fascia di durata di 30 minuti e decennio, con corrispondenza su almeno metà degli assi noti. Questi controlli non sono contati come titoli/evidenze indipendenti.

`P(c)` e `N(c)` sono i numeri di titoli esterni distinti, rispettivamente interessati e scartati, collegati a `c`. Il candidato è sostenuto se:

`P(c) ≥ 2 AND P(c)-N(c) ≥ 2 AND P(c)/(P(c)+N(c)) ≥ 0,75`.

Il rapporto è dominanza delle evidenze nel vicinato, **non probabilità di gradimento**. Tre evidenze positive e una contraria sono ammesse; due positive e una contraria non bastano. Un intero catalogo con il medesimo genere non produce supporto discriminante da quel solo genere. Popolarità, mood, preferenze dichiarate e Like diretto restano nei contributi del ranking, ma non sostituiscono gli archi esterni.

READY richiede inoltre candidati idonei, i minimi numerici, punteggio del leader positivo e stabilità reale della stessa prima proposta con sovrapposizione delle prime tre come nella policy precedente. Una firma nuova non eredita automaticamente stabilità della policy vecchia. GET, ricalcoli da cambio intento, ricevute ripetute e retry non costituiscono un nuovo aggiornamento di evidenza.

## Domande

Fra le prime 30 proposte si cerca un asse non già risolto con dati noti per almeno l'80% dei candidati e una separazione non banale (almeno il 20% da ciascun lato). Si preferisce la separazione con maggiore impurità binaria; pareggi risolti deterministicamente. Assi: durata, genere, lingua, periodo. Non si chiede una maggioranza di genere e non si chiede una caratteristica costante. La domanda per ricerca generale non usa «questo titolo».

Se mancano interessi, si dichiara tale requisito. Se sono insufficienti i metadati o non esiste una domanda discriminante, si restituisce una spiegazione strutturata, senza inventare una risposta, aggiungere dimensioni o rilassare vincoli. Una domanda da sola non incrementa evidenze/stabilità.

## Separazione sviluppo / valutazione

Sviluppo: famiglie singole a metadati completi, generi separati e seed dedicato. Valutazione: seed distinto, famiglie miste e sovrapposte (crime/thriller, romance/comedy, avventura/fantasy, storico/drama), lingue/periodi diversi, rumore e dati mancanti. Le etichette sono sintetiche e restano nei test; mai interpretate come giudizi di persone reali. I titoli non valutati non sono negativi. Le metriche held-out escludono i titoli usati come evidenza; il risultato effettivo è riportato separatamente.

Controlli obbligatori: soli scarti, due interessi deboli, contraddizioni locali, popolarità sola, tag generici numerosi, metadati insufficienti, vincoli espliciti non selettivi, duplicati di ID e titolo. Positivi: gusto concentrato, due famiglie equilibrate sufficientemente sostenute, più famiglie e gusti vari con assi comuni. Casi limitanti: zero/pochi candidati, cambio intento, ereditarietà, catalogo mutato e sostituzione di giudizio. Retry/letture tardive e proprietà delle ricevute sono verificati anche nel DB isolato.

## Adozione o rifiuto

- Zero READY nei controlli negativi obbligatori e zero violazioni dei vincoli verificati.
- I casi positivi con almeno due titoli esterni di supporto per ogni proposta non devono fallire per assenza di maggioranza globale.
- Nessun cambiamento del ranking nel confronto; pertinenza e copertura riportate dove misurabili, inclusi i casi ancora bloccati.
- Test di sensibilità offline: rimozione di ogni singola evidenza, variazione dei contributi ±5%, metadati mancanti. La rimozione può far mancare il supporto minimo: va riportata, non nascosta modificando la soglia.
- Benchmark ripetibile a 200/2.000/10.000 contenuti; CPU della nuova policy misurata separatamente dal DB. Niente leave-one-out nel runtime.
- Confronto transazionale, ricevute, vincoli, firme e CHOSEN superato nel database usa e getta prima dell'integrazione.

Se un controllo obbligatorio fallisce, la candidata non viene attivata. Si consegnano le ottimizzazioni equivalenti indipendenti. Non si ritoccano questi parametri per aggiustare un singolo titolo.

Configurazione prevista: `MATCH_READINESS_POLICY=dimensions-v2|candidate-support-v1`. Rollback alla policy corretta precedente tramite `dimensions-v2`, riavvio e rivalidazione in sola lettura; nessuna migrazione, modifica di ricevute o riapertura automatica di celebrazioni. La selezione del default sarà esplicitata solo dopo la valutazione.
