/* Mesure ponctuelle des intervalles d'image dans la fenêtre active. */
(() => {
  'use strict';
  const round = n => Math.round(n * 10) / 10;
  window.cdqFrameProbe = function cdqFrameProbe(limitMs, notify) {
    if (document.hidden || !Number.isFinite(limitMs) || limitMs < 200 || limitMs > 20000) return null;
    const started = performance.now(), gaps = [];
    let stopped = false, previous = null, raf, timer, scrolls = 0, tasks = null, observer;
    const scroll = () => { ++scrolls; };
    const count = entries => {
      for (const e of entries) if (e.startTime >= started) ++tasks;
    };
    try {
      if (PerformanceObserver.supportedEntryTypes.includes('longtask')) {
        observer = new PerformanceObserver(list => count(list.getEntries()));
        observer.observe({type:'longtask'});
        tasks = 0;
      }
    } catch { observer = undefined; }
    function frame(time) {
      if (time >= started && previous !== null && time > previous) gaps.push(time - previous);
      if (time >= started) previous = time;
      if (gaps.length >= 6000 || performance.now() >= started + limitMs) finish();
      else raf = requestAnimationFrame(frame);
    }
    const hide = () => { if (document.hidden) finish(true); };
    function finish(interrupted = false) {
      if (stopped) return;
      stopped = true;
      const elapsed = performance.now() - started;
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      document.removeEventListener('scroll',scroll,true);
      document.removeEventListener('visibilitychange',hide);
      if (observer) {
        count(observer.takeRecords());
        observer.disconnect();
      }
      gaps.sort((a,b) => a-b);
      const quantile = q => gaps.length ? round(gaps[Math.ceil(q*gaps.length)-1]) : null;
      notify({durationMs:round(elapsed),intervals:gaps.length,p50Ms:quantile(.5),p95Ms:quantile(.95),
        maxMs:quantile(1),over50:gaps.filter(g=>g>50).length,longTasks:tasks,scrolls,
        interrupted:interrupted === true || document.hidden});
    }
    document.addEventListener('scroll',scroll,{capture:true,passive:true});
    document.addEventListener('visibilitychange',hide);
    raf = requestAnimationFrame(frame);
    timer = setTimeout(finish,limitMs);
    return finish;
  };
})();
