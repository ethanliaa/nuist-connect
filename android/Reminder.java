package life.nuistconnect.app;
import android.app.*;
import android.content.*;
public class Reminder extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i){
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        if(!nm.areNotificationsEnabled())return;
        PendingIntent click=PendingIntent.getActivity(c,0,new Intent(c,MainActivity.class),PendingIntent.FLAG_IMMUTABLE);
        Notification n=new Notification.Builder(c,"campus")
          .setSmallIcon(android.R.drawable.ic_popup_reminder)
          .setContentTitle("信大通 · "+i.getStringExtra("title"))
          .setContentText("打开信大通查看详情").setContentIntent(click)
          .setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(true).build();
        nm.notify(i.getIntExtra("index",0),n);
    }
}