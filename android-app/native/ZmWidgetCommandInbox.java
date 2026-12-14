package com.zalupamusic.app;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;

/** Short-lived in-process inbox. Caller validates the track and owns synchronization. */
final class ZmWidgetCommandInbox {
    private static final int CAPACITY=12;
    private static final long TTL_MS=10000;
    private static final class Entry {
        final String value; final long at;
        Entry(String value,long at){this.value=value;this.at=at;}
    }
    private final ArrayDeque<Entry> pending=new ArrayDeque<>();
    void offer(String value,long now){
        if(value==null||value.isEmpty())return;
        while(pending.size()>=CAPACITY)pending.removeFirst();
        pending.addLast(new Entry(value,now));
    }
    List<String> drain(long now){
        List<String> out=new ArrayList<>();
        while(!pending.isEmpty()){
            Entry e=pending.removeFirst();
            long age=now-e.at;
            if(age>=0&&age<=TTL_MS)out.add(e.value);
        }
        return out;
    }
    void clear(){pending.clear();}
}
