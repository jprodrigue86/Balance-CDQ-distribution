/** The runtime bridge may return a rejected Error or an unsuccessful RPC receipt. */
export function rejectedPreparedPdf(error){
  const code=error?.code;
  if(code)return code==='INVALID_PREPARED_PDF';
  const message=typeof error==='string'?error:error?.message||error?.error;
  return typeof message==='string' && /^(?:Error:\s*)?INVALID_PREPARED_PDF(?:\s*:.*)?$/s.test(message.trim());
}
export async function saveReportSnapshot(rpc,payload){
  let result;
  try { result=await rpc('save',payload); }
  catch(error){
    if(!payload.preparedPdfV2759 || !rejectedPreparedPdf(error))throw error;
    const {preparedPdfV2759,...snapshot}=payload;
    return rpc('save',snapshot);
  }
  if(result?.ok===false && payload.preparedPdfV2759 && rejectedPreparedPdf(result)){
    const {preparedPdfV2759,...snapshot}=payload;
    return rpc('save',snapshot);
  }
  return result;
}
