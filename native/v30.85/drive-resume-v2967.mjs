// The native idle lease is 180 s. A persisted transient retry must become due
// before that lease expires; each actual attempt still uses its existing IDs.
export const ENGINE_RETRY_MAX_MS_V2967=120000;
export function engineRetryDelayV2967(attempt){
  const count=Math.max(1,Math.floor(Number(attempt)||1));
  return Math.min(ENGINE_RETRY_MAX_MS_V2967,2000*2**Math.min(count-1,8));
}

// WebView timers can be deferred while hidden. The native flush can release a
// due wait by its deadline without needing that timer's callback to execute.
// A cancelled/replaced timer cannot clear or run a newer wait for the same copy.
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

// Called for a new user save, an explicit retry, or a real online event only.
// The Android bridge independently verifies visibility, current authority and
// the existing queue claim. It never releases another WebView's ownership.
export function requestVisibleResumeV2967({native,email,canResume,online=true}){
  if(!online||typeof email!=='string'||!email||!canResume())return false;
  if(typeof native?.resumeVisibleWorkV2967!=='function')return true;
  try{return native.resumeVisibleWorkV2967(email)===true;}catch{return false;}
}

// Saving locally has already committed before this function is called. A
// pre-dispatch journal/storage failure must reach the existing guarded error
// channel instead of being swallowed by the former catch(() => {}).
export function launchSavedCopySyncV2967({copy,canResume,wake,sync,reportFailure}){
  const id=copy.id,email=copy.email,uploadId=copy.uploadId||'';
  return Promise.resolve().then(()=>{
    if(!canResume())return;
    wake(email);
    if(!canResume())return;
    return sync(false,id);
  }).catch(error=>{
    if(!canResume())return;
    return reportFailure(id,String(error?.message||error||'Envoi Drive non confirmé.'),uploadId);
  }).catch(()=>{});
}
