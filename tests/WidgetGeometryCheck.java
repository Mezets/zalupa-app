package com.zalupamusic.app;

public final class WidgetGeometryCheck {
    private static void check(boolean b,String message){if(!b)throw new AssertionError(message);}
    public static void main(String[] args){
        for(int[] s:new int[][]{{110,110},{130,190},{150,205},{180,180},{180,230}}){
            ZmWidgetGeometry g=new ZmWidgetGeometry(s[0],s[1]);
            check(2*g.tile+18<=Math.min(s[0],s[1]),"square tiles fit");
            check(g.wave+12<=s[0]&&g.wave+70<=g.cardHeight(true,false),"wave fits");
            check(g.tile>=40,"touch target");
            check(g.cardWidth(true)==g.cardHeight(true,false),"2x2 surface square");
        }
        for(int[] s:new int[][]{{250,56},{280,82},{310,90},{400,100}}){
            ZmWidgetGeometry g=new ZmWidgetGeometry(s[0],s[1]);
            check(Math.max(g.miniArt,g.miniButton+12)+8<=g.cardHeight(false,true),"mini fits height");
            check(g.miniArt+4*(g.miniButton+4)+8+60<=s[0],"mini fits width");
        }
        for(int[] s:new int[][]{{250,128},{280,182},{310,202},{400,220}}){
            ZmWidgetGeometry g=new ZmWidgetGeometry(s[0],s[1]);
            check(g.playerArt+18<=g.cardHeight(false,false),"player fits height");
            check(g.playerArt+5*(g.playerButton+4)+8+20<=s[0],"player controls fit width");
            check(g.queueArt+g.queueTile+28<=g.cardHeight(false,false),"queue fits height");
            check(6*(g.queueTile+4)+12<=s[0],"queue covers fit width");
        }
        ZmWidgetCommandInbox inbox=new ZmWidgetCommandInbox();
        inbox.offer("expired",0);inbox.offer("toggle",9000);inbox.offer("next",10000);
        check(inbox.drain(10001).equals(java.util.Arrays.asList("toggle","next")),"FIFO / expiry");
        check(inbox.drain(10001).isEmpty(),"consume once");
        for(int i=0;i<15;i++)inbox.offer("command"+i,1000);
        java.util.List<String> out=inbox.drain(2000);
        check(out.size()==12&&out.get(0).equals("command3"),"bounded capacity");
        inbox.offer("discard",2000);inbox.clear();check(inbox.drain(2001).isEmpty(),"clear");
        System.out.println("geometry and inbox PASS");
    }
}
