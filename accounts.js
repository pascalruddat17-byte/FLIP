(async () => {
 'use strict';
 const config=window.FLIP_ACCOUNT_CONFIG||{};
 const store=window.FLIPStore,core=window.FLIPAccountCore;
 const $=id=>document.getElementById(id);
 const panel=$('accountGate'),message=$('accountMessage');
 let session=null,identity=null,trusted=false,syncTimer=null,inFlight=null,conflict=false,ready=false,requestCount=0,deviceRequestCount=0,deviceState=null,devicePollBusy=false,offlineMode=false;
 const can=right=>trusted||(identity?.status==='approved'&&(identity.permissions||[]).includes(right));
 const hasPanel=()=>trusted||can('view_players')||can('view_requests');
 const status=text=>{$('accountSync').textContent=text};
 const activity=window.FLIPActivity?.createReporter({send:p_active=>rpc('flip_activity',{p_active}),isEligible:()=>ready&&identity?.status==='approved'&&(!identity.owner||trusted)});
 const errorText=e=>{
  const m=String(e?.message||e);
  if(m.includes('Invalid login credentials'))return 'Benutzername oder Passwort stimmt nicht.';
  if(/already registered|already been registered/i.test(m))return 'Dieser Benutzername ist bereits vergeben.';
  if(m.includes('rate limit'))return 'Zu viele Versuche. Bitte warte kurz.';
  if(m.includes('APPROVAL_REQUIRED'))return 'Dein Account wartet noch auf Freigabe.';
  if(m.includes('ACCOUNT_BANNED'))return 'Dein Account ist gesperrt. Wende dich an Emoolio.';
  if(m.includes('PERMISSION_REQUIRED'))return 'Du hast dafür keine Berechtigung mehr.';
  if(m.includes('TARGET_PROTECTED'))return 'Nur der Besitzer darf diesen Account sperren.';
  if(m.includes('PLAYERS_PERMISSION_REQUIRED'))return 'Aktiviere zusätzlich „Spielerübersicht“. ';
  if(m.includes('REQUESTS_PERMISSION_REQUIRED'))return 'Aktiviere zusätzlich „Offene Anfragen“. ';
  if(m.includes('INVALID_ROLE'))return 'Nutze einen eindeutigen Rollennamen mit 2–32 Zeichen.';
  if(m.includes('duplicate key'))return 'Dieser Rollenname existiert bereits.';
  if(m.includes('OPERATOR_REQUIRED'))return 'Dein Zugriff auf die Spielerübersicht wurde entzogen.';
  if(m.includes('APPROVED_ACCOUNT_REQUIRED'))return 'Nur freigegebene oder gesperrte Accounts können verwaltet werden.';
  if(m.includes('DELETE_CONFIRMATION_REQUIRED'))return 'Gib den Benutzernamen genau ein, um den Account zu löschen.';
  if(m.includes('ACCOUNT_NOT_FOUND'))return 'Dieser Account existiert nicht mehr.';
  if(m.includes('ACCOUNT_OWNS_MEDIA'))return 'Dieser Account besitzt gespeicherte Bannermedien und kann hier nicht gelöscht werden.';
  if(m.includes('OWNER_PROTECTED'))return 'Die Rolle des Besitzers kann nicht geändert werden.';
  if(m.includes('OWNER_REQUIRED'))return 'Geräteverwaltung ist nur für Emoolio verfügbar.';
  if(m.includes('CURRENT_DEVICE_PROTECTED'))return 'Das gerade verwendete Gerät bleibt freigegeben.';
  if(m.includes('DEVICE_REQUEST_LIMIT'))return 'Es warten bereits zehn Geräteanfragen. Bearbeite sie zuerst auf einem freigegebenen Gerät.';
  if(m.includes('DEVICE_REQUEST_HANDLED'))return 'Diese Geräteanfrage wurde bereits bearbeitet. Bitte aktualisieren.';
  if(m.includes('INVALID_DEVICE'))return 'Gib einen Gerätenamen mit 2–50 Zeichen ein.';
  if(m.includes('ADMIN_DEVICE_REQUIRED'))return 'Admin-Funktionen sind nur auf deinem freigeschalteten Browser verfügbar.';
  if(m.includes('ADMIN_DEVICE_ALREADY_BOUND'))return 'Dieser Admin-Account ist bereits an einen Browser gebunden.';
  if(m.includes('REGISTRATION_CONFLICT'))return 'Die Einstellung wurde auf einem anderen Gerät geändert. Anfragen neu laden und erneut wählen.';
  if(m.includes('SYNC_CONFLICT'))return 'Auf einem anderen Gerät wurde weitergelernt. Bitte wähle den Speicherstand.';
  if(m.includes('Failed to fetch')||m.includes('NetworkError'))return 'Keine Verbindung. Deine Änderungen bleiben auf diesem Gerät gespeichert.';
  return m.slice(0,200);
 };
 function gate(mode,text=''){
  panel.hidden=false;$('accountForm').hidden=mode!=='login';$('accountWaiting').hidden=mode!=='waiting';$('accountOwnerSetup').hidden=!identity?.owner||trusted||!!identity.device_bound;$('accountConflict').hidden=mode!=='conflict';$('accountMigration').hidden=mode!=='migration';
  $('accountDeviceRequest').hidden=mode!=='waiting'||!identity?.owner||trusted||!identity.device_bound;
  message.textContent=text;document.body.classList.add('account-blocked');
  $('accountApp').inert=true;document.querySelector('.mast').inert=true;
  if(mode==='login')$('accountUsername').focus();
 }
 function closeGate(){panel.hidden=true;document.body.classList.remove('account-blocked');$('accountApp').inert=false;document.querySelector('.mast').inert=false}
 function randomSecret(){return Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('')}
 const device=()=>localStorage.getItem('flip_admin_device')||'';
 function saveSession(value){session=value;if(value)localStorage.setItem('flip_auth_session',JSON.stringify(value));else localStorage.removeItem('flip_auth_session')}
 async function request(path,body,token){
  const response=await fetch(config.url+path,{method:'POST',headers:{apikey:config.publishableKey,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(20000),keepalive:path.endsWith('/flip_activity')});
  const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.msg||data.message||data.error_description||data.error||'Server nicht erreichbar.');return data;
 }
 async function refresh(){
  if(!session)throw Error('Bitte melde dich erneut an.');
  if((session.expires_at||0)*1000>Date.now()+60000)return;
  const data=await request('/auth/v1/token?grant_type=refresh_token',{refresh_token:session.refresh_token});
  saveSession({...data,expires_at:Math.floor(Date.now()/1000)+data.expires_in});
 }
 async function rpc(name,args={}){await refresh();if(name==='flip_load'||name==='flip_save'||name==='flip_activity')args={...args,p_device:identity?.owner?device():null};return request('/rest/v1/rpc/'+name,args,session.access_token)}
 function redrawAccount(){
  $('accountButton').textContent=identity?identity.username+(trusted&&(requestCount+deviceRequestCount)?' · '+(requestCount+deviceRequestCount):''):'Anmelden';
  $('accountName').textContent=identity?.username||'Gast';
  $('accountAdmin').hidden=!hasPanel();
  $('accountAdminLabel').textContent=trusted?'Admin-Panel':'Verwaltung';$('accountRequestCount').hidden=!can('view_requests');
  if(!trusted||offlineMode){$('accountDeleteDialog').close();deletingUsername=null;}
  $('accountRegistrationForm').hidden=!trusted||offlineMode;
  if(!trusted||offlineMode){registrationRevision=null;registrationDirty=false;$('accountAutoApprove').disabled=true;$('accountRegistrationSave').disabled=true;}
  $('accountBannersTab').hidden=!trusted;$('accountDebugTab').hidden=!trusted;
  $('accountBannersSection').hidden=!trusted||activeAdminTab!=='banners';$('debug').hidden=!trusted||activeAdminTab!=='debug';
  $('accountDevicesTab').hidden=!trusted;$('accountDevicesSection').hidden=!trusted||activeAdminTab!=='devices';
  $('accountPendingBadge').textContent=String(requestCount);$('accountPendingBadge').hidden=!requestCount||!can('view_requests');
  $('accountDeviceBadge').textContent=String(deviceRequestCount);$('accountDeviceBadge').hidden=!deviceRequestCount||!trusted;
  $('accountDeviceTrustLabel').textContent=trusted?'Gerät bestätigt':identity?.role_name||'Rolle aktiv';
  $('accountRequestsTab').hidden=!can('view_requests');$('accountDirectoryTab').hidden=!can('view_players');$('accountRolesTab').hidden=!trusted;
  $('accountRoleActions').hidden=!(trusted||can('ban_users')||can('unban_users'));
  for(const [id,right] of [['accountRoleHeading','view_roles'],['accountUsageHeading','view_usage'],['accountLoginHeading','view_logins'],['accountStatusHeading','view_status']])$(id).hidden=!can(right)&&!(right==='view_status'&&(can('ban_users')||can('unban_users')));
  $('accountAdminTitle').textContent='Verwaltung';$('accountAdminEyebrow').textContent=trusted?'EMOOLIO · ADMIN':identity?.role_name||'Nutzer';
  document.querySelectorAll('.debug-tab').forEach(button=>button.hidden=!trusted);
  $('accountEnroll').hidden=!identity?.owner||trusted||!!identity.device_bound;
  $('accountLogout').hidden=!identity;
  if(typeof CustomEvent==='function')window.dispatchEvent(new CustomEvent('flip-account-state',{detail:{ready:ready&&!offlineMode&&panel.hidden,admin:trusted,userId:identity?.id||null}}));
 }
 async function checkAdmin(){trusted=false;if(identity?.owner&&device()){try{trusted=await rpc('flip_admin_check',{p_device:device()})}catch(e){if(isNetworkFailure(e))throw e}}redrawAccount()}
 function activate(user,payload,revision){
  core.validateSnapshot(payload);store.install(user,payload);store.synced(user,revision);sessionStorage.setItem('flip_active_user',user);sessionStorage.removeItem('flip_screen');sessionStorage.removeItem('flip_word_draft');location.reload();
 }
 function markSaved(revision,sent){
  localStorage.setItem(`flip_user:${identity.id}:revision`,String(revision));
  if(JSON.stringify(store.snapshot())===JSON.stringify(sent))localStorage.removeItem(`flip_user:${identity.id}:dirty`);
 }
 async function doFlush(){
  if(offlineMode){status('Offline · auf diesem Gerät gespeichert');return}
  if(!ready||!identity||identity.status!=='approved'||conflict||store.user!==identity.id||!store.isDirty())return;
  status('Speichern …');
  const sent=store.snapshot();
  try{
   const revision=await rpc('flip_save',{p_payload:core.validateSnapshot(sent),p_revision:store.revision()});markSaved(revision,sent);status(store.isDirty()?'Änderungen ausstehend':'Gespeichert');
   if(store.isDirty())syncTimer=setTimeout(flush,500);
  }catch(e){
   status('Lokal gespeichert · Cloud ausstehend');
   if(String(e.message).includes('ADMIN_DEVICE_REQUIRED')&&identity?.owner){trusted=false;ready=false;redrawAccount();gate('waiting','Dieses Gerät ist nicht mehr freigegeben.')}
   if(String(e.message).includes('SYNC_CONFLICT')){conflict=true;gate('conflict',errorText(e))}
   throw e;
  }
 }
 function flush(){
  if(inFlight)return inFlight;
  inFlight=(navigator.locks?navigator.locks.request('flip-cloud:'+identity?.id,doFlush):doFlush()).finally(()=>inFlight=null);
  return inFlight;
 }
 let migrationChoice=null;
 function chooseMigration(){gate('migration','Vorhandene Karten auf diesem Gerät');return new Promise(resolve=>migrationChoice=resolve)}
 
 async function openAccount(){
  identity=await rpc('flip_identity');if(!identity)throw Error('Account konnte nicht geladen werden.');
  if(identity.status!=='approved')localStorage.removeItem('flip_verified:'+identity.id);
  await checkAdmin();
  if(identity.owner&&!trusted){localStorage.removeItem('flip_verified:'+identity.id);ready=false;gate('waiting',identity.device_bound?'Dieses Gerät braucht zuerst deine Freigabe.':'Richte dein erstes Admin-Gerät ein.');if(identity.device_bound)await refreshDeviceStatus();return}
  if(identity.status!=='approved'){
   ready=false;offlineMode=false;gate('waiting',identity.status==='pending'?'Deine Anfrage liegt bei Emoolio. Nach der Freigabe kannst du deine Karten synchronisieren.':identity.status==='banned'?'Dein Account ist gesperrt. Wende dich an Emoolio.':'Deine Anfrage wurde abgelehnt.');return;
  }
  const remote=await rpc('flip_load');core.validateSnapshot(remote.payload||{});
  offlineMode=false;localStorage.setItem('flip_verified:'+identity.id,JSON.stringify({id:identity.id,username:identity.username,owner:!!identity.owner,verifiedAt:Date.now()}));
  if(store.user===identity.id){
   if(store.isDirty()){
    if(store.revision()!==remote.revision){conflict=true;gate('conflict','Hier und auf einem anderen Gerät gibt es Änderungen.');return}
    ready=true;store.ready();await flush();
   }else if(remote.payload&&remote.revision!==store.revision())return activate(identity.id,remote.payload,remote.revision);
  }else{
   const guest=store.user?{}:store.snapshot();let payload=remote.payload;
   if(!payload){payload=Object.keys(guest).length?guest:store.snapshot(identity.id);if(!Object.keys(payload).length)payload={flip_neon_boxes:'[]'};const revision=await rpc('flip_save',{p_payload:core.validateSnapshot(payload),p_revision:0});return activate(identity.id,payload,revision)}
   const guestFingerprint=JSON.stringify(guest.flip_neon_boxes||'');
   if(guest.flip_neon_boxes&&localStorage.getItem('flip_imported:'+identity.id)!==guestFingerprint){
    const merge=await chooseMigration();
    if(merge){payload=core.mergeCards(payload,guest);const revision=await rpc('flip_save',{p_payload:payload,p_revision:remote.revision});localStorage.setItem('flip_imported:'+identity.id,guestFingerprint);return activate(identity.id,payload,revision)}
   }
   return activate(identity.id,payload,remote.revision);
  }
  ready=true;store.ready();closeGate();status('Gespeichert');redrawAccount();activity?.start();if(can('view_requests'))adminRequests();if(trusted)loadDevices(false);
 }
 window.FLIPAccount={
  async claimQuestPrizes(){if(!ready||offlineMode||!panel.hidden)throw Error('ONLINE_ACCOUNT_REQUIRED');await flush();if(store.isDirty())throw Error('SYNC_REQUIRED');const result=await rpc('flip_quest_prizes_claim',{p_revision:store.revision(),p_device:identity?.owner?device():null});activate(identity.id,result.payload,result.revision)},
  async questRanking(){if(!ready||offlineMode||!panel.hidden)throw Error('ONLINE_ACCOUNT_REQUIRED');await flush();if(store.isDirty())throw Error('SYNC_REQUIRED');return rpc('flip_quest_ranking',{p_device:identity?.owner?device():null})},
  isTrustedAdmin:()=>trusted,
  bannerState:()=>({ready:ready&&!offlineMode&&panel.hidden,admin:trusted,userId:identity?.id||null}),
  async bannerRpc(name,args={}){if(!ready||offlineMode||!panel.hidden)throw Error('ONLINE_ACCOUNT_REQUIRED');if(!['flip_banner_upload_begin','flip_banner_upload_finish','flip_banner_admin','flip_banner_layout_save','flip_banner_save','flip_banner_feed','flip_banner_impression','flip_banner_stats','flip_banner_stats_v2','flip_banner_timeline'].includes(name))throw Error('INVALID_BANNER_ACTION');return rpc(name,{...args,p_device:identity?.owner?device():null})},
  async bannerStorage(path,options={}){
   if(!ready||offlineMode||!panel.hidden)throw Error('ONLINE_ACCOUNT_REQUIRED');await refresh();
   const url=new URL(path,config.url+'/storage/v1/'),project=new URL(config.url);const hosts=[project.hostname,project.hostname.replace(/\.supabase\.co$/,'.storage.supabase.co')];
   if(url.protocol!=='https:'||!hosts.includes(url.hostname)||url.port||!url.pathname.startsWith('/storage/v1/')||url.username||url.password)throw Error('INVALID_STORAGE_URL');
   return fetch(url.href,{...options,cache:'no-store',headers:{...options.headers,apikey:config.publishableKey,Authorization:'Bearer '+session.access_token}});
  },
  openAdmin:tab=>openAdmin(tab),
  async addCoins(){if(!trusted)throw Error('ADMIN_DEVICE_REQUIRED');await flush();const remote=await rpc('flip_admin_coins',{p_device:device(),p_revision:store.revision()});activate(identity.id,remote.payload,remote.revision)},
  open(){if(identity){$('accountMenu').showModal();redrawAccount()}else gate('login')}
 };
 $('accountButton').onclick=()=>FLIPAccount.open();
 $('accountForm').onsubmit=async event=>{
  event.preventDefault();message.textContent='';const submit=$('accountSubmit');submit.disabled=true;
  try{
   if(!config.url||!config.publishableKey)throw Error('Die Online-Anmeldung ist noch nicht eingerichtet. Deine Karten bleiben lokal gespeichert.');
   const name=$('accountUsername').value.trim().toLowerCase();if(!/^[a-z0-9_]{3,24}$/.test(name))throw Error('Nutze 3–24 Buchstaben, Zahlen oder Unterstriche.');
   const password=$('accountPassword').value;const registering=$('accountRegister').checked;
   if(registering&&name==='emoolio')throw Error('Dieser Name gehört zum fest eingerichteten Admin-Account.');
   const auth={email:name+'@accounts.flip-app.invalid',password};
   const data=await request(registering?'/auth/v1/signup':'/auth/v1/token?grant_type=password',auth);
   if(!data.access_token)throw Error('Der Server ist noch nicht für die Anmeldung ohne E-Mail eingerichtet.');
   saveSession({...data,expires_at:Math.floor(Date.now()/1000)+data.expires_in});$('accountPassword').value='';await openAccount();
  }catch(e){message.textContent=errorText(e)}finally{submit.disabled=false}
 };
 $('accountRefresh').onclick=()=>openAccount().catch(e=>message.textContent=errorText(e));
 async function logout(){
  try{await activity?.stop()}catch{}
  try{await flush()}catch{if(!confirm('Änderungen sind noch nicht in der Cloud. Sie bleiben lokal erhalten. Trotzdem abmelden?'))return}
  if(session){try{await request('/auth/v1/logout?scope=local',{},session.access_token)}catch{}}
  if(identity)localStorage.removeItem('flip_verified:'+identity.id);
  saveSession(null);sessionStorage.removeItem('flip_active_user');sessionStorage.removeItem('flip_guest_started');sessionStorage.removeItem('flip_screen');sessionStorage.removeItem('flip_word_draft');location.reload();
 }
  function showDeviceState(next){
  deviceState=next;const pending=next?.status==='pending';$('accountDeviceRequestForm').hidden=pending;$('accountDevicePending').hidden=!pending;
  $('accountDeviceRequestSubmit').textContent=next?.status==='revoked'?'Neue Anfrage senden':'Geräteanfrage senden';
  $('accountDeviceCode').textContent=next?.code?next.code.slice(0,4)+'–'+next.code.slice(4):'';
  $('accountDevicePendingName').textContent=next?.name||'';
  $('accountDeviceRequestStatus').textContent=pending?'Warte auf Bestätigung …':next?.status==='revoked'?'Dieses Gerät wurde abgelehnt oder gesperrt. Du kannst erneut eine Anfrage stellen.':'';
 }
 async function refreshDeviceStatus(){
  if(!identity?.owner||trusted||!device())return;
  try{const next=await rpc('flip_admin_device_status',{p_device:device()});showDeviceState(next)}catch(e){$('accountDeviceRequestStatus').textContent=errorText(e)}
 }
 $('accountDeviceRequestForm').onsubmit=async event=>{
  event.preventDefault();const button=$('accountDeviceRequestSubmit');button.disabled=true;
  try{let token=device();if(!token){token=randomSecret();localStorage.setItem('flip_admin_device',token)}
   const next=await rpc('flip_admin_device_request',{p_device:token,p_name:$('accountDeviceName').value.trim()});showDeviceState(next);
   if(next.status==='approved')await openAccount();
  }catch(e){$('accountDeviceRequestStatus').textContent=errorText(e)}finally{button.disabled=false}
 };
 setInterval(async()=>{if(devicePollBusy||document.hidden||!identity?.owner||trusted||deviceState?.status!=='pending')return;devicePollBusy=true;try{await refreshDeviceStatus();if(deviceState?.status==='approved')await openAccount()}finally{devicePollBusy=false}},10000);
 $('accountOwnerSetup').onclick=()=>{$('accountMenu').showModal();redrawAccount()};
 $('accountLogout').onclick=logout;$('accountWaitingLogout').onclick=logout;
 $('accountImportYes').onclick=()=>migrationChoice?.(true);$('accountImportNo').onclick=()=>migrationChoice?.(false);
 $('accountUseCloud').onclick=async()=>{
  try{const remote=await rpc('flip_load');if(!remote.payload)throw Error('Kein Cloud-Speicherstand vorhanden.');
   localStorage.setItem('flip_recovery:'+identity.id+':'+Date.now(),JSON.stringify(store.snapshot()));activate(identity.id,remote.payload,remote.revision);
  }catch(e){message.textContent=errorText(e)}
 };
 $('accountMergeLocal').onclick=async()=>{
  try{const remote=await rpc('flip_load');const merged=core.mergeCards(remote.payload||{},store.snapshot());const revision=await rpc('flip_save',{p_payload:merged,p_revision:remote.revision});activate(identity.id,merged,revision)}catch(e){message.textContent=errorText(e)}
 };
 $('accountEnrollForm').onsubmit=async event=>{
  event.preventDefault();const token=randomSecret();
  try{
   // Write locally first, so a failed local write cannot lock out the only device.
   localStorage.setItem('flip_admin_device_pending',token);
   await rpc('flip_bind_admin_device',{p_device:token});
   localStorage.setItem('flip_admin_device',token);localStorage.removeItem('flip_admin_device_pending');await checkAdmin();$('accountMenu').close();await openAccount();
  }catch(e){$('accountMenuMessage').textContent=errorText(e)}
 };
 let registrationRevision=null,registrationDirty=false,registrationLoading=false,registrationSaving=false;
 async function loadRegistration(){
  if(!trusted||offlineMode||registrationLoading||registrationSaving||registrationDirty)return;
  registrationLoading=true;const owner=identity?.id;
  try{
   const settings=await rpc('flip_registration_settings',{p_device:device()});
   if(!trusted||offlineMode||identity?.id!==owner||registrationDirty)return;
   registrationRevision=settings.revision;$('accountAutoApprove').checked=settings.enabled===true;
   $('accountAutoApprove').disabled=false;$('accountRegistrationSave').disabled=false;
   $('accountRegistrationStatus').textContent=settings.enabled?'Aktiv · Neue Accounts werden sofort freigegeben.':'Aus · Neue Accounts warten auf deine Freigabe.';
  }catch(e){if(trusted)$('accountRegistrationStatus').textContent=errorText(e)}finally{registrationLoading=false}
 }
 $('accountAutoApprove').onchange=()=>{registrationDirty=true};
 $('accountRegistrationForm').onsubmit=async event=>{
  event.preventDefault();if(!trusted||offlineMode||registrationSaving||registrationRevision===null)return;
  registrationSaving=true;$('accountRegistrationSave').disabled=true;$('accountAutoApprove').disabled=true;
  try{
   const saved=await rpc('flip_registration_save',{p_device:device(),p_enabled:$('accountAutoApprove').checked===true,p_revision:registrationRevision});
   registrationRevision=saved.revision;registrationDirty=false;$('accountAutoApprove').checked=saved.enabled===true;
   $('accountRegistrationStatus').textContent=saved.enabled?'Gespeichert · Neue Accounts werden sofort freigegeben.':'Gespeichert · Neue Accounts warten auf deine Freigabe.';
  }catch(e){$('accountRegistrationStatus').textContent=errorText(e);if(String(e.message).includes('REGISTRATION_CONFLICT')){registrationRevision=null;registrationDirty=false}}
  finally{registrationSaving=false;$('accountRegistrationSave').disabled=!trusted||offlineMode||registrationRevision===null;$('accountAutoApprove').disabled=!trusted||offlineMode||registrationRevision===null}
 };
 async function adminRequests(){
  if(!can('view_requests'))return;
  if(trusted)loadRegistration();
  const list=$('accountRequests');list.replaceChildren();
  try{
   const requests=await rpc('flip_admin_requests',{p_device:device()});
   requestCount=requests.length;$('accountRequestCount').textContent=String(requestCount);redrawAccount();
   if(!requests.length)emptyState(list,'Alles erledigt','Neue Account-Anfragen erscheinen hier.');
   for(const user of requests){
    const row=document.createElement('div');row.className='account-request';const label=document.createElement('strong');label.textContent=user.username;row.append(label);
    for(const [title,approve] of [['Freigeben',true],['Ablehnen',false]]){if(!can(approve?'approve_accounts':'reject_accounts'))continue;const button=document.createElement('button');button.type='button';button.className='pill'+(approve?'':' secondary');button.textContent=title;button.onclick=async()=>{button.disabled=true;try{await rpc('flip_admin_decide',{p_device:device(),p_user:user.id,p_approve:approve});await adminRequests()}catch(e){$('accountAdminMessage').textContent=errorText(e);button.disabled=false}};row.append(button)}
    if(trusted){const remove=document.createElement('button');remove.type='button';remove.className='pill secondary account-danger';remove.textContent='Löschen';remove.onclick=()=>openAccountDeletion(user.username);row.append(remove)}
   list.append(row);
   }
  }catch(e){$('accountAdminMessage').textContent=errorText(e)}
 }

 let activeAdminTab='directory';
 function emptyState(container,title,description=''){
  const box=document.createElement('div');box.className='admin-empty';const strong=document.createElement('strong');strong.textContent=title;box.append(strong);if(description){const note=document.createElement('span');note.textContent=description;box.append(note)}container.append(box);
 }
 async function loadDevices(render=true){
  if(!trusted)return;
  try{const devices=await rpc('flip_admin_devices',{p_device:device()});deviceRequestCount=devices.filter(d=>d.status==='pending').length;$('accountDeviceTotal').textContent=String(devices.filter(d=>d.status==='approved').length);redrawAccount();if(!render)return;
   const list=$('accountDeviceList');list.replaceChildren();$('accountDevicesStatus').textContent='';
   for(const item of devices){const row=document.createElement('div');row.className='admin-device-card';row.dataset.status=item.status;
    const mark=document.createElement('span');mark.className='admin-avatar';mark.textContent=item.name.slice(0,2).toUpperCase();
    const info=document.createElement('div');info.className='admin-device-info';const name=document.createElement('strong'),meta=document.createElement('small');name.textContent=item.name+(item.current?' · Dieses Gerät':'');meta.textContent=({pending:'Wartet auf Freigabe',approved:'Freigegeben',revoked:'Gesperrt'})[item.status]+' · '+displayDate(item.requested_at);info.append(name,meta);
    if(item.status==='pending'){const code=document.createElement('span');code.className='admin-device-code';code.textContent=item.code.slice(0,4)+'–'+item.code.slice(4);info.append(code)}
    const actions=document.createElement('div');actions.className='admin-device-actions';
    if(!item.current&&item.status!=='revoked')for(const [title,approve] of item.status==='pending'?[['Freigeben',true],['Ablehnen',false]]:[['Zugriff entziehen',false]]){
     const button=document.createElement('button');button.type='button';button.className='pill'+(approve?'':' secondary');button.textContent=title;
     button.onclick=async()=>{if(!confirm(approve?'„'+item.name+'“ als Admin-Gerät freigeben? Prüfe den Code '+item.code.slice(0,4)+'–'+item.code.slice(4)+'. Das Gerät erhält vollen Admin-Zugriff.':item.status==='pending'?'Diese Geräteanfrage ablehnen?':'Diesem Gerät den Admin-Zugriff entziehen?'))return;button.disabled=true;try{await rpc('flip_admin_device_decide',{p_device:device(),p_id:item.id,p_approve:approve});await loadDevices()}catch(e){$('accountDevicesStatus').textContent=errorText(e);button.disabled=false}};actions.append(button);
    }
    row.append(mark,info,actions);list.append(row);
   }
   if(!devices.length)emptyState(list,'Keine Geräte');
  }catch(e){$('accountDevicesStatus').textContent=errorText(e)}
 }
 $('accountDevicesReload').onclick=()=>loadDevices();
 let deletingUsername=null,deletingAccount=false;
 function openAccountDeletion(username){
  if(!trusted||offlineMode||username===identity?.username)return;
  deletingUsername=username;$('accountDeleteName').textContent=username;$('accountDeleteConfirmation').value='';$('accountDeleteStatus').textContent='';$('accountDeleteSubmit').disabled=true;$('accountDeleteDialog').showModal();$('accountDeleteConfirmation').focus();
 }
 $('accountDeleteCancel').onclick=()=>{if(!deletingAccount)$('accountDeleteDialog').close()};
 $('accountDeleteConfirmation').oninput=()=>{$('accountDeleteSubmit').disabled=deletingAccount||$('accountDeleteConfirmation').value.trim()!==deletingUsername};
 $('accountDeleteForm').onsubmit=async event=>{
  event.preventDefault();if(!trusted||offlineMode||deletingAccount||!deletingUsername||$('accountDeleteConfirmation').value.trim()!==deletingUsername)return;
  deletingAccount=true;$('accountDeleteSubmit').disabled=true;$('accountDeleteCancel').disabled=true;
  try{
   await rpc('flip_admin_delete_user',{p_device:device(),p_username:deletingUsername,p_confirmation:$('accountDeleteConfirmation').value.trim()});
   $('accountDeleteDialog').close();$('accountDirectoryStatus').textContent='Account gelöscht.';deletingUsername=null;
   await adminDirectory(0);await adminRequests();window.FLIPBanners?.refresh();
  }catch(e){$('accountDeleteStatus').textContent=errorText(e)}
  finally{deletingAccount=false;$('accountDeleteCancel').disabled=false;$('accountDeleteSubmit').disabled=!trusted||offlineMode||!deletingUsername||$('accountDeleteConfirmation').value.trim()!==deletingUsername}
 };
 let directoryOffset=0,directoryTotal=0,directoryVersion=0,searchTimer=null;
 const displayDate=value=>{if(!value)return 'Noch keine';const date=new Date(value);return Number.isNaN(date.getTime())?'—':new Intl.DateTimeFormat('de-DE',{dateStyle:'short',timeStyle:'short'}).format(date)};
 async function adminDirectory(offset=0){
  const version=++directoryVersion;directoryOffset=offset;
  $('accountDirectoryStatus').textContent='Accounts werden geladen …';
  try{
   const result=await rpc('flip_admin_users',{p_device:device(),p_search:$('accountUserSearch').value.trim(),p_offset:offset});
   if(version!==directoryVersion)return;
   directoryTotal=Number(result.total)||0;$('accountPlayerTotal').textContent=String(directoryTotal);const rows=$('accountUserRows');rows.replaceChildren();
   for(const user of result.users){
    const row=document.createElement('tr');
    const cell=(text,kind='')=>{const td=document.createElement('td');if(kind){const tag=document.createElement('span');tag.className=kind;tag.textContent=text;if(kind==='admin-status-tag')tag.dataset.status=user.status;td.append(tag)}else td.textContent=text;row.append(td);return td};
    const userCell=cell('');const label=document.createElement('span');label.className='admin-user-identity';const avatar=document.createElement('span');avatar.className='admin-avatar';avatar.textContent=user.username.slice(0,2).toUpperCase();const username=document.createElement('span');username.textContent=user.username;label.append(avatar,username);userCell.append(label);
    if(can('view_roles'))cell(user.role_name||'Nutzer','admin-role-tag');
    if(can('view_usage'))cell(window.FLIPActivity.formatDuration(user.active_seconds));
    if(can('view_logins'))cell(displayDate(user.last_login));
    if(can('view_status')||can('ban_users')||can('unban_users'))cell(({approved:'Aktiv',pending:'Wartet',rejected:'Abgelehnt',banned:'Gesperrt'})[user.status]||'—','admin-status-tag');
    if(trusted||can('ban_users')||can('unban_users')){
     const action=document.createElement('td');action.className='account-user-actions';
     if(user.is_owner)action.textContent='Besitzer';
     else {
      if(trusted){const button=document.createElement('button');button.type='button';button.className='pill secondary';button.textContent='Rolle';button.setAttribute('aria-label','Rolle auswählen: '+user.username);button.onclick=()=>openRolePicker(user);action.append(button)}
      if(trusted){const remove=document.createElement('button');remove.type='button';remove.className='pill secondary account-danger';remove.textContent='Löschen';remove.setAttribute('aria-label','Account löschen: '+user.username);remove.onclick=()=>openAccountDeletion(user.username);action.append(remove)}
      const banned=user.status==='banned';
      if(user.username!==identity.username&&user.can_moderate&&['approved','banned'].includes(user.status)&&can(banned?'unban_users':'ban_users')){
       const button=document.createElement('button');button.type='button';button.className='pill secondary'+(banned?'':' account-danger');button.textContent=banned?'Entbannen':'Bannen';
       button.onclick=async()=>{if(!confirm(user.username+(banned?' wieder freischalten?':' bannen? Der Online-Zugriff wird gesperrt. Karten bleiben erhalten.')))return;button.disabled=true;try{await rpc('flip_user_ban',{p_device:device(),p_username:user.username,p_banned:!banned});await adminDirectory(directoryOffset)}catch(e){$('accountDirectoryStatus').textContent=errorText(e);button.disabled=false}};action.append(button);
      }
     }
     row.append(action);
    }
    rows.append(row);
   }
   $('accountDirectoryStatus').textContent=directoryTotal?`${directoryTotal} ${directoryTotal===1?'Account':'Accounts'} gefunden`:'Keine angemeldeten Accounts gefunden.';
   $('accountUsersPrevious').disabled=offset===0;$('accountUsersNext').disabled=offset+50>=directoryTotal;
   $('accountUsersPage').textContent=directoryTotal?`${offset+1}–${Math.min(offset+50,directoryTotal)} von ${directoryTotal}`:'0 Accounts';
  }catch(e){if(version===directoryVersion)$('accountDirectoryStatus').textContent=errorText(e)}
 }
 const permissionLabels={view_players:'Spielerübersicht',view_usage:'Nutzungszeit ansehen',view_logins:'Letzte Anmeldung ansehen',view_status:'Accountstatus ansehen',view_roles:'Rollen ansehen',view_requests:'Offene Anfragen ansehen',approve_accounts:'Accounts freigeben',reject_accounts:'Anfragen ablehnen',ban_users:'Nutzer bannen',unban_users:'Nutzer entbannen'};
 let roleCatalog=[],editingRole=null,roleTarget=null;
 async function loadRoles(){roleCatalog=await rpc('flip_roles',{p_device:device()});return roleCatalog}
 function renderRoles(){
  const list=$('accountRolesList');list.replaceChildren();$('accountRoleTotal').textContent=String(roleCatalog.length);
  for(const role of roleCatalog){const row=document.createElement('div');row.className='account-role-row';const top=document.createElement('div');top.className='admin-role-card-top';const mark=document.createElement('span');mark.className='admin-role-card-mark';mark.textContent=role.name.slice(0,1).toUpperCase();const info=document.createElement('div'),name=document.createElement('strong'),detail=document.createElement('small');name.textContent=role.name;detail.textContent=role.permissions.length+' von 10 Rechten';info.append(name,detail);top.append(mark,info);const tags=document.createElement('div');tags.className='admin-role-tags';for(const permission of role.permissions.slice(0,3)){const tag=document.createElement('span');tag.textContent=permissionLabels[permission];tags.append(tag)}if(role.permissions.length>3){const more=document.createElement('span');more.textContent='+'+(role.permissions.length-3);tags.append(more)}const edit=document.createElement('button');edit.type='button';edit.className='admin-role-edit';edit.textContent='Rolle bearbeiten →';edit.onclick=()=>editRole(role);row.append(top,tags,edit);list.append(row)}
  if(!roleCatalog.length)emptyState(list,'Deine erste Rolle','Erstelle eine Rolle mit passenden Rechten.');
 }
 function updatePermissionCount(){$('accountPermissionCount').textContent=document.querySelectorAll('#accountPermissions input:checked').length+' von 10 Rechten'}
 function closeRoleEditor(){$('accountRoleForm').hidden=true;$('accountRoleWorkspace').classList.remove('is-editing')}
 function editRole(role=null){editingRole=role?.id||null;$('accountRoleName').value=role?.name||'';$('accountRoleFormTitle').textContent=role?'Rolle bearbeiten':'Neue Rolle';for(const input of document.querySelectorAll('#accountPermissions input'))input.checked=role?.permissions.includes(input.value)||false;$('accountRoleForm').hidden=false;$('accountRoleWorkspace').classList.add('is-editing');updatePermissionCount();$('accountRoleName').focus()}
 for(const [value,title] of Object.entries(permissionLabels)){const label=document.createElement('label'),input=document.createElement('input'),text=document.createElement('span');input.type='checkbox';input.value=value;text.textContent=title;label.append(input,text);$(value.startsWith('view_')?'accountViewPermissions':'accountActionPermissions').append(label);
  input.onchange=()=>{const all=Array.from(document.querySelectorAll('#accountPermissions input'));const playerDeps=['view_usage','view_logins','view_status','view_roles','ban_users','unban_users'],requestDeps=['approve_accounts','reject_accounts'];if(input.checked){const base=playerDeps.includes(value)?'view_players':requestDeps.includes(value)?'view_requests':null;if(base)all.find(i=>i.value===base).checked=true}else if(value==='view_players'||value==='view_requests'){const dependencies=value==='view_players'?playerDeps:requestDeps;for(const other of all)if(dependencies.includes(other.value))other.checked=false}updatePermissionCount()};
 }
 $('accountNewRole').onclick=()=>editRole();$('accountRoleCancel').onclick=closeRoleEditor;
 $('accountRoleForm').onsubmit=async event=>{event.preventDefault();const button=$('accountRoleSave');button.disabled=true;try{const permissions=Array.from(document.querySelectorAll('#accountPermissions input:checked'),i=>i.value);await rpc('flip_role_save',{p_device:device(),p_id:editingRole,p_name:$('accountRoleName').value.trim(),p_permissions:permissions});await loadRoles();renderRoles();closeRoleEditor();$('accountRolesStatus').textContent='Rolle gespeichert.'}catch(e){$('accountRolesStatus').textContent=errorText(e)}finally{button.disabled=false}};
 function previewRole(){const role=roleCatalog.find(r=>r.id===$('accountRoleSelect').value),container=$('accountRolePreview');container.replaceChildren();for(const text of role?.permissions.length?role.permissions.map(p=>permissionLabels[p]):['Keine Verwaltungsrechte']){const tag=document.createElement('span');tag.textContent=text;container.append(tag)}}
 $('accountRoleSelect').onchange=previewRole;
 async function openRolePicker(user){
  roleTarget=user;$('accountRolePickerTitle').textContent='Rolle für '+user.username;$('accountRolePickerStatus').textContent='';
  try{await loadRoles();const select=$('accountRoleSelect');select.replaceChildren();for(const role of [{id:'',name:'Nutzer (keine Verwaltungsrechte)'},...roleCatalog]){const option=document.createElement('option');option.value=role.id;option.textContent=role.name;select.append(option)}select.value=user.role_id||'';previewRole();$('accountRolePicker').showModal()}catch(e){$('accountDirectoryStatus').textContent=errorText(e)}
 }
 $('accountAssignRoleForm').onsubmit=async event=>{event.preventDefault();$('accountAssignRole').disabled=true;try{await rpc('flip_role_assign',{p_device:device(),p_username:roleTarget.username,p_role:$('accountRoleSelect').value||null});$('accountRolePicker').close();await adminDirectory(directoryOffset)}catch(e){$('accountRolePickerStatus').textContent=errorText(e)}finally{$('accountAssignRole').disabled=false}};
 function setAdminTab(tab){
  if(['roles','devices','banners','debug'].includes(tab)&&!trusted)return;
  activeAdminTab=tab;
  if(tab==='directory'&&!can('view_players'))tab='requests';
  if(tab==='requests'&&!can('view_requests'))tab='directory';
  for(const [name,id] of [['directory','accountDirectory'],['requests','accountRequestSection'],['roles','accountRolesSection'],['devices','accountDevicesSection'],['banners','accountBannersSection'],['debug','debug']]){$(id).hidden=tab!==name;$(name==='directory'?'accountDirectoryTab':name==='requests'?'accountRequestsTab':name==='roles'?'accountRolesTab':name==='devices'?'accountDevicesTab':name==='banners'?'accountBannersTab':'accountDebugTab').setAttribute('aria-pressed',String(tab===name))}
  activeAdminTab=tab;
  if(tab==='banners')window.FLIPBanners?.openAdmin();else if(tab==='debug')window.renderDebug?.();else if(tab==='devices')loadDevices();else if(tab==='roles')loadRoles().then(renderRoles).catch(e=>$('accountRolesStatus').textContent=errorText(e));else if(tab==='directory')adminDirectory(0);else adminRequests();
 }
 $('accountDirectoryTab').onclick=()=>setAdminTab('directory');$('accountRequestsTab').onclick=()=>setAdminTab('requests');$('accountRolesTab').onclick=()=>setAdminTab('roles');$('accountDevicesTab').onclick=()=>setAdminTab('devices');$('accountBannersTab').onclick=()=>setAdminTab('banners');$('accountDebugTab').onclick=()=>setAdminTab('debug');
 $('accountUserSearch').oninput=()=>{clearTimeout(searchTimer);++directoryVersion;searchTimer=setTimeout(()=>adminDirectory(0),250)};
 $('accountUsersPrevious').onclick=()=>adminDirectory(Math.max(0,directoryOffset-50));$('accountUsersNext').onclick=()=>adminDirectory(directoryOffset+50);
 $('accountUsersReload').onclick=()=>adminDirectory(0);
 function openAdmin(tab='directory'){if(!hasPanel()||offlineMode)return;if(['roles','devices','banners','debug'].includes(tab)&&!trusted)return;$('accountMenu').close();$('accountAdminDialog').showModal();setAdminTab(tab);adminRequests();if(trusted)loadDevices(false)}
 $('accountAdmin').onclick=()=>openAdmin();$('accountAdminReload').onclick=adminRequests;
 window.addEventListener('flip-data-changed',()=>{clearTimeout(syncTimer);status('Lokal gespeichert');syncTimer=setTimeout(()=>flush().catch(()=>{}),800)});
 window.addEventListener('online',()=>{if(offlineMode)resumeOnlineAccount();else flush().catch(()=>{})});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flush().catch(()=>{})});
 window.addEventListener('storage',event=>{
  if(event.key==='flip_auth_session'){
   // Other tab logged out or switched accounts. Block stale writes immediately.
   const next=JSON.parse(event.newValue||'null');if(next?.user?.id!==session?.user?.id){ready=false;gate('waiting','Die Anmeldung wurde in einem anderen Tab geändert. Bitte lade diese Seite neu.');$('accountRefresh').onclick=()=>location.reload()}
  }
  if(identity&&event.key?.startsWith(`flip_user:${identity.id}:`)&&ready){ready=false;gate('waiting','Dein Account wurde in einem anderen Tab verändert. Lade diesen Tab neu, bevor du weiterlernst.');$('accountRefresh').onclick=()=>location.reload()}
 });
 setInterval(()=>{if(!offlineMode&&can('view_requests')&&!document.hidden)rpc('flip_admin_requests',{p_device:device()}).then(rows=>{requestCount=rows.length;$('accountRequestCount').textContent=String(requestCount);redrawAccount()}).catch(()=>{});if(!offlineMode&&trusted&&!document.hidden)loadDevices(activeAdminTab==='devices'&&$('accountAdminDialog').open)},30000);
 async function recheckIdentity(){
  if(!identity)return;
  if(offlineMode){if(navigator.onLine!==false)await resumeOnlineAccount();return}
  if(identity.owner&&!trusted){if(deviceState?.status==='pending')await refreshDeviceStatus();if(deviceState?.status==='approved')await openAccount();return}
  if(!ready)return;
  try{const next=await rpc('flip_identity');if(!next)return;const changed=JSON.stringify(identity)!==JSON.stringify(next);identity=next;
   if(identity.owner){await checkAdmin();if(!trusted){localStorage.removeItem('flip_verified:'+identity.id);ready=false;activity?.stop().catch(()=>{});for(const id of ['accountAdminDialog','accountRolePicker','accountMenu'])$(id).close();gate('waiting','Der Admin-Zugriff dieses Geräts wurde entzogen.');await refreshDeviceStatus();return}}
   if(identity.status!=='approved'){localStorage.removeItem('flip_verified:'+identity.id);ready=false;activity?.stop().catch(()=>{});for(const id of ['accountAdminDialog','accountRolePicker','accountMenu'])$(id).close();gate('waiting',identity.status==='banned'?'Dein Account ist gesperrt. Wende dich an Emoolio.':'Dein Account ist nicht freigegeben.');redrawAccount();return}
   redrawAccount();if(!hasPanel())$('accountAdminDialog').close();else if(changed&&$('accountAdminDialog').open)setAdminTab(can('view_players')?'directory':'requests');
  }catch{}
 }
 window.addEventListener('focus',recheckIdentity);setInterval(()=>{if(!document.hidden)recheckIdentity()},15000);
 $('accountRegister').onchange=()=>{$('accountSubmit').textContent=$('accountRegister').checked?'Account anfragen':'Anmelden';$('accountPassword').autocomplete=$('accountRegister').checked?'new-password':'current-password';$('accountPassword').minLength=$('accountRegister').checked?10:1};
 const isNetworkFailure=e=>/Failed to fetch|NetworkError|network request failed|TimeoutError|timed out|timeout|Load failed/i.test(String(e?.message||e));
 async function resumeOnlineAccount(){
  try{await openAccount()}catch(e){if(isNetworkFailure(e)&&openVerifiedOffline())return;offlineMode=false;ready=false;trusted=false;redrawAccount();gate('login',errorText(e))}
 }
 function openVerifiedOffline(){
  // Only a previously server-verified account can open its own cached cards.
  const user=session?.user?.id;if(!user)return false;
  let proof;try{proof=JSON.parse(localStorage.getItem('flip_verified:'+user)||'null')}catch{return false}
  if(!proof||proof.id!==user||typeof proof.username!=='string'||!Number.isFinite(proof.verifiedAt)||proof.verifiedAt<=0||store.revision(user)<1)return false;
  const cached=store.snapshot(user);if(!Object.keys(cached).length)return false;
  try{core.validateSnapshot(cached)}catch{return false}
  if(store.user!==user){sessionStorage.setItem('flip_active_user',user);location.reload();return true}
  identity={id:user,username:proof.username,owner:!!proof.owner,status:'approved',permissions:[],role_name:'Offline'};
  trusted=false;offlineMode=true;ready=true;store.ready();redrawAccount();closeGate();status('Offline · auf diesem Gerät gespeichert');return true;
 }
 redrawAccount();
 gate('login');sessionStorage.removeItem('flip_guest_started');
 if(!config.url||!config.publishableKey){message.textContent='Für den ersten Start ist eine Online-Anmeldung erforderlich.';return}
 try{
  const pending=localStorage.getItem('flip_admin_device_pending');if(pending&&!device())localStorage.setItem('flip_admin_device',pending);
  session=JSON.parse(localStorage.getItem('flip_auth_session')||'null');
  if(session)await openAccount();
 }catch(e){if(isNetworkFailure(e)&&openVerifiedOffline())return;gate('login',isNetworkFailure(e)?'Verbinde dich für die erste Anmeldung mit dem Internet.':errorText(e))}
})();
