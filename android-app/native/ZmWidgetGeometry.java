package com.zalupamusic.app;

/** Pure DP geometry: launcher cells are not necessarily square. */
final class ZmWidgetGeometry {
    final int width,height,tile,wave,miniArt,miniButton,playerArt,playerButton,queueArt,queueTile,queueButton;
    private static int clamp(int x,int lo,int hi){return Math.max(lo,Math.min(hi,x));}
    int cardWidth(boolean small){return small?Math.min(width,height):width;}
    int cardHeight(boolean small,boolean thin){return Math.min(height,small?width:thin?Math.max(56,Math.round(width*.30f)):Math.max(128,Math.round(width*.56f)));}
    ZmWidgetGeometry(int w,int h){
        width=clamp(w,100,600);height=clamp(h,52,500);
        tile=clamp((Math.min(width,height)-18)/2,36,110);
        wave=clamp(Math.min(width-12,cardHeight(true,false)-70),34,180);
        miniButton=clamp(Math.min((width-146)/4,cardHeight(false,true)-22),24,33);
        miniArt=clamp(Math.min(cardHeight(false,true)-12,width-4*(miniButton+4)-8-84-14),32,74);
        int large=cardHeight(false,false);
        playerButton=clamp((width-102)/6,23,45);
        playerArt=clamp(Math.min(large-22,width-5*(playerButton+4)-8-20),48,130);
        queueButton=30;
        queueTile=clamp(Math.min((width-12)/6-4,large/3),24,76);
        queueArt=clamp(large-queueTile-28,42,100);
    }
}
