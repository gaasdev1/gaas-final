# Compatibilità beta — protocollo congelato prima del confronto finale

Versione proposta: compatibility-v2; confronto con l'esperimento compatibility-v1
conservato nei reperti. Default operativo legacy durante sviluppo e prove.

Fonti autorevoli: preferenze dichiarate esistenti, intento corrente, riga attuale
swipes per giudizio/interesse, decisioni della ricerca per scarti contestuali,
watchlist e ricevute di consumo. Un titolo canonico contribuisce una sola volta:
giudizio > interesse/scarto della ricerca > interesse storico > salvataggio.
Contraddizione fra duplicati di pari forza risolta conservativamente in negativo.
Salvataggio escluso come prova forte; consumo neutro non inventa polarità.

Corpus evidenze separato da candidati: metadati della categoria, prima dei filtri
di durata/anno/lingua/genere; nessun titolo fuori vincolo diventa proponibile.
Somiglianza tematica sparse per insiemi normalizzati (coseno): generi .7,
keyword specifiche .3; normalizzazione sui soli assi disponibili. Tag ripetuti
o maggior numero di tag non producono bonus automatici. Parole generiche escluse.
Nessun filtro elimina un genere perché frequente nel sottoinsieme corrente.
Lingua/durata/anno non sono porte obbligatorie per la somiglianza tematica.

Indice I=clip(50+50*sum(w_c*v_c),0,100). Assenze: v=0, copertura esplicita;
nessuna rinormalizzazione dei canali mancanti. Richiesta e preferenze in [-1,1].
Ogni canale comportamentale usa al massimo due titoli esterni più pertinenti
per segno, media su due: un solo titolo pesa metà canale. Richiesta attuale
orienta candidati e confronto; explore esclude lo storico salvo prove correnti.
Nessun autosostegno, popolarità e diversità non entrano nell'indice.

Confronto pesi prima della valutazione separata:
A sperimentale (.35,.20,.25,.15,.05);
B (.30,.20,.30,.15,.05);
C (.25,.25,.30,.15,.05), ordine richiesta/dichiarato/giudizi/interessi/salvati.
Sviluppo e controlli tenuti da parte distinti; etichette sono aspettative
manualmente dichiarate (vincoli, contraddizione, autonomia dei gusti), non
prodotte dal punteggio. Nessun caso sintetico misura soddisfazione umana.
Parametri finali congelati dopo sviluppo e prima dei controlli separati.

Sufficienza separata: almeno due titoli canonici forti esterni tematicamente
pertinenti, margine positivo>=2, quota positiva>=.75. Scarti sono contrari
soltanto nella ricerca corrente. Giudizi contano come prove; salvataggi soli no.
Nessun contatore obbligatorio di otto swipe nuovi per chi ha già storico.
Scegliere il massimo indice fra gli idonei e sostenuti; alternative solo valide.
Stabilità: stessa principale, nuova firma di evidenze, due osservazioni
confermate; GET/retry invariati. Lo storico già sufficiente permette subito
una proposta alla creazione della ricerca, senza nuovi swipe obbligatori;
la creazione è un'osservazione confermata, GET non deve aggiungerne un'altra.
Il bootstrap storico deve essere esplicitamente distinto dalla stabilità
incrementale e provato su cambi catalogo/preferenze/intento.

CHOsen conserva indice/versione/contributi salvati; mai ricalcolo retroattivo.
Rivalidazione prima della scena e della scelta. Rollback sul selettore legacy
senza toccare ricevute o scelte. Nessuna migrazione prevista per l'indice JSON.

Pilot proposto (da distinguere da casi sintetici): nuovo account, storico
pertinente, gusti multipli, filtro Commedia37/10, domanda durata, cambio genere,
Serie TV, vincolo impossibile, salvataggi soli, soli scarti. I casi impossibili
non entrano nel denominatore soddisfacibile; classificazione prima del pilot,
tutti gli esiti conservati. Obiettivo >=90% entro300s attivi, nessun READY a tempo.
Il pilot fisico e l'isolamento su un secondo account restano da eseguire.


## Valutazione eseguita prima dell'attivazione

A/B/C passano i medesimi12 controlli dichiarati,6 sviluppo e6 separati:
non emerge un vincitore empirico sulla soddisfazione. B resta la scelta
prespecificata che assegna pari peso massimo a richiesta e giudizi espliciti;
non è stata ottimizzata per i37 Film. Un errore nei metadati di un caso di
sviluppo (keyword condivise involontariamente) è stato corretto; pesi e casi
separati non sono stati modificati per superarlo. Altri21 controlli di
proprietà, inclusi vecchio controesempio37/10 e stabilità, passano.

Nella lettura offline sullo storico reale:37 candidati, tre proposte sostenute,
indice91,2/100 per ciascuna,169 ancore positive e1 contraria;10 Like della ricerca
conservati. Questo non dimostra qualità umana né autorizza una percentuale di
probabilità. Nessuna scrittura nella valutazione offline.

Differenza deliberata da v1: niente porta obbligatoria su lingua, decennio e
durata per un arco tematico; niente eliminazione per prevalenza nel sottoinsieme;
precedenza alle prove forti canoniche e scelta fra tutti gli idonei sostenuti.
Storico/inherited già confermato può soddisfare il gate alla creazione esplicita
con `historical_bootstrap=true`, lasciando `stable_updates=0`. GET da solo non
crea questo esito; nessuna osservazione viene inventata. Una principale diversa
rende obsoleto il risultato e richiede una nuova valutazione confermata.

Default sorgente legacy; attivazione nella sola preview controllata tramite
variabile di processo dopo regressione. Rollback: chiudere il processo beta e
riavviare con MATCH_COMPATIBILITY_POLICY=legacy. Le scelte CHOSEN rimangono congelate.
