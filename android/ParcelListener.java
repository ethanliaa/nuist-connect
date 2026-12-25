package life.nuistconnect.app;

import android.app.*;
import android.content.*;
import android.os.*;
import android.provider.Telephony;
import android.service.notification.*;
import android.security.keystore.*;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.*;
import java.util.regex.*;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import org.json.*;

/** Only user-enabled parcel sources. Filter before reading content, never persist notice text. */
public final class ParcelListener extends NotificationListenerService {
    private static final String ALIAS="connect.parcel.inbox.v1";
    private static final int NOTICE=7001;
    // Android can post multiple updates for the same message after it was imported.
    private static final LinkedHashMap<List<String>,Long> recent=new LinkedHashMap<>();
    private static final Set<String> SOURCES=new HashSet<>(Arrays.asList(
        "com.cainiao.wireless","com.sf.activity","com.taobao.taobao",
        "com.jingdong.app.mall","com.xunmeng.pinduoduo"));
    static SharedPreferences prefs(Context c){
        return c.getSharedPreferences("parcel_prefs",MODE_PRIVATE);
    }
    static boolean access(Context c){
        return c.getSystemService(NotificationManager.class)
            .isNotificationListenerAccessGranted(new ComponentName(c,ParcelListener.class));
    }
    static synchronized void configure(Context c,boolean enabled,boolean sms){
        SharedPreferences.Editor edit=prefs(c).edit().putBoolean("enabled",enabled).putBoolean("sms",enabled&&sms);
        if(!enabled){
            recent.clear();
            edit.remove("queue");
            c.getSystemService(NotificationManager.class).cancel(NOTICE);
        }
        edit.commit();
    }
    private static SecretKey deviceKey() throws Exception {
        KeyStore store=KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if(store.containsAlias(ALIAS))return (SecretKey)store.getKey(ALIAS,null);
        KeyGenerator gen=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
        gen.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
            .setKeySize(256).setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return gen.generateKey();
    }
    private static JSONArray read(Context c)throws Exception{
        String saved=prefs(c).getString("queue","");
        if(saved.isEmpty())return new JSONArray();
        byte[] bytes=Base64.decode(saved,Base64.NO_WRAP);
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE,deviceKey(),new GCMParameterSpec(128,bytes,0,12));
        return new JSONArray(new String(cipher.doFinal(bytes,12,bytes.length-12),StandardCharsets.UTF_8));
    }
    private static void save(Context c,JSONArray list)throws Exception{
        if(list.length()==0){prefs(c).edit().remove("queue").commit();return;}
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE,deviceKey());
        byte[] iv=cipher.getIV(),body=cipher.doFinal(list.toString().getBytes(StandardCharsets.UTF_8));
        byte[] bytes=Arrays.copyOf(iv,iv.length+body.length);
        System.arraycopy(body,0,bytes,iv.length,body.length);
        prefs(c).edit().putString("queue",Base64.encodeToString(bytes,Base64.NO_WRAP)).commit();
    }
    static synchronized String pending(Context c,String acknowledged){
        try{
            if(!prefs(c).getBoolean("enabled",false)||!access(c))return "[]";
            JSONArray list=read(c);
            if(acknowledged!=null){
                JSONArray ids=new JSONArray(acknowledged);
                Set<String> done=new HashSet<>();
                for(int i=0;i<ids.length();i++)done.add(ids.getString(i));
                for(int i=list.length()-1;i>=0;i--)if(done.contains(list.getJSONObject(i).getString("event")))list.remove(i);
                save(c,list);
                if(list.length()==0)c.getSystemService(NotificationManager.class).cancel(NOTICE);
            }
            return list.toString();
        }catch(Exception e){return "[]";}
    }
    static String match(String body,String re){
        Matcher m=Pattern.compile(re,Pattern.CASE_INSENSITIVE).matcher(body);
        return m.find()?m.group(1):"";
    }
    static JSONObject extract(String t,long at)throws Exception{
        if(t.length()>1600||t.matches("(?is).*(验证码|校验码|动态码|登录|密码|支付码|付款码|安全码|一次性口令|\\bOTP\\b|已取件|已签收|已领取|已取出|已失效|退货取件|上门取件|取件员|寄件码|取餐码|取货凭证已使用).*"))return null;
        t=t.replace('－','-').replace('—','-').replaceAll("\\s+"," ");
        if(!Pattern.compile("快递|包裹|驿站|快件|取件|丰巢|菜鸟|快递柜|提货码|快递站").matcher(t).find())return null;
        String pattern="(?:取件码|提货码|取货码|取包裹码|凭)[为是：: 【「（(]*([A-Za-z0-9]{1,10}(?:-\\d{1,8}){0,3})(?![A-Za-z0-9-])";
        Matcher codes=Pattern.compile(pattern).matcher(t);
        if(!codes.find())return null;
        String code=codes.group(1);
        if(!code.matches(".*[0-9].*")||code.length()<3||code.length()>18||code.matches("1\\d{10}"))return null;
        while(codes.find())if(!code.equals(codes.group(1)))return null;
        String num=match(t,"(?:快递单号|运单号|单号|运单)[为：: 】]*([A-Za-z0-9]{8,32})(?![A-Za-z0-9])");
        if(num.isEmpty())num=match(t,"(?:^|[^a-z0-9])((?:SF|JT|YT|JD|ZTO|EMS)\\d{8,20})(?!\\d)");
        String carrier=match(t,"(顺丰|中通|圆通|申通|韵达|极兔|京东|邮政|EMS|德邦)");
        if(carrier.isEmpty())carrier=match(t,"(菜鸟|丰巢)");
        String addr=match(t,"(?:取件地址|取件地点|地址|已入库至|存放于|已放至|已送达|已到达|已到|已放在|已存入|已投至|放在|送至|请到|请至|前往|到|至)[为：: 【]*([^，。！,;；【】 ]{2,43}?)(?:领取|取件|取货|[，。！,;；【】 ]|$)");
        if(addr.isEmpty())addr=match(t,"[【 ]([^【】 ，。]{1,25}(?:驿站|快递柜|快递站|服务站))[】 ，。]");
        if(addr.matches(".*(http|取件码|单号|1\\d{10}).*"))addr="";
        return new JSONObject().put("event",UUID.randomUUID().toString()).put("at",at)
            .put("num",num).put("code",code).put("carrier",carrier).put("address",addr);
    }
    private static synchronized boolean retain(Context c,JSONObject item,boolean fromSms)throws Exception{
        if(!prefs(c).getBoolean("enabled",false)||(fromSms&&!prefs(c).getBoolean("sms",false)))return false;
        List<String> key=Arrays.asList(item.optString("code"),item.optString("num"),item.optString("address"),item.optString("carrier"));
        long now=SystemClock.elapsedRealtime();
        if(now-recent.getOrDefault(key,-3600000L)<1800000L)return false;
        JSONArray list=read(c);
        for(int i=0;i<list.length();i++){
            JSONObject prev=list.getJSONObject(i);
            if(prev.optString("code").equals(item.optString("code"))&&prev.optString("num").equals(item.optString("num"))
              &&prev.optString("address").equals(item.optString("address"))&&prev.optString("carrier").equals(item.optString("carrier")))return false;
        }
        list.put(item);
        while(list.length()>80)list.remove(0);
        save(c,list);
        recent.put(key,now);
        if(recent.size()>80)recent.remove(recent.keySet().iterator().next());
        return true;
    }
    @Override public void onNotificationPosted(StatusBarNotification sbn){
        if(sbn==null||!prefs(this).getBoolean("enabled",false))return;
        String pkg=sbn.getPackageName();
        boolean fromSms=!SOURCES.contains(pkg);
        if(fromSms&&!(prefs(this).getBoolean("sms",false)&&pkg.equals(Telephony.Sms.getDefaultSmsPackage(this))))return;
        Notification n=sbn.getNotification();
        if(n==null||(n.flags&Notification.FLAG_GROUP_SUMMARY)!=0||n.extras==null)return;
        try{
            CharSequence body=n.extras.getCharSequence(Notification.EXTRA_BIG_TEXT);
            if(body==null||body.length()==0)body=n.extras.getCharSequence(Notification.EXTRA_TEXT,"");
            JSONObject item=extract(n.extras.getCharSequence(Notification.EXTRA_TITLE,"")+" "+body,sbn.getPostTime());
            if(item==null||!retain(this,item,fromSms))return;
            NotificationManager nm=getSystemService(NotificationManager.class);
            if(!nm.areNotificationsEnabled()||!prefs(this).getBoolean("arrival",true))return;
            nm.createNotificationChannel(new NotificationChannel("parcel","新包裹到达",NotificationManager.IMPORTANCE_DEFAULT));
            Intent i=new Intent(this,MainActivity.class).setAction("life.nuistconnect.app.PARCELS").addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
            nm.notify(NOTICE,new Notification.Builder(this,"parcel").setSmallIcon(android.R.drawable.ic_popup_reminder)
                .setContentTitle("信大通 · 新的取件通知").setContentText("点击查看待取包裹")
                .setVisibility(Notification.VISIBILITY_PRIVATE).setAutoCancel(true)
                .setContentIntent(PendingIntent.getActivity(this,NOTICE,i,PendingIntent.FLAG_IMMUTABLE)).build());
        }catch(Exception ignored){}
    }
}
