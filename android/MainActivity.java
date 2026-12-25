package life.nuistconnect.app;
import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.webkit.*;
import java.io.*;
import java.util.*;
import org.json.*;

public class MainActivity extends Activity {
    final String origin="https://appassets.androidplatform.net";
    WebView web;
    PermissionRequest camera;
    ValueCallback<Uri[]> upload;
    static final int CAMERA=8, PICK=9, SAVE=10;
    final List<String> apps=Arrays.asList("com.cainiao.wireless","com.tencent.mm","com.chaoxing.mobile","com.klcxkj.zqxy","com.qiekj.user");
    void external(Uri uri){
        if(!"https".equals(uri.getScheme()) || uri.getUserInfo()!=null || uri.getHost()==null)return;
        try{startActivity(new Intent(Intent.ACTION_VIEW,uri).addCategory(Intent.CATEGORY_BROWSABLE));}
        catch(ActivityNotFoundException e){android.widget.Toast.makeText(this,"请先安装浏览器",0).show();}
    }
    private WebView reader;
    private void calendarResult(WebView from,String raw){
        if(from!=reader)return;
        reader=null;
        from.destroy();
        web.evaluateJavascript("if(window.schoolCalendar)window.schoolCalendar("+raw+")",null);
    }
    private void readSchool(){
        if(reader!=null)return;
        final WebView page=new WebView(this);
        reader=page;
        page.getSettings().setJavaScriptEnabled(true);
        page.getSettings().setAllowFileAccess(false);
        page.getSettings().setAllowContentAccess(false);
        page.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest request){return true;}
            @Override public void onPageFinished(WebView v,String link){
                if(reader==v && link.equals("https://i.nuist.edu.cn/qljfwapp/sys/lwSchoolCalendar/schoolYearCalendar.do"))pollPage(v);
            }
        });
        page.loadUrl("https://i.nuist.edu.cn/qljfwapp/sys/lwSchoolCalendar/schoolYearCalendar.do");
        web.postDelayed(()->calendarResult(page,"null"),20000);
    }
    private void pollPage(WebView v){
        if(reader!=v)return;
        v.evaluateJavascript("document.body.innerText",s->{
            if(s!=null&&s.length()<50000&&s.contains("第二学期")&&s.indexOf("1st")!=s.lastIndexOf("1st"))calendarResult(v,s);
            else web.postDelayed(()->pollPage(v),500);
        });
    }
    private byte[] fetchBytes(String link,int limit)throws Exception{
        java.net.HttpURLConnection connection=(java.net.HttpURLConnection)new java.net.URL(link).openConnection();
        try{
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(8000);
            connection.setReadTimeout(13000);
            int status=connection.getResponseCode();
            if(status>=300&&status<400)throw new IOException();
            try(InputStream in=status>=400?connection.getErrorStream():connection.getInputStream()){
                ByteArrayOutputStream out=new ByteArrayOutputStream();
                byte[] buffer=new byte[8192];
                int n;
                while((n=in.read(buffer))>0){
                    if(out.size()+n>limit)throw new IOException();
                    out.write(buffer,0,n);
                }
                return out.toByteArray();
            }
        }finally{connection.disconnect();}
    }
    public final class Bridge {
        @JavascriptInterface public void calendar(){runOnUiThread(()->readSchool());}
        @JavascriptInterface public boolean copyWaybill(String number){
            if(number==null||number.length()>100||number.trim().isEmpty())return false;
            try{
                ClipData clip=ClipData.newPlainText("运单号",number);
                PersistableBundle flags=new PersistableBundle();
                flags.putBoolean("android.content.extra.IS_SENSITIVE",true);
                clip.getDescription().setExtras(flags);
                getSystemService(ClipboardManager.class).setPrimaryClip(clip);
                return true;
            }catch(Exception e){return false;}
        }
        @JavascriptInterface public String parcelOptions(){
            Context c=MainActivity.this;
            SharedPreferences p=ParcelListener.prefs(c);
            try{
                return new JSONObject().put("access",ParcelListener.access(c)).put("enabled",p.getBoolean("enabled",false))
                    .put("sms",p.getBoolean("sms",false)).put("arrival",p.getBoolean("arrival",true))
                    .put("post",getSystemService(NotificationManager.class).areNotificationsEnabled()).toString();
            }catch(Exception ignored){return "{}";}
        }
        @JavascriptInterface public void setParcelOptions(boolean enabled,boolean sms,boolean arrival){
            ParcelListener.prefs(MainActivity.this).edit().putBoolean("arrival",arrival).apply();
            ParcelListener.configure(MainActivity.this,enabled,sms);
        }
        @JavascriptInterface public void parcelSettings(boolean post){
            runOnUiThread(()->{
                Intent intent=new Intent(post?android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS:android.provider.Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
                if(post)intent.putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,getPackageName());
                try{startActivity(intent);}catch(Exception ignored){startActivity(new Intent(android.provider.Settings.ACTION_SETTINGS));}
            });
        }
        @JavascriptInterface public String parcelEvents(){return ParcelListener.pending(MainActivity.this,null);}
        @JavascriptInterface public void parcelAck(String ids){ParcelListener.pending(MainActivity.this,ids);}
        @JavascriptInterface public boolean goParcels(){return openParcels.getAndSet(false);}
        @JavascriptInterface public boolean openCampusLink(String pkg,String link){
            if(pkg==null||link==null||link.length()>4096||!apps.contains(pkg))return false;
            try{
                java.net.URI parsed=new java.net.URI(link);
                String host=parsed.getHost();
                if(!"https".equals(parsed.getScheme())||host==null||parsed.getRawUserInfo()!=null||parsed.getPort()!=-1)return false;
                String[] domains;
                switch(pkg){
                    case "com.klcxkj.zqxy": domains=new String[]{"china-qzxy.cn"};break;
                    case "com.qiekj.user": domains=new String[]{"qiekj.com"};break;
                    case "com.chaoxing.mobile": domains=new String[]{"chaoxing.com","xuexitong.com"};break;
                    default:return false;
                }
                for(String domain:domains){
                    if(host.equals(domain)||host.endsWith("."+domain)){
                        Intent intent=new Intent(Intent.ACTION_VIEW,Uri.parse(link))
                            .addCategory(Intent.CATEGORY_BROWSABLE).setPackage(pkg);
                        if(intent.resolveActivity(getPackageManager())==null)return false;
                        startActivity(intent);
                        return true;
                    }
                }
            }catch(Exception ignored){}
            return false;
        }
        @JavascriptInterface public boolean launch(String pkg){
            if(!apps.contains(pkg))return false;
            try{
                Intent i=getPackageManager().getLaunchIntentForPackage(pkg);
                if(i==null)return false;
                startActivity(i);return true;
            }catch(Exception e){return false;}
        }
        @JavascriptInterface public void notifyAccess(){
            runOnUiThread(()->{
                if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},11);
            });
        }
        @JavascriptInterface public void schedule(String raw){
            try{
                JSONArray list=new JSONArray(raw);
                AlarmManager am=getSystemService(AlarmManager.class);
                for(int i=0;i<48;i++){
                    Intent intent=new Intent(MainActivity.this,Reminder.class).putExtra("index",i);
                    JSONObject t=list.optJSONObject(i);
                    if(t!=null)intent.putExtra("title",t.optString("label","校园提醒"));
                    PendingIntent op=PendingIntent.getBroadcast(MainActivity.this,i,intent,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
                    if(t==null)am.cancel(op);
                    else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,t.getLong("at"),op);
                }
            }catch(Exception e){android.util.Log.e("Connect","Reminder unavailable",e);}
        }
    }
    private void respond(){
        if(camera==null)return;
        if(checkSelfPermission(Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED)camera.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
        else camera.deny();
        camera=null;
    }
    @Override public void onRequestPermissionsResult(int code,String[] names,int[] grants){
        super.onRequestPermissionsResult(code,names,grants);
        if(code==CAMERA)respond();
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
        if(uri!=null&&!"content".equals(uri.getScheme()))uri=null;
        if(code==PICK&&upload!=null){
            upload.onReceiveValue(uri==null?null:new Uri[]{uri});upload=null;
        }
        if(code==SAVE&&uri!=null){
            try(InputStream in=getAssets().open("courses.xlsx");OutputStream out=getContentResolver().openOutputStream(uri)){
                byte[] buf=new byte[8192];int n;
                while((n=in.read(buf))>0)out.write(buf,0,n);
                android.widget.Toast.makeText(this,"模板已保存",0).show();
            }catch(Exception ex){android.widget.Toast.makeText(this,"保存失败",0).show();}
        }
    }
    private final java.util.concurrent.atomic.AtomicBoolean openParcels=new java.util.concurrent.atomic.AtomicBoolean();
    @Override protected void onNewIntent(Intent intent){
        super.onNewIntent(intent);
        if("life.nuistconnect.app.PARCELS".equals(intent.getAction()))openParcels.set(true);
    }
    @Override protected void onCreate(Bundle saved){
        super.onCreate(saved);
        openParcels.set("life.nuistconnect.app.PARCELS".equals(getIntent().getAction()));
        getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel("campus","校园提醒",NotificationManager.IMPORTANCE_DEFAULT));
        try{web=new WebView(this);}
        catch(RuntimeException unavailable){startupProblem("SYSTEM");return;}
        if(Build.VERSION.SDK_INT>=33)getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
            android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,this::onBackPressed);
        final android.widget.FrameLayout container=new android.widget.FrameLayout(this);
        container.addView(web);
        setContentView(container);
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            container.setOnApplyWindowInsetsListener((v,insets)->{
                android.graphics.Insets s=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(s.left,s.top,s.right,s.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        boolean night=(getResources().getConfiguration().uiMode&Configuration.UI_MODE_NIGHT_MASK)==Configuration.UI_MODE_NIGHT_YES;
        container.setBackgroundColor(night?0xff182842:0xffecf3ff);
        if(!night)container.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        s.setAllowFileAccess(false);s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.addJavascriptInterface(new Bridge(),"Connect");
        web.setWebViewClient(new WebViewClient(){
            @Override public void onReceivedError(WebView v, WebResourceRequest req, WebResourceError error){
                if(req.isForMainFrame()) startupProblem("PAGE " + error.getErrorCode());
            }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail){
                container.removeView(v);
                v.destroy();
                web=null;
                startupProblem("WEB");
                return true;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){
                Uri u=req.getUrl();
                if(u.toString().equals(origin+"/"))return false;
                if(u.toString().equals(origin+"/courses.xlsx"))template();
                else if(req.isForMainFrame())external(u);
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest req){
                Uri u=req.getUrl();
                if(u.toString().startsWith(origin+"/")){
                    String path=u.getPath().substring(1);
                    if(path.equals("api/carriers")){
                        try{
                            byte[] file=fetchBytes("https://api.kuaidi100.com/manager/openapi/download/kdbm.do",2000000);
                            return new WebResourceResponse("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",null,new ByteArrayInputStream(file));
                        }catch(Exception e){return new WebResourceResponse("text/plain","utf-8",503,"Offline",null,null);}
                    }
                    if(path.isEmpty())path="index.html";
                    if(!path.contains("..")&&path.matches("[A-Za-z0-9_./-]+")){
                        String ext=path.substring(path.lastIndexOf('.')+1);
                        String type=MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                        if(ext.equals("html"))type="text/html";
                        if(ext.equals("css"))type="text/css";
                        if(ext.equals("js"))type="application/javascript";
                        if(ext.equals("svg"))type="image/svg+xml";
                        if(ext.equals("webmanifest"))type="application/manifest+json";
                        try{return new WebResourceResponse(type,"UTF-8",getAssets().open(path));}catch(IOException ignored){}
                    }
                }
                return new WebResourceResponse("text/plain","utf-8",404,"Not found",null,null);
            }
        });
        web.setDownloadListener((url,user,disp,mime,length)->{if(url.equals(origin+"/courses.xlsx"))template();});
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(upload!=null)upload.onReceiveValue(null);
                upload=cb;
                Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
                boolean image=Arrays.toString(params.getAcceptTypes()).contains("image");
                pick.setType(image?"image/*":"*/*");
                try{startActivityForResult(pick,PICK);return true;}
                catch(Exception e){upload=null;return false;}
            }
            @Override public void onPermissionRequest(PermissionRequest req){
                if(!req.getOrigin().toString().equals(origin+"/")&&!req.getOrigin().toString().equals(origin)){req.deny();return;}
                if(!Arrays.asList(req.getResources()).contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)){req.deny();return;}
                camera=req;
                if(checkSelfPermission(Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED)respond();
                else requestPermissions(new String[]{Manifest.permission.CAMERA},CAMERA);
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest req){if(req==camera)camera=null;}
        });
        web.loadUrl(origin+"/");
    }
    private void startupProblem(String code){
        if(isFinishing()||isDestroyed())return;
        new AlertDialog.Builder(this).setTitle("信大通暂时无法打开")
            .setMessage("请重试，或更新系统 WebView 后再打开。请保留应用数据。\\n"+code)
            .setPositiveButton("重新打开",(dialog, which)->recreate())
            .setNegativeButton("退出",(dialog, which)->finish()).setCancelable(false).show();
    }
    void template(){
        Intent save=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
          .setType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet").putExtra(Intent.EXTRA_TITLE,"信大通课表.xlsx");
        startActivityForResult(save,SAVE);
    }
    @Override public void onBackPressed(){if(web==null){finish();return;}web.evaluateJavascript("Boolean(window.goBack&&window.goBack())",v->{if(!"true".equals(v))moveTaskToBack(true);});}
    @Override protected void onPause(){if(web!=null)web.onPause();super.onPause();}
    @Override protected void onResume(){super.onResume();if(web!=null)web.onResume();}
}
