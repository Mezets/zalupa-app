/* ZalupaMusic catalogue: normalized rows, official YouTube Data adapter.
   No DOM, credentials, playback, or network access outside the injected request. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ZmMusicCatalogue=api;
})(typeof window==='object'?window:globalThis,function(){
  'use strict';
  const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{11}$/.test(id);
  function searchURL(query,key,token=''){
    const u=new URL('https://www.googleapis.com/youtube/v3/search');
    const p={part:'snippet',type:'video',videoCategoryId:'10',videoEmbeddable:'true',videoSyndicated:'true',safeSearch:'strict',maxResults:'20',q:query.trim(),key};
    if(token)p.pageToken=token;
    for(const [k,v] of Object.entries(p))u.searchParams.set(k,v);
    return u.href;
  }
  // Decode API HTML entities once, without interpreting markup or loading resources.
  function decodeTitle(value){const named={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:'\u00a0'};return String(value??'').replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|amp|lt|gt|quot|apos|nbsp);/gi,(whole,part)=>{if(part[0]!=='#')return named[part.toLowerCase()]??whole;const n=part[1].toLowerCase()==='x'?parseInt(part.slice(2),16):Number(part.slice(1));return n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):whole;});}
  function parseResults(data){
    const seen=new Set(),out=[];
    for(const item of Array.isArray(data?.items)?data.items:[]){
      const id=item?.id?.videoId,s=item?.snippet;
      if(!validId(id)||!s||seen.has(id)||s.liveBroadcastContent&&s.liveBroadcastContent!=='none')continue;
      seen.add(id);
      out.push({id,title:decodeTitle(s.title||id),channel:decodeTitle(s.channelTitle||''),thumbnail:`https://i.ytimg.com/vi/${id}/mqdefault.jpg`});
    }
    return out;
  }
  function parseAccount(data,kind){
    const seen=new Set(),out=[];
    for(const item of Array.isArray(data?.items)?data.items:[]){
      const sn=item?.snippet;if(!sn)continue;
      if(kind==='playlists'){
        const id=item.id;if(typeof id!=='string'||!/^[A-Za-z0-9_-]{1,150}$/.test(id)||seen.has(id))continue;
        seen.add(id);out.push({id,title:decodeTitle(sn.title||id),count:Number(item.contentDetails?.itemCount)||0});continue;
      }
      const id=kind==='likes'?item.id:item.contentDetails?.videoId||sn.resourceId?.videoId;
      if(!validId(id)||seen.has(id)||['Private video','Deleted video'].includes(sn.title)||item.status?.embeddable===false||item.contentDetails?.contentRating?.ytRating==='ytAgeRestricted'||sn.liveBroadcastContent&&sn.liveBroadcastContent!=='none')continue;
      seen.add(id);out.push({id,title:decodeTitle(sn.title||id),channel:decodeTitle(sn.videoOwnerChannelTitle||sn.channelTitle||''),thumbnail:`https://i.ytimg.com/vi/${id}/mqdefault.jpg`,account:true});
    }return out;
  }
  // Topic is a useful release hint, not proof of an official Music catalogue entry.
  const isRelease=t=>/\s+-\s+Topic$/i.test(t?.channel||'');
  function catalogueRows(rows,mode='all'){
    return rows.filter(t=>mode==='all'||(mode==='releases'?isRelease(t):!isRelease(t)));
  }
  function musicSearchURL(query){const u=new URL('https://music.youtube.com/search');const chars=[...String(query||'').trim().slice(0,180)];if(chars.length)u.searchParams.set('q',chars.join(''));while(u.href.length>1900&&chars.length){chars.pop();u.searchParams.set('q',chars.join(''));}return u.href;}
  function durationSeconds(value){const m=typeof value==='string'&&/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(value);if(!m||!m.slice(1).some(Boolean))return null;const n=Number(m[1]||0)*3600+Number(m[2]||0)*60+Number(m[3]||0);return Number.isSafeInteger(n)&&n>0?n:null;}
  // Keep the uploader's own tags separate from local mood tags and catalogue metadata.
  function videoTags(values){return [...new Set((Array.isArray(values)?values:[]).filter(v=>typeof v==='string').map(v=>v.replace(/[\x00-\x1f\x7f]/g,'').trim()).filter(v=>v&&v.length<=35))].slice(0,5);}
  function waveRows(rows){
    const out=[],seen=new Set();
    for(const t of Array.isArray(rows)?rows:[]){if(t?.source!=='youtube-data'||t.kind!=='video'||t.playback?.provider!=='youtube-embed'||t.playback.videoId!==t.id||!validId(t.id)||seen.has(t.id)||t.categoryId!=='10')continue;seen.add(t.id);out.push(t);if(out.length===20)break;}
    return out;
  }
  // A bounded wave is a snapshot of one official catalogue source. Keep a
  // session-wide deduplication set, including items removed from the queue.
  const WAVE_LIMIT=100,WAVE_PAGES=5;
  function createWave(rows,token=''){
    const ids=new Set(),titles=new Set(),pages=new Set();let count=0;
    function append(items){
      const out=[];
      for(const row of Array.isArray(items)?items:[]){
        if(count>=WAVE_LIMIT)break;
        if(!waveRows([row]).length||ids.has(row.id))continue;
        ids.add(row.id);
        const pair=isRelease(row)?JSON.stringify([matchText(row.channel.replace(/\s+-\s+Topic$/i,'')),matchText(row.title)]):'';
        if(pair&&titles.has(pair))continue;
        if(pair)titles.add(pair);out.push(row);count++;
      }return out;
    }
    let next=pageToken(token);
    const initial=append(rows);
    function hasMore(){return count<WAVE_LIMIT&&pages.size<WAVE_PAGES&&!!next&&!pages.has(next);}
    function takePage(){if(!hasMore())return '';pages.add(next);return next;}
    function acceptPage(items,token){next=pageToken(token);return append(items);}
    return {initial,append,hasMore,takePage,acceptPage,get count(){return count;}};
  }
  // In wave mode shuffle only the upcoming suffix; prior tracks are not recycled.
  function waveNextIndex(queue,index,shuffle=false,random=Math.random){
    const next=index+1;if(index<0||next>=queue.length)return -1;
    if(shuffle){const offset=Math.max(0,Math.min(queue.length-next-1,Math.floor(random()*(queue.length-next))));const chosen=next+offset;[queue[next],queue[chosen]]=[queue[chosen],queue[next]];}
    return next;
  }
  function enrichResults(rows,data){
    const details=new Map((Array.isArray(data?.items)?data.items:[]).filter(v=>validId(v?.id)).map(v=>[v.id,v]));
    return rows.flatMap(t=>{const v=details.get(t.id);if(!v||v.status?.embeddable!==true||v.contentDetails?.contentRating?.ytRating==='ytAgeRestricted'||v.snippet?.liveBroadcastContent&&v.snippet.liveBroadcastContent!=='none')return [];return [{...t,duration:durationSeconds(v.contentDetails?.duration),...(typeof v.snippet?.categoryId==='string'?{categoryId:v.snippet.categoryId}:{}),...(channelIdValid(v.snippet?.channelId)?{channelId:v.snippet.channelId}:{}),...(Array.isArray(v.snippet?.tags)?{videoTags:videoTags(v.snippet.tags)}:{})}];});
  }
  function durationLabel(n){if(!Number.isSafeInteger(n)||n<=0)return '';const h=Math.floor(n/3600),m=Math.floor(n/60)%60,s=String(n%60).padStart(2,'0');return h?`${h}:${String(m).padStart(2,'0')}:${s}`:`${m}:${s}`;}
  const channelIdValid=id=>typeof id==='string'&&/^UC[A-Za-z0-9_-]{22}$/.test(id);
  function channelAvatar(data,id,artist){
    if(!channelIdValid(id)||!matchText(artist))return null;
    const item=data?.items?.find(x=>x.id===id);
    if(!item||matchText(decodeTitle(item.snippet?.title||'').replace(/\s+-\s+Topic$/i,''))!==matchText(artist))return null;
    const profile=parseProfile({items:[item]});return profile?.avatar||null;
  }
  function parseProfile(data){
    const s=data?.items?.[0]?.snippet;if(!s)return null;
    let avatar='';try{const u=new URL(s.thumbnails?.default?.url||'');if(u.protocol==='https:'&&['yt3.ggpht.com','yt3.googleusercontent.com','i.ytimg.com'].includes(u.hostname)&&!u.username&&!u.password&&!u.port)avatar=u.href;}catch{}
    return {name:decodeTitle(s.title||'YouTube').slice(0,200),avatar};
  }
  const hasSourceTag=t=>Array.isArray(t?.tags)&&t.tags.some(tag=>typeof tag==="string"&&tag.trim().toLowerCase()==="youtube");
  const RESULT_LIMIT=200;
  const pageToken=value=>typeof value==='string'&&value.length<=1000?value:'';
  function mergePage(old,items,append){return [...new Map([...(append?old:[]),...items].map(t=>[t.id,t])).values()].slice(0,RESULT_LIMIT);}
  // Public, read-only catalogue port. Authentication and playback remain separate.
  const capabilities=Object.freeze({videos:true,playlists:true,likes:true,tracks:false,albums:false,artists:false,recommendations:false});
  const describe=(row,kind)=>({...row,source:'youtube-data',kind,...(kind==='video'?{account:true,playback:{provider:'youtube-embed',videoId:row.id}}:{})});
  function createYouTubeDataProvider(request){
    if(typeof request!=='function')throw new TypeError('Catalogue request adapter required');
    // isCurrent is supplied by the UI. Native requests cannot be aborted, but stale
    // responses must not schedule further work or reach the new account/view.
    async function verify(rows,isCurrent){
      const verified=[];
      for(let offset=0;offset<rows.length;offset+=20){
        if(!isCurrent())return null;
        const batch=rows.slice(offset,offset+20);
        const data=await request({kind:'details',query:batch.map(t=>t.id).join(',')});
        if(!isCurrent())return null;
        verified.push(...enrichResults(batch,data));
      }
      return verified;
    }
    function page(rows,data,usedPage,kind){
      const token=pageToken(data?.nextPageToken);
      return {rows:rows.map(row=>describe(row,kind)),nextPageToken:token===usedPage?'':token};
    }
    async function search({query,page:usedPage='',isCurrent=()=>true}={}){
      const q=typeof query==='string'?query.trim():'';
      if(!q||[...q].length>180)throw Error('Некорректный запрос');
      if(!isCurrent())return null;
      usedPage=pageToken(usedPage);
      const data=await request({kind:'search',query:q,page:usedPage});
      if(!isCurrent())return null;
      const rows=await verify(parseResults(data).slice(0,20),isCurrent);
      return rows&&isCurrent()?page(rows,data,usedPage,'video'):null;
    }
    async function library({kind,playlist='',page:usedPage='',isCurrent=()=>true}={}){
      if(!['playlists','items','likes'].includes(kind))throw Error('Неизвестный раздел каталога');
      if(kind==='items'&&(typeof playlist!=='string'||!/^[A-Za-z0-9_-]{1,150}$/.test(playlist)))throw Error('Некорректный плейлист');
      if(!isCurrent())return null;
      usedPage=pageToken(usedPage);
      const data=await request({kind,playlist:kind==='items'?playlist:'',page:usedPage});
      if(!isCurrent())return null;
      let rows=parseAccount(data,kind).slice(0,50);
      if(kind!=='playlists')rows=await verify(rows,isCurrent);
      return rows&&isCurrent()?page(rows,data,usedPage,kind==='playlists'?'playlist':'video'):null;
    }
    return Object.freeze({id:'youtube-data',capabilities,search,library});
  }
  // Text-only iTunes discovery. IDs are not YouTube video IDs and never imply playback.
  const discoveryTypes=Object.freeze({tracks:'song',albums:'album',artists:'musicArtist'});
  const discoveryText=x=>typeof x==='string'?x.trim().slice(0,240):'';
  function discoveryRows(data,type,limit=30){
    if(!Object.prototype.hasOwnProperty.call(discoveryTypes,type))return [];
    const out=[],seen=new Set();
    for(const x of (Array.isArray(data?.results)?data.results:[]).slice(0,Math.min(101,limit))){
      if(!x||x.trackExplicitness==='explicit'||x.collectionExplicitness==='explicit')continue;
      if(type==='tracks'&&(x.wrapperType!=='track'||x.kind!=='song'||!['notExplicit','cleaned'].includes(x.trackExplicitness)))continue;
      if(type==='albums'&&(x.wrapperType!=='collection'||x.collectionType!=='Album'||!['notExplicit','cleaned'].includes(x.collectionExplicitness)))continue;
      if(type==='artists'&&(x.wrapperType!=='artist'||x.artistType!=='Artist'))continue;
      const n=type==='tracks'?x.trackId:type==='albums'?x.collectionId:x.artistId;
      const title=discoveryText(type==='tracks'?(x.trackCensoredName||x.trackName):type==='albums'?(x.collectionCensoredName||x.collectionName):x.artistName);
      if(!Number.isSafeInteger(n)||n<=0||!title||seen.has(n))continue;seen.add(n);
      const artist=type==='artists'?'':discoveryText(x.artistName),album=type==='tracks'?discoveryText(x.collectionCensoredName||x.collectionName):'';
      const duration=type==='tracks'&&Number.isFinite(x.trackTimeMillis)&&x.trackTimeMillis>0&&x.trackTimeMillis<86400000?Math.round(x.trackTimeMillis/1000):null;
      out.push({id:`itunes:${n}`,artistId:Number.isSafeInteger(x.artistId)&&x.artistId>0?x.artistId:null,albumId:Number.isSafeInteger(x.collectionId)&&x.collectionId>0?x.collectionId:null,disc:Number.isSafeInteger(x.discNumber)&&x.discNumber>0?x.discNumber:null,trackNumber:Number.isSafeInteger(x.trackNumber)&&x.trackNumber>0?x.trackNumber:null,source:'itunes-search',kind:{tracks:'track',albums:'album',artists:'artist'}[type],title,artist,album,duration,year:typeof x.releaseDate==='string'&&/^\d{4}-/.test(x.releaseDate)?x.releaseDate.slice(0,4):'',genre:discoveryText(x.primaryGenreName),youtubeQuery:[artist,title].filter(Boolean).join(' ').slice(0,180)});
    }return out;
  }
  // Only reuse a cover already in the user's library, with an exact artist + album match.
  const matchText=s=>typeof s==='string'?s.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' '):'';
  // Smart Wave uses only explicit local preferences and the user's own recent
  // play actions. No inferred affinity from video views, no remote profile writes.
  const WAVE_HISTORY_TTL=7*24*60*60*1000,WAVE_HISTORY_LIMIT=200;
  function recentWaveHistory(entries,now=Date.now()){
    const latest=new Map();
    for(const entry of Array.isArray(entries)?entries.slice(-1000):[]){
      if(!validId(entry?.id)||!Number.isSafeInteger(entry.at)||entry.at>now||entry.at<=now-WAVE_HISTORY_TTL)continue;
      if(!latest.has(entry.id)||latest.get(entry.id)<entry.at)latest.set(entry.id,entry.at);
    }
    return [...latest].map(([id,at])=>({id,at})).sort((a,b)=>a.at-b.at).slice(-WAVE_HISTORY_LIMIT);
  }
  // Search overview groups only actual loaded rows, without duplicating video IDs.
  function searchOverview(rows,artist,history=[],now=Date.now()){
    const unique=[...new Map((Array.isArray(rows)?rows:[]).filter(t=>validId(t?.id)).map(t=>[t.id,t])).values()];
    const name=matchText(artist?.title), used=new Set();
    const matches=unique.filter(t=>name&&t.categoryId==='10'&&matchText(t.channel?.replace(/\s+-\s+Topic$/i,''))===name).slice(0,3);
    matches.forEach(t=>used.add(t.id));
    const recent=new Set(recentWaveHistory(history,now).map(x=>x.id));
    const replay=unique.filter(t=>!used.has(t.id)&&recent.has(t.id)).slice(0,3);replay.forEach(t=>used.add(t.id));
    return {matches,replay,remaining:unique.filter(t=>!used.has(t.id))};
  }
  const musicLikes=rows=>(Array.isArray(rows)?rows:[]).filter(t=>t?.categoryId==='10');
  function waveTaste(tracks,likedIds,onlineLikes=[]){
    const liked=new Set(Array.isArray(likedIds)?likedIds:[]),artists=new Set();
    for(const t of Array.isArray(tracks)?tracks:[]){const artist=matchText(t?.artist);if(liked.has(t?.id)&&artist)artists.add(artist);}
    for(const t of (Array.isArray(onlineLikes)?onlineLikes:[])){if(waveRows([t]).length&&isRelease(t)){const a=matchText(t.channel.replace(/\s+-\s+Topic$/i,''));if(a)artists.add(a);}}
    return artists;
  }
  function rankWaveRows(rows,artists,history,now=Date.now()){
    const recent=new Map(recentWaveHistory(history,now).map(x=>[x.id,x.at]));
    const taste=artists instanceof Set?artists:new Set();
    const affinity=t=>isRelease(t)&&taste.has(matchText(t.channel.replace(/\s+-\s+Topic$/i,'')))?1:0;
    return [...rows].sort((a,b)=>Number(recent.has(a.id))-Number(recent.has(b.id))||affinity(b)-affinity(a)||(recent.get(a.id)||0)-(recent.get(b.id)||0));
  }
  // Alternate adjacent artists when possible, without moving recently played
  // items ahead of unseen tracks. Applies only to the user's opted-in wave.
  function diversifyWaveRows(rows,history,now=Date.now()){
    const recent=new Set(recentWaveHistory(history,now).map(x=>x.id));
    const artist=t=>matchText(t?.channel?.replace(/\s+-\s+Topic$/i,''));
    const pending=[...rows],out=[];
    while(pending.length){let i=0;const prev=artist(out[out.length-1]);if(prev&&artist(pending[0])===prev){const firstRecent=recent.has(pending[0].id);const next=pending.findIndex(t=>recent.has(t.id)===firstRecent&&artist(t)&&artist(t)!==prev);if(next>=0)i=next;}out.push(pending.splice(i,1)[0]);}
    return out;
  }
  // Import only exact artist/title pairs, and only Topic-channel records.
  // Never save a YouTube identifier into the local library or delete local likes.
  // Keep the two sources separate, while showing both in one liked-music view.
  function localLikedRows(tracks,likedIds){
    const ids=new Set(Array.isArray(likedIds)?likedIds:[]), seen=new Set();
    return (Array.isArray(tracks)?tracks:[]).filter(t=>t&&t.provider!=='stream'&&ids.has(t.id)&&!seen.has(t.id)&&seen.add(t.id));
  }
  // Match a Topic video to one unambiguous catalogue album. Never guess a remaster.
  function resolveRelease(video,rows){
    if(!waveRows([video]).length||!isRelease(video)||!Number.isFinite(video.duration)||video.duration<=0)return null;
    const artist=matchText(video.channel.replace(/\s+-\s+Topic$/i,'')), title=matchText(video.title);
    const exact=(Array.isArray(rows)?rows:[]).filter(t=>t?.source==='itunes-search'&&t.kind==='track'&&Number.isSafeInteger(t.albumId)&&t.albumId>0&&t.album&&matchText(t.artist)===artist&&matchText(t.title)===title&&Number.isFinite(t.duration)&&Math.abs(t.duration-video.duration)<=3);
    if(!exact.length||new Set(exact.map(t=>t.albumId)).size!==1)return null;
    const t=exact[0];return {id:`itunes:${t.albumId}`,source:'itunes-search',kind:'album',title:t.album,artist:t.artist,artistId:t.artistId,albumId:t.albumId,genre:t.genre,youtubeQuery:[t.artist,t.album].filter(Boolean).join(' ').slice(0,180)};
  }
  function albumVideoMatches(tracks,videos){
    const used=new Set(),matched=[],missing=[];
    const candidates=(Array.isArray(videos)?videos:[]).filter(t=>waveRows([t]).length&&isRelease(t)&&Number.isFinite(t.duration)&&t.duration>0);
    for(const t of Array.isArray(tracks)?tracks:[]){const matches=candidates.filter(v=>matchText(v.channel.replace(/\s+-\s+Topic$/i,''))===matchText(t.artist)&&matchText(v.title)===matchText(t.title)&&Number.isFinite(t.duration)&&Math.abs(v.duration-t.duration)<=3);const distinct=[...new Map(matches.map(v=>[v.id,v])).values()];if(distinct.length===1&&!used.has(distinct[0].id)){used.add(distinct[0].id);matched.push(distinct[0]);}else missing.push(t);}
    return {matched,missing};
  }
  function matchOnlineLikes(rows,tracks,existing=[]){
    const byPair=new Map(),seen=new Set(existing),matched=[],missing=[],ambiguous=[];let already=0;
    for(const t of Array.isArray(tracks)?tracks:[]){const artist=matchText(t?.artist),title=matchText(t?.title);if(t?.id==null||!artist||!title)continue;const key=JSON.stringify([artist,title]);if(!byPair.has(key))byPair.set(key,new Set());byPair.get(key).add(t.id);}
    for(const row of Array.isArray(rows)?rows:[]){if(row?.source!=='youtube-data'||row.kind!=='video'||row.categoryId!=='10'||row.playback?.provider!=='youtube-embed'||row.playback.videoId!==row.id||!validId(row.id)||!isRelease(row)){missing.push(row?.title||'');continue;}const hits=byPair.get(JSON.stringify([matchText(row.channel.replace(/\s+-\s+Topic$/i,'')),matchText(row.title)]));if(!hits?.size){missing.push(row.title);continue;}if(hits.size!==1){ambiguous.push(row.title);continue;}const id=[...hits][0];if(seen.has(id)){already++;continue;}seen.add(id);matched.push({id,title:row.title});}
    return {matched,missing,ambiguous,already};
  }
  // Reverse transfer is deliberately per-video and additive. Match only a unique
  // local recording and a unique verified Topic video among the loaded results.
  function matchLocalLikes(rows,tracks,existing=[]){
    const liked=new Set(existing),local=new Map(),videos=new Map();
    for(const t of Array.isArray(tracks)?tracks:[]){const artist=matchText(t?.artist),title=matchText(t?.title);if(t?.id==null||!artist||!title)continue;const key=JSON.stringify([artist,title]);if(!local.has(key))local.set(key,new Set());local.get(key).add(t.id);}
    for(const t of Array.isArray(rows)?rows:[]){if(t?.source!=='youtube-data'||t.kind!=='video'||t.categoryId!=='10'||t.playback?.provider!=='youtube-embed'||t.playback.videoId!==t.id||!validId(t.id)||!isRelease(t))continue;const artist=matchText(t.channel.replace(/\s+-\s+Topic$/i,'')),title=matchText(t.title);if(!artist||!title)continue;const key=JSON.stringify([artist,title]);if(!videos.has(key))videos.set(key,new Map());videos.get(key).set(t.id,t);}
    const out=[];for(const [key,items] of videos){const ids=local.get(key);if(ids?.size!==1||items.size!==1)continue;const id=[...ids][0];if(liked.has(id))out.push({localId:id,video:[...items.values()][0]});}return out;
  }
  async function addConfirmedLike(request,id,isCurrent=()=>true){
    if(typeof request!=='function'||!validId(id))throw Error('Некорректный ID видео');
    if(!isCurrent())return 'cancelled';
    const data=await request({kind:'rating',query:id});if(!isCurrent())return 'cancelled';
    const rating=data?.items?.find(x=>x.videoId===id)?.rating;
    if(rating==='like')return 'already';if(rating==='dislike')return 'dislike';
    if(rating!=='none')throw Error('YouTube не вернул оценку для этого видео.');
    await request({kind:'rate',query:id,rating:'like'});return 'added';
  }
  function localArtworkMatch(row,tracks,cover){
    if(!['album','track'].includes(row?.kind)||typeof cover!=='function')return null;
    const album=matchText(row.kind==='album'?row.title:row.album),artist=matchText(row.artist);
    if(!album||!artist)return null;
    for(const t of Array.isArray(tracks)?tracks:[]){if(matchText(t?.album)===album&&matchText(t?.artist)===artist){const url=cover(t);if(typeof url==='string'&&url)return url;}}
    return null;
  }
  function createDiscoveryProvider(request){
    if(typeof request!=='function')throw new TypeError('Discovery request adapter required');
    return Object.freeze({id:'itunes-search',capabilities:Object.freeze({tracks:true,albums:true,artists:true,videos:false,playback:false,albumDetails:true,artistDetails:true,relatedSearch:true,genreArtists:true}),async search({query,type,isCurrent=()=>true}={}){
      const q=typeof query==='string'?query.trim():'';
      if(!q||[...q].length>180||!Object.prototype.hasOwnProperty.call(discoveryTypes,type))throw Error('Некорректный запрос каталога');
      if(!isCurrent())return null;
      const data=await request({kind:'discovery',playlist:discoveryTypes[type],query:q},isCurrent);
      return isCurrent()?{rows:discoveryRows(data,type),nextPageToken:''}:null;
    },async details({row,isCurrent=()=>true}={}){
      const id=typeof row?.id==='string'&&/^itunes:[1-9][0-9]{0,15}$/.test(row.id)?Number(row.id.slice(7)):0;
      if(!Number.isSafeInteger(id)||id<=0||row.source!=='itunes-search'||!['album','artist'].includes(row.kind))throw Error('Некорректный ID каталога');
      if(!isCurrent())return null;
      const album=row.kind==='album',type=album?'tracks':'albums';
      const data=await request({kind:'discoveryLookup',playlist:album?'song':'album',query:String(id)},isCurrent);
      if(!isCurrent())return null;
      const header=discoveryRows(data,album?'albums':'artists',101).find(x=>x.id===row.id);
      if(!header)throw Error('Объект каталога не найден или недоступен.');
      let rows=discoveryRows(data,type,101).filter(x=>album?x.albumId===id:x.artistId===id);
      if(album)rows.sort((a,b)=>(a.disc||1)-(b.disc||1)||(a.trackNumber||999)-(b.trackNumber||999));
      return {header,rows,type};
    },async related({row,isCurrent=()=>true}={}){
      const query=discoveryText(row?.genre||row?.artist||(row?.kind==='artist'?row.title:'')).slice(0,180);
      if(!query||!isCurrent())return null;
      const data=await request({kind:'discovery',playlist:'song',query},isCurrent);
      if(!isCurrent())return null;
      return {query,rows:discoveryRows(data,'tracks').filter(x=>x.id!==row.id)};
    },async genreArtists({row,isCurrent=()=>true}={}){
      const query=discoveryText(row?.genre).slice(0,180);
      if(!query||!isCurrent())return null;
      const data=await request({kind:'discovery',playlist:'song',query},isCurrent);
      if(!isCurrent())return null;
      const seen=new Set(),rows=[];
      const original=matchText(row.kind==='artist'?row.title:row.artist);
      for(const t of discoveryRows(data,'tracks')){
        if(!t.artistId||!t.artist||matchText(t.genre)!==matchText(query)||t.artistId===row.artistId||matchText(t.artist)===original||seen.has(t.artistId))continue;
        seen.add(t.artistId);rows.push({id:`itunes:${t.artistId}`,artistId:t.artistId,albumId:null,source:'itunes-search',kind:'artist',title:t.artist,artist:'',album:'',duration:null,year:'',genre:t.genre,youtubeQuery:t.artist.slice(0,180)});
      }
      return {query,rows};
    }});
  }
  return Object.freeze({searchOverview,musicLikes,channelIdValid,channelAvatar,localLikedRows,resolveRelease,albumVideoMatches,diversifyWaveRows,validId,searchURL,decodeTitle,parseResults,parseAccount,isRelease,catalogueRows,musicSearchURL,durationSeconds,enrichResults,durationLabel,parseProfile,hasSourceTag,RESULT_LIMIT,pageToken,mergePage,createYouTubeDataProvider,createDiscoveryProvider,discoveryRows,localArtworkMatch,videoTags,waveRows,createWave,waveNextIndex,WAVE_LIMIT,WAVE_PAGES,WAVE_HISTORY_TTL,WAVE_HISTORY_LIMIT,recentWaveHistory,waveTaste,rankWaveRows,matchOnlineLikes,matchLocalLikes,addConfirmedLike});
});
