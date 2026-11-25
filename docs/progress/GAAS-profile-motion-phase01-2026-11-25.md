# GAAS Phase 01 Profilo e motion design

Le quattro interazioni sono implementate nel Profilo esistente. Nessuna nuova
dipendenza, modifica backend, Auth, navigazione o ranking in questa fase.
Ramo `codex/supabase-backend`, base `88efe32`; modifiche preesistenti preservate.
Nessun AGENTS.md applicabile trovato. Nessun commit, push o deploy.

## Mappa della fase

**`████` 4/4 interazioni implementate.** Non è una percentuale di completamento
della beta. I criteri esterni già aperti (iPhone fisico, secondo account reale,
prestazioni complessive e distribuzione) non vengono certificati da questa fase.

| Interazione | Implementazione | Verifica |
|---|---|---|
| Header Wabi | Un solo avatar segue lo scroll con posizione e scala continue; altezza riservata, nome compatto, informazioni secondarie sfumate | Profilo autenticato: 216 → 176 → 136 → 80 px ai diversi offset; avatar 104 → 46,8 px; ritorno al valore iniziale |
| Universo personale | Bolle con gradienti, ingresso a molla e intervalli di 70 ms; pressione morbida, due cicli di fluttuazione da 2 dp, poi riposo | Nove gusti reali, sei inizialmente visibili; dettagli spiegano le fonti; alias e conflitti conservati dagli editor |
| Capsule categorie | Scala di pressione 0,95; ritorno a molla damping 18/stiffness 220; colori e spunta in 210 ms | Selezione/deselezione, annullamento e guardia contro selezione vuota osservati realmente; payload e versionamento testati con trasporto simulato |
| Traguardi | Icona, onda circolare di 550 ms, scala fino a 1,13 e testo sfalsato; cronologia per account serializzata | Nessuna celebrazione aprendo il Profilo reale; nuovo sblocco, mancata ripetizione e movimento ridotto verificati su fixture isolata |

Le dimensioni delle bolle distinguono una preferenza dichiarata da una sostenuta
anche dai giudizi positivi correnti. Non rappresentano nuovi punteggi di
raccomandazione né una classifica. Il dettaglio rende esplicite le fonti reali.
In assenza di dati compare uno stato vuoto; non vengono creati generi o attività.
Etichette lunghe e testo ingrandito usano capsule con altezza sufficiente alle
righe, anziché comprimere o tagliare il testo dentro un cerchio.

Film e Serie TV sono le sole categorie abilitate dal contratto attuale. Anime,
Manga, Libri e Videogiochi sono indicati come **In arrivo**, disabilitati; nessun
editor fittizio o nuova tassonomia. La selezione non apre un pannello obbligatorio.
Gusti e piattaforme restano negli editor funzionanti, condivisi dal modello
esistente; non è stata inventata una loro separazione per categoria.

## Dati e persistenza

Il nuovo editor categorie usa `/discovery/preferences` con il controllo
`X-Preferences-Version`, conservando copie di tutti i generi, esclusioni e
piattaforme del draft iniziale. Risposte prive di conferma non sono successi;
conflitti di versione ed esiti incerti non provocano reinvii automatici.

Nell'editor reale è stato eseguito un salvataggio **senza modificare i valori**:
HTTP 200, messaggio di conferma e categorie selezionate dopo ricarica. I nuovi
salvataggi che cambiano categoria sono verificati con trasporto simulato, senza
alterare le preferenze dell'account per dimostrarli.

Hash prima/dopo invariati per i dati controllati: preferenze, intento e
conversazione, avatar, Vault, sessioni/scelte e ricevute. Nessuna nuova decisione,
modifica avatar, chiamata AI, ingestion o migrazione. Le sole memorie locali dei
traguardi mantengono il meccanismo esistente per ricordare ciò che è già noto.
Un evento ricevuto con movimento ridotto viene consumato senza una celebrazione
ritardata quando si riattiva il movimento.

## Collaudo

- **113 test frontend superati**, inclusi 19 test specifici per geometria,
  dati, spaziatura, salvataggio, concorrenza delle celebrazioni e rendering.
- **TypeScript superato**. Nessuno script lint previsto dal manifest attuale.
- Export desktop e telefono prodotti; la preview deve servire gli export finali,
  confrontati con i byte dell'index e il bundle osservato nel browser.
