(() => {
  const C=window.ZmTogetherCore;
  const deck=()=>engine.decks[engine.active];
  const pause=()=>{if(deck()?.el&&!deck().el.paused)engine.toggle();};
  function waitMedia(el){if(el.readyState>=1)return Promise.resolve();return new Promise((resolve,reject)=>{let timer;const clean=()=>{clearTimeout(timer);el.removeEventListener('loadedmetadata',ok);el.removeEventListener('error',bad);};const ok=()=>{clean();resolve();};const bad=()=>{clean();reject(new Error('Аудиофайл не открылся'));};el.addEventListener('loadedmetadata',ok);el.addEventListener('error',bad);timer=setTimeout(bad,8000);});}
  window.ZmTogether.configure({
  openAccount:()=>{showView("checkins");window.ZmSocialProfile?.();},
    tracks:()=>state.tracks.filter(t=>t.path&&!t.fileMissing),
    unlock:()=>{engine.init();engine.ctx.resume().catch(()=>{});},
    pause,
    snapshot(){const t=currentTrack(),d=deck();if(!t)return {track:null,playing:false,position:0,rate:1};if(player.startupPreview)return {track:C.descriptor(t),playing:false,position:0,rate:1};if(!d||d.trackId!==t.id)return null;return {track:C.descriptor(t,d.el.duration),playing:!d.el.paused&&!d.el.ended,position:d.el.currentTime||0,rate:d.el.playbackRate||1};},
    async follow(t,s,target,valid){
      if(!valid())return;
      if(currentTrack()?.id!==t.id||deck()?.trackId!==t.id||player.startupPreview){
        engine.stop();player.source='playlist';player.playlistId='all';player.queue=[t.id];player.baseQueue=[t.id];player.dirty=true;
        await playIndex(0,0,false,true);
      }
      if(!valid())return;const el=deck()?.el;if(!el)throw new Error('Нет аудиодвижка');await waitMedia(el);if(!valid())return;
      if(s.track.duration&&Math.abs(el.duration-s.track.duration)>2)throw new Error('Длительность локального файла отличается');
      el.playbackRate=s.rate;const pos=target();if(Math.abs(el.currentTime-pos)>.65)engine.seek(Math.min(1,pos/el.duration),true);
      if(s.playing&&pos<el.duration-.15){if(el.paused){await engine.ctx.resume();if(valid())await el.play();}}else pause();
      if(!valid())pause();
    },
    restore(){for(const d of engine.decks)d.el.playbackRate=engine.playbackRate||1;const t=currentTrack();if(t){const q=state.tracks.filter(x=>x.path&&!x.fileMissing).map(x=>x.id);const i=q.indexOf(t.id);if(i>=0){player.queue=q;player.baseQueue=q.slice();player.qi=i;player.source="playlist";player.playlistId="all";player.dirty=false;renderCarousel();renderNowPlaying();}}}
  });
})();
