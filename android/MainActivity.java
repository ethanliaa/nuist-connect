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
import android.widget.Toast;
import android.app.AlertDialog;
import java.io.*;
import java.nio.charset.StandardCharsets;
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
    // 教务一键导入：独立 eduWeb 覆盖窗口，复用拾光原版脚本与 glass-timetable 的 SHIM_JS/NativeBridge 契约。
    private android.widget.FrameLayout container;
    private WebView eduWeb;
    private android.widget.LinearLayout eduRoot;
    private android.widget.TextView eduStatus;
    private String eduPending="";
    private String eduError="";
    private String eduCourses="", eduSlots="", eduTermStart="";
    private static final String SHIM_JS =
        "(function(){" +
        "  if (window.shiguangBridgePromise) return;" +
        "  var seq = 0;" +
        "  var pending = {};" +
        "  window.__sgResolve = function(id, value) {" +
        "    var cb = pending[id];" +
        "    if (!cb) return;" +
        "    delete pending[id];" +
        "    try { cb(value); } catch (e) { console.log(e); }" +
        "  };" +
        "  function call(method, args) {" +
        "    return new Promise(function(resolve) {" +
        "      var id = ++seq;" +
        "      pending[id] = resolve;" +
        "      try {" +
        "        NativeBridge[method].apply(NativeBridge, [id].concat(args));" +
        "      } catch (e) {" +
        "        delete pending[id];" +
        "        resolve(null);" +
        "      }" +
        "    });" +
        "  }" +
        "  window.shiguangBridgePromise = {" +
        "    showAlert: function(t, m, b) {" +
        "      return call('showAlert', [String(t == null ? '' : t), String(m == null ? '' : m), String(b == null ? '确定' : b)]);" +
        "    }," +
        "    showPrompt: function(t, m, d) {" +
        "      return call('showPrompt', [String(t == null ? '' : t), String(m == null ? '' : m), String(d == null ? '' : d)]);" +
        "    }," +
        "    showSingleSelection: function(t, o, d) {" +
        "      return call('showSingleSelection', [String(t == null ? '' : t), String(o == null ? '[]' : o), (d == null ? 0 : d)]);" +
        "    }," +
        "    saveCourseConfig: function(j) {" +
        "      return call('saveCourseConfig', [String(j == null ? '{}' : j)]);" +
        "    }," +
        "    savePresetTimeSlots: function(j) {" +
        "      return call('savePresetTimeSlots', [String(j == null ? '[]' : j)]);" +
        "    }," +
        "    saveComboSchedule: function(j) {" +
        "      return call('saveComboSchedule', [String(j == null ? '{}' : j)]);" +
        "    }," +
        "    saveImportedCourses: function(j) {" +
        "      return call('saveImportedCourses', [String(j == null ? '[]' : j)]);" +
        "    }" +
        "  };" +
        "  window.shiguangBridge = {" +
        "    showToast: function(m) { try { NativeBridge.showToast(String(m == null ? '' : m)); } catch (e) {} }," +
        "    notifyTaskCompletion: function() { try { NativeBridge.notifyTaskCompletion(); } catch (e) {} }" +
        "  };" +
        "})();";

    private String assetText(String path){
        try(InputStream in=getAssets().open(path)){
            ByteArrayOutputStream out=new ByteArrayOutputStream();
            byte[] buf=new byte[8192];int n;
            while((n=in.read(buf))>0)out.write(buf,0,n);
            return new String(out.toByteArray(),StandardCharsets.UTF_8);
        }catch(IOException e){return "";}
    }
    private void sgResolve(WebView target,int id,String jsValue){
        if(target!=null&&target==eduWeb)target.evaluateJavascript("window.__sgResolve("+id+", "+jsValue+")",null);
    }
    private void runEduScript(){
        if(eduWeb==null)return;
        String adapter=assetText("adaptors/nuist.js");
        if(adapter.isEmpty()){Toast.makeText(this,"适配脚本缺失",0).show();return;}
        eduStatus.setText("正在执行导入脚本…");
        // SHIM_JS 自带幂等守卫；原版脚本包在独立函数作用域内执行，避免同一页面重复点击时顶层 const 重复声明报错。
        String wrapped=SHIM_JS+"\n(function(){try{\n"+adapter+"\n}catch(e){if(window.shiguangBridge)window.shiguangBridge.showToast('脚本执行异常：'+(e&&e.message?e.message:String(e)));}\n})();";
        eduWeb.evaluateJavascript(wrapped,null);
    }
    private void openEdu(){
        if(eduWeb!=null)return;
        eduPending="";eduError="";eduCourses="";eduSlots="";eduTermStart="";
        final int dp=(int)(getResources().getDisplayMetrics().density+0.5f);
        eduRoot=new android.widget.LinearLayout(this);
        eduRoot.setOrientation(android.widget.LinearLayout.VERTICAL);
        eduRoot.setBackgroundColor(0xffffffff);

        android.widget.LinearLayout bar=new android.widget.LinearLayout(this);
        bar.setOrientation(android.widget.LinearLayout.VERTICAL);
        bar.setPadding(12*dp,8*dp,12*dp,4*dp);
        bar.setBackgroundColor(0xfff3f6fb);

        android.widget.LinearLayout topRow=new android.widget.LinearLayout(this);
        topRow.setOrientation(android.widget.LinearLayout.HORIZONTAL);
        topRow.setGravity(android.view.Gravity.CENTER_VERTICAL);
        android.widget.Button back=new android.widget.Button(this);
        back.setText("返回应用");back.setTextSize(14);back.setAllCaps(false);
        back.setOnClickListener(v->closeEdu("已取消本次教务导入"));
        topRow.addView(back,new android.widget.LinearLayout.LayoutParams(
            android.widget.LinearLayout.LayoutParams.WRAP_CONTENT,
            android.widget.LinearLayout.LayoutParams.WRAP_CONTENT));
        android.widget.TextView title=new android.widget.TextView(this);
        title.setText("教务课表导入");title.setTextSize(16);
        title.setTextColor(0xff1a2433);title.setGravity(android.view.Gravity.CENTER);
        title.setTypeface(android.graphics.Typeface.DEFAULT_BOLD);
        topRow.addView(title,new android.widget.LinearLayout.LayoutParams(0,
            android.widget.LinearLayout.LayoutParams.WRAP_CONTENT,1));
        bar.addView(topRow);

        eduStatus=new android.widget.TextView(this);
        eduStatus.setTextSize(13);eduStatus.setTextColor(0xff3c4b63);
        eduStatus.setText("已就绪，登录后在教务页内打开课表，再点底部「一键导入」");
        bar.addView(eduStatus);
        eduRoot.addView(bar);

        eduWeb=new WebView(this);
        WebSettings s=eduWeb.getSettings();
        s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);s.setAllowContentAccess(false);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setLoadsImagesAutomatically(true);
        // 与 glass-timetable 保持一致，兼容门户页加载 http 明文子资源/iframe。
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(eduWeb,true);
        eduWeb.addJavascriptInterface(new SgBridge(),"NativeBridge");
        eduWeb.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){
                Uri u=req.getUrl();
                String scheme=u.getScheme(),host=u.getHost();
                if(scheme!=null&&(scheme.equals("https")||scheme.equals("http"))&&host!=null&&host.endsWith("nuist.edu.cn")){
                    return false;
                }
                external(u);return true;
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest req,WebResourceError error){
                if(req.isForMainFrame())Toast.makeText(MainActivity.this,"网页加载异常（错误码 "+error.getErrorCode()+"）",0).show();
            }
            @Override public void onPageFinished(WebView v,String url){
                if(eduWeb!=v)return;
                // 只注入桥接垫片，不自动运行脚本；等用户登录并打开课表后点按钮。
                v.evaluateJavascript(SHIM_JS,null);
            }
        });
        eduRoot.addView(eduWeb,new android.widget.LinearLayout.LayoutParams(
            android.widget.LinearLayout.LayoutParams.MATCH_PARENT,0,1));

        android.widget.LinearLayout bottom=new android.widget.LinearLayout(this);
        bottom.setOrientation(android.widget.LinearLayout.HORIZONTAL);
        bottom.setGravity(android.view.Gravity.CENTER_VERTICAL);
        bottom.setPadding(12*dp,6*dp,12*dp,8*dp);
        bottom.setBackgroundColor(0xffffffff);
        android.widget.Button runBtn=new android.widget.Button(this);
        runBtn.setText("一键导入");runBtn.setTextSize(15);runBtn.setAllCaps(false);
        runBtn.setOnClickListener(v->runEduScript());
        bottom.addView(runBtn,new android.widget.LinearLayout.LayoutParams(
            android.widget.LinearLayout.LayoutParams.WRAP_CONTENT,
            android.widget.LinearLayout.LayoutParams.WRAP_CONTENT));
        android.widget.TextView tip=new android.widget.TextView(this);
        tip.setText("在网页中登录并打开课表后运行");tip.setTextSize(13);tip.setTextColor(0xff4a5568);
        tip.setPadding(12*dp,0,0,0);
        bottom.addView(tip,new android.widget.LinearLayout.LayoutParams(0,
            android.widget.LinearLayout.LayoutParams.WRAP_CONTENT,1));
        eduRoot.addView(bottom);

        container.addView(eduRoot,new android.widget.FrameLayout.LayoutParams(
            android.widget.FrameLayout.LayoutParams.MATCH_PARENT,
            android.widget.FrameLayout.LayoutParams.MATCH_PARENT));
        container.bringChildToFront(eduRoot);
        eduWeb.loadUrl("https://jwxt.nuist.edu.cn/");
    }
    private void closeEdu(String message){
        if(eduRoot!=null)container.removeView(eduRoot);
        if(eduWeb!=null){eduWeb.stopLoading();eduWeb.destroy();}
        eduWeb=null;eduRoot=null;
        if(message!=null&&!message.isEmpty()){
            eduError=message;
            final String m=message;
            if(web!=null)web.evaluateJavascript("window.__onEduError&&window.__onEduError("+JSONObject.quote(m)+")",null);
        }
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
        // —— 教务一键导入主桥（仅启动/读取结果/关闭）——
        @JavascriptInterface public String eduError(){
            String out=eduError;eduError="";return out;
        }
        @JavascriptInterface public void eduStart(){runOnUiThread(()->openEdu());}
        @JavascriptInterface public void eduClose(){runOnUiThread(()->closeEdu("已取消教务导入"));}
        @JavascriptInterface public String eduResult(){
            String out=eduPending;eduPending="";return out;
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
    // 与 glass-timetable JiaowuImportScreen 的 NativeBridge 同签名；只挂载在教务覆盖窗口上。
    public final class SgBridge {
        @JavascriptInterface public void showToast(String message){
            final String m=message==null?"":message;
            runOnUiThread(()->{
                Toast.makeText(MainActivity.this,m,0).show();
                if(eduStatus!=null)eduStatus.setText(m);
            });
        }
        @JavascriptInterface public void notifyTaskCompletion(){
            runOnUiThread(()->{
                if(eduCourses==null||eduCourses.isEmpty()||"[]".equals(eduCourses)){
                    String m="未获取到课程，请确认已登录并在教务页面打开课表后，再点底部「一键导入」";
                    Toast.makeText(MainActivity.this,m,0).show();
                    if(eduStatus!=null)eduStatus.setText(m);
                    return;
                }
                try{
                    JSONObject payload=new JSONObject();
                    payload.put("courses",new JSONArray(eduCourses));
                    payload.put("slots",eduSlots==null||eduSlots.isEmpty()?new JSONArray():new JSONArray(eduSlots));
                    if(eduTermStart!=null&&!eduTermStart.isEmpty())payload.put("termStart",eduTermStart);
                    String json=payload.toString();
                    eduPending=json;eduError="";
                    closeEdu(null);
                    if(web!=null)web.evaluateJavascript(
                        "window.__onEduResult&&window.__onEduResult("+JSONObject.quote(json)+")",null);
                }catch(Exception e){
                    Toast.makeText(MainActivity.this,"课程数据整理失败："+e.getMessage(),0).show();
                }
            });
        }
        @JavascriptInterface public void showAlert(int id,String title,String message,String button){
            final String t=title==null?"":title;
            final String m=message==null?"":message;
            final String b=button==null||button.isEmpty()?"确定":button;
            final WebView target=eduWeb;
            runOnUiThread(()->{
                if(target==null||target!=eduWeb)return;
                new AlertDialog.Builder(MainActivity.this)
                    .setTitle(t).setMessage(m)
                    .setPositiveButton(b,(d,w)->sgResolve(target,id,"true"))
                    .setNegativeButton("取消",(d,w)->sgResolve(target,id,"false"))
                    .setOnCancelListener(d->sgResolve(target,id,"false"))
                    .show();
            });
        }
        @JavascriptInterface public void showPrompt(int id,String title,String message,String defaultValue){
            final String t=title==null?"":title;
            final String m=message==null?"":message;
            final String dv=defaultValue==null?"":defaultValue;
            final WebView target=eduWeb;
            runOnUiThread(()->{
                if(target==null||target!=eduWeb)return;
                final android.widget.EditText input=new android.widget.EditText(MainActivity.this);
                input.setText(dv);
                new AlertDialog.Builder(MainActivity.this)
                    .setTitle(t).setMessage(m).setView(input)
                    .setPositiveButton("确定",(d,w)->sgResolve(target,id,JSONObject.quote(input.getText().toString())))
                    .setNegativeButton("取消",(d,w)->sgResolve(target,id,"null"))
                    .setOnCancelListener(d->sgResolve(target,id,"null"))
                    .show();
            });
        }
        @JavascriptInterface public void showSingleSelection(int id,String title,String options,int defaultIndex){
            final List<String> opts=new ArrayList<>();
            try{JSONArray a=new JSONArray(options==null?"[]":options);
                for(int i=0;i<a.length();i++)opts.add(a.optString(i));
            }catch(Exception e){}
            if(opts.isEmpty()){runOnUiThread(()->sgResolve(eduWeb,id,"null"));return;}
            int idx=defaultIndex>=0&&defaultIndex<opts.size()?defaultIndex:0;
            final int def=idx;
            final String t=title==null?"请选择":title;
            final WebView target=eduWeb;
            runOnUiThread(()->{
                if(target==null||target!=eduWeb)return;
                new AlertDialog.Builder(MainActivity.this)
                    .setTitle(t)
                    .setSingleChoiceItems(opts.toArray(new String[0]),def,(d,w)->{
                        sgResolve(target,id,String.valueOf(w));
                        d.dismiss();
                    })
                    .setOnCancelListener(d->sgResolve(target,id,"null"))
                    .show();
            });
        }
        @JavascriptInterface public void saveCourseConfig(int id,String json){
            try{
                JSONObject obj=new JSONObject(json==null?"{}":json);
                String start=obj.optString("semesterStartDate","");
                if(start.matches("\\d{4}-\\d{2}-\\d{2}"))eduTermStart=start;
            }catch(Exception ignored){}
            runOnUiThread(()->sgResolve(eduWeb,id,"true"));
        }
        @JavascriptInterface public void savePresetTimeSlots(int id,String json){
            try{
                JSONArray arr=new JSONArray(json==null?"[]":json);
                if(arr.length()>0)eduSlots=json;
            }catch(Exception ignored){}
            runOnUiThread(()->sgResolve(eduWeb,id,eduSlots.isEmpty()?"false":"true"));
        }
        @JavascriptInterface public void saveComboSchedule(int id,String json){
            runOnUiThread(()->sgResolve(eduWeb,id,"false"));
        }
        @JavascriptInterface public void saveImportedCourses(int id,String json){
            try{
                JSONArray arr=new JSONArray(json==null?"[]":json);
                if(arr.length()>0){eduCourses=json;runOnUiThread(()->sgResolve(eduWeb,id,"true"));}
                else{
                    runOnUiThread(()->{
                        sgResolve(eduWeb,id,"false");
                        Toast.makeText(MainActivity.this,"未识别到课程，请确认已登录并停留在课表页面",0).show();
                    });
                }
            }catch(Exception e){runOnUiThread(()->sgResolve(eduWeb,id,"false"));}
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
        container=new android.widget.FrameLayout(this);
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
    @Override public void onBackPressed(){
        if(eduWeb!=null){closeEdu("已取消教务导入");return;}
        if(web==null){finish();return;}
        web.evaluateJavascript("Boolean(window.goBack&&window.goBack())",v->{if(!"true".equals(v))moveTaskToBack(true);});
    }
    @Override protected void onPause(){if(web!=null)web.onPause();if(eduWeb!=null)eduWeb.onPause();super.onPause();}
    @Override protected void onResume(){super.onResume();if(web!=null)web.onResume();if(eduWeb!=null)eduWeb.onResume();}
}
