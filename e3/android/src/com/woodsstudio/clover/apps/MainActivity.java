package com.woodsstudio.clover.apps;
import android.app.*;
import android.os.*;
import android.content.*;
import android.content.pm.*;
import android.net.*;
import android.database.Cursor;
import android.graphics.*;
import android.provider.Settings;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import org.json.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;

public final class MainActivity extends Activity {
 static final String ORIGIN="https://appassets.androidplatform.net",HOME=ORIGIN+"/e3/index.html";
 WebMessagePort e3Port;
 boolean television;
 final Handler ui=new Handler(Looper.getMainLooper());final ExecutorService worker=Executors.newSingleThreadExecutor();
 WebView store,browser;FrameLayout root;LinearLayout browserShell;TextView address;ProgressBar browserProgress;View offline;
 ConnectivityManager network;DownloadManager downloads;boolean foreground=false,ready=false,installing=false;long pendingInstall=-1;
 ValueCallback<Uri[]> fileCallback;String exportText="";final Set<Long> announced=new HashSet<>();
 final Runnable ticker=new Runnable(){public void run(){if(foreground){pump();emit();ui.postDelayed(this,1500);}}};
 final ConnectivityManager.NetworkCallback connection=new ConnectivityManager.NetworkCallback(){public void onAvailable(Network n){ui.post(()->checkNetwork());}public void onLost(Network n){ui.post(()->checkNetwork());}public void onCapabilitiesChanged(Network n,NetworkCapabilities c){ui.post(()->checkNetwork());}};
 int dp(int v){return Math.round(v*getResources().getDisplayMetrics().density);}
 @Override public void onCreate(Bundle b){super.onCreate(b);television=getPackageManager().hasSystemFeature(PackageManager.FEATURE_LEANBACK) || ((UiModeManager)getSystemService(UI_MODE_SERVICE)).getCurrentModeType()==android.content.res.Configuration.UI_MODE_TYPE_TELEVISION;network=(ConnectivityManager)getSystemService(CONNECTIVITY_SERVICE);downloads=(DownloadManager)getSystemService(DOWNLOAD_SERVICE);root=new FrameLayout(this);root.setBackgroundColor(Color.BLACK);setContentView(root);getWindow().setStatusBarColor(Color.BLACK);getWindow().setNavigationBarColor(Color.BLACK);
  if(!getPreferences(0).contains("downloadsE3")){String previous=getPreferences(0).getString("downloads17",getPreferences(0).getString("downloads14","{}"));getPreferences(0).edit().putString("downloadsE3",previous).apply();}
  store=new WebView(this);store.setFocusable(true);store.setFocusableInTouchMode(true);if(television)store.requestFocus();store.setBackgroundColor(Color.BLACK);settings(store);
  store.setWebViewClient(new WebViewClient(){
   @Override public WebResourceResponse shouldInterceptRequest(WebView w,WebResourceRequest r){Uri u=r.getUrl();if(ORIGIN.equals(u.getScheme()+"://"+u.getHost())){try{String path=u.getPath();if(path==null||!path.startsWith("/e3/")||path.contains(".."))return blocked();String file=path.substring(1);String mime=(path.endsWith(".js")||path.endsWith(".mjs"))?"text/javascript":path.endsWith(".css")?"text/css":path.endsWith(".png")?"image/png":path.endsWith(".json")?"application/json":"text/html";Map<String,String> headers=new HashMap<>();headers.put("Content-Security-Policy","default-src 'self' https: data: blob:; script-src 'self' 'unsafe-inline' blob:; style-src 'self' 'unsafe-inline'; frame-src https:; object-src 'none'; base-uri 'none'; form-action 'none'");headers.put("X-Content-Type-Options","nosniff");return new WebResourceResponse(mime,"UTF-8",200,"OK",headers,getAssets().open(file));}catch(Exception e){return blocked();}}
    if(r.isForMainFrame())return blocked();return null;
   }
   @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){if(r.getUrl().toString().startsWith(HOME))return false;if(r.isForMainFrame()&&NativePolicy.https(r.getUrl().toString()))openWebsite(r.getUrl().toString(),false);return true;}
   @Override public void onPageStarted(WebView w,String url,Bitmap favicon){ready=false;if(e3Port!=null){e3Port.close();e3Port=null;}}
   @Override public void onPageFinished(WebView w,String url){if(url.startsWith(HOME)&&!ready){ready=true;connectE3();checkNetwork();emit();}}
  });
  store.setWebChromeClient(new WebChromeClient(){@Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams p){if(fileCallback!=null)fileCallback.onReceiveValue(null);fileCallback=cb;try{Intent i=p.createIntent();i.addCategory(Intent.CATEGORY_OPENABLE);startActivityForResult(i,41);return true;}catch(Exception e){fileCallback=null;cb.onReceiveValue(null);return false;}}});
  store.setDownloadListener((url,ua,disposition,mime,size)->{if(NativePolicy.https(url))openWebsite(url,true);});root.addView(store,new FrameLayout.LayoutParams(-1,-1));
  if(Build.VERSION.SDK_INT>=30){getWindow().setDecorFitsSystemWindows(false);root.setOnApplyWindowInsetsListener((v,insets)->{android.graphics.Insets i=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());v.setPadding(i.left,i.top,i.right,i.bottom);return insets;});}
  if(Build.VERSION.SDK_INT>=33)getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,()->handleBack());fullscreen();store.loadUrl(storeTarget(getIntent()));try{network.registerDefaultNetworkCallback(connection);}catch(Exception ignored){}createChannel();checkNetwork();
 }
 @Override protected void onNewIntent(Intent intent){
  super.onNewIntent(intent);
  setIntent(intent);
  String target=storeTarget(intent);
  if(!HOME.equals(target)){closeBrowser();store.loadUrl(target);}
 }
 String storeTarget(Intent intent){
  if(television)return HOME+"?form=tv";
  Uri link=intent.getData();
  if(!Intent.ACTION_VIEW.equals(intent.getAction())||link==null
    ||!"cloverstore".equals(link.getScheme())||!"listing".equals(link.getHost()))return HOME;
  List<String> parts=link.getPathSegments();
  if(parts.size()!=1||!parts.get(0).matches("[A-Za-z0-9_.-]{1,200}"))return HOME;
  return HOME+"#/app/"+parts.get(0);
 }
 WebResourceResponse blocked(){return new WebResourceResponse("text/plain","UTF-8",403,"Blocked",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));}
 void settings(WebView w){WebSettings s=w.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(true);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setJavaScriptCanOpenWindowsAutomatically(false);s.setMediaPlaybackRequiresUserGesture(true);s.setSafeBrowsingEnabled(true);CookieManager.getInstance().setAcceptThirdPartyCookies(w,false);}
 void fullscreen(){if(television)return;if(Build.VERSION.SDK_INT>=30){WindowInsetsController c=getWindow().getInsetsController();if(c!=null){c.hide(WindowInsets.Type.systemBars());c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);}}else getWindow().getDecorView().setSystemUiVisibility(5894);}
 @Override public void onWindowFocusChanged(boolean f){super.onWindowFocusChanged(f);if(f)fullscreen();}
 @Override protected void onResume(){super.onResume();foreground=true;store.onResume();if(browser!=null)browser.onResume();ui.removeCallbacks(ticker);ui.post(ticker);if(pendingInstall>=0&&getPackageManager().canRequestPackageInstalls()){long id=pendingInstall;pendingInstall=-1;installDownload(id);}checkNetwork();}
 @Override protected void onPause(){foreground=false;ui.removeCallbacks(ticker);store.onPause();if(browser!=null)browser.onPause();super.onPause();}
 @Override protected void onDestroy(){ui.removeCallbacksAndMessages(null);try{network.unregisterNetworkCallback(connection);}catch(Exception ignored){}if(fileCallback!=null)fileCallback.onReceiveValue(null);worker.shutdownNow();if(e3Port!=null)e3Port.close();store.destroy();if(browser!=null)browser.destroy();super.onDestroy();}
 @Override public void onBackPressed(){handleBack();}
 void handleBack(){if(browserShell!=null){if(browser.canGoBack())browser.goBack();else closeBrowser();}else if(e3Port!=null)e3Port.postMessage(new WebMessage("{\"type\":\"event\",\"event\":\"navigation.back\"}"));else finish();}

 boolean online(){Network n=network.getActiveNetwork();NetworkCapabilities c=n==null?null:network.getNetworkCapabilities(n);return c!=null&&c.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);}
 void checkNetwork(){if(e3Port!=null)try{sendE3(new JSONObject().put("type","event").put("event","network.changed").put("payload",new JSONObject().put("online",online())));}catch(Exception ignored){}}

 TextView label(String s,int size){TextView t=new TextView(this);t.setText(s);t.setTextColor(Color.WHITE);t.setTextSize(size);t.setGravity(Gravity.CENTER);t.setPadding(dp(8),dp(10),dp(8),dp(10));return t;}
 void emit(){}
 void connectE3(){if(e3Port!=null){e3Port.close();e3Port=null;}WebMessagePort[] ports=store.createWebMessageChannel();e3Port=ports[0];e3Port.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){@Override public void onMessage(WebMessagePort port,WebMessage message){if(port==e3Port)dispatchE3(message.getData());}},ui);store.postWebMessage(new WebMessage("{\"type\":\"e3:connect\"}",new WebMessagePort[]{ports[1]}),Uri.parse(ORIGIN));}
 void dispatchE3(String raw){String id="";try{if(raw==null||raw.length()>1048576)throw new IOException("Invalid E3 request");JSONObject request=new JSONObject(raw);id=request.getString("id");if(id.length()>64||request.optInt("protocol")!=1)throw new IOException("Unsupported E3 protocol");JSONObject payload=request.optJSONObject("payload");if(payload==null)payload=new JSONObject();String action=request.getString("action");Object result=JSONObject.NULL;E3Services services=new E3Services();switch(action){
 case "capabilities":result=new JSONObject().put("kind","android").put("runtime","3.1.2").put("television",television).put("online",online()).put("capabilities",new JSONArray(Arrays.asList("catalogue.read","library.local","downloads.request","packages.install.request","notifications.request","website.open","files.export","files.import")));break;
 case "storage.summary": {
  StatFs volume = new StatFs(getFilesDir().getAbsolutePath());
  result = new JSONObject().put("free",volume.getAvailableBytes()).put("total",volume.getTotalBytes());
  break;
 }
 case "downloads.list":result=new JSONArray(services.downloads());break;
 case "downloads.enqueue":if(!NativePolicy.https(payload.optString("url")))throw new IOException("A secure download URL is required");if(payload.optString("platform").equals("android")&&payload.optBoolean("packageRequired",true)&&!NativePolicy.packageId(payload.optString("package")))throw new IOException("A valid third-party package ID is required");if(!payload.optString("sha256").isEmpty()&&!payload.optString("sha256").matches("[a-fA-F0-9]{64}"))throw new IOException("Invalid checksum");services.enqueue(payload.toString());result=new JSONObject().put("queued",true);break;
 case "downloads.cancel":services.downloadAction("cancel",payload.getString("id"));break;
 case "downloads.retry":services.downloadAction("retry",payload.getString("id"));break;
 case "downloads.clear":services.clearHistory();break;
 case "packages.install":services.install(payload.getString("id"));break;
 case "packages.info":{String info=services.installed(payload.optString("package"),payload.optString("listingId"));result=info.equals("null")?JSONObject.NULL:new JSONObject(info);break;}
 case "packages.open":services.openApp(payload.optString("package"),payload.optString("listingId"));break;
 case "notifications.status":result=new JSONObject().put("status",services.notificationStatus());break;
 case "notifications.request":services.requestNotifications();break;
 case "notifications.test":services.testNotification();break;
 case "website.open":{String url=payload.getString("url");Uri uri=Uri.parse(url);if("mailto".equals(uri.getScheme())){if(!uri.getSchemeSpecificPart().matches("[^\\s?@]+@[^\\s?@]+"))throw new IOException("Invalid support email");startActivity(new Intent(Intent.ACTION_SENDTO,uri));}else services.website(url,payload.optBoolean("external"));break;}
 case "files.open":services.openFile(payload.getString("id"));break;
 case "files.export":services.exportText(payload.optString("name","E3-library.json"),payload.getString("text"));break;
 case "share":services.share(payload.getString("text"));break;
 case "settings.open":services.systemSettings(payload.optString("type","app"));break;
 case "app.close":services.finish();break;
 default:throw new IOException("Unsupported E3 action");}
 sendE3(new JSONObject().put("id",id).put("ok",true).put("result",result));}catch(Exception e){try{sendE3(new JSONObject().put("id",id).put("ok",false).put("error",e.getMessage()==null?"E3 action failed":e.getMessage()));}catch(Exception ignored){}}}
 void sendE3(JSONObject message){if(e3Port!=null)try{e3Port.postMessage(new WebMessage(message.toString()));}catch(IllegalStateException ignored){}}
 void toast(String value){ui.post(()->Toast.makeText(this,value,Toast.LENGTH_LONG).show());}
 synchronized JSONObject records(){try{return new JSONObject(getPreferences(0).getString("downloadsE3","{}"));}catch(Exception e){return new JSONObject();}}
 synchronized void saveRecords(JSONObject records){getPreferences(0).edit().putString("downloadsE3",records.toString()).apply();}
 String stateOf(int status){switch(status){case DownloadManager.STATUS_RUNNING:return "Downloading";case DownloadManager.STATUS_SUCCESSFUL:return "Downloaded";case DownloadManager.STATUS_FAILED:return "Failed";case DownloadManager.STATUS_PAUSED:return "Waiting for network";default:return "Pending";}}
 synchronized JSONArray downloadList(){JSONObject records=records();JSONArray list=new JSONArray();Iterator<String> it=records.keys();while(it.hasNext()){String id=it.next();try{JSONObject r=new JSONObject(records.getJSONObject(id).toString());r.put("id",id);long value=Long.parseLong(id);if(value<0){r.put("status","Queued");}else try(Cursor c=downloads.query(new DownloadManager.Query().setFilterById(value))){if(c!=null&&c.moveToFirst()){int status=c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));r.put("status",stateOf(status));r.put("done",c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR)));r.put("total",c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES)));if(status==DownloadManager.STATUS_FAILED)r.put("reason","Android download error "+c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON)));}else r.put("status","Unavailable");}r.put("installation",getPreferences(0).getString("install:"+id,""));list.put(r);}catch(Exception ignored){}}return list;}
 synchronized void enqueue(String payload) throws Exception {JSONObject r=new JSONObject(payload);if(!NativePolicy.https(r.optString("url")))throw new IOException("A secure download URL is required");if(r.optString("platform").equals("android")&&r.optBoolean("packageRequired",true)&&!NativePolicy.packageId(r.optString("package")))throw new IOException("This third-party app needs a valid Android package ID");String hash=r.optString("sha256");if(!hash.isEmpty()&&!hash.matches("[a-fA-F0-9]{64}"))throw new IOException("Invalid published SHA-256");JSONObject all=records();r.put("created",System.currentTimeMillis());r.put("order",System.currentTimeMillis());long queueId=-System.currentTimeMillis();while(all.has(String.valueOf(queueId)))queueId--;all.put(String.valueOf(queueId),r);saveRecords(all);ui.post(()->{pump();emit();});}
 synchronized void pump(){if(!online())return;JSONArray list=downloadList();int active=0;List<JSONObject> waiting=new ArrayList<>();for(int i=0;i<list.length();i++){JSONObject r=list.optJSONObject(i);if(r.optString("status").equals("Queued"))waiting.add(r);else if(Arrays.asList("Downloading","Pending","Waiting for network").contains(r.optString("status")))active++;}waiting.sort(Comparator.comparingLong(r->r.optLong("order")));int limit=Math.max(1,Math.min(3,getPreferences(0).getInt("concurrency",1)));for(JSONObject r:waiting){if(active>=limit)break;if(r.optLong("notBefore")>System.currentTimeMillis())continue;if(r.optBoolean("chargingOnly")&&!charging())continue;if(r.optBoolean("wifiOnly")){NetworkCapabilities caps=network.getNetworkCapabilities(network.getActiveNetwork());if(caps==null||!caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI))continue;}try{String filename=NativePolicy.filename(r.optString("filename",r.optString("name","download")));DownloadManager.Request request=new DownloadManager.Request(Uri.parse(r.getString("url"))).setTitle(r.optString("name","Download")).setDescription("Clover Store E3").setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED).setDestinationInExternalFilesDir(this,Environment.DIRECTORY_DOWNLOADS,System.currentTimeMillis()+"-"+filename).setAllowedOverMetered(!r.optBoolean("wifiOnly")).setRequiresCharging(r.optBoolean("chargingOnly"));if(r.optBoolean("wifiOnly"))request.setAllowedNetworkTypes(DownloadManager.Request.NETWORK_WIFI);long id=downloads.enqueue(request);JSONObject all=records();all.remove(r.getString("id"));r.remove("id");r.remove("status");all.put(String.valueOf(id),r);saveRecords(all);active++;}catch(Exception e){toast("Download could not start: "+e.getMessage());}}}
 boolean charging(){Intent battery=registerReceiver(null,new IntentFilter(Intent.ACTION_BATTERY_CHANGED));int s=battery==null?-1:battery.getIntExtra(BatteryManager.EXTRA_STATUS,-1);return s==BatteryManager.BATTERY_STATUS_CHARGING||s==BatteryManager.BATTERY_STATUS_FULL;}
 synchronized void downloadAction(String action,long id){JSONObject all=records(),r=all.optJSONObject(String.valueOf(id));if(r==null)return;try{switch(action){case "cancel":if(id>0)downloads.remove(id);all.remove(String.valueOf(id));break;case "retry":all.remove(String.valueOf(id));r.put("order",System.currentTimeMillis());r.put("notBefore",0);long queueId=-System.currentTimeMillis();while(all.has(String.valueOf(queueId)))queueId--;all.put(String.valueOf(queueId),r);break;case "up":r.put("order",0);all.put(String.valueOf(id),r);break;case "now":r.put("notBefore",0);all.put(String.valueOf(id),r);break;}}catch(Exception ignored){}saveRecords(all);pump();emit();}
 void createChannel(){NotificationChannel c=new NotificationChannel("cloverE3","Clover Store alerts",NotificationManager.IMPORTANCE_DEFAULT);((NotificationManager)getSystemService(NOTIFICATION_SERVICE)).createNotificationChannel(c);}
 String notificationStatus(){return Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=PackageManager.PERMISSION_GRANTED?"not-granted":((NotificationManager)getSystemService(NOTIFICATION_SERVICE)).areNotificationsEnabled()?"granted":"blocked";}
 void requestNotifications(){if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=PackageManager.PERMISSION_GRANTED)requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},51);else startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()));}
 @Override public void onRequestPermissionsResult(int r,String[] p,int[] grants){super.onRequestPermissionsResult(r,p,grants);emit();}
 void testNotification(){if(!notificationStatus().equals("granted")){toast("Allow notifications first in Settings");return;}Notification n=new Notification.Builder(this,"cloverE3").setSmallIcon(android.R.drawable.stat_sys_download_done).setContentTitle("Clover Store").setContentText("Your notification settings are ready.").setAutoCancel(true).build();((NotificationManager)getSystemService(NOTIFICATION_SERVICE)).notify(170,n);}
 final class E3Services {
  public String legacySaved(){try{return new JSONArray(new ArrayList<>(getPreferences(0).getStringSet("favorites",new HashSet<>()))).toString();}catch(Exception e){return "[]";}}
  public String downloads(){return downloadList().toString();}
  public boolean isOnline(){return online();}
  public void enqueue(String json) throws Exception {MainActivity.this.enqueue(json);}
  public void downloadAction(String action,String id){ui.post(()->{try{MainActivity.this.downloadAction(action,Long.parseLong(id));}catch(Exception ignored){}});}
  public void install(String id){ui.post(()->{try{installDownload(Long.parseLong(id));}catch(Exception ignored){}});}
  public void openFile(String id){ui.post(()->{try{JSONObject record=records().optJSONObject(id);if(record==null)return;if(record.optString("platform").equals("android")){installDownload(Long.parseLong(id));return;}String mime=downloads.getMimeTypeForDownloadedFile(Long.parseLong(id));if("application/vnd.android.package-archive".equals(mime)){toast("Use an Android listing and Install APK to verify this package");return;}Uri u=downloads.getUriForDownloadedFile(Long.parseLong(id));if(u!=null)startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(u,downloads.getMimeTypeForDownloadedFile(Long.parseLong(id))).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));}catch(Exception e){toast("No app is available to open this file");}});}
  public String installed(String pkg,String listing){try{String actual=getPreferences(0).getString("resolvedPackage:"+listing,pkg);PackageInfo p=getPackageManager().getPackageInfo(actual,0);return new JSONObject().put("package",actual).put("version",p.versionName).put("versionCode",localVersion(p)).toString();}catch(Exception e){return "null";}}
  public void openApp(String pkg,String listing){ui.post(()->{try{String actual=getPreferences(0).getString("resolvedPackage:"+listing,pkg);Intent i=getPackageManager().getLaunchIntentForPackage(actual);if(i!=null)startActivity(i);else toast("This application has no launch screen");}catch(Exception e){toast("Unable to open application");}});}
  public void website(String url,boolean external){ui.post(()->openWebsite(url,external));}
  public String notificationStatus(){return MainActivity.this.notificationStatus();}
  public void requestNotifications(){ui.post(()->MainActivity.this.requestNotifications());}
  public void testNotification(){ui.post(()->MainActivity.this.testNotification());}
  public void preferences(int concurrency){getPreferences(0).edit().putInt("concurrency",Math.max(1,Math.min(3,concurrency))).apply();}
  public void share(String text){ui.post(()->startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,text),"Share from Clover Store")));}
  public void exportText(String name,String text){if(text.length()>1048576){toast("Export exceeds 1 MB");return;}ui.post(()->{exportText=text;try{startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json").addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_TITLE,NativePolicy.filename(name)),42);}catch(Exception e){toast("No document provider is available");}});}
  public void clearHistory(){ui.post(()->{JSONObject all=records();JSONArray list=downloadList();for(int i=0;i<list.length();i++){JSONObject r=list.optJSONObject(i);if(!Arrays.asList("Queued","Downloading","Pending","Waiting for network").contains(r.optString("status")))all.remove(r.optString("id"));}saveRecords(all);emit();});}
  public void systemSettings(String type){ui.post(()->{try{if(type.equals("install"))startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+getPackageName())));else if(type.equals("notifications"))startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()));else startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+getPackageName())));}catch(Exception e){toast("Android Settings could not open");}});}
  public void finish(){ui.post(()->MainActivity.this.finish());}
 }
 void openWebsite(String url,boolean external){if(!NativePolicy.https(url)){toast("Only HTTPS websites are supported");return;}if(external){try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url)));}catch(Exception e){toast("No browser is available");}return;}closeBrowser();browserShell=new LinearLayout(this);browserShell.setOrientation(1);browserShell.setBackgroundColor(Color.BLACK);LinearLayout toolbar=new LinearLayout(this);toolbar.setGravity(Gravity.CENTER_VERTICAL);address=label(Uri.parse(url).getHost(),14);toolbar.addView(address,new LinearLayout.LayoutParams(0,dp(55),1));address.setOnClickListener(v->new AlertDialog.Builder(this).setTitle("Current website").setMessage(browser.getUrl()).setPositiveButton("Close",null).setNeutralButton("Open externally",(d,w)->openWebsite(browser.getUrl(),true)).show());Button reload=new Button(this);reload.setText("↻");reload.setContentDescription("Reload website");reload.setOnClickListener(v->browser.reload());toolbar.addView(reload,new LinearLayout.LayoutParams(dp(55),dp(55)));Button menu=new Button(this);menu.setText("☰");menu.setContentDescription("Browser menu");menu.setOnClickListener(v->{PopupMenu popup=new PopupMenu(this,menu);for(String name:new String[]{"Discover","Browse","Search","Library","Downloads","Settings","Go Back"})popup.getMenu().add(name);popup.setOnMenuItemClickListener(item->{String name=item.getTitle().toString();if(name.equals("Go Back")){if(browser.canGoBack())browser.goBack();else closeBrowser();}else{closeBrowser();try{String page=name.toLowerCase(Locale.ROOT);if(page.equals("browse")||page.equals("search"))page="explore";sendE3(new JSONObject().put("type","event").put("event","navigation.open").put("payload",new JSONObject().put("page",page)));}catch(Exception ignored){}}return true;});popup.show();});toolbar.addView(menu,new LinearLayout.LayoutParams(dp(55),dp(55)));browserShell.addView(toolbar);browserProgress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);browserShell.addView(browserProgress,new LinearLayout.LayoutParams(-1,dp(3)));browser=new WebView(this);browser.setFocusable(true);settings(browser);browser.setBackgroundColor(Color.BLACK);browser.setWebViewClient(new WebViewClient(){public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return !NativePolicy.https(r.getUrl().toString());}public void onPageStarted(WebView w,String u,android.graphics.Bitmap icon){address.setText(Uri.parse(u).getHost());browserProgress.setVisibility(View.VISIBLE);}public void onReceivedSslError(WebView w,SslErrorHandler h,android.net.http.SslError e){h.cancel();toast("This website’s secure connection could not be verified");}});browser.setWebChromeClient(new WebChromeClient(){public void onProgressChanged(WebView w,int p){browserProgress.setProgress(p);if(p==100)browserProgress.setVisibility(View.GONE);}});browserShell.addView(browser,new LinearLayout.LayoutParams(-1,0,1));root.addView(browserShell,new FrameLayout.LayoutParams(-1,-1));browser.loadUrl(url);}
 void closeBrowser(){if(browserShell!=null){root.removeView(browserShell);browser.destroy();browser=null;browserShell=null;}}
 @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);if(request==41){if(fileCallback!=null){fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));fileCallback=null;}}else if(request==42&&result==RESULT_OK&&data!=null&&data.getData()!=null){final Uri uri=data.getData();final String text=exportText;exportText="";worker.execute(()->{try(OutputStream out=getContentResolver().openOutputStream(uri)){if(out==null)throw new IOException();out.write(text.getBytes("UTF-8"));toast("Export saved");}catch(Exception e){toast("Could not save export");}});}}
 void installDownload(long download){
  if(!getPackageManager().canRequestPackageInstalls()){pendingInstall=download;Intent i=new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+getPackageName()));try{startActivity(i);}catch(Exception e){Toast.makeText(this,"Allow installations from Clover Store in Android Settings.",Toast.LENGTH_LONG).show();}return;}
  if(installing)return;installing=true;Toast.makeText(this,"Checking application package…",Toast.LENGTH_SHORT).show();
  worker.submit(()->{
   File apk=new File(getCacheDir(),"install-"+download+".apk");PackageInstaller.Session session=null;int sessionId=-1;
   try{
    DownloadManager dm=(DownloadManager)getSystemService(DOWNLOAD_SERVICE);Uri uri=dm.getUriForDownloadedFile(download);if(uri==null)throw new IOException("Download is unavailable");
    java.security.MessageDigest sha=java.security.MessageDigest.getInstance("SHA-256");
    try(InputStream in=getContentResolver().openInputStream(uri);OutputStream out=new FileOutputStream(apk)){if(in==null)throw new IOException("File cannot be opened");byte[] buffer=new byte[65536];int n;long size=0;while((n=in.read(buffer))!=-1){size+=n;if(size>1073741824L)throw new IOException("APK exceeds the 1 GB install limit");out.write(buffer,0,n);sha.update(buffer,0,n);}}
    JSONObject record=records().optJSONObject(String.valueOf(download));if(record==null)throw new IOException("Download record is missing");
    String expectedHash=record.optString("sha256");if(!expectedHash.isEmpty()){StringBuilder digest=new StringBuilder();for(byte v:sha.digest())digest.append(String.format(Locale.ROOT,"%02x",v&255));if(!expectedHash.equalsIgnoreCase(digest.toString()))throw new IOException("The download checksum does not match the catalogue");}
    int flags=Build.VERSION.SDK_INT>=28?PackageManager.GET_SIGNING_CERTIFICATES:PackageManager.GET_SIGNATURES;
    PackageInfo candidate=getPackageManager().getPackageArchiveInfo(apk.getAbsolutePath(),flags);if(candidate==null)throw new IOException("The download is not a valid APK");
    String expectedPackage=record.optString("package");boolean requirePackage=record.optBoolean("packageRequired",true);if(requirePackage&&!NativePolicy.packageId(expectedPackage))throw new IOException("A valid catalogue package ID is required");if(requirePackage&&!candidate.packageName.equals(expectedPackage))throw new IOException("Package mismatch: expected "+expectedPackage+", received "+candidate.packageName);
    try{PackageInfo old=getPackageManager().getPackageInfo(candidate.packageName,flags);if(localVersion(candidate)<localVersion(old))throw new IOException("This APK is older than the installed version");if(!signersMatch(old,candidate))throw new IOException("The APK signing certificate does not match the installed app");}catch(PackageManager.NameNotFoundException ignored){}
    PackageInstaller installer=getPackageManager().getPackageInstaller();PackageInstaller.SessionParams params=new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);params.setAppPackageName(candidate.packageName);params.setSize(apk.length());if(Build.VERSION.SDK_INT>=31)params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_REQUIRED);
    sessionId=installer.createSession(params);session=installer.openSession(sessionId);try(InputStream in=new FileInputStream(apk);OutputStream out=session.openWrite("base.apk",0,apk.length())){byte[] buffer=new byte[65536];int n;while((n=in.read(buffer))!=-1)out.write(buffer,0,n);session.fsync(out);}
    Intent callback=new Intent(MainActivity.this,InstallReceiver.class).setAction(getPackageName()+".INSTALL."+sessionId).putExtra("download",download);
    int pendingFlags=PendingIntent.FLAG_UPDATE_CURRENT|(Build.VERSION.SDK_INT>=31?PendingIntent.FLAG_MUTABLE:0);
    PendingIntent result=PendingIntent.getBroadcast(MainActivity.this,sessionId,callback,pendingFlags);session.commit(result.getIntentSender());if(!requirePackage){String listingId=record.optString("listingId",record.optString("package"));getPreferences(0).edit().putString("resolvedPackage:"+listingId,candidate.packageName).apply();}getPreferences(0).edit().putString("install:"+download,"Waiting for Android installation confirmation").apply();
   }catch(Exception e){if(sessionId>=0)try{getPackageManager().getPackageInstaller().abandonSession(sessionId);}catch(Exception ignored){}String error=e.getMessage()==null?"Package verification failed":e.getMessage();getPreferences(0).edit().putString("install:"+download,error).apply();ui.post(()->Toast.makeText(this,error,Toast.LENGTH_LONG).show());}
   finally{if(session!=null)session.close();apk.delete();ui.post(()->{installing=false;emit();});}
  });
 }
 boolean signersMatch(PackageInfo old,PackageInfo candidate){
  if(Build.VERSION.SDK_INT>=28){if(old.signingInfo==null||candidate.signingInfo==null)return false;Signature[] oldS=old.signingInfo.getApkContentsSigners();Signature[] candidates=candidate.signingInfo.hasMultipleSigners()?candidate.signingInfo.getApkContentsSigners():candidate.signingInfo.getSigningCertificateHistory();if(old.signingInfo.hasMultipleSigners()){return new HashSet<>(Arrays.asList(oldS)).equals(new HashSet<>(Arrays.asList(candidate.signingInfo.getApkContentsSigners())));}for(Signature a:oldS){boolean found=false;for(Signature b:candidates)if(a.equals(b)){found=true;break;}if(!found)return false;}return true;}
  return new HashSet<>(Arrays.asList(old.signatures)).equals(new HashSet<>(Arrays.asList(candidate.signatures)));
 }

 long localVersion(PackageInfo p){return Build.VERSION.SDK_INT>=28?p.getLongVersionCode():p.versionCode;}
}
