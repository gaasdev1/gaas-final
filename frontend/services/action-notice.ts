// Exact confirmed outcomes only: uncertain errors must remain visible.
const confirmed = new Set([
 'Salvato nel Vault.', 'Salvato nel Vault', 'Giudizio aggiornato.',
 'Segnato come guardato. Puoi aggiungere un giudizio.',
 'Segnato come già visto. Nessun giudizio e nessun salvataggio automatico.',
 'Giudizio confermato; il titolo risulta già visto.',
 'Apprezzato · Giudizio confermato', 'Non apprezzato · Giudizio confermato',
 'Titolo rimosso dai salvati.', 'Titolo tolto da Guardati.', 'Titolo e giudizio rimossi.', 'Match tolto dalla raccolta.',
]);
export const isConfirmedActionNotice=(message:string)=>confirmed.has(message);
