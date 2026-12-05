// Desktop retries keep the existing copy, account and idempotency identities.
// Due waits can be released by a normal focus/online sync after timer throttling.
export const ENGINE_RETRY_MAX_MS_V2967=120000;
export function engineRetryDelayV2967(attempt){
  const count=Math.max(1,Math.floor(Number(attempt)||1));
  return Math.min(ENGINE_RETRY_MAX_MS_V2967,2000*2**Math.min(count-1,8));
}

export function createRetryDeadlinesV2967({timers,clock=globalThis,now=Date.now}){
  const waits=new Map();
  function clear(id){
    if(timers.has(id))clock.clearTimeout(timers.get(id));
    timers.delete(id);waits.delete(id);
  }
  return {
    schedule(id,delay,run){
      if(timers.has(id))return false;
      const wait={at:now()+delay};waits.set(id,wait);
      try{
        const timer=clock.setTimeout(()=>{
          if(waits.get(id)!==wait)return;
          clear(id);run();
        },delay);
        timers.set(id,timer);return true;
      }catch(error){waits.delete(id);throw error;}
    },
    expire(id){
      const wait=waits.get(id);
      if(!wait||now()<wait.at)return false;
      clear(id);return true;
    },
    clear,
    clearAll(){for(const id of timers.keys())clear(id);waits.clear();}
  };
}

// The local commit already succeeded. Surface a later storage/journal failure
// through the existing account/upload guarded channel; never invent a receipt.
export function launchSavedCopySyncV2967({copy,canResume,sync,reportFailure}){
  const id=copy.id,uploadId=copy.uploadId||'';
  return Promise.resolve().then(()=>{
    if(!canResume())return;
    return sync(false,id);
  }).catch(error=>{
    if(!canResume())return;
    return reportFailure(id,String(error?.message||error||'Envoi Drive non confirmé.'),uploadId);
  }).catch(()=>{});
}
