(() => {
  const C=window.ZmTogetherCore;let adapter=null,ws=null,role=null,code='',hostKey='',status='Не подключено',members=0,offset=0,lastSent=null,lastSentAt=0,lastMessage=0,lastPing=0,latest=null,busy=false,generation=0,activeDialog=null,requesting=false,roomProtocol=0,retryVideo='',retryAfter=0;
  const endpoint='https://zalupamusic-together.zalupamusic.workers.dev';
  const tr=s=>window.ZmI18n?.t(s)||s;
  const isGuest=()=>role==='guest';
  const blockedControls = '#seek,#miniBar,#btnPlay,#btnPrev,#btnNext,#btnShuffle,#btnRepeat,#bPlay,#bPrev,#bNext,#bShuffle,#bRepeat,#mPlay,#mPrev,#mNext,#mShuffle,#mRepeat,#srcPlaylistSelect,#srcPlaylist,#srcWave,#trackActions [data-action="repeat"],#trackActions [data-action="speed"]';
  const locked = new Map();
  let hostLogin = null, hostProfileReady=false, hostProfilePending=false, hostRetryAt=0, hostFailures=0;
  function guestHeading(name = 'Ведущий', avatar = '') {
    let node = document.getElementById('roomGuestHeading');
    if (!node) {
      node = document.createElement('div'); node.id = 'roomGuestHeading';
      node.setAttribute('role','status');
      document.getElementById('studioMixHeading')?.after(node);
    }
    node.replaceChildren();
    const portrait = document.createElement('span'); portrait.className = 'together-portrait';
    portrait.setAttribute('aria-hidden','true');
    portrait.textContent = name.charAt(0).toUpperCase();
    if (avatar) {
      const img = document.createElement('img'); img.src = avatar; img.alt = '';
      img.onerror = () => img.remove(); portrait.append(img);
    }
    const icon = document.createElement('img'); icon.className = 'together-badge-icon'; icon.src = 'music-icons/together-neon.png'; icon.alt = ''; icon.onerror = () => icon.remove();
    const text = document.createElement('span'); text.className = 'together-badge-text';
    const label = document.createElement('small'); label.textContent = tr('Слушаете вместе с');
    const person = document.createElement('b'); person.textContent = name; person.dataset.i18nIgnore = '';
    text.append(label,person); node.append(icon,portrait,text);const exit=document.createElement('button');exit.type='button';exit.className='room-exit';exit.textContent='×';exit.setAttribute('aria-label',tr('Покинуть комнату'));exit.onclick=()=>leave('Ты покинул комнату');node.append(exit);
  }
  function updateGuestControls() {
    document.body.classList.toggle('together-guest',isGuest());
    if (isGuest()) {
      for (const control of document.querySelectorAll(blockedControls)) {
        if (!locked.has(control)) locked.set(control,control.disabled);
        control.disabled = true;
        control.dataset.roomLocked = '';
      }
      guestHeading();
    } else {
      for (const [control, disabled] of locked) {
        control.disabled = disabled;
        delete control.dataset.roomLocked;
      }
      locked.clear();
      hostLogin = null;hostProfileReady=false;hostProfilePending=false;hostRetryAt=0;hostFailures=0;
      document.getElementById('roomGuestHeading')?.remove();
    }
  }
  function updateHost(nextLogin) {
    if (!isGuest() || typeof nextLogin !== 'string' || !/^[a-z0-9_.-]{1,24}$/.test(nextLogin)) return;
    if(nextLogin!==hostLogin){hostLogin=nextLogin;hostProfileReady=false;hostProfilePending=false;hostRetryAt=0;hostFailures=0;guestHeading(nextLogin);}
    if(hostProfileReady||hostProfilePending||Date.now()<hostRetryAt)return;
    const lookup=window.ZmTogetherAccount?.publicProfile;if(!lookup)return;
    hostProfilePending=true;const joined=generation;
    const valid=()=>joined===generation&&isGuest()&&hostLogin===nextLogin;
    Promise.resolve().then(()=>lookup(nextLogin)).then(profile=>{if(valid()){guestHeading(profile.name||nextLogin,profile.avatar);hostProfileReady=true;}}).catch(()=>{if(valid()){hostFailures++;hostRetryAt=Date.now()+Math.min(30000,2000*2**Math.min(hostFailures-1,4));}}).finally(()=>{if(valid())hostProfilePending=false;});
  }
  const send=data=>{if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify(data));};
  function codeField(parent, readOnly=false){
    const field=document.createElement('div');field.className='zm-code-field';
    const cells=document.createElement('div');cells.className='zm-code-cells';cells.setAttribute('aria-hidden','true');
    const slots=Array.from({length:6},()=>{const x=document.createElement('span');cells.append(x);return x;});
    const input=document.createElement('input');input.type='text';input.readOnly=readOnly;input.maxLength=32;input.autocomplete='off';input.autocapitalize='characters';input.spellcheck=false;input.setAttribute('aria-label',tr(readOnly?'Код комнаты':'Код приглашения'));input.dataset.i18nIgnore='';
    field.append(cells,input);parent.append(field);
    function draw(){const value=input.value;field.classList.toggle('legacy',value.length>6);const pos=input.selectionStart??value.length,end=input.selectionEnd??pos;slots.forEach((slot,i)=>{slot.textContent=value[i]?.toUpperCase()||'·';slot.classList.toggle('filled',i<value.length);slot.classList.toggle('current',!readOnly&&i===Math.min(pos,5));slot.classList.toggle('selected',i>=pos&&i<end);});}
    input.addEventListener('input',draw);input.addEventListener('focus',draw);input.addEventListener('click',e=>{if(!readOnly&&input.value.length<=6&&e.detail){const rect=field.getBoundingClientRect();const pos=Math.max(0,Math.min(input.value.length,Math.floor((e.clientX-rect.left)/rect.width*6)));input.setSelectionRange(pos,pos);}draw();});input.addEventListener('keyup',draw);input.addEventListener('select',draw);
    input.addEventListener('paste',e=>{if(readOnly)return;const value=e.clipboardData?.getData('text')?.trim();if(value&&C.roomCode(value)){e.preventDefault();input.value=value;draw();}});
    if(readOnly)input.addEventListener('click',()=>input.select());
    input.setCode=value=>{input.value=value;draw();};draw();return input;
  }
  function refresh(){if(!activeDialog?.isConnected)return;activeDialog.querySelector('[data-room-status]').textContent=tr(status);activeDialog.querySelector('[data-room-info]').textContent=role?`${role==='host'?'Ведущий':'Участник'} · ${members} / 8`:'';const value=activeDialog.querySelector('[data-room-code]');const invite=role?C.inviteCode(code):'';if(value.setCode)value.setCode(invite);else value.value=invite;activeDialog.querySelector('[data-room-connect]').hidden=!!ws;activeDialog.querySelector('[data-room-active]').hidden=!ws;activeDialog.querySelector('[data-room-copy]').disabled=!role;}
  function setStatus(s){if(status===s)return;status=s;refresh();}
  function leave(reason='Комната закрыта',notify=true){const old=ws,guest=isGuest();generation++;ws=null;role=null;roomProtocol=0;retryVideo='';retryAfter=0;code='';hostKey='';members=0;lastSent=null;latest=null;offset=0;if(old){if(notify&&old.readyState===WebSocket.OPEN&&!guest)try{old.send(JSON.stringify({type:'end'}));}catch{}try{old.close();}catch{}}if(guest){window.ZmOnline?.stop();window.ZmOnline?.leaveRoom?.();updateGuestControls();adapter?.pause();adapter?.restore?.();}setStatus(reason);}
  async function connect(base,room,key,attempt=generation){
    if(ws)throw new Error('Сначала покинь текущую комнату');
    if(C.endpoint(base)!==endpoint)throw new Error('Неверный адрес сервера');
    if(!/^(?:[A-HJ-NP-Z2-9]{6}|[a-f0-9]{32})$/.test(room))throw new Error('Неверный код комнаты');
    const admission=await window.ZmTogetherAccount.admit(room);
    if(attempt!==generation||!window.ZmTogetherAccount.signedIn())throw Error('Сеанс завершён.');
    window.ZmOnline?.stop();window.ZmOnline?.cancelMixedLocal?.();
    code=room;hostKey=key||'';const url=endpoint.replace(/^https:/,'wss:')+'/rooms/'+code+'/ws';const socket=new WebSocket(url);ws=socket;lastMessage=Date.now();lastPing=0;setStatus('Подключение…');
    socket.onopen=()=>{if(ws!==socket)return;send({type:'join',ticket:admission.ticket,...(hostKey?{hostKey}:{})});};
    socket.onmessage=e=>{if(ws!==socket)return;let m;try{m=JSON.parse(e.data);}catch{return;}lastMessage=Date.now();
      if(m.type==='joined'){window.ZmOnline?.stop();window.ZmOnline?.cancelMixedLocal?.();role=m.role;roomProtocol=m.protocol===2?2:0;offset=m.serverTime-Date.now();if(isGuest()){adapter.pause();updateGuestControls();updateHost(m.hostLogin);}setStatus(roomProtocol===2?'Подключено':'Подключено · старый сервер, только локальные треки');if(role==='host')publish(true);}
      if(m.type==='members'){members=m.count;refresh();}
      if(m.type==='pong'&&Number.isFinite(m.echo)){const now=Date.now();offset=m.serverTime-(now+m.echo)/2;}
      if(m.type==='state'&&isGuest()&&m.state){latest=m.state;updateHost(m.state.hostLogin);sync();}
      if(m.type==='error')leave(m.message||'Ошибка комнаты',false);
      if(m.type==='ended')leave('Ведущий закрыл комнату',false);
    };
    socket.onerror=()=>{if(ws===socket)leave('Ошибка соединения. Проверь адрес сервера и интернет.',false);};
    socket.onclose=()=>{if(ws===socket)leave('Соединение закрыто',false);};
  }
  function publish(force=false){if(role!=='host'||!adapter)return;const s=window.ZmOnline?.isPlaying?.()?window.ZmOnline.roomSnapshot?.():adapter.snapshot();if(!s)return;const now=Date.now();if(force||now-lastSentAt>=5000||C.changed(lastSent,s,(now-lastSentAt)/1000)){send(C.statePacket(s,window.ZmTogetherAccount?.login?.()));lastSent=s;lastSentAt=now;}}
  async function sync(){
    if(!isGuest()||!latest||busy||!adapter)return;
    const g=generation,s=latest;busy=true;
    try{if(!s.track){window.ZmOnline?.stop();adapter.pause();setStatus('Ведущий не выбрал трек');return;}
      if(s.track.provider==='youtube'){
        if(retryVideo===s.track.videoId&&Date.now()<retryAfter)return;
        const valid=()=>generation===g&&isGuest()&&C.compatibleState(s,latest);
        if(!window.ZmOnline?.followRoom)throw Error('Обновите приложение для онлайн-комнат.');
        await window.ZmOnline.followRoom(s,()=>C.target(latest,Date.now()+offset),valid);
        if(valid()){retryVideo='';retryAfter=0;setStatus('YouTube · '+s.track.title);}return;
      }
      if(window.ZmOnline?.isPlaying?.())window.ZmOnline.stop();
      const t=C.match(s.track,adapter.tracks());if(!t){adapter.pause();setStatus('Нет подходящего скачанного трека: '+s.track.title);return;}
      const valid=()=>generation===g&&isGuest()&&C.compatibleState(s,latest);await adapter.follow(t,s,()=>C.target(latest,Date.now()+offset),valid);if(valid())setStatus('Синхронизация · '+s.track.title);
    }catch(e){if(g===generation&&C.compatibleState(s,latest)){if(s.track?.provider==='youtube'){retryVideo=s.track.videoId;retryAfter=Date.now()+5000;window.ZmOnline?.stop();}adapter.pause();setStatus('Не удалось воспроизвести: '+e.message);}}finally{busy=false;}
  }
  setInterval(()=>{if(!ws)return;const now=Date.now();if(now-lastMessage>20000){leave('Связь с комнатой потеряна',false);return;}if(role&&now-lastPing>10000){lastPing=now;send({type:'ping',echo:now});}if(role==='host')publish();else if(isGuest()){updateHost(hostLogin);sync();}},500);
  function open(){if(!adapter)return;window.ZmStudioDialog('Слушать вместе',({d,body})=>{
    activeDialog=d;d.classList.add('together-dialog');const make=(tag,txt,parent=body)=>{const x=document.createElement(tag);if(txt)x.textContent=tr(txt);parent.append(x);return x;};
    const statusEl=make('p','');statusEl.dataset.roomStatus='';statusEl.setAttribute('role','status');const info=make('p','');info.dataset.roomInfo='';
    const form=make('div','');form.dataset.roomConnect='';form.className='zm-together-form';
    if(!window.ZmTogetherAccount?.signedIn()){
      make('p','Для совместного прослушивания войдите в аккаунт.',form);
      const signIn=make('button','🔒 '+tr('Войти в аккаунт'),form);signIn.onclick=()=>{d.close();adapter.openAccount?.();};
      // refresh() expects these nodes even in the locked dialog.
      const hidden=make('div','');hidden.dataset.roomActive='';hidden.hidden=true;
      const out=make('input','',hidden);out.dataset.roomCode='';const copy=make('button','',hidden);copy.dataset.roomCopy='';refresh();return;
    }
    const create=make('button','Создать комнату',form);create.type='button';create.className='btn primary zm-room-create';
    make('label','Код приглашения',form);const invite=codeField(form);
    const join=make('button','Подключиться',form);join.type='button';join.className='btn primary';
    const controls=make('div','');controls.dataset.roomActive='';controls.className='zm-together-form';
    make('label','Код комнаты · только для знакомых',controls);const out=codeField(controls,true);out.dataset.roomCode='';
    const copy=make('button','Копировать код',controls);copy.dataset.roomCopy='';copy.className='btn';copy.onclick=async()=>{try{await navigator.clipboard.writeText(C.inviteCode(code));setStatus('Код скопирован');}catch{out.select();setStatus('Скопируй выделенный код вручную');}};
    const exit=make('button','Покинуть комнату',controls);exit.className='btn ghost';exit.onclick=()=>leave('Ты покинул комнату');
    make('small','Локальный трек должен быть у каждого участника. Для YouTube требуется вход Google и доступ к тому же видео. Онлайн-синхронизация требует обновлённого сервера.');
    const run=async fn=>{if(requesting||ws)return;requesting=true;const attempt=generation;window.ZmOnline?.stop();window.ZmOnline?.cancelMixedLocal?.();create.disabled=join.disabled=true;try{await fn(attempt);}catch(e){if(attempt===generation)setStatus(e.message);}finally{requesting=false;create.disabled=join.disabled=false;}};
    create.onclick=()=>{adapter.unlock?.();return run(async(attempt)=>{
      if(!window.ZmTogetherAccount?.signedIn()){if(adapter.openAccount){d.close();adapter.openAccount();return;}throw Error(tr('Войдите в аккаунт в разделе «Чек-ины».'));}
      setStatus('Создаём комнату…');
      const data=await window.ZmTogetherAccount.create();
      if(!/^[a-f0-9]{32}$/.test(data.hostKey||''))throw Error('Неверный ответ сервера');
      if(attempt!==generation)return;
      await connect(endpoint,data.code,data.hostKey,attempt);
    });};
    join.onclick=()=>{adapter.unlock?.();const room=C.roomCode(invite.value);if(!room){setStatus('Неверный код комнаты');invite.focus();return;}return run(attempt=>connect(endpoint,room,undefined,attempt));};
    invite.addEventListener('keydown',e=>{if(e.key==='Enter'&&!join.disabled){e.preventDefault();join.click();}});refresh();
  });}
  window.ZmTogether={configure(a){adapter=a;},open,isGuest,isActive:()=>!!ws||requesting,canPlayOnline:()=>role==='host'&&roomProtocol===2&&!requesting,leave,openAccount(){adapter?.openAccount?.();}};
})();
