// One existing write, no retry. Decorative success is downstream of this contract.
export async function confirmedRating(write:()=>Promise<{data:any}>){
 const response=await write();
 if(response.data?.interaction_saved!==true)throw new Error('judgment_confirmation_missing');
 return response.data;
}
