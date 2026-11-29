# Proposta per Guido — Per te 15

La route attuale GET /discovery/for-you chiama backend/app/discovery/curation.py e restituisce al massimo cinque titoli. Il frontend ne mostra cinque. Per ottenere quindici candidati eleggibili non basta una modifica grafica.

Modifica circoscritta proposta, separata dal Match: curation-v2, selezione deterministica di quindici ID distinti in sequenza personalizzato/person./popolare per cinque cicli; graduatoria personalizzata esistente, popolarità reale con spareggio score/ID. Stessi filtri obbligatori, consumo ed esclusioni della ricerca corrente. Fallback esplicito se non c'è evidenza personale o popolarità; nessun allentamento dei vincoli e nessuna scrittura. Categoria selezionata tramite query opzionale validata sulla route esistente. Campi additivi: selection_group e selection_label; elenco items esistente.

La versione attuale usa preferenze dichiarate e giudizi correnti sui guardati; non usa gli interessi della sessione (rank riceve decisions=[]). Occorre concordare l'uso degli interessi pertinenti al contratto prima di cambiarne il significato. Non vanno convertiti in giudizi positivi né in preferenze permanenti.

Test isolati previsti: 15 distinti e sequenza 10+5, sovrapposizione gruppi, meno di 15, assenza storico, filtri e consumo, categoria e spareggi deterministici, invarianti F1–F3 e ranking Match invariato. Nessuna migrazione necessaria.

Stato: proposta pronta per coordinamento; backend non modificato da questo sprint. Responsabile indicato dall'utente: Guido. Canale/nome utente non ancora disponibile. Il frontend e i test indipendenti proseguono.

Aggiornamento: l’utente ha disposto «fai tutto tu» e un mix semplice aggiornato periodicamente. Procedo quindi alla modifica locale: finestre di 6 ore, pool massimo 30 affini / 20 popolari, rotazione deterministica, 10+5 senza duplicati quando i gruppi lo permettono. Nessun coordinamento esterno è stato dichiarato avvenuto.
