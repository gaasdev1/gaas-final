export function decisionCopy(record:{phase:string;message?:string;http_status?:number;backend_code?:string}){
 if(record.phase!=='rejected')return record.message??'In attesa di invio.';
 if(record.http_status===401||record.http_status===403)return 'L’accesso va verificato. Accedi e rivedi la card.';
 if(record.http_status===429)return 'Troppe richieste. Aspetta un momento e rivedi la card.';
 if(record.backend_code==='catalog_changed'||record.backend_code==='decision_changed')return 'La card è cambiata. Rileggila prima di scegliere.';
 if(record.backend_code==='session_closed'||record.backend_code==='stale_feed')return 'Questa ricerca si è chiusa. Puoi proseguire dalla ricerca corrente.';
 return record.http_status?'Il server ha rifiutato la scelta.':'Esito originale non documentato.';
}
