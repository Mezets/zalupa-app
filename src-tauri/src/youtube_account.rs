//! Google authorization, isolated from local library and social account.
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine as _};
use sha2::{Digest, Sha256};
use std::{sync::{Mutex, atomic::{AtomicBool, Ordering}}, time::{Duration, Instant}};
use reqwest::Url;
use serde::{Deserialize,Serialize};
use super::session_store::{youtube_session_read,youtube_session_write,youtube_client_read,youtube_client_write};
use serde_json::Value;
const SCOPE: &str = "https://www.googleapis.com/auth/youtube.readonly";
const RATING_SCOPE: &str = "https://www.googleapis.com/auth/youtube.force-ssl";
fn youtube_error(status:u16, body:&Value)->String {
 let err=&body["error"];
 let reason=err["errors"].as_array().and_then(|a|a.first()).and_then(|v|v["reason"].as_str()).unwrap_or("");
 let detail=err["details"].as_array().and_then(|a|a.iter().find_map(|v|v["reason"].as_str())).unwrap_or("");
 let message=match (status,reason,detail) {
  (411,_,_)=>"Сервер отклонил длину запроса оценки. Обновите приложение.",
  (401,_,_)=>"Сеанс истёк. Войдите снова.",
  (403,"accessNotConfigured",_)| (403,_,"SERVICE_DISABLED")=>"API не включён или недоступен для проекта. Проверьте YouTube Data API v3 в Google Cloud.",
  (403,"quotaExceeded"|"dailyLimitExceeded"|"rateLimitExceeded"|"userRateLimitExceeded",_)| (429,_,_)=>"Лимит запросов YouTube. Проверьте квоту и повторите позже.",
  (403,"insufficientPermissions",_)| (403,_,"ACCESS_TOKEN_SCOPE_INSUFFICIENT")=>"Недостаточно разрешений YouTube. Проверьте выданный доступ.",
  (_,"youtubeSignupRequired",_)=>"Для этого аккаунта недоступен канал YouTube.",
  (403,_,_)=>"YouTube запретил запрос. Проверьте доступ аккаунта, API и квоту в Google Cloud.",
  _=>"Запрос не выполнен. Повторите позже.",
 };
 format!("YouTube API: {status}. {message}")
}
// Only a state-validated callback receives this fixed local page. Never echo the code or state.
fn callback_response(brand: &str) -> tiny_http::Response<std::io::Cursor<Vec<u8>>> {
 let icon: &[u8]=match brand {
  "snow"=>include_bytes!("../../src/brand-icons/favicon-snow.png"),
  "summer"=>include_bytes!("../../src/brand-icons/favicon-summer.png"),
  "autumn"=>include_bytes!("../../src/brand-icons/favicon-autumn.png"),
  "halloween"=>include_bytes!("../../src/brand-icons/favicon-halloween.png"),
  "rain"=>include_bytes!("../../src/brand-icons/favicon-rain.png"),
  "newyear"=>include_bytes!("../../src/brand-icons/favicon-newyear.png"),
  "miami"=>include_bytes!("../../src/brand-icons/favicon-miami.png"),
  _=>include_bytes!("../../src/brand-icons/favicon-default.png"),
 };
 let html=include_str!("oauth_callback.html").replace("{{ZM_FAVICON}}",&base64::engine::general_purpose::STANDARD.encode(icon));
 let mut response=tiny_http::Response::from_data(html.into_bytes());
 for (name,value) in [
  ("Content-Type","text/html; charset=utf-8"),
  ("Cache-Control","no-store, max-age=0"),
  ("Referrer-Policy","no-referrer"),
  ("X-Content-Type-Options","nosniff"),
  ("Content-Security-Policy","default-src 'none'; script-src 'sha256-+WfTAsbdiSrVTNkzNLerWyxzd+Ff2Qt+0yBBv4WFP7c='; style-src 'sha256-99s7TP8mEe9Yi9jg2stEEWLoNMHJPqfrF8wNLIfUjvg='; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"),
 ] { response.add_header(tiny_http::Header::from_bytes(name.as_bytes(),value.as_bytes()).expect("static callback header")); }
 response
}
static BUSY: AtomicBool = AtomicBool::new(false);
static SESSION: Mutex<Option<String>> = Mutex::new(None);
struct Busy;
impl Drop for Busy { fn drop(&mut self) { BUSY.store(false, Ordering::Release); } }
fn random() -> Result<String,String> { let mut b=[0u8;32]; getrandom::fill(&mut b).map_err(|_|"Нет безопасного генератора случайных чисел".to_string())?; Ok(URL_SAFE_NO_PAD.encode(b)) }
#[derive(Deserialize)] struct Token { access_token: String, scope: Option<String>, refresh_token: Option<String> }
#[derive(Deserialize,Serialize)] struct Saved {client_id:String,client_secret:String,refresh_token:String,#[serde(default)] can_rate:bool}
#[derive(Deserialize,Serialize)] struct OAuthClient {client_id:String,client_secret:String}
fn valid_client(c:&OAuthClient)->bool{c.client_id.ends_with(".apps.googleusercontent.com")&&c.client_id.len()<=250&&c.client_id.bytes().all(|b|b.is_ascii_alphanumeric()||b"-_.".contains(&b))&&!c.client_secret.trim().is_empty()&&c.client_secret.len()<=250&&!c.client_secret.chars().any(|c|matches!(c,'\r'|'\n'|'\0'))}
fn remember_client(app:&tauri::AppHandle,id:&str,secret:&str)->Result<(),String>{
 let c=OAuthClient{client_id:id.to_string(),client_secret:secret.to_string()};
 if !valid_client(&c){return Err("Некорректная конфигурация Google".into());}
 let raw=serde_json::to_string(&c).map_err(|_|"Ошибка конфигурации Google")?;
 youtube_client_write(app,&raw)
}
// First-run configuration stays in native code; the renderer never receives the secret.
fn parse_desktop_json(raw:&[u8])->Result<OAuthClient,String>{
 let raw=raw.strip_prefix(&[0xef,0xbb,0xbf]).unwrap_or(raw);
 let doc:Value=serde_json::from_slice(raw).map_err(|_|"Некорректный JSON Google")?;
 let installed=doc.get("installed").ok_or("Выберите JSON OAuth-клиента Desktop app, не Web или Android")?;
 let has_loopback=installed.get("redirect_uris").and_then(Value::as_array).is_some_and(|uris|uris.iter().filter_map(Value::as_str).any(|s|Url::parse(s).ok().is_some_and(|u|u.scheme()=="http"&&matches!(u.host_str(),Some("localhost"|"127.0.0.1"))&&u.username().is_empty()&&u.password().is_none())));
 let c:OAuthClient=serde_json::from_value(installed.clone()).map_err(|_|"В JSON нет данных Desktop OAuth-клиента")?;
 if !has_loopback{return Err("В Desktop OAuth JSON нет локального HTTP-адреса возврата (localhost или 127.0.0.1)".into());}
 if !valid_client(&c){return Err("В Desktop OAuth JSON некорректный client_id или client_secret".into());}
 Ok(c)
}
async fn pick_desktop_client(app:&tauri::AppHandle)->Result<OAuthClient,String>{
 use tauri_plugin_dialog::DialogExt;
 use std::io::Read;
 let handle=app.clone();
 let c=tauri::async_runtime::spawn_blocking(move || -> Result<OAuthClient,String>{
  let selected=handle.dialog().file().set_title("Выберите существующий Desktop OAuth JSON Google").add_filter("Google OAuth JSON", &["json"]).blocking_pick_file().ok_or("Настройка Google отменена. Для входа нужен Desktop OAuth JSON.")?;
  let path=selected.into_path().map_err(|_|"Не удалось открыть выбранный файл")?;
  let mut raw=Vec::new();std::fs::File::open(path).map_err(|_|"Не удалось открыть OAuth JSON")?.take(65537).read_to_end(&mut raw).map_err(|_|"Не удалось прочитать OAuth JSON")?;
  if raw.len()>65536{return Err("OAuth JSON слишком большой".into());}
  parse_desktop_json(&raw)
 }).await.map_err(|_|"Не удалось открыть настройку Google")??;
 remember_client(app,&c.client_id,&c.client_secret).map_err(|_|"JSON принят, но Windows не смогла сохранить конфигурацию Google в защищённом хранилище".to_string())?;
 Ok(c)
}
#[tauri::command]
pub async fn yt_account_configure(app:tauri::AppHandle)->Result<(),String>{
 if BUSY.swap(true,Ordering::AcqRel){return Err("Вход уже выполняется".into());}let _busy=Busy;
 pick_desktop_client(&app).await.map(|_|())
}
#[tauri::command]
pub async fn yt_account_connect(app:tauri::AppHandle,client_id:String,client_secret:String,remember:Option<bool>,brand:Option<String>,allow_rating:Option<bool>)->Result<Value,String>{
 if BUSY.swap(true,Ordering::AcqRel){return Err("Вход уже выполняется".into());} let _busy=Busy;
 let (client_id,client_secret)=if client_id.is_empty()&&client_secret.is_empty(){
  let embedded=OAuthClient{client_id:option_env!("ZM_YOUTUBE_DESKTOP_CLIENT_ID").unwrap_or("").to_string(),client_secret:option_env!("ZM_YOUTUBE_DESKTOP_CLIENT_SECRET").unwrap_or("").to_string()};
  let config=youtube_client_read(&app).ok().flatten().and_then(|raw|serde_json::from_str::<OAuthClient>(&raw).ok()).filter(valid_client).or_else(||valid_client(&embedded).then_some(embedded));
  let config=config.or_else(||youtube_session_read(&app).ok().flatten().and_then(|raw|serde_json::from_str::<OAuthClient>(&raw).ok()).filter(valid_client));
  let c=match config{Some(c)=>c,None=>pick_desktop_client(&app).await?};
  (c.client_id,c.client_secret)
 }else{(client_id,client_secret)};
 let remember=remember.unwrap_or(false); let requested_scope=if allow_rating.unwrap_or(false){RATING_SCOPE}else{SCOPE};
 if client_id.is_empty() || client_secret.is_empty(){return Err("Вход не настроен: нужны данные OAuth-клиента Desktop app. Разработчик должен настроить Google Cloud перед сборкой.".into());}
 if !client_id.ends_with(".apps.googleusercontent.com") || client_id.len()>250 || !client_id.bytes().all(|b|b.is_ascii_alphanumeric()||b"-_.".contains(&b)) || client_secret.is_empty() || client_secret.len()>250 {return Err("Нужны данные OAuth-клиента Desktop app".into());}
 let state=random()?; let verifier=random()?; let challenge=URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
 let callback=tauri::async_runtime::spawn_blocking({let state=state.clone();let id=client_id.clone();move || -> Result<(String,String),String>{
  let server=tiny_http::Server::http("127.0.0.1:0").map_err(|_|"Не удалось открыть локальный callback".to_string())?;
  let port=server.server_addr().to_ip().ok_or("Нет локального адреса")?.port();let redirect=format!("http://127.0.0.1:{port}/oauth2callback");
  let mut url=Url::parse("https://accounts.google.com/o/oauth2/v2/auth").unwrap();url.query_pairs_mut().extend_pairs([("client_id",id.as_str()),("redirect_uri",redirect.as_str()),("response_type","code"),("scope",requested_scope),("state",state.as_str()),("code_challenge",challenge.as_str()),("code_challenge_method","S256"),("access_type",if remember{"offline"}else{"online"}),("prompt",if remember{"consent select_account"}else{"select_account"})]);
  super::open_url(url.to_string())?;let end=Instant::now()+Duration::from_secs(180);
  while Instant::now()<end {let Some(req)=server.recv_timeout(Duration::from_secs(1)).map_err(|_|"Ошибка callback")? else {continue};
   let target=Url::parse(&format!("http://127.0.0.1:{port}{}",req.url()));
   let valid=target.as_ref().ok().filter(|u|u.path()=="/oauth2callback" && req.method()==&tiny_http::Method::Get).map(|u|u.query_pairs().into_owned().collect::<std::collections::HashMap<_,_>>());
   if let Some(q)=valid {if q.get("state")==Some(&state){let code=q.get("code").filter(|c|!c.is_empty()).cloned();let _=req.respond(callback_response(brand.as_deref().unwrap_or("default")));return code.map(|c|(c,redirect)).ok_or_else(||match q.get("error").map(String::as_str){Some("access_denied")=>"Google не предоставил доступ. Проверьте согласие и ограничения аккаунта.",Some("invalid_client")|Some("unauthorized_client")=>"Google отклонил OAuth-клиент. Проверьте регистрацию приложения.",Some("temporarily_unavailable")|Some("server_error")=>"Google временно недоступен.",_=>"Вход не завершён: Google не вернул код подтверждения."}.into());}}
   let _=req.respond(tiny_http::Response::from_string("Invalid callback").with_status_code(400));
  } Err("Время входа истекло".into())
 }}).await;
 super::show_main(&app);
 let (code,redirect)=callback.map_err(|_|"Ошибка задачи входа")??;
 let client=client()?; let r=client.post("https://oauth2.googleapis.com/token").form(&[("client_id",client_id.as_str()),("client_secret",client_secret.as_str()),("code",code.as_str()),("code_verifier",verifier.as_str()),("redirect_uri",redirect.as_str()),("grant_type","authorization_code")]).send().await.map_err(|_|"Google недоступен")?;
 if !r.status().is_success(){let status=r.status();let error=r.json::<Value>().await.ok();let code=error.as_ref().and_then(|v|v.get("error")).and_then(Value::as_str);return Err(match code{Some("invalid_client")|Some("unauthorized_client")=>"Google отклонил OAuth-клиент. Проверьте Desktop client ID и secret.".into(),Some("invalid_grant")=>"Код подтверждения недействителен или истёк. Повторите вход.".into(),_=>format!("Google не завершил вход (HTTP {}). Проверьте настройку OAuth.",status.as_u16())});}let token:Token=r.json().await.map_err(|_|"Некорректный ответ Google")?;
 let scopes=token.scope.as_deref().unwrap_or("");
 let can_rate=scopes.split_whitespace().any(|s|s==RATING_SCOPE);
 if !can_rate&&!scopes.split_whitespace().any(|s|s==SCOPE){return Err("Не предоставлен доступ к YouTube".into());}
 let _=remember_client(&app,&client_id,&client_secret);
 // Replace or clear the previous account only after successful authorization.
 let remembered=if remember{if let Some(refresh_token)=token.refresh_token{serde_json::to_string(&Saved{client_id,client_secret,refresh_token,can_rate}).ok().map(|s|youtube_session_write(&app,Some(&s)).is_ok()).unwrap_or(false)}else{false}}else{false};
 #[cfg(target_os="windows")] if !remembered {youtube_session_write(&app,None)?;}
 *SESSION.lock().map_err(|_|"Ошибка сеанса")?=Some(token.access_token);super::show_main(&app);Ok(serde_json::json!({"connected":true,"remembered":remembered,"canRate":can_rate}))
}
#[tauri::command]
pub async fn yt_account_restore(app:tauri::AppHandle)->Result<Value,String>{
 if BUSY.swap(true,Ordering::AcqRel){return Err("Вход уже выполняется".into());}let _busy=Busy;
 let Some(raw)=youtube_session_read(&app)? else{return Ok(serde_json::json!({"connected":false}));};
 let mut saved:Saved=serde_json::from_str(&raw).map_err(|_|"Некорректный сохранённый вход")?;
 // Migrate the client even if the old refresh token has expired. Never store the token in the client file.
 if youtube_client_read(&app).ok().flatten().is_none(){let _=remember_client(&app,&saved.client_id,&saved.client_secret);}
 let r=client()?.post("https://oauth2.googleapis.com/token").form(&[("client_id",saved.client_id.as_str()),("client_secret",saved.client_secret.as_str()),("refresh_token",saved.refresh_token.as_str()),("grant_type","refresh_token")]).send().await.map_err(|_|"Не удалось восстановить вход: Google недоступен")?;
 if !r.status().is_success(){if r.status().as_u16()==400||r.status().as_u16()==401{youtube_session_write(&app,None)?;}return Err("Не удалось восстановить вход. Войдите заново.".into());}
 let token:Token=r.json().await.map_err(|_|"Некорректный ответ Google")?;
 let can_rate=token.scope.as_deref().map_or(saved.can_rate,|s|s.split_whitespace().any(|v|v==RATING_SCOPE));
 if !can_rate&&token.scope.as_ref().is_some_and(|s|!s.split_whitespace().any(|v|v==SCOPE)){youtube_session_write(&app,None)?;return Err("Нет доступа к YouTube".into());}
 if token.refresh_token.is_some()||can_rate!=saved.can_rate {
  if let Some(refresh_token)=token.refresh_token{saved.refresh_token=refresh_token;}
  saved.can_rate=can_rate;
  let s=serde_json::to_string(&saved).map_err(|_|"Ошибка сохранения входа")?;youtube_session_write(&app,Some(&s))?;
 }
 *SESSION.lock().map_err(|_|"Ошибка сеанса")?=Some(token.access_token);Ok(serde_json::json!({"connected":true,"remembered":true,"canRate":can_rate}))
}
fn client()->Result<reqwest::Client,String>{reqwest::Client::builder().timeout(Duration::from_secs(20)).redirect(reqwest::redirect::Policy::none()).build().map_err(|_|"Ошибка HTTP".into())}
// Public iTunes metadata only. Never forward a Google token or cookies.
static DISCOVERY_LAST: Mutex<Option<Instant>> = Mutex::new(None);
async fn discovery_search(entity:Option<String>,query:Option<String>,lookup:bool)->Result<Value,String>{
 let entity=entity.filter(|s|matches!(s.as_str(),"song"|"album"|"musicArtist")).ok_or("Неизвестный тип каталога")?;
 let query=query.filter(|s|!s.trim().is_empty()&&s.chars().count()<=180&&!s.chars().any(char::is_control)).ok_or("Некорректный запрос каталога")?;
 if lookup && (!matches!(entity.as_str(),"song"|"album") || query.len()>16 || !query.bytes().all(|b|b.is_ascii_digit()) || query.parse::<u64>().map_or(true,|n|n==0||n>9_007_199_254_740_991)){return Err("Некорректный ID каталога".into());}
 {
  let mut last=DISCOVERY_LAST.lock().map_err(|_|"Ошибка каталога")?;
  if last.as_ref().is_some_and(|t|t.elapsed()<Duration::from_millis(3200)){return Err("Слишком частые запросы каталога. Повторите поиск чуть позже.".into());}
  *last=Some(Instant::now());
 }
 let mut url=Url::parse(if lookup{"https://itunes.apple.com/lookup"}else{"https://itunes.apple.com/search"}).unwrap();
 url.query_pairs_mut().extend_pairs([(if lookup{"id"}else{"term"},query.trim()),("media","music"),("entity",entity.as_str()),("explicit","No"),("limit",if lookup{"100"}else{"30"}),("country","US")]);
 let mut response=client()?.get(url).send().await.map_err(|_|"Каталог iTunes недоступен")?;
 if !response.status().is_success(){return Err(format!("Каталог iTunes: HTTP {}",response.status().as_u16()));}
 let mut bytes=Vec::new();while let Some(chunk)=response.chunk().await.map_err(|_|"Не удалось загрузить каталог")?{if bytes.len()+chunk.len()>2_000_000{return Err("Ответ каталога слишком большой".into());}bytes.extend_from_slice(&chunk);}
 serde_json::from_slice(&bytes).map_err(|_|"Некорректный ответ каталога".into())
}
#[tauri::command]
pub async fn yt_account_data(app:tauri::AppHandle,kind:String, playlist:Option<String>, page:Option<String>, query:Option<String>, rating:Option<String>)->Result<Value,String>{
 if kind=="discovery"||kind=="discoveryLookup"{return discovery_search(playlist,query,kind=="discoveryLookup").await;}
 let token=SESSION.lock().map_err(|_|"Ошибка сеанса")?.clone().ok_or("Войдите в Google")?;
 if kind=="artwork" {
  let id=query.filter(|s|s.len()==11&&s.bytes().all(|b|b.is_ascii_alphanumeric()||b"-_".contains(&b))).ok_or("Некорректный ID видео")?;
  let mut response=client()?.get(format!("https://i.ytimg.com/vi/{id}/hqdefault.jpg")).send().await.map_err(|_|"Обложка недоступна")?;
  if !response.status().is_success()||response.content_length().is_some_and(|n|n>1_000_000){return Err("Обложка недоступна".into());}
  let mut data=Vec::new();while let Some(chunk)=response.chunk().await.map_err(|_|"Обложка недоступна")?{if data.len()+chunk.len()>1_000_000{return Err("Обложка слишком большая".into());}data.extend_from_slice(&chunk);}
  if !data.starts_with(&[0xff,0xd8,0xff])||SESSION.lock().map_err(|_|"Ошибка сеанса")?.as_deref()!=Some(token.as_str()){return Err("Обложка недоступна".into());}
  return Ok(serde_json::json!({"artwork":format!("data:image/jpeg;base64,{}",base64::engine::general_purpose::STANDARD.encode(data))}));
 }
 let mut url=Url::parse("https://www.googleapis.com/youtube/v3/").unwrap();
 if kind=="rating"||kind=="rate" {
  let id=query.filter(|s|s.len()==11&&s.bytes().all(|b|b.is_ascii_alphanumeric()||b"-_".contains(&b))).ok_or("Некорректный ID видео")?;
  let http=client()?;
  let request=if kind=="rate" {
   let rating=rating.as_deref().filter(|r|matches!(*r,"like"|"none")).ok_or("Некорректная оценка")?;
   url.set_path("/youtube/v3/videos/rate");
   url.query_pairs_mut().append_pair("id",&id).append_pair("rating",rating);
   http.post(url).header(reqwest::header::CONTENT_LENGTH,"0").body(Vec::<u8>::new())
  }else{
   url.set_path("/youtube/v3/videos/getRating");
   url.query_pairs_mut().append_pair("id",&id);
   http.get(url)
  };
  let response=check_response(&app,&token,request.bearer_auth(&token).send().await.map_err(|_|"YouTube недоступен")?).await?;
  return if kind=="rate"{if response.status().as_u16()!=204{return Err("YouTube не подтвердил изменение оценки".into());}Ok(serde_json::json!({}))}else{response.json().await.map_err(|_|"Некорректный ответ YouTube".into())};
 }
 if kind=="channel" {
  let id=query.filter(|s|s.len()==24&&s.starts_with("UC")&&s.bytes().all(|b|b.is_ascii_alphanumeric()||b"-_".contains(&b))).ok_or("Некорректный ID канала")?;
  url.set_path("/youtube/v3/channels");url.query_pairs_mut().append_pair("part","snippet").append_pair("id",&id);
  let response=client()?.get(url).bearer_auth(&token).send().await.map_err(|_|"YouTube недоступен")?;
  return check_response(&app,&token,response).await?.json().await.map_err(|_|"Некорректный ответ YouTube".into());
 }
 if kind=="details" {
  let ids=query.filter(|s|!s.is_empty()&&s.len()<=239&&s.split(',').count()<=20&&s.split(',').all(|id|id.len()==11&&id.bytes().all(|b|b.is_ascii_alphanumeric()||b"-_".contains(&b)))).ok_or("Некорректные ID видео")?;
  url.set_path("/youtube/v3/videos");url.query_pairs_mut().append_pair("part","snippet,status,contentDetails").append_pair("id",&ids);
  let response=client()?.get(url).bearer_auth(&token).send().await.map_err(|_|"YouTube недоступен")?;
  return check_response(&app,&token,response).await?.json().await.map_err(|_|"Некорректный ответ YouTube".into());
 }
 let path=match kind.as_str(){"profile"=>"channels","playlists"=>"playlists","items"=>"playlistItems","likes"=>"videos","search"=>"search",_=>return Err("Неизвестный запрос".into())};url.set_path(&format!("/youtube/v3/{path}"));
 {let mut q=url.query_pairs_mut();q.append_pair("part",if kind=="likes"{"snippet,status,contentDetails"}else if kind=="search"||kind=="profile"{"snippet"}else{"snippet,contentDetails"}).append_pair("maxResults",if kind=="search"{"20"}else{"50"});match kind.as_str(){"playlists"|"profile"=>{q.append_pair("mine","true");},"likes"=>{q.append_pair("myRating","like");},"search"=>{let text=query.filter(|s|!s.trim().is_empty()&&s.chars().count()<=180).ok_or("Некорректный запрос")?;q.append_pair("q",text.trim()).append_pair("type","video").append_pair("videoCategoryId","10").append_pair("videoEmbeddable","true").append_pair("videoSyndicated","true").append_pair("safeSearch","strict");},_=>{let p=playlist.filter(|p|p.len()<=150&&!p.is_empty()&&p.bytes().all(|b|b.is_ascii_alphanumeric()||b"-_".contains(&b))).ok_or("Некорректный плейлист")?;q.append_pair("playlistId",&p);}}if let Some(p)=page.filter(|p|p.len()<=1000){q.append_pair("pageToken",&p);}}
 let response=client()?.get(url).bearer_auth(&token).send().await.map_err(|_|"YouTube недоступен")?;
 check_response(&app,&token,response).await?.json().await.map_err(|_|"Некорректный ответ YouTube".into())
}
async fn check_response(app:&tauri::AppHandle,token:&str,response:reqwest::Response)->Result<reqwest::Response,String>{
 let status=response.status();
 if !status.is_success(){
  if status.as_u16()==401{
   let mut session=SESSION.lock().map_err(|_|"Ошибка сеанса")?;
   if session.as_deref()==Some(token){*session=None;#[cfg(target_os="windows")] youtube_session_write(app,None)?;}
  }
  let body=response.json::<Value>().await.unwrap_or(Value::Null);
  return Err(youtube_error(status.as_u16(),&body));
 }
 if SESSION.lock().map_err(|_|"Ошибка сеанса")?.as_deref()!=Some(token){return Err("Сеанс завершён".into());}
 Ok(response)
}
#[tauri::command]
pub async fn yt_account_disconnect(app:tauri::AppHandle)->Result<(),String>{
 if BUSY.load(Ordering::Acquire){return Err("Дождитесь завершения входа".into());}
 let saved=youtube_session_read(&app).ok().flatten().and_then(|s|serde_json::from_str::<Saved>(&s).ok());let token=SESSION.lock().map_err(|_|"Ошибка сеанса")?.take();
 #[cfg(target_os="windows")] youtube_session_write(&app,None)?;
 if let Some(token)=saved.map(|s|s.refresh_token).or(token){let r=client()?.post("https://oauth2.googleapis.com/revoke").form(&[("token",token)]).send().await.map_err(|_|"Локальный сеанс удалён; отзовите доступ в настройках Google")?;if !r.status().is_success(){return Err("Локальный сеанс удалён; отзовите доступ в настройках Google".into());}}Ok(())
}
