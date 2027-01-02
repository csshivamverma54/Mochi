package codes.nexoraai.mochi;

import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.util.*;
import java.util.regex.*;

public class BrowserActivity extends androidx.activity.ComponentActivity {
    private EditText input;
    private TextView state,answer;
    private LinearLayout sources;
    private ScrollView report;
    private WebView page;
    private Groq job;
    static String origin;
    private String find;
    private boolean running;
    private final Handler clock=new Handler(Looper.getMainLooper());
    static void open(Activity a,String query){
        a.startActivity(new Intent(a,BrowserActivity.class).putExtra("query",query));
    }
    private Button button(LinearLayout row,String label,Runnable run){
        Button b=new Button(this);b.setAllCaps(false);b.setText(label);b.setTextSize(13);
        b.setOnClickListener(v->run.run());row.addView(b,new LinearLayout.LayoutParams(0,-2,1));return b;
    }
    private TextView label(LinearLayout row,String text,int size){
        TextView t=new TextView(this);t.setTextSize(size);t.setTextColor(0xff30284d);t.setText(text);t.setPadding(12,12,12,12);row.addView(t);return t;
    }
    @Override public void onCreate(Bundle saved){
        super.onCreate(saved);
        LinearLayout box=new LinearLayout(this);box.setOrientation(LinearLayout.VERTICAL);box.setBackgroundColor(0xfff3efff);
        box.setPadding(18,12,18,12);
        box.setOnApplyWindowInsetsListener((v,i)->{v.setPadding(18,i.getSystemWindowInsetTop()+12,18,i.getSystemWindowInsetBottom()+12);return i;});
        label(box,"Mochi Browser",22);
        input=new EditText(this);input.setTextColor(0xff30284d);input.setHintTextColor(0xff675b84);input.setHint("Search or enter an HTTPS address");input.setMaxLines(3);
        input.setText(saved==null?getIntent().getStringExtra("query"):saved.getString("draft",""));box.addView(input);
        LinearLayout bar=new LinearLayout(this);box.addView(bar);
        button(bar,"Go",this::go);button(bar,"Stop",()->{stop();state.setText("Stopped");});
        button(bar,"Results",()->{stop();showPage(false);state.setText("Research");});button(bar,"Close",this::finish);
        state=label(box,"Ready",13);state.setMaxLines(3);
        report=new ScrollView(this);LinearLayout content=new LinearLayout(this);content.setOrientation(LinearLayout.VERTICAL);report.addView(content);
        answer=label(content,"Ask for a comparison or a current fact. Groq browser search receives this request only. Searches may incur charges.\n\nFor local browsing try https://example.org then find Example. Page navigation does not require Groq. Use your regular browser for sign-in or checkout.",16);
        answer.setTextIsSelectable(true);
        sources=new LinearLayout(this);sources.setOrientation(LinearLayout.VERTICAL);content.addView(sources);
        box.addView(report,new LinearLayout.LayoutParams(-1,0,1));
        page=new WebView(this);
        page.setContentDescription("Mochi public browser viewport");
        page.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_YES);
        WebSettings settings=page.getSettings();
        settings.setAllowFileAccess(false);settings.setAllowContentAccess(false);settings.setJavaScriptEnabled(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        CookieManager.getInstance().setAcceptThirdPartyCookies(page,false);
        page.setDownloadListener((u,a,d,m,l)->state.setText("Downloads require your regular browser."));
        page.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,String url){return !WebTask.safe(url);}
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return !"GET".equals(r.getMethod())||!WebTask.safe(r.getUrl().toString());}
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
                if(!"GET".equals(r.getMethod())||!WebTask.safe(r.getUrl().toString()))return new WebResourceResponse("text/plain","UTF-8",null);
                return null;
            }
            @Override public void onPageStarted(WebView v,String u,android.graphics.Bitmap icon){if(v.getVisibility()!=View.VISIBLE)return;
                running=true;origin=null;state.setText(u);
                clock.removeCallbacks(pageTimeout);
                clock.postDelayed(pageTimeout,45000);}
            @Override public void onPageFinished(WebView v,String u){
                if(!running||u==null||!u.equals(v.getUrl())||v.getVisibility()!=View.VISIBLE)return;
                clock.removeCallbacks(pageTimeout);
                running=false;origin=WebTask.safe(u)?Uri.parse(u).getHost():null;state.setText(u);
                if(find!=null){v.findAllAsync(find);find=null;}
            }
            @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError e){
                if(r.isForMainFrame()&&running)failed("Page unavailable. "+e.getDescription());
            }
            @Override public void onReceivedHttpError(WebView v,WebResourceRequest r,WebResourceResponse response){
                if(r.isForMainFrame()&&running)failed("Page unavailable. HTTP "+response.getStatusCode());
            }
        });
        page.setFindListener((index,count,done)->{if(done&&origin!=null)state.setText(count+" matches · "+page.getUrl());});
        box.addView(page,new LinearLayout.LayoutParams(-1,0,1));showPage(false);setContentView(box);
        getOnBackPressedDispatcher().addCallback(this,new androidx.activity.OnBackPressedCallback(true){
            @Override public void handleOnBackPressed(){
                if(page.getVisibility()!=View.VISIBLE){finish();return;}
                stop();
                if(page.canGoBack())page.goBack();
                else {showPage(false);state.setText("Research");}
            }
        });
        if(saved!=null){
            if(saved.containsKey("answer"))answer.setText(saved.getString("answer"));
            state.setText("Ready. Tap Go to retry.");
        }else if(input.length()>0)go();
    }
    private void showPage(boolean visible){
        if(!visible)origin=null;
        report.setVisibility(visible?View.GONE:View.VISIBLE);page.setVisibility(visible?View.VISIBLE:View.GONE);
    }
    private final Runnable pageTimeout=()->{
        if(running){stop();state.setText("Page timed out. Tap Go to retry.");}
    };
    private void failed(String message){
        origin=null;running=false;find=null;
        clock.removeCallbacks(pageTimeout);
        state.setText(message);
    }
    private void stop(){
        origin=null;
        running=false;find=null;clock.removeCallbacksAndMessages(null);
        if(job!=null){job.cancel();job=null;}
        page.stopLoading();
    }
    private void visit(String url,String needle){
        stop();
        if(!WebTask.safe(url)){state.setText("Use a public HTTPS address.");return;}
        showPage(true);find=needle;page.loadUrl(url);
    }
    private void go(){
        stop();
        String q=input.getText().toString().trim();
        if(q.length()==0||q.length()>500){state.setText("Enter 1–500 characters.");return;}
        if(q.matches("(?i)^https?://.*")){
            String[] parts=q.split("(?i) +then find +",2);visit(parts[0],parts.length==2?parts[1]:null);return;
        }
        if(page.getVisibility()==View.VISIBLE&&q.startsWith("find ")){page.findAllAsync(q.substring(5));return;}
        Groq client=new Groq(this);
        if(!client.configured()){state.setText("Add a Groq key for AI research or enter an HTTPS address.");return;}
        new AlertDialog.Builder(this).setTitle("Research online?").setMessage(q+"\n\nThis request goes to Groq and its search provider. Usage charges may apply.")
            .setNegativeButton("Cancel",null).setPositiveButton("Research",(d,i)->research(client,q)).show();
    }
    private void research(Groq client,String q){
        job=client;showPage(false);sources.removeAllViews();answer.setText(q);state.setText("Researching online…");
        clock.postDelayed(()->{if(job==client){stop();state.setText("Timed out. Try a narrower question.");}},100000);
        client.ask(q,"Concise",true,new Groq.Listener(){
            public void update(String text){}
            public void finish(String reply,String error){runOnUiThread(()->{
                if(job!=client)return;
                job=null;clock.removeCallbacksAndMessages(null);
                state.setText(error==null?"Research complete · Check sources before relying on them":error);
                if(error!=null)return;
                answer.setText(reply);report.scrollTo(0,0);
                Matcher links=Pattern.compile("https://[^\\s<>\\]\\)]+").matcher(reply);
                Set<String> urls=new LinkedHashSet<>();
                while(links.find()&&urls.size()<10){
                    String url=links.group().replaceFirst("[.,;]+$","");
                    if(!WebTask.safe(url)||!urls.add(url))continue;
                    Button b=new Button(BrowserActivity.this);b.setAllCaps(false);b.setText(url);
                    b.setOnClickListener(v->visit(url,null));sources.addView(b);
                }
            });}
        });
    }
    @Override protected void onSaveInstanceState(Bundle out){
        super.onSaveInstanceState(out);
        out.putString("draft",input.getText().toString());
        if(answer.length()<=24000)out.putString("answer",answer.getText().toString());
    }
    @Override protected void onDestroy(){
        stop();
        page.setFindListener(null);
        page.setWebViewClient(new WebViewClient());
        ((ViewGroup)page.getParent()).removeView(page);
        page.destroy();
        super.onDestroy();
    }
}