- Profilo autenticato osservato a **320×568, 390×844 e 1280×800**: nessuno scroll
  orizzontale, corpo desktop limitato a 620 px, ultima azione sopra la navigazione.
  Editor gusti (27 opzioni), avatar e navigazione apribili; nessun errore JS osservato.
- Header scrollato in entrambe le direzioni; bolle aperte, elenco espanso e
  richiuso; selezione locale annullata senza cambiare dati.
- Movimento ridotto, dati lunghi e un nuovo traguardo provocati **soltanto nella
  fixture isolata**, che vieta le API applicative. Testo ingrandito verificato
  nei test di layout/rendering fino a scala 2; Safari fisico e VoiceOver restano
  da provare. Non viene riproposta all'utente una prova iPhone già indisponibile.

Campionamento RAF della fixture finale, circa 1,8 s per esecuzione: tre campioni
da 107–108 intervalli, mediane 16,6–16,7 ms, p95 16,8–16,9 ms, massimi 17,1–33,3 ms.
Sono misure web isolate, non una certificazione di 60 FPS sul dispositivo nativo.
Il target rimane 60 FPS; sono presenti alcuni intervalli superiori a un frame.
Layout deterministico, massimo sei bolle iniziali, animazioni finite e cleanup
evitano una simulazione di collisioni o un ciclo JavaScript permanente.

Export finali: `frontend/build/profile-phase01-final-20261125` e
`frontend/build/profile-phase01-final-phone-20261125`. Bundle desktop osservato
nel browser `entry-4d91942e1e5eab93cb9900826f976eb2.js`; screenshot mobile e desktop
riacquisiti dopo l'ultimo export. Il test finale di un premio ricevuto con
movimento ridotto mostra onda invisibile e icona da 44 px anche dopo la
riattivazione del movimento: nessuna celebrazione retroattiva.

Alla ripresa le preview locali erano spente: riavviate sugli stessi export,
con index confrontati byte per byte e proxy health DB `ok=true`. Indirizzo Wi-Fi
attuale della preview telefono: `https://192.168.1.27:8443` (certificato locale
temporaneo). Desktop: `http://localhost:8081/tabs/profile`. Gli hash dei dati
applicativi controllati restano identici alla baseline della fase.

## File e riferimenti

Componenti: `ProfilePage.tsx`, `PersonalIdentity.tsx`, `TasteIdentity.tsx`,
`ProfileCategories.tsx`, `ProfileAchievement.tsx`, `ProfileActivity.tsx`;
integrazione in `app/tabs/profile.tsx` e `DiscoveryPreferences.tsx`.
Servizi: `profile-motion.ts`, `profile-universe.ts`, `profile-categories.ts`,
`profile-achievements.ts`. Test corrispondenti e adattamenti delle sole fixture
Profilo in `motion-harness.tsx` e `motion-fixtures/{data,query}.ts`.

Riutilizzati Reanimated, Expo LinearGradient, SVG dell'avatar, Lucide e il
supporto condiviso al movimento ridotto. Nessun pacchetto o lockfile modificato.

Applicate le specifiche contenute nel prompt, con consultazione delle pagine
pubbliche [Wabi](https://60fps.design/shots/wabi-app-detail-top-sheet-swipe-down-morph-interaction),
[Apple Music](https://60fps.design/shots/apple-music-replay-2025-artist-bubble-animation),
[Moods Faster](https://60fps.design/shots/moods-faster-pills-morph-expand-interaction)
e [Duolingo](https://60fps.design/shots/duolingo-16-day-streak-animation).
Nessun MCP 60fps, licenza o servizio a pagamento. Adattamento GAAS, non replica
fotogramma per fotogramma: niente storia Replay, pannelli di emozioni, mascotte,
streak o particelle pesanti. La fluttuazione si ferma dopo due cicli.

Screenshot del Profilo autenticato con nome mascherato, geometrie e log locali:
cartella sorella `gaas-profile-motion-20261125`. Il banco di prova sintetico è
separato dagli export applicativi. Restano aperti collaudo iPhone fisico e
valutazione della fluidità su dispositivi reali; nessuna dichiarazione di beta pronta.
