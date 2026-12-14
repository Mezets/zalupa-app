package com.zalupamusic.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.os.Build;
import android.util.Base64;
import android.util.TypedValue;
import android.util.SizeF;
import android.os.Bundle;
import java.util.LinkedHashMap;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

/** One snapshot and renderer for all seven launcher layouts. No audio engine in the widgets. */
public abstract class ZmWidgetBase extends AppWidgetProvider {
    abstract int layout();
    private static final Class<?>[] KINDS = {ZmWidgetPlayer.class, ZmWidgetMini.class, ZmWidgetSquare.class,
            ZmWidgetWave.class, ZmWidgetQuick.class, ZmWidgetActions.class, ZmWidgetQueue.class};
    private static final int[] LAYOUTS = {R.layout.zm_widget_player,R.layout.zm_widget_mini,R.layout.zm_widget_square,
            R.layout.zm_widget_wave,R.layout.zm_widget_quick,R.layout.zm_widget_actions,R.layout.zm_widget_queue};
    private static final int[] QIDS={R.id.zmw_q0,R.id.zmw_q1,R.id.zmw_q2,R.id.zmw_q3,R.id.zmw_q4};
    private static final Object LOCK=new Object();
    private static Snapshot state=new Snapshot();
    private static final ZmWidgetCommandInbox pendingCommands=new ZmWidgetCommandInbox();
    private static String lastSig="";
    private static final String INTENT_ACTION="zm.widget.OPEN";
    private static final String TOKEN_KEY="widget_action_token";
    private static final String[] TRANSPORT={"toggle","play","pause","prev","next","like"};

    private static class Item {
        String id="",title="",artist="";
        Bitmap art;
    }
    private static class Snapshot extends Item {
        boolean playing,liked,likeAvailable,wave,online,guest;
        int progress,queueRemaining;
        Item[] queue=new Item[0];
        String sig="";
    }

    private static String str(JSONObject o,String key,int max){
        String s=o.optString(key,"");
        return s.length()>max?s.substring(0,max):s;
    }
    private static Bitmap decode(String value){
        if(value==null||value.isEmpty()||value.length()>150000)return null;
        try{
            int comma=value.indexOf(',');
            if(value.startsWith("data:")&&comma>=0)value=value.substring(comma+1);
            byte[] data=Base64.decode(value,Base64.DEFAULT);
            BitmapFactory.Options info=new BitmapFactory.Options();
            info.inJustDecodeBounds=true;
            BitmapFactory.decodeByteArray(data,0,data.length,info);
            if(info.outWidth<=0||info.outHeight<=0||info.outWidth>512||info.outHeight>512)return null;
            return BitmapFactory.decodeByteArray(data,0,data.length);
        }catch(Exception e){return null;}
    }
    private static void readItem(Item item,JSONObject o){
        item.id=str(o,"id",512);item.title=str(o,"title",256);item.artist=str(o,"artist",256);
        item.art=decode(str(o,"artwork",150000));
    }
    /** Dedicated snapshot channel: independent of notification permission and service startup. */
    static void publish(Context ctx,JSONObject o){
        Snapshot s=new Snapshot();readItem(s,o);
        s.playing=o.optBoolean("playing");s.liked=o.optBoolean("liked");
        s.likeAvailable=o.optBoolean("likeAvailable");s.wave=o.optBoolean("wave");
        s.online=o.optBoolean("online");s.guest=o.optBoolean("guest");
        s.progress=Math.max(0,Math.min(1000,o.optInt("progress")));
        JSONArray a=o.optJSONArray("queue");
        if(a!=null&&!s.online){
            java.util.ArrayList<Item> items=new java.util.ArrayList<>();
            for(int i=0;i<Math.min(5,a.length());i++){
                JSONObject row=a.optJSONObject(i);if(row==null)continue;
                Item item=new Item();readItem(item,row);if(!item.id.isEmpty())items.add(item);
            }
            s.queue=items.toArray(new Item[0]);
            s.queueRemaining=Math.max(0,Math.min(100000,o.optInt("queueRemaining")));
        }
        // The sender suppresses duplicates; retain a bounded revision key.
        s.sig=str(o,"revision",128);
        synchronized(LOCK){state=s;}
        updateAll(ctx,false);
    }
    static void clear(Context ctx){
        synchronized(LOCK){state=new Snapshot();pendingCommands.clear();lastSig="";}
        updateAll(ctx,true);
    }
    static boolean hasWidgets(Context ctx){
        AppWidgetManager mgr=AppWidgetManager.getInstance(ctx);
        for(Class<?> c:KINDS)if(mgr.getAppWidgetIds(new ComponentName(ctx,c)).length>0)return true;
        return false;
    }

