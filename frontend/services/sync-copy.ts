export function syncSummary(phases:{uncertain:number;rejected:number}){
 return phases.uncertain?'Ci sono esiti da verificare: alcune scelte potrebbero essere già salvate. I rifiuti confermati sono indicati separatamente.':phases.rejected?'Il server ha rifiutato le scelte indicate. Puoi rivedere le relative card; non sono in attesa di conferma.':'Le scelte restano conservate sul dispositivo finché il server non le conferma.';
}
export function decisionCopy(record:{phase:string;message?:string}){
 if(record.phase!=='rejected')return record.message??'In attesa di invio.';
 return record.message&&!/potrebbe|conferma non|invio interrotto|verifica prima/i.test(record.message)?record.message:'Rifiuto confermato dal server. Rivedi la card per continuare.';
}
