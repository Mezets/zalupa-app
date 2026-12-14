// Shared library rendering: bounded first paint, lazy continuation and image decoding.
(function () {
  const active = new Map(), pending = new Map();
  const io = typeof IntersectionObserver === "function" ? new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) pending.get(e.target)?.();
  }, {rootMargin: "200px"}) : null;
  function cancel(box) {
    const job=active.get(box);
    if (!job) return;
    if (job.more) {io?.unobserve(job.more);pending.delete(job.more);}
    if (job.frame != null) cancelAnimationFrame(job.frame);
    job.more?.remove();active.delete(box);
  }
  function clear(box) {
    for (const target of active.keys()) if (target===box || box.contains(target)) cancel(target);
    box.replaceChildren();
  }
  function label() {
    return ({ru:"Показать ещё",en:"Show more",uk:"Показати ще",de:"Mehr anzeigen",es:"Mostrar más"})[window.ZmI18n?.lang||"ru"];
  }
  function fill(box, items, make, {size=48, after, clearFirst=true}={}) {
    if(clearFirst) clear(box); else cancel(box);
    if(!items.length)return;
    const job={index:0,more:null,frame:null};active.set(box,job);
    function append() {
      if(active.get(box)!==job)return;
      const frag=document.createDocumentFragment(), start=performance.now();
      let count=0;
      while(job.index<items.length && count<size && (count<8 || performance.now()-start<7)){
        const index=job.index++;
        frag.appendChild(make(items[index],index));count++;
      }
      box.insertBefore(frag,job.more);
      after?.();
      if(job.index>=items.length){
        if(job.more){io?.unobserve(job.more);pending.delete(job.more);job.more.remove();}
        active.delete(box);return;
      }
      if(!job.more){
        const button=document.createElement("button");button.type="button";button.className="zm-list-more";
        job.more=button;box.appendChild(button);button.onclick=next;
        pending.set(button,next);io?.observe(button);
      }
      job.more.textContent=label()+" · "+(items.length-job.index);
    }
    function next(){
      if(active.get(box)!==job || job.frame!=null)return;
      job.frame=requestAnimationFrame(()=>{job.frame=null;if(!box.isConnected){cancel(box);return;}
        if(!box.getClientRects().length)return;
        // Reobserve on every batch, so a still-visible sentinel triggers again.
        if(job.more)io?.unobserve(job.more);
        append();
        if(job.more && active.get(box)===job)io?.observe(job.more);
      });
    }
    append();
  }
  function image(box,url){
    if(!url)return;
    const img=document.createElement("img");img.alt="";img.loading="lazy";img.decoding="async";img.draggable=false;
    img.className="zm-list-cover";img.onerror=()=>img.remove();img.src=url;box.appendChild(img);return img;
  }
  function debounce(fn,ms=100){
    let timer;const f=(...args)=>{clearTimeout(timer);timer=setTimeout(()=>{timer=null;fn(...args);},ms);};
    f.cancel=()=>{clearTimeout(timer);timer=null;};return f;
  }
  window.ZmListPerf={clear,fill,image,debounce};
})();
