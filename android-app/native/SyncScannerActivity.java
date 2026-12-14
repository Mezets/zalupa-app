package com.zalupamusic.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.hardware.Camera;
import android.view.MotionEvent;
import android.util.TypedValue;
import java.util.Collections;
import android.view.Gravity;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import com.google.zxing.BinaryBitmap;
import com.google.zxing.RGBLuminanceSource;
import com.google.zxing.common.HybridBinarizer;
import com.google.zxing.qrcode.QRCodeReader;
import com.journeyapps.barcodescanner.CaptureActivity;
import com.journeyapps.barcodescanner.DecoratedBarcodeView;
import com.journeyapps.barcodescanner.Size;
import java.io.InputStream;

public class SyncScannerActivity extends CaptureActivity {
    private static final int PICK_QR = 812;
    private DecoratedBarcodeView scanner;
    private boolean torch, importing;
    private int accent, base, ink, marker;
    private ScanOverlay overlay;
    private int color(String key, int fallback) {
        try { return Color.parseColor(getIntent().getStringExtra(key)); }
        catch (Exception ignored) { return fallback; }
    }
    private int blend(int a, int b, float t) {
        return Color.rgb(Math.round(Color.red(a)*(1-t)+Color.red(b)*t),
            Math.round(Color.green(a)*(1-t)+Color.green(b)*t), Math.round(Color.blue(a)*(1-t)+Color.blue(b)*t));
    }
    private int alpha(int c, int a) { return (c & 0x00ffffff) | (a << 24); }
    private boolean light(int c) { return (Color.red(c)*299+Color.green(c)*587+Color.blue(c)*114)>155000; }
    private void readPalette() {
        accent=color("accent",0xFFE4E4E9); base=color("background",0xFF101016);
        ink=light(base)?0xFF111116:Color.WHITE;
        // Scan frame always remains readable over the live image.
        marker=blend(accent,Color.WHITE,.65f);
    }
    private String label(String key, String fallback) { String s = getIntent().getStringExtra(key); return s == null || s.isEmpty() ? fallback : s; }
    private int dp(float n) { return Math.round(n * getResources().getDisplayMetrics().density); }
    private GradientDrawable glass(float radius, boolean selected) {
        int top=blend(base,accent,selected?.38f:.24f);
        int bottom=blend(base,accent,selected?.18f:.07f);
        GradientDrawable d = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
            new int[]{alpha(top,240),alpha(bottom,230)});
        d.setCornerRadius(dp(radius)); d.setStroke(dp(1),alpha(blend(base,accent,selected?.85f:.38f),230)); return d;
    }
    private TextView button(String glyph, String name) {
        TextView v = new TextView(this) {
            private final Paint pen = new Paint(Paint.ANTI_ALIAS_FLAG);
            @Override protected void onDraw(Canvas c) {
                super.onDraw(c);
                c.save(); c.translate(getWidth()/2f,getHeight()/2f);
                float scale=Math.min(getWidth(),getHeight())/48f; c.scale(scale,scale);
                pen.setColor(ink); pen.setStyle(Paint.Style.STROKE); pen.setStrokeWidth(2.4f);
                pen.setStrokeCap(Paint.Cap.ROUND);pen.setStrokeJoin(Paint.Join.ROUND);
                if (glyph.equals("close")) { c.drawLine(-6,-6,6,6,pen);c.drawLine(-6,6,6,-6,pen); }
                else if (glyph.equals("gallery")) {
                    c.drawRoundRect(new RectF(-11,-9,11,9),2.5f,2.5f,pen);
                    c.drawCircle(-5,-3.5f,1.8f,pen);
                    Path path=new Path(); path.moveTo(-10,6); path.lineTo(-3,-.5f);
                    path.lineTo(1,3.5f); path.lineTo(5,-1); path.lineTo(10,4); c.drawPath(path,pen);
                }
                else if (glyph.equals("flash")) {Path path=new Path();path.moveTo(2,-11);path.lineTo(-7,1);path.lineTo(-1,1);path.lineTo(-3,11);path.lineTo(8,-2);path.lineTo(2,-2);path.close();pen.setStyle(Paint.Style.FILL);c.drawPath(path,pen);}
                c.restore();
            }
        };
        v.setGravity(Gravity.CENTER); v.setBackground(glass(28, false)); v.setContentDescription(name); v.setFocusable(true);
        return v;
    }
    @Override protected DecoratedBarcodeView initializeContent() {
        readPalette();
        FrameLayout root = new FrameLayout(this); root.setBackgroundColor(Color.BLACK);
        scanner = new DecoratedBarcodeView(this);
        root.addView(scanner, new FrameLayout.LayoutParams(-1,-1));
        scanner.getBarcodeView().setFramingRectSize(null);
        scanner.getBarcodeView().setMarginFraction(.12d);
        scanner.getViewFinder().setVisibility(View.INVISIBLE);
        scanner.getStatusView().setVisibility(View.GONE);
        overlay=new ScanOverlay(); root.addView(overlay, new FrameLayout.LayoutParams(-1,-1));
        scanner.getBarcodeView().getCameraSettings().setAutoFocusEnabled(true);
        // Refresh the overlay after layout and camera framing are ready (no idle animation).
        scanner.getBarcodeView().addStateListener(new com.journeyapps.barcodescanner.CameraPreview.StateListener(){
            public void previewSized(){overlay.invalidate();}
            public void previewStarted(){overlay.invalidate();}
            public void previewStopped(){overlay.invalidate();}
            public void cameraError(Exception error){overlay.invalidate();}
            public void cameraClosed(){overlay.invalidate();}
        });
        LinearLayout header = new LinearLayout(this); header.setGravity(Gravity.CENTER_VERTICAL); header.setPadding(dp(9),dp(8),dp(12),dp(8)); header.setBackground(glass(28,false));
        TextView close = button("close",label("ZM_CLOSE","Закрыть")); header.addView(close,new LinearLayout.LayoutParams(dp(46),dp(46))); close.setOnClickListener(v -> {setResult(Activity.RESULT_CANCELED);finish();});
        TextView title = new TextView(this); title.setText(label("PROMPT_MESSAGE","Наведите камеру на QR-код")); title.setGravity(Gravity.CENTER); title.setTextColor(ink); title.setTextSize(16); title.setPadding(dp(8),0,dp(8),0); title.setMaxLines(3);
        if (android.os.Build.VERSION.SDK_INT>=26) title.setAutoSizeTextTypeUniformWithConfiguration(12,16,1,TypedValue.COMPLEX_UNIT_SP);
        header.addView(title,new LinearLayout.LayoutParams(0,-2,1));
        FrameLayout.LayoutParams top = new FrameLayout.LayoutParams(-1,-2,Gravity.TOP); top.setMargins(dp(12),dp(16),dp(12),0); root.addView(header,top);
        LinearLayout bottom = new LinearLayout(this); bottom.setGravity(Gravity.CENTER); bottom.setPadding(dp(12),dp(10),dp(12),dp(10)); bottom.setBackground(glass(30,false));
        TextView gallery = button("gallery",label("ZM_GALLERY","QR из изображения")); TextView flash = button("flash",label("ZM_FLASH","Фонарик"));
        bottom.addView(gallery,new LinearLayout.LayoutParams(dp(54),dp(54)));
        View gap=new View(this); bottom.addView(gap,new LinearLayout.LayoutParams(0,1,1));
        bottom.addView(flash,new LinearLayout.LayoutParams(dp(54),dp(54)));
        gallery.setOnClickListener(v -> pick());
        flash.setOnClickListener(v -> {torch=!torch;if(torch)scanner.setTorchOn();else scanner.setTorchOff();flash.setBackground(glass(28,torch));flash.setSelected(torch);});
        if(!getPackageManager().hasSystemFeature(android.content.pm.PackageManager.FEATURE_CAMERA_FLASH)) flash.setVisibility(View.INVISIBLE);
        FrameLayout.LayoutParams low=new FrameLayout.LayoutParams(-1,-2,Gravity.BOTTOM|Gravity.CENTER_HORIZONTAL);low.setMargins(dp(22),0,dp(22),dp(22));root.addView(bottom,low);
        setContentView(root); return scanner;
    }
    private void pick() {
        if(importing)return;
        try { Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT);i.setType("image/*");i.addCategory(Intent.CATEGORY_OPENABLE);startActivityForResult(i,PICK_QR); }
        catch(Exception e){Toast.makeText(this,label("ZM_BAD_QR","Не удалось открыть изображение"),Toast.LENGTH_SHORT).show();}
    }
    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request,result,data);
        if(request!=PICK_QR || result!=RESULT_OK || data==null || data.getData()==null || importing)return;
        importing=true; scanner.pause(); final android.net.Uri uri=data.getData();
        new Thread(() -> {
            String value=null; Bitmap bitmap=null;
            try {
                BitmapFactory.Options opts=new BitmapFactory.Options();opts.inJustDecodeBounds=true;
                try(InputStream in=getContentResolver().openInputStream(uri)){BitmapFactory.decodeStream(in,null,opts);}
                if(opts.outWidth<=0||opts.outHeight<=0)throw new IllegalArgumentException();
                opts.inSampleSize=1;while(Math.max(opts.outWidth,opts.outHeight)/opts.inSampleSize>2048)opts.inSampleSize*=2;
                opts.inJustDecodeBounds=false;try(InputStream in=getContentResolver().openInputStream(uri)){bitmap=BitmapFactory.decodeStream(in,null,opts);}
                if(bitmap!=null){int w=bitmap.getWidth(),h=bitmap.getHeight();int[] p=new int[w*h];bitmap.getPixels(p,0,w,0,0,w,h);value=new QRCodeReader().decode(new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(w,h,p)))).getText();}
            } catch(Exception ignored){} finally{if(bitmap!=null)bitmap.recycle();}
            final String decoded=value;runOnUiThread(() -> {importing=false;if(isFinishing()||isDestroyed())return;if(decoded!=null){setResult(RESULT_OK,new Intent().putExtra("SCAN_RESULT",decoded));finish();}else {scanner.resume();Toast.makeText(this,label("ZM_BAD_QR","QR-код не найден"),Toast.LENGTH_SHORT).show();}});
        },"zm-qr-image").start();
    }
    @Override protected void onResume() {super.onResume(); if(importing && scanner!=null) scanner.pause();}
    private static int clampFocus(float value) {return Math.max(-850,Math.min(850,Math.round(value)));}
    private void focusCamera(float x,float y){
        if(importing || scanner==null) return;
        final com.journeyapps.barcodescanner.BarcodeView view=scanner.getBarcodeView();
        final com.journeyapps.barcodescanner.camera.CameraInstance instance=view.getCameraInstance();
        final Size preview=view.getPreviewSize();
        if(instance==null||preview==null||!view.isPreviewActive())return;
        // Map the tap through the actual preview scaling and camera rotation, not the QR frame.
        Rect surface=view.getPreviewScalingStrategy().scalePreview(preview,new Size(view.getWidth(),view.getHeight()));
        if(surface.width()<=0||surface.height()<=0||!surface.contains((int)x,(int)y))return;
        float vx=2f*(x-surface.left)/surface.width()-1f, vy=2f*(y-surface.top)/surface.height()-1f;
        double radians=Math.toRadians(instance.getCameraRotation());
        int cx=clampFocus((float)((vx*Math.cos(radians)+vy*Math.sin(radians))*1000));
        int cy=clampFocus((float)((-vx*Math.sin(radians)+vy*Math.cos(radians))*1000));
        final Camera.Area area=new Camera.Area(new Rect(cx-150,cy-150,cx+150,cy+150),1000);
        // ZXing's autofocus manager continues to run; set its hardware focus region when supported.
        scanner.changeCameraParameters(parameters -> {
            if(parameters.getMaxNumFocusAreas()>0)parameters.setFocusAreas(Collections.singletonList(area));
            if(parameters.getMaxNumMeteringAreas()>0)parameters.setMeteringAreas(Collections.singletonList(area));
            return parameters;
        });
    }
    private class ScanOverlay extends View {
        private final Paint p=new Paint(Paint.ANTI_ALIAS_FLAG);
        ScanOverlay(){super(SyncScannerActivity.this);setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);}
        @Override protected void onDraw(Canvas c){
            super.onDraw(c);Rect r=scanner.getBarcodeView().getFramingRect(); if(r==null)return;
            p.setStyle(Paint.Style.FILL);p.setColor(alpha(blend(Color.BLACK,base,.25f),102));c.drawRect(0,0,getWidth(),r.top,p);c.drawRect(0,r.bottom,getWidth(),getHeight(),p);c.drawRect(0,r.top,r.left,r.bottom,p);c.drawRect(r.right,r.top,getWidth(),r.bottom,p);
            p.setStyle(Paint.Style.STROKE);p.setStrokeWidth(dp(4));p.setStrokeCap(Paint.Cap.ROUND);p.setStrokeJoin(Paint.Join.ROUND);p.setColor(marker);
            float a=dp(28), rad=dp(12);for(int x=0;x<2;x++)for(int y=0;y<2;y++){float xx=x==0?r.left:r.right,yy=y==0?r.top:r.bottom,sx=x==0?1:-1,sy=y==0?1:-1;Path path=new Path();path.moveTo(xx,yy+sy*a);path.lineTo(xx,yy+sy*rad);path.quadTo(xx,yy,xx+sx*rad,yy);path.lineTo(xx+sx*a,yy);c.drawPath(path,p);}
            // The ring is visible only after a tap, and invalidates only while fading.
            long elapsed=android.os.SystemClock.uptimeMillis()-focusAt;
            if(focusAt>0 && elapsed<850 && isShown() && hasWindowFocus() && !isFinishing()){
                boolean motion=android.os.Build.VERSION.SDK_INT<26 || android.animation.ValueAnimator.areAnimatorsEnabled();
                float opacity=motion?Math.min(1f,(850-elapsed)/350f):1f;
                p.setStrokeWidth(dp(2));p.setColor(alpha(marker,Math.round(255*opacity)));
                c.drawCircle(focusX,focusY,dp(24),p);
                if(motion)postInvalidateDelayed(32); else postInvalidateDelayed(850-elapsed);
            }
        }
        private float focusX,focusY,downX,downY;
        private long focusAt;
        @Override public boolean onTouchEvent(MotionEvent event){
            if(event.getActionMasked()==MotionEvent.ACTION_DOWN){downX=event.getX();downY=event.getY();return true;}
            if(event.getActionMasked()==MotionEvent.ACTION_UP){
                if(Math.hypot(event.getX()-downX,event.getY()-downY)<dp(20)){
                    focusX=event.getX();focusY=event.getY();focusAt=android.os.SystemClock.uptimeMillis();
                    focusCamera(focusX,focusY);invalidate();performClick();
                }
                return true;
            }
            return true;
        }
        @Override public boolean performClick(){super.performClick();return true;}
        @Override public void onWindowFocusChanged(boolean focused){super.onWindowFocusChanged(focused);if(!focused)focusAt=0;invalidate();
        }
    }
}
