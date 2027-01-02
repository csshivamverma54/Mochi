package codes.nexoraai.mochi;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.speech.*;
import android.view.*;
import android.widget.*;
import java.text.DateFormat;
import java.util.*;
import java.util.concurrent.atomic.AtomicReference;

public class CommandActivity extends Activity implements RecognitionListener {
    static final AtomicReference<String> pending=new AtomicReference<>("");
    private SpeechRecognizer recognizer;
    private boolean floating, listening;
    private TextView status;
    private EditText input;
    private Button mic, permission;
    private Operator operator;
    private CheckBox hands;
    private final android.os.Handler loop=new android.os.Handler(android.os.Looper.getMainLooper());
    private final Runnable micTimeout=()->{if(listening)onError(SpeechRecognizer.ERROR_SPEECH_TIMEOUT);};
    private boolean wake(){return hands!=null&&hands.isChecked();}
    private void again(){
        loop.removeCallbacksAndMessages(null);
        if(!isDestroyed()&&!isFinishing()&&wake())loop.postDelayed(()->{if(wake()&&!listening&&cloud==null&&hasWindowFocus())listen();},900);
    }
    private void addOperator(LinearLayout box){
        operator=new Operator(this,status);
        LinearLayout access=row(box);
        button(access,"Use app",v->{
            halt();
            try{
                String pkg=ScreenAgent.candidate();
                new android.app.AlertDialog.Builder(this).setTitle("Control this app?")
                    .setMessage(pkg+"\n\nMochi can read visible labels and operate controls until this panel closes. Avoid sensitive screens. Screen data stays local.")
                    .setPositiveButton("Use app",(d,i)->{
                        try{
                            if(!pkg.equals(ScreenAgent.candidate()))throw new IllegalStateException("App changed.");
                            ScreenAgent.granted=pkg;status.setText("Ready. Try show buttons or click Search.");
                        }catch(RuntimeException e){status.setText(e.getMessage());}
                    }).setNegativeButton("Cancel",null).show();
            }catch(RuntimeException ex){status.setText(ex.getMessage());}
        });
        button(access,"Buttons",v->{halt();operator.start("show buttons");});
        LinearLayout line=row(box);
        button(line,"Read",v->{halt();operator.start("read screen");});
        button(line,"Demo",v->{halt();operator.start(Plan.DEMO);});
        button(line,"Stop",v->{halt();status.setText("Stopped.");});
        LinearLayout routines=row(box);
        button(routines,"Save steps",v->{halt();operator.save(input.getText().toString().trim());});
        button(routines,"Replay",v->{halt();operator.start("run routine");});
        button(routines,"Forget",v->{halt();getSharedPreferences("screenPlans",0).edit().clear().apply();status.setText("Routine removed.");});
        hands=new CheckBox(this);hands.setText("Listen for “Hey Mochi” here");box.addView(hands);
        hands.setOnCheckedChangeListener((button,checked)->{
            if(!checked){loop.removeCallbacksAndMessages(null);stopMic();return;}
            if(android.os.Build.VERSION.SDK_INT<31||!SpeechRecognizer.isOnDeviceRecognitionAvailable(this)){
                hands.setChecked(false);status.setText("On-device speech unavailable. Use Talk.");return;
            }
            operator.stop();stopCloud();stopMic();
            status.setText("Say Hey Mochi followed by your question. Groq mode sends the question online.");
            listen();
        });
    }
    private int commandVersion;
    private void halt(){
        commandVersion++;
        loop.removeCallbacksAndMessages(null);
        if(hands!=null)hands.setChecked(false);
        if(operator!=null)operator.stop();
        stopMic();stopCloud();
    }
    private Groq cloud;
    private android.speech.tts.TextToSpeech voice;
    private boolean voiceReady;
    private CheckBox ai;
    private Button send;
    private void addCloud(LinearLayout box){
        Groq client=new Groq(this);
        if(!client.configured())return;
        ai=new CheckBox(this);ai.setText("Groq voice & text");box.addView(ai);
        TextView hint=new TextView(this);
        hint.setText(client.remember()?"Sends text and six recent exchanges to Groq.":"Sends only this request to Groq.");
        box.addView(hint);
        ai.setOnCheckedChangeListener((b,enabled)->{
            halt();
            send.setText(enabled?"Ask Groq":"Run");
            status.setText(enabled?"Talk sends one transcript to Groq. Responses are read aloud.":"Local commands");
            if(enabled&&voice==null)voice=new android.speech.tts.TextToSpeech(this,code->{
                if(code!=0||voice==null||isDestroyed())return;
                Set<android.speech.tts.Voice> voices=voice.getVoices();
                if(voices==null)return;
                String language=getIntent().getStringExtra("language"); Locale target=Locale.forLanguageTag(language==null?"en-IN":language);
                voice.setOnUtteranceProgressListener(new android.speech.tts.UtteranceProgressListener(){
                    public void onStart(String id){}
                    public void onError(String id){onDone(id);}
                    public void onDone(String id){if("last".equals(id))runOnUiThread(()->again());}
                });
                for(android.speech.tts.Voice v:voices){
                    if(!v.isNetworkConnectionRequired()&&v.getLocale().getLanguage().equals(target.getLanguage())){
                        voiceReady=voice.setVoice(v)==0;
                        if(voiceReady&&v.getLocale().equals(target))break;
                    }
                }
            });
        });
    }
    private void stopCloud(){
        if(voice!=null)voice.stop();
        if(cloud!=null){cloud.cancel();cloud=null;}
        if(ai!=null){send.setText(ai.isChecked()?"Ask Groq":"Run");mic.setEnabled(true);}
    }
    private void askCloud(String text){
        stopCloud();
        Groq client=new Groq(this);
        cloud=client;
        mic.setEnabled(false);send.setText("Stop");status.setText("Asking Groq…");
        client.ask(text,"Companion",new Groq.Listener(){
            public void update(String reply){runOnUiThread(()->{if(cloud==client)status.setText(reply);});}
            public void finish(String reply,String error){runOnUiThread(()->{
                if(cloud!=client)return;
                stopCloud();
                status.setText(error==null?reply:error);
                if(error!=null||!voiceReady)again();
                if(error==null){
                    input.setText("");
                    if(voiceReady){
                        int limit=android.speech.tts.TextToSpeech.getMaxSpeechInputLength()-16;
                        for(int i=0;i<reply.length();i+=limit){
                            if(voice.speak(reply.substring(i,Math.min(reply.length(),i+limit)),1,null,i+limit>=reply.length()?"last":"part")<0){
                                voice.stop();again();break;
                            }
                        }
                    }
                }
            });}
        });
    }
    @Override protected void onDestroy(){if(voice!=null){voice.shutdown();voice=null;}super.onDestroy();}
    private int dp(int x){return Math.round(x*getResources().getDisplayMetrics().density);}
    private Button button(LinearLayout row,String label,View.OnClickListener action){
        Button b=new Button(this);
        b.setText(label);b.setAllCaps(false);b.setTextColor(0xff35295c);
        b.setOnClickListener(action);
        row.addView(b,new LinearLayout.LayoutParams(0,dp(56),1));
        return b;
    }
    private LinearLayout row(LinearLayout parent){
        LinearLayout line=new LinearLayout(this);parent.addView(line);return line;
    }
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        floating=getIntent().getBooleanExtra("floating",false);
        LinearLayout box=new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(dp(18),dp(18),dp(18),dp(14));
        GradientDrawable paper=new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,new int[]{0xffe6dfff,0xfffff7f3});
        paper.setCornerRadius(dp(24));box.setBackground(paper);
        TextView title=new TextView(this);title.setText("Mochi");title.setTextSize(23);title.setTextColor(0xff282344);box.addView(title);
        status=new TextView(this);status.setTextSize(15);status.setTextColor(0xff50456d);
        status.setPadding(0,dp(10),0,dp(10));status.setMaxLines(7);status.setMovementMethod(new android.text.method.ScrollingMovementMethod());box.addView(status);
        status.setText("Say an app name, “show buttons” or “click Search”. Android may process speech online.");
        input=new EditText(this);input.setSingleLine();input.setHint("Speak or type a command");
        input.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(500)});
        input.setOnEditorActionListener((v,id,e)->{runCommand();return true;});box.addView(input);
        LinearLayout controls=row(box);
        mic=button(controls,"Talk",v->{if(listening){halt();status.setText("Stopped");}else{if(operator!=null)operator.stop();listen();}});
        send=button(controls,floating?"Run":"Use text",v->runCommand());
        if(floating){addCloud(box);addOperator(box);}
        permission=button(row(box),"Open app permissions",v->openPermissions());
        permission.setVisibility(View.GONE);
        LinearLayout footer=row(box);
        if(floating)button(footer,"Open Mochi",v->open(""));
        button(footer,"Close",v->finish());
        ScrollView scroll=new ScrollView(this);scroll.addView(box);setContentView(scroll);
        getWindow().setBackgroundDrawableResource(android.R.color.transparent);
        getWindow().setLayout(Math.min(dp(380),getResources().getDisplayMetrics().widthPixels-dp(28)),WindowManager.LayoutParams.WRAP_CONTENT);
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN|WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        if(state!=null){
            input.setText(state.getString("draft",""));
            input.setSelection(input.length());
            if(state.getBoolean("denied"))denied();
        }else if(!floating)listen();
    }
    @Override protected void onSaveInstanceState(Bundle out){
        super.onSaveInstanceState(out);
        out.putString("draft",input.getText().toString());
        out.putBoolean("denied",permission.getVisibility()==View.VISIBLE);
    }
    private void openPermissions(){
        try{
            startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+getPackageName())));
        }catch(android.content.ActivityNotFoundException|SecurityException unavailable){
            status.setText("Open Settings → Apps → Mochi → Permissions to allow microphone access.");
        }
    }
    private void open(String text){
        pending.set(text);
        startActivity(new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP));
        finish();
    }
    private void runCommand(){
        int version=++commandVersion;
        if(cloud!=null){halt();status.setText("Stopped");return;}
        stopMic();
        String text=input.getText().toString().trim();
        if(text.isEmpty()){status.setText("Enter a command first.");return;}
        if(!floating){setResult(RESULT_OK,new Intent().putExtra("text",text));finish();return;}
        String query=WebTask.query(text);
        if(query!=null){halt();BrowserActivity.open(this,query);finish();return;}
        if(Plan.matches(text)){halt();operator.start(text);return;}
        if(DeviceActions.kind(text).equals("launch")){
            halt();
            int ticket=commandVersion;
            DeviceActions.lookup(this,DeviceActions.launchTarget(text),true,matches->{
                if(ticket!=commandVersion||isDestroyed()||isFinishing()||!text.equals(input.getText().toString().trim()))return;
                DeviceActions.present(this,matches,reply->{status.setText(reply);input.setText("");});
            });
            return;
        }
        if(DeviceActions.supports(text)){
            halt();
            DeviceActions.execute(this,text,reply->{status.setText(reply);input.setText("");});
            return;
        }
        if(operator!=null)operator.stop();
        if(text.length()>80){answerText(text);return;}
        DeviceActions.lookup(this,text,false,matches->{
            if(version!=commandVersion||isFinishing()||isDestroyed()||listening||
                    !text.equals(input.getText().toString().trim()))return;
            if(matches==null){halt();status.setText("Unable to check installed apps.");return;}
            if(matches.isEmpty()){answerText(text);return;}
            halt();
            DeviceActions.present(this,matches,reply->{status.setText(reply);input.setText("");});
        });
    }
    private void answerText(String text){
        if(ai!=null&&ai.isChecked()){askCloud(text);return;}
        String key=text.toLowerCase(Locale.ROOT).replaceAll("[.?!]+$","").trim();
        switch(key){
            case "time":case "what time is it":status.setText(DateFormat.getTimeInstance(DateFormat.SHORT).format(new Date()));break;
            case "date":case "today":case "what is the date":status.setText(DateFormat.getDateInstance(DateFormat.FULL).format(new Date()));break;
            case "hi":case "hello":case "hey":case "hi mochi":case "hello mochi":status.setText("Hi! I’m here. What can I help with?");break;
            case "help":status.setText("Time and date work here. Try “note buy milk” or “focus 10 minutes” in Mochi.");break;
            default:open(text);return;
        }
        input.selectAll();again();
    }
    private void listen(){
        if(listening||cloud!=null||isFinishing()||isDestroyed())return;
        commandVersion++;
        loop.removeCallbacksAndMessages(null);
        if(voice!=null)voice.stop();
        if(checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED){
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},12);return;
        }
        permission.setVisibility(View.GONE);
        Intent i=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE,getIntent().getStringExtra("language"));
        try{
            if(!wake()&&!SpeechRecognizer.isRecognitionAvailable(this)){startActivityForResult(i,42);return;}
            recognizer=wake()&&android.os.Build.VERSION.SDK_INT>=31?SpeechRecognizer.createOnDeviceSpeechRecognizer(this):SpeechRecognizer.createSpeechRecognizer(this);
            final SpeechRecognizer session=recognizer;
            recognizer.setRecognitionListener(new RecognitionListener(){
                public void onReadyForSpeech(Bundle b){if(session==recognizer)CommandActivity.this.onReadyForSpeech(b);}
                public void onResults(Bundle b){if(session==recognizer)CommandActivity.this.onResults(b);}
                public void onError(int error){if(session==recognizer)CommandActivity.this.onError(error);}
                public void onEndOfSpeech(){if(session==recognizer)CommandActivity.this.onEndOfSpeech();}
                public void onBeginningOfSpeech(){}
                public void onRmsChanged(float rms){}
                public void onBufferReceived(byte[] data){}
                public void onPartialResults(Bundle b){}
                public void onEvent(int type,Bundle b){}
            });
            listening=true;mic.setText("Stop");status.setText("Starting microphone…");
            loop.postDelayed(micTimeout,30000);
            recognizer.startListening(i);
        }catch(Exception ex){halt();status.setText("Enable Android speech recognition or type below.");}
    }
    @Override public void onRequestPermissionsResult(int code,String[] names,int[] results){
        super.onRequestPermissionsResult(code,names,results);
        if(code!=12)return;
        if(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED)listen();
        else denied();
    }
    private void denied(){
        if(wake())hands.setChecked(false);
        permission.setVisibility(View.VISIBLE);
        status.setText("Allow Microphone in Permissions and turn on Android’s microphone access switch.");
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(code!=42)return;
        if(result==RESULT_OK&&data!=null)received(data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS));
        else status.setText("Listening cancelled. Tap Talk to retry or type below.");
    }
    private void stopMic(){
        listening=false;mic.setText("Talk");
        loop.removeCallbacks(micTimeout);
        SpeechRecognizer previous=recognizer;
        recognizer=null;
        if(previous!=null)previous.destroy();
    }
    @Override protected void onStop(){if(floating)ScreenAgent.granted=null;
        if(listening||cloud!=null||wake())status.setText("Stopped. Tap Talk or submit your text to retry.");
        halt();super.onStop();}
    private void received(ArrayList<String> words){
        stopMic();
        if(words==null||words.isEmpty()||words.get(0)==null||words.get(0).trim().isEmpty()){status.setText("Please try again.");again();return;}
        if(words.get(0).length()>500){halt();status.setText("Please use a shorter phrase.");return;}
        String heard=words.get(0).trim();
        if(wake()){
            if(!heard.matches("(?i)^hey mochi[, ]+.+")){status.setText("Waiting for Hey Mochi…");again();return;}
            heard=heard.replaceFirst("(?i)^hey mochi[, ]+","").trim();
            if(heard.equalsIgnoreCase("stop")){halt();status.setText("Stopped.");return;}
        }
        input.setText(heard);runCommand();
    }
    public void onResults(Bundle b){if(listening)received(b==null?null:b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION));}
    public void onError(int code){
        if(!listening)return;
        stopMic();
        if(wake()&&(code==6||code==7)){again();return;}
        if(wake())hands.setChecked(false);
        if(code==9){denied();return;}
        status.setText(code==6||code==7?"I didn’t catch that. Tap Talk to retry.":code==1||code==2?"Check your connection or install offline speech data.":code==3?"Check microphone access and close other recording apps.":"Speech unavailable ("+code+"). Check Android’s speech service or type below.");
    }
    public void onReadyForSpeech(Bundle b){status.setText("Listening…");}
    public void onBeginningOfSpeech(){}
    public void onRmsChanged(float rms){}
    public void onBufferReceived(byte[] data){}
    public void onEndOfSpeech(){status.setText("Recognizing…");}
    public void onPartialResults(Bundle b){}
    public void onEvent(int type,Bundle b){}
}