    @Override public void onUpdate(Context ctx,AppWidgetManager mgr,int[] ids){
        for(int id:ids) refreshOne(ctx,mgr,id,layout());
    }
    @Override public void onEnabled(Context ctx){updateAll(ctx,true);}
    @Override public void onAppWidgetOptionsChanged(Context ctx,AppWidgetManager mgr,int id,android.os.Bundle options){
        refreshOne(ctx,mgr,id,layout());
    }
    public static void updateAll(Context ctx,boolean force){
        try{
            Snapshot s; synchronized(LOCK){s=state;}
            String sig=s.sig+"|"+(ZmPlayerService.listener!=null)+"|"+appName(ctx);
            synchronized(LOCK){if(!force&&sig.equals(lastSig))return;}
            AppWidgetManager mgr=AppWidgetManager.getInstance(ctx);
            for(int i=0;i<KINDS.length;i++){
                int[] ids=mgr.getAppWidgetIds(new ComponentName(ctx,KINDS[i]));
                for(int id:ids)refreshOne(ctx,mgr,id,LAYOUTS[i]);
            }
            synchronized(LOCK){lastSig=sig;}
        }catch(Exception e){android.util.Log.w("ZmWidgets","Widget refresh failed",e);}
    }

    private static void refreshOne(Context ctx,AppWidgetManager mgr,int id,int layout){
        try{mgr.updateAppWidget(id,buildForSize(ctx,mgr,id,layout));}
        catch(RuntimeException e){android.util.Log.w("ZmWidgets","Cannot update widget "+id,e);}
    }
    private static boolean small(int layout){return layout==R.layout.zm_widget_wave||layout==R.layout.zm_widget_square||layout==R.layout.zm_widget_quick;}
    private static boolean thin(int layout){return layout==R.layout.zm_widget_mini||layout==R.layout.zm_widget_actions;}
    private static RemoteViews buildForSize(Context ctx,AppWidgetManager mgr,int id,int layout){
        Bundle opts=mgr.getAppWidgetOptions(id);
        int w=opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH,small(layout)?110:250);
        int h=opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT,small(layout)?110:thin(layout)?56:128);
        // Android 12+ launchers may offer more than one size (e.g. portrait/landscape).
        if(Build.VERSION.SDK_INT>=31){
            java.util.ArrayList<SizeF> sizes=opts.getParcelableArrayList(AppWidgetManager.OPTION_APPWIDGET_SIZES);
            if(sizes!=null&&!sizes.isEmpty()){
                LinkedHashMap<SizeF,RemoteViews> variants=new LinkedHashMap<>();
                for(SizeF size:sizes){
                    if(size==null||size.getWidth()<=0||size.getHeight()<=0)continue;
                    if(variants.size()>=2)break;
                    variants.put(size,build(ctx,layout,Math.round(size.getWidth()),Math.round(size.getHeight())));
                }
                if(!variants.isEmpty())return new RemoteViews(variants);
            }
        }
        return build(ctx,layout,w,h);
    }
    private static void size(RemoteViews rv,int id,int dp){
        if(Build.VERSION.SDK_INT>=31){
            rv.setViewLayoutWidth(id,dp,TypedValue.COMPLEX_UNIT_DIP);
            rv.setViewLayoutHeight(id,dp,TypedValue.COMPLEX_UNIT_DIP);
        }
    }
    private static void glyph(RemoteViews rv,int id,int dp,int padding){
        size(rv,id,dp);
        int px=Math.round(padding*android.content.res.Resources.getSystem().getDisplayMetrics().density);
        rv.setViewPadding(id,px,px,px,px);
    }
    private static void adapt(RemoteViews rv,int layout,ZmWidgetGeometry g){
        if(Build.VERSION.SDK_INT<31)return;
        int cardW=g.cardWidth(small(layout)),cardH=g.cardHeight(small(layout),thin(layout));
        rv.setViewLayoutWidth(R.id.zmw_card,cardW,TypedValue.COMPLEX_UNIT_DIP);
        rv.setViewLayoutHeight(R.id.zmw_card,cardH,TypedValue.COMPLEX_UNIT_DIP);
        if(layout==R.layout.zm_widget_wave){
            size(rv,R.id.zmw_wave,g.wave);
            rv.setTextViewTextSize(R.id.zmw_title,TypedValue.COMPLEX_UNIT_SP,g.width>=140?17:13);
            return;
        }
        if(layout==R.layout.zm_widget_square||layout==R.layout.zm_widget_quick){
            int[] ids=layout==R.layout.zm_widget_square?new int[]{R.id.zmw_art,R.id.zmw_play,R.id.zmw_like,R.id.zmw_next}:new int[]{R.id.zmw_open,R.id.zmw_favorites,R.id.zmw_playlists,R.id.zmw_wave};
            for(int i=0;i<ids.length;i++){
                if(i==0&&layout==R.layout.zm_widget_square)size(rv,ids[i],g.tile);
                else glyph(rv,ids[i],g.tile,Math.max(7,Math.round(g.tile*.21f)));
            }
            return;
        }
        if(layout==R.layout.zm_widget_actions){
            int height=Math.max(40,Math.min(58,cardH-8));
            for(int id:new int[]{R.id.zmw_wave,R.id.zmw_favorites,R.id.zmw_playlists})rv.setViewLayoutHeight(id,height,TypedValue.COMPLEX_UNIT_DIP);
            // Avoid forcing the wordmark into the buttons on exceptionally narrow launchers.
            rv.setTextViewTextSize(R.id.zmw_brand,TypedValue.COMPLEX_UNIT_SP,g.width>=300?12:9);
            return;
        }
        size(rv,R.id.zmw_art,layout==R.layout.zm_widget_mini?g.miniArt:layout==R.layout.zm_widget_queue?g.queueArt:g.playerArt);
        if(layout==R.layout.zm_widget_queue){
            for(int id:QIDS)size(rv,id,g.queueTile);
            size(rv,R.id.zmw_queue_label,g.queueTile);
            glyph(rv,R.id.zmw_eq,30,7);
        }else{
            int d=layout==R.layout.zm_widget_mini?g.miniButton:g.playerButton;
            for(int id:new int[]{R.id.zmw_prev,R.id.zmw_next,R.id.zmw_like})glyph(rv,id,d,Math.max(6,Math.round(d*.22f)));
            glyph(rv,R.id.zmw_play,d+8,Math.max(8,Math.round(d*.22f)));
            if(layout==R.layout.zm_widget_player){glyph(rv,R.id.zmw_more,d,7);glyph(rv,R.id.zmw_eq,28,6);}
        }
        rv.setTextViewTextSize(R.id.zmw_title,TypedValue.COMPLEX_UNIT_SP,layout==R.layout.zm_widget_mini?14:17);
        rv.setTextViewTextSize(R.id.zmw_artist,TypedValue.COMPLEX_UNIT_SP,layout==R.layout.zm_widget_mini?11:13);
    }
    private static RemoteViews build(Context ctx,int layout,int width,int height){
        Snapshot s;synchronized(LOCK){s=state;}
        boolean alive=ZmPlayerService.listener!=null;
        if(!alive)s=new Snapshot();
        boolean controllable=alive&&!s.online&&!s.guest&&!s.id.isEmpty();
        boolean wave=layout==R.layout.zm_widget_wave, quick=layout==R.layout.zm_widget_quick,
                actions=layout==R.layout.zm_widget_actions, square=layout==R.layout.zm_widget_square,
                queue=layout==R.layout.zm_widget_queue, mini=layout==R.layout.zm_widget_mini;
        RemoteViews rv=new RemoteViews(ctx.getPackageName(),layout);
        int accent=s.art==null?0xFFB98AF9:accentOf(s.art);
        ZmWidgetGeometry geometry=new ZmWidgetGeometry(width,height);
        rv.setImageViewBitmap(R.id.zmw_bg,background(accent,geometry.cardWidth(small(layout)),geometry.cardHeight(small(layout),thin(layout))));
        adapt(rv,layout,geometry);
        rv.setOnClickPendingIntent(R.id.zmw_root,open(ctx,"player"));
        rv.setOnClickPendingIntent(R.id.zmw_bg,open(ctx,"player"));
        if(wave){
            rv.setTextViewText(R.id.zmw_brand,appName(ctx));
            boolean running=controllable&&s.wave;
            rv.setTextViewText(R.id.zmw_artist,running?s.title:"По твоим вкусам");
            rv.setImageViewBitmap(R.id.zmw_wave,waveArt(running&&s.playing,accent));
            rv.setContentDescription(R.id.zmw_wave,running?(s.playing?"Пауза":"Продолжить волну"):"Запустить Мою волну");
            rv.setOnClickPendingIntent(R.id.zmw_wave,running?command(ctx,"toggle",s.id):open(ctx,"wave"));
            rv.setOnClickPendingIntent(R.id.zmw_logo,open(ctx,"player"));
            rv.setOnClickPendingIntent(R.id.zmw_shuffle,open(ctx,"waveShuffle"));
            rv.setOnClickPendingIntent(R.id.zmw_title,open(ctx,"player"));
            rv.setOnClickPendingIntent(R.id.zmw_artist,open(ctx,"player"));
            return rv;
        }
        if(quick||actions){
            if(quick)rv.setOnClickPendingIntent(R.id.zmw_open,open(ctx,"player"));
            else {rv.setOnClickPendingIntent(R.id.zmw_logo,open(ctx,"player"));rv.setTextViewText(R.id.zmw_brand,appName(ctx));rv.setOnClickPendingIntent(R.id.zmw_brand,open(ctx,"player"));}
            rv.setOnClickPendingIntent(R.id.zmw_wave,open(ctx,"wave"));
            rv.setOnClickPendingIntent(R.id.zmw_favorites,open(ctx,"favorites"));
            rv.setOnClickPendingIntent(R.id.zmw_playlists,open(ctx,"playlists"));
            return rv;
        }
        String title=s.title.isEmpty()?appName(ctx):s.title;
        String artist=s.online?"YouTube · Открыть плеер":s.artist.isEmpty()?"Открыть плеер":s.artist;
        if(!square){
            rv.setTextViewText(R.id.zmw_title,title);
            rv.setTextViewText(R.id.zmw_artist,artist);
            rv.setOnClickPendingIntent(R.id.zmw_title,open(ctx,"player"));
            rv.setOnClickPendingIntent(R.id.zmw_artist,open(ctx,"player"));
            if(!queue)rv.setProgressBar(R.id.zmw_progress,1000,s.progress,false);
        }
        if(s.art!=null)rv.setImageViewBitmap(R.id.zmw_art,rounded(s.art,112));
        else rv.setImageViewResource(R.id.zmw_art,R.drawable.zm_logo_large);
        rv.setOnClickPendingIntent(R.id.zmw_art,open(ctx,"player"));
        if(!queue){
        rv.setImageViewResource(R.id.zmw_play,s.playing?R.drawable.zm_w_pause:R.drawable.zm_w_play);
        rv.setContentDescription(R.id.zmw_play,controllable?(s.playing?"Пауза":"Играть"):"Открыть плеер");
        rv.setOnClickPendingIntent(R.id.zmw_play,controllable?command(ctx,"toggle",s.id):onlineOrOpen(ctx,s,"toggle"));
        if(!square&&!queue){
            rv.setOnClickPendingIntent(R.id.zmw_prev,controllable?command(ctx,"prev",s.id):onlineOrOpen(ctx,s,"prev"));
        }
        rv.setOnClickPendingIntent(R.id.zmw_next,controllable?command(ctx,"next",s.id):onlineOrOpen(ctx,s,"next"));
        }
        if(!queue){
            boolean like=controllable&&s.likeAvailable;
            rv.setImageViewResource(R.id.zmw_like,like&&s.liked?R.drawable.zm_w_heart_on:R.drawable.zm_w_heart);
            rv.setContentDescription(R.id.zmw_like,like?(s.liked?"Убрать лайк":"Поставить лайк"):"Открыть любимое");
            rv.setOnClickPendingIntent(R.id.zmw_like,like?command(ctx,"like",s.id):s.online?onlineOrOpen(ctx,s,"like"):open(ctx,"favorites"));
        }
        if(layout==R.layout.zm_widget_player||queue){
            rv.setOnClickPendingIntent(R.id.zmw_eq,open(ctx,s.online?"player":"eq"));
            rv.setContentDescription(R.id.zmw_eq,s.online?"Открыть плеер":"Аудиоэффекты");
        }
        if(layout==R.layout.zm_widget_player)rv.setOnClickPendingIntent(R.id.zmw_more,open(ctx,"more"));
        if(queue){
            rv.setTextViewText(R.id.zmw_queue_label,s.queueRemaining>0?"+"+s.queueRemaining:"…");
            rv.setContentDescription(R.id.zmw_queue_label,s.queueRemaining>0?"Ещё "+s.queueRemaining+" треков":"Открыть очередь");
            rv.setOnClickPendingIntent(R.id.zmw_queue_label,open(ctx,"queue"));
            for(int i=0;i<QIDS.length;i++){
                if(i>=s.queue.length){rv.setViewVisibility(QIDS[i],View.GONE);continue;}
                Item q=s.queue[i];
                rv.setViewVisibility(QIDS[i],View.VISIBLE);
                if(q.art!=null)rv.setImageViewBitmap(QIDS[i],rounded(q.art,72));
                else rv.setImageViewResource(QIDS[i],R.drawable.zm_logo_large);
                rv.setContentDescription(QIDS[i],q.title+(q.artist.isEmpty()?"":" — "+q.artist));
                rv.setOnClickPendingIntent(QIDS[i],open(ctx,"queue:"+q.id));
            }
        }
        return rv;
    }

    private static int accentOf(Bitmap src){
        try{
            Bitmap sm=Bitmap.createScaledBitmap(src,12,12,true);
            float[] hsv=new float[3];double r=0,g=0,b=0,w=0;
            for(int y=0;y<12;y++)for(int x=0;x<12;x++){
                int c=sm.getPixel(x,y);Color.colorToHSV(c,hsv);
                double wt=.08+hsv[1]*hsv[2];r+=Color.red(c)*wt;g+=Color.green(c)*wt;b+=Color.blue(c)*wt;w+=wt;
            }
            Color.colorToHSV(Color.rgb((int)(r/w),(int)(g/w),(int)(b/w)),hsv);
            hsv[1]=Math.min(.85f,hsv[1]*1.18f);hsv[2]=Math.max(.68f,hsv[2]);
            hsv[0]=255f+((hsv[0]+180f)%360f-180f)*.10f;hsv[1]=Math.max(.45f,hsv[1]);hsv[2]=Math.max(.83f,hsv[2]);return Color.HSVToColor(hsv);
        }catch(Exception e){return 0xFFB98AF9;}
    }
    private static int tint(int c,int alpha){return(c&0xFFFFFF)|(alpha<<24);}
    private static Bitmap background(int accent,int width,int height){
        // Paint at the actual aspect ratio; no pixelated album image stretched under text.
        float scale=Math.min(1.7f,260f/Math.max(width,height));
        int w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));
        Bitmap bm=Bitmap.createBitmap(w,h,Bitmap.Config.ARGB_8888);
        Canvas cv=new Canvas(bm);Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);
        float radius=Math.min(24*scale,Math.min(w,h)*.22f);
        RectF bounds=new RectF(1,1,w-1,h-1);Path clip=new Path();
        clip.addRoundRect(bounds,radius,radius,Path.Direction.CW);
        cv.save();cv.clipPath(clip);
        p.setShader(new LinearGradient(0,0,w,h,0xFF302746,0xFF161324,Shader.TileMode.CLAMP));
        cv.drawRect(0,0,w,h,p);
        p.setShader(new RadialGradient(w*.08f,h*.08f,Math.max(w,h)*.85f,tint(accent,125),tint(accent,0),Shader.TileMode.CLAMP));
        cv.drawRect(0,0,w,h,p);
        p.setShader(new RadialGradient(w*.94f,h*.95f,Math.max(w,h)*.65f,tint(accent,108),tint(accent,0),Shader.TileMode.CLAMP));
        cv.drawRect(0,0,w,h,p);
        p.setShader(null);p.setColor(0x18120C20);cv.drawRect(0,0,w,h,p);
        // Ambient light ribbons at the corners, not a full-screen overlay.
        for(int side=0;side<2;side++){
            cv.save();if(side==1)cv.rotate(180,w*.5f,h*.5f);
            Path ribbon=new Path();ribbon.moveTo(-w*.1f,h*.27f);ribbon.quadTo(w*.12f,h*.04f,w*.43f,-h*.05f);
            p.setStyle(Paint.Style.STROKE);p.setStrokeCap(Paint.Cap.ROUND);
            for(int i=7;i>=1;i--){p.setStrokeWidth(Math.max(1,scale*i*2));p.setColor(tint(accent,10+(7-i)*5));cv.drawPath(ribbon,p);}
            p.setStrokeWidth(Math.max(1,scale));p.setColor(0xE0E2C7FF);cv.drawPath(ribbon,p);p.setStyle(Paint.Style.FILL);cv.restore();
        }
        cv.restore();p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(Math.max(1,scale));
        p.setShader(new LinearGradient(0,0,w,h,new int[]{0xAAFFFFFF,0x35FFFFFF,tint(accent,160)},null,Shader.TileMode.CLAMP));
        cv.drawRoundRect(bounds,radius,radius,p);return bm;
    }
    private static Bitmap waveArt(boolean playing,int accent){
        int n=240;Bitmap bm=Bitmap.createBitmap(n,n,Bitmap.Config.ARGB_8888);
        Canvas cv=new Canvas(bm);Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setShader(new RadialGradient(120,120,118,tint(accent,100),tint(accent,0),Shader.TileMode.CLAMP));
        cv.drawCircle(120,120,118,p);p.setShader(null);
        p.setStyle(Paint.Style.STROKE);
        for(int i=0;i<2;i++){
            float r=74+i*25;p.setStrokeWidth(i==0?4:1.6f);
            p.setShader(new LinearGradient(25,15,215,225,new int[]{0xCFFFFFFF,tint(accent,90),0x92FFFFFF},null,Shader.TileMode.CLAMP));
            p.setAlpha(220-i*35);cv.drawCircle(120,120,r,p);
        }
        p.setAlpha(255);p.setStyle(Paint.Style.FILL);
        p.setShader(new LinearGradient(90,65,155,175,new int[]{tint(accent,210),0xFF665087,0xFF302344},null,Shader.TileMode.CLAMP));
        cv.drawCircle(120,120,48,p);p.setShader(null);
        p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(2);p.setColor(0xD6FFFFFF);cv.drawCircle(120,120,47,p);
        p.setStyle(Paint.Style.FILL);p.setColor(Color.WHITE);
        if(playing){cv.drawRoundRect(new RectF(105,100,115,140),3,3,p);cv.drawRoundRect(new RectF(125,100,135,140),3,3,p);}
        else{Path path=new Path();path.moveTo(108,99);path.lineTo(108,141);path.lineTo(140,120);path.close();p.setPathEffect(new android.graphics.CornerPathEffect(3));cv.drawPath(path,p);}
        return bm;
    }
    private static Bitmap rounded(Bitmap src,int size){
        Bitmap out=Bitmap.createBitmap(size,size,Bitmap.Config.ARGB_8888);
        Canvas cv=new Canvas(out);Paint p=new Paint(Paint.ANTI_ALIAS_FLAG|Paint.FILTER_BITMAP_FLAG);
        Path path=new Path();path.addRoundRect(new RectF(0,0,size,size),size*.16f,size*.16f,Path.Direction.CW);cv.clipPath(path);
        int s=Math.min(src.getWidth(),src.getHeight()),x=(src.getWidth()-s)/2,y=(src.getHeight()-s)/2;
        cv.drawBitmap(src,new Rect(x,y,x+s,y+s),new Rect(0,0,size,size),p);
        return out;
    }
    static String appName(Context ctx){
        String n=ctx.getSharedPreferences("zm",Context.MODE_PRIVATE).getString("appName","");
        return n==null||n.trim().isEmpty()?"ZalupaMusic":n.trim();
    }
    private static int flags(){return PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE;}
    private static synchronized String token(Context ctx){
        android.content.SharedPreferences prefs=ctx.getSharedPreferences("zm",Context.MODE_PRIVATE);
        String t=prefs.getString(TOKEN_KEY,"");
        if(t.isEmpty()){t=java.util.UUID.randomUUID().toString();prefs.edit().putString(TOKEN_KEY,t).apply();}
        return t;
    }
    private static PendingIntent onlineOrOpen(Context ctx,Snapshot s,String action){
        if(s.online&&!s.guest&&s.id.matches("youtube:[A-Za-z0-9_-]{11}"))
            return open(ctx,"online:"+action+":"+s.id.substring(8));
        if(!s.online&&!s.guest&&s.id.isEmpty()&&action.equals("toggle"))return open(ctx,"resume");
        return open(ctx,"player");
    }
    private static boolean allowedOpen(String action){
        return action!=null&&(action.equals("player")||action.equals("favorites")||action.equals("playlists")||
            action.equals("wave")||action.equals("waveShuffle")||action.equals("eq")||action.equals("more")||action.equals("resume")||action.equals("queue")||action.matches("online:(toggle|prev|next|like):[A-Za-z0-9_-]{11}")||(action.startsWith("queue:")&&action.length()>6&&action.length()<=518));
    }
    private static PendingIntent open(Context ctx,String action){
        Intent i=new Intent(ctx,MainActivity.class).setAction(INTENT_ACTION)
            .setData(android.net.Uri.parse("zmwidget://open/"+android.net.Uri.encode(action)))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP)
            .putExtra("zmWidgetAction",action).putExtra("zmWidgetToken",token(ctx));
        return PendingIntent.getActivity(ctx,190,i,flags());
    }
    static String consumeIntent(Context ctx,Intent i){
        if(i==null||!INTENT_ACTION.equals(i.getAction()))return null;
        String a=i.getStringExtra("zmWidgetAction"),t=i.getStringExtra("zmWidgetToken");
        i.removeExtra("zmWidgetAction");i.removeExtra("zmWidgetToken");
        if(t==null||!t.equals(token(ctx))||!allowedOpen(a))return null;
        return a;
    }
    private static PendingIntent command(Context ctx,String action,String trackId){
        Intent i=new Intent(ctx,ZmWidgetCommandReceiver.class).setAction("zm.widget.COMMAND")
            .setData(android.net.Uri.parse("zmwidget://command/"+android.net.Uri.encode(action)+"/"+android.net.Uri.encode(trackId)))
            .putExtra("command",action).putExtra("trackId",trackId);
        return PendingIntent.getBroadcast(ctx,191,i,flags());
    }
    static JSONArray drainCommands(){
        JSONArray out=new JSONArray();long now=android.os.SystemClock.elapsedRealtime();
        synchronized(LOCK){for(String value:pendingCommands.drain(now))out.put(value);}
        return out;
    }
    static void dispatch(Context ctx,Intent intent){
        if(intent==null||!"zm.widget.COMMAND".equals(intent.getAction()))return;
        String action=intent.getStringExtra("command"),id=intent.getStringExtra("trackId");
        Snapshot s;synchronized(LOCK){s=state;}
        ZmPlayerService.Listener listener=ZmPlayerService.listener;
        if(listener==null||s.online||s.guest||s.id.isEmpty()||!s.id.equals(id)){
            updateAll(ctx,true);return;
        }
        for(String a:TRANSPORT)if(a.equals(action)){
            if(!"like".equals(a)||s.likeAvailable){
                synchronized(LOCK){
                    pendingCommands.offer("widget:"+a+":"+id,android.os.SystemClock.elapsedRealtime());
                }
                // The event only wakes JS; the bounded inbox prevents dropped or double-delivered taps.
                listener.onAction("widget:pending",-1);
            }
            return;
        }
    }
}
