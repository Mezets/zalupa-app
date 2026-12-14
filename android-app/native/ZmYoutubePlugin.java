package com.zalupamusic.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.identity.*;
import com.google.android.gms.common.api.Scope;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.GoogleApiAvailability;
import java.util.Collections;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name="ZmYoutube")
public class ZmYoutubePlugin extends Plugin {
    private static final String SCOPE="https://www.googleapis.com/auth/youtube.readonly";
    private static final String RATING_SCOPE="https://www.googleapis.com/auth/youtube.force-ssl";
    private volatile String token;
    private PluginCall pending;
    private java.io.File rememberedFile(boolean canRate){return new java.io.File(getContext().getNoBackupFilesDir(),canRate?"youtube-remember-rating":"youtube-remember-login");}
    private boolean mark(boolean remember,boolean canRate){try{java.io.File f=rememberedFile(canRate);return remember?(f.exists()||f.createNewFile()):(!f.exists()||f.delete());}catch(Exception e){return false;}}
    private boolean clearRemembered(){return mark(false,false)&mark(false,true);}
    @PluginMethod public void restore(PluginCall call){
        getActivity().runOnUiThread(()->{
            if(pending!=null){call.reject("Вход уже выполняется");return;}
            boolean canRate=rememberedFile(true).exists();
            if(!canRate&&!rememberedFile(false).exists()){JSObject o=new JSObject();o.put("connected",false);call.resolve(o);return;}
            pending=call;
            try{client().authorize(AuthorizationRequest.builder().setRequestedScopes(Collections.singletonList(new Scope(canRate?RATING_SCOPE:SCOPE))).build())
                .addOnSuccessListener(result->{if(result.hasResolution()){clearRemembered();fail("Подтвердите вход в Google заново");}else finish(result);})
                .addOnFailureListener(e->fail("Не удалось восстановить вход в Google"));}
            catch(Exception e){fail("Google Play Services недоступны");}
        });
    }
    private AuthorizationClient client(){return Identity.getAuthorizationClient(getActivity());}
    private String googleError(Exception e){
        if(e instanceof ApiException){int code=((ApiException)e).getStatusCode();
            switch(code){case 10:return "Google: ошибка регистрации приложения (10). Проверьте Android OAuth, имя пакета и SHA-1 подписи APK.";case 7:return "Google: ошибка сети (7). Повторите вход.";case 12501:return "Вход отменён (12501).";case 12502:return "Вход уже выполняется (12502).";default:return "Google не завершил вход (код "+code+"). Проверьте доступ к YouTube и регистрацию приложения.";}}
        return "Google не завершил вход. Проверьте Google Play Services и регистрацию Android OAuth.";
    }
    @PluginMethod public void connect(PluginCall call){
        getActivity().runOnUiThread(()->{
            if(pending!=null){call.reject("Вход уже выполняется");return;}
            int services=GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(getContext());
            if(services!=0){call.reject("Google Play Services недоступны (код "+services+").");return;}
            if(!clearRemembered()){call.reject("Не удалось очистить прежний вход");return;}pending=call;
            try {
                client().authorize(AuthorizationRequest.builder().setRequestedScopes(Collections.singletonList(new Scope(call.getBoolean("allowRating",false)?RATING_SCOPE:SCOPE))).build())
                .addOnSuccessListener(result->{
                    if(result.hasResolution()){
                        try {((MainActivity)getActivity()).launchYoutubeAuthorization(result.getPendingIntent(), response -> {
                            if(pending==null)return;
                            Intent data=response.getData();
                            if(data!=null){try{AuthorizationResult authorization=client().getAuthorizationResultFromIntent(data);if(response.getResultCode()==Activity.RESULT_OK){finish(authorization);return;}}catch(Exception e){fail(googleError(e));return;}}
                            fail(response.getResultCode()==Activity.RESULT_CANCELED?"Google не завершил подтверждение. Повторите вход; если окно закрывается сразу, проверьте Android OAuth и SHA-1 APK.":"Google не вернул подтверждение.");
                        });}
                        catch(Exception e){fail("Не удалось открыть окно Google");}
                    }else finish(result);
                }).addOnFailureListener(e->fail(googleError(e)));
            }catch(Exception e){fail("Google Play Services недоступны");}
        });
    }
    private void fail(String msg){PluginCall c=pending;pending=null;if(c!=null)c.reject(msg);}
    private void finish(AuthorizationResult result){
        if(pending==null)return;
        boolean canRate=result.getGrantedScopes().contains(RATING_SCOPE);
        if(result.getAccessToken()==null||(!canRate&&!result.getGrantedScopes().contains(SCOPE))){fail("Не предоставлен доступ к YouTube");return;}
        token=result.getAccessToken();PluginCall c=pending;pending=null;boolean remember=c.getBoolean("remember",rememberedFile(true).exists()||rememberedFile(false).exists());JSObject o=new JSObject();o.put("connected",true);o.put("remembered",remember&&mark(true,canRate));o.put("canRate",canRate);c.resolve(o);
    }
    private static String youtubeError(int status, HttpsURLConnection connection){
        String reason="", detail="";
        try(InputStream input=connection.getErrorStream();ByteArrayOutputStream output=new ByteArrayOutputStream()){
            if(input!=null){byte[] buf=new byte[4096];int n;while((n=input.read(buf))!=-1){if(output.size()+n>65536)break;output.write(buf,0,n);}
                org.json.JSONObject err=new org.json.JSONObject(output.toString(StandardCharsets.UTF_8.name())).optJSONObject("error");
                if(err!=null){org.json.JSONArray a=err.optJSONArray("errors"),d=err.optJSONArray("details");if(a!=null&&a.optJSONObject(0)!=null)reason=a.optJSONObject(0).optString("reason","");if(d!=null)for(int i=0;i<d.length();i++){org.json.JSONObject item=d.optJSONObject(i);if(item!=null&&!item.optString("reason","").isEmpty()){detail=item.optString("reason");break;}}}
            }
        }catch(Exception ignored){}
        String message;
        if(status==411)message="Сервер отклонил длину запроса оценки. Обновите приложение.";
        else if(status==401)message="Сеанс истёк. Войдите снова.";
        else if(status==403&&(reason.equals("accessNotConfigured")||detail.equals("SERVICE_DISABLED")))message="API не включён или недоступен для проекта. Проверьте YouTube Data API v3 в Google Cloud.";
        else if(status==429||(status==403&&java.util.Arrays.asList("quotaExceeded","dailyLimitExceeded","rateLimitExceeded","userRateLimitExceeded").contains(reason)))message="Лимит запросов YouTube. Проверьте квоту и повторите позже.";
        else if(status==403&&(reason.equals("insufficientPermissions")||detail.equals("ACCESS_TOKEN_SCOPE_INSUFFICIENT")))message="Недостаточно разрешений YouTube. Проверьте выданный доступ.";
        else if(reason.equals("youtubeSignupRequired"))message="Для этого аккаунта недоступен канал YouTube.";
        else if(status==403)message="YouTube запретил запрос. Проверьте доступ аккаунта, API и квоту в Google Cloud.";
        else message="Запрос не выполнен. Повторите позже.";
        return "YouTube API: "+status+". "+message;
    }
    // Independent public metadata search; no Google authorization header.
    private static long discoveryLast=-3200L;
    private void discovery(PluginCall call,boolean lookup){
        final String entity=call.getString("playlist",""),query=call.getString("query","").trim();
        if(!java.util.Arrays.asList("song","album","musicArtist").contains(entity)||query.isEmpty()||query.codePointCount(0,query.length())>180||query.codePoints().anyMatch(Character::isISOControl)){call.reject("Некорректный запрос каталога");return;}
        if(lookup&&(!java.util.Arrays.asList("song","album").contains(entity)||!query.matches("[1-9][0-9]{0,15}")||Long.parseLong(query)>9007199254740991L)){call.reject("Некорректный ID каталога");return;}
        synchronized(ZmYoutubePlugin.class){long now=android.os.SystemClock.elapsedRealtime();if(now-discoveryLast<3200){call.reject("Слишком частые запросы каталога. Повторите поиск чуть позже.");return;}discoveryLast=now;}
        final String url=Uri.parse(lookup?"https://itunes.apple.com/lookup":"https://itunes.apple.com/search").buildUpon().appendQueryParameter(lookup?"id":"term",query).appendQueryParameter("media","music").appendQueryParameter("entity",entity).appendQueryParameter("explicit","No").appendQueryParameter("limit",lookup?"100":"30").appendQueryParameter("country","US").build().toString();
        new Thread(()->{HttpsURLConnection connection=null;try{
            connection=(HttpsURLConnection)new URL(url).openConnection();connection.setConnectTimeout(15000);connection.setReadTimeout(20000);connection.setInstanceFollowRedirects(false);connection.setUseCaches(false);
            int status=connection.getResponseCode();if(status!=200){call.reject("Каталог iTunes: HTTP "+status);return;}
            try(InputStream input=connection.getInputStream();ByteArrayOutputStream output=new ByteArrayOutputStream()){
                byte[] buffer=new byte[8192];int n;while((n=input.read(buffer))!=-1){if(output.size()+n>2000000)throw new java.io.IOException("Response too large");output.write(buffer,0,n);}call.resolve(new JSObject(output.toString(StandardCharsets.UTF_8.name())));
            }
        }catch(Exception e){call.reject("Каталог iTunes недоступен");}finally{if(connection!=null)connection.disconnect();}}).start();
    }
    @PluginMethod public void data(PluginCall call){
        final String session=token,kind=call.getString("kind",""),playlist=call.getString("playlist",""),page=call.getString("page","");
        if(kind.equals("discovery")||kind.equals("discoveryLookup")){discovery(call,kind.equals("discoveryLookup"));return;}
        if(session==null){call.reject("Войдите в Google");return;}
        if(kind.equals("artwork")){
            final String id=call.getString("query","");if(!id.matches("[A-Za-z0-9_-]{11}")){call.reject("Некорректный ID видео");return;}
            new Thread(()->{HttpsURLConnection connection=null;try{
                connection=(HttpsURLConnection)new URL("https://i.ytimg.com/vi/"+id+"/hqdefault.jpg").openConnection();connection.setConnectTimeout(10000);connection.setReadTimeout(10000);connection.setInstanceFollowRedirects(false);connection.setUseCaches(false);
                if(connection.getResponseCode()!=200||connection.getContentLength()>1000000)throw new java.io.IOException("Artwork unavailable");
                try(InputStream input=connection.getInputStream();ByteArrayOutputStream output=new ByteArrayOutputStream()){
                    byte[] buffer=new byte[8192];int n;while((n=input.read(buffer))!=-1){if(output.size()+n>1000000)throw new java.io.IOException("Artwork too large");output.write(buffer,0,n);}
                    byte[] data=output.toByteArray();if(data.length<3||(data[0]&255)!=255||(data[1]&255)!=216||(data[2]&255)!=255||!session.equals(token))throw new java.io.IOException("Artwork unavailable");
                    JSObject result=new JSObject();result.put("artwork","data:image/jpeg;base64,"+android.util.Base64.encodeToString(data,android.util.Base64.NO_WRAP));call.resolve(result);
                }
            }catch(Exception e){call.reject("Обложка недоступна");}finally{if(connection!=null)connection.disconnect();}}).start();return;
        }
        final boolean write=kind.equals("rate");
        final String url;
        if(write||kind.equals("rating")){
            String id=call.getString("query","");
            if(!id.matches("[A-Za-z0-9_-]{11}")){call.reject("Некорректный ID видео");return;}
            Uri.Builder u=Uri.parse("https://www.googleapis.com/youtube/v3/videos/"+(write?"rate":"getRating")).buildUpon().appendQueryParameter("id",id);
            if(write){
                String rating=call.getString("rating","");
                if(!rating.equals("like")&&!rating.equals("none")){call.reject("Некорректная оценка");return;}
                u.appendQueryParameter("rating",rating);
            }
            url=u.build().toString();
        }else if(kind.equals("channel")){
            String id=call.getString("query","");if(!id.matches("UC[A-Za-z0-9_-]{22}")){call.reject("Некорректный ID канала");return;}
            url=Uri.parse("https://www.googleapis.com/youtube/v3/channels").buildUpon().appendQueryParameter("part","snippet").appendQueryParameter("id",id).build().toString();
        }else if(kind.equals("details")){
            String ids=call.getString("query","");if(!ids.matches("[A-Za-z0-9_-]{11}(,[A-Za-z0-9_-]{11}){0,19}")){call.reject("Некорректные ID видео");return;}
            url=Uri.parse("https://www.googleapis.com/youtube/v3/videos").buildUpon().appendQueryParameter("part","snippet,status,contentDetails").appendQueryParameter("id",ids).build().toString();
        }else{
        String path;
        switch(kind){case "profile":path="channels";break;case "playlists":path="playlists";break;case "items":path="playlistItems";break;case "likes":path="videos";break;case "search":path="search";break;default:call.reject("Неизвестный запрос");return;}
        Uri.Builder u=Uri.parse("https://www.googleapis.com/youtube/v3/"+path).buildUpon().appendQueryParameter("part",kind.equals("likes")?"snippet,status,contentDetails":(kind.equals("search")||kind.equals("profile"))?"snippet":"snippet,contentDetails").appendQueryParameter("maxResults",kind.equals("search")?"20":"50");
        if(kind.equals("playlists")||kind.equals("profile"))u.appendQueryParameter("mine","true");else if(kind.equals("likes"))u.appendQueryParameter("myRating","like");else if(kind.equals("search")){String q=call.getString("query","").trim();if(q.isEmpty()||q.length()>180){call.reject("Некорректный запрос");return;}u.appendQueryParameter("q",q).appendQueryParameter("type","video").appendQueryParameter("videoCategoryId","10").appendQueryParameter("videoEmbeddable","true").appendQueryParameter("videoSyndicated","true").appendQueryParameter("safeSearch","strict");}else {if(!playlist.matches("[A-Za-z0-9_-]{1,150}")){call.reject("Некорректный плейлист");return;}u.appendQueryParameter("playlistId",playlist);}
        if(!page.isEmpty()&&page.length()<=1000)u.appendQueryParameter("pageToken",page);
        url=u.build().toString();
        }
        new Thread(()->{HttpsURLConnection connection=null;try{
            connection=(HttpsURLConnection)new URL(url).openConnection();connection.setConnectTimeout(15000);connection.setReadTimeout(20000);connection.setInstanceFollowRedirects(false);connection.setRequestProperty("Authorization","Bearer "+session);connection.setUseCaches(false);
            if(write){connection.setRequestMethod("POST");connection.setDoOutput(true);connection.setFixedLengthStreamingMode(0);try(java.io.OutputStream out=connection.getOutputStream()){out.flush();}}
            int status=connection.getResponseCode();if(status!=(write?204:200)){if(status==401)getActivity().runOnUiThread(()->{if(session.equals(token)){token=null;clearRemembered();}});call.reject(youtubeError(status,connection));return;}
            if(write){if(session.equals(token))call.resolve(new JSObject());else call.reject("Сеанс завершён");return;}
            try(InputStream input=connection.getInputStream();ByteArrayOutputStream output=new ByteArrayOutputStream()){
                byte[] buffer=new byte[8192];int n;while((n=input.read(buffer))!=-1){if(output.size()+n>4000000)throw new java.io.IOException("Response too large");output.write(buffer,0,n);}
                if(!session.equals(token)){call.reject("Сеанс завершён");return;}
                call.resolve(new JSObject(output.toString(StandardCharsets.UTF_8.name())));
            }
        }catch(Exception e){call.reject("YouTube недоступен");}finally{if(connection!=null)connection.disconnect();}}).start();
    }
    @PluginMethod public void openMusic(PluginCall call){
        String query=call.getString("query","").trim();if(query.length()>180){call.reject("Некорректный запрос");return;}
        try{Uri uri=Uri.parse("https://music.youtube.com/search").buildUpon().appendQueryParameter("q",query).build();Intent intent=new Intent(Intent.ACTION_VIEW,uri);intent.addCategory(Intent.CATEGORY_BROWSABLE);getActivity().startActivity(intent);call.resolve();}
        catch(Exception e){call.reject("Не удалось открыть YouTube Music");}
    }
    @PluginMethod public void disconnect(PluginCall call){
        getActivity().runOnUiThread(()->{if(pending!=null){call.reject("Дождитесь завершения входа");return;}token=null;if(!clearRemembered()){call.reject("Не удалось удалить сохранённый вход");return;}
            try{client().revokeAccess(RevokeAccessRequest.builder().setScopes(java.util.Arrays.asList(new Scope(SCOPE),new Scope(RATING_SCOPE))).build()).addOnSuccessListener(v->call.resolve()).addOnFailureListener(e->call.reject("Локальный сеанс удалён; отзовите доступ в настройках Google"));}
            catch(Exception e){call.reject("Локальный сеанс удалён; отзовите доступ в настройках Google");}
        });
    }
    @Override protected void handleOnDestroy(){token=null;pending=null;super.handleOnDestroy();}
}
