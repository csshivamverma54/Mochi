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
        status.setPadding(0,dp(10),0,dp(10));box.addView(status);
        status.setText("Try “time”, “date” or “hello”. Notes and focus timers open Mochi. Android may process speech online.");
        input=new EditText(this);input.setSingleLine();input.setHint("Speak or type a command");
        input.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(500)});
        input.setOnEditorActionListener((v,id,e)->{runCommand();return true;});box.addView(input);
        LinearLayout controls=row(box);
        mic=button(controls,"Talk",v->{if(listening){stopMic();status.setText("Stopped");}else listen();});
        button(controls,floating?"Run":"Use text",v->runCommand());
        permission=button(row(box),"Open app permissions",v->startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+getPackageName()))));
        permission.setVisibility(View.GONE);
        LinearLayout footer=row(box);
        if(floating)button(footer,"Open Mochi",v->open(""));
        button(footer,"Close",v->finish());
        ScrollView scroll=new ScrollView(this);scroll.addView(box);setContentView(scroll);
        getWindow().setBackgroundDrawableResource(android.R.color.transparent);
        getWindow().setLayout(Math.min(dp(380),getResources().getDisplayMetrics().widthPixels-dp(28)),WindowManager.LayoutParams.WRAP_CONTENT);
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN|WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        if(!floating&&state==null)listen();
    }
    private void open(String text){
        pending.set(text);
        startActivity(new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP));
        finish();
    }
    private void runCommand(){
        stopMic();
        String text=input.getText().toString().trim();
        if(text.isEmpty()){status.setText("Enter a command first.");return;}
        if(!floating){setResult(RESULT_OK,new Intent().putExtra("text",text));finish();return;}
        String key=text.toLowerCase(Locale.ROOT).replaceAll("[.?!]+$","").trim();
        switch(key){
            case "time":case "what time is it":status.setText(DateFormat.getTimeInstance(DateFormat.SHORT).format(new Date()));break;
            case "date":case "today":case "what is the date":status.setText(DateFormat.getDateInstance(DateFormat.FULL).format(new Date()));break;
            case "hi":case "hello":case "hey":case "hi mochi":case "hello mochi":status.setText("Hi! I’m here. What can I help with?");break;
            case "help":status.setText("Time and date work here. Try “note buy milk” or “focus 10 minutes” in Mochi.");break;
            default:open(text);return;
        }
        input.selectAll();
    }
    private void listen(){
        if(checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=PackageManager.PERMISSION_GRANTED){
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},12);return;
        }
        permission.setVisibility(View.GONE);
        Intent i=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE,getIntent().getStringExtra("language"));
        try{
            if(!SpeechRecognizer.isRecognitionAvailable(this)){startActivityForResult(i,42);return;}
            recognizer=SpeechRecognizer.createSpeechRecognizer(this);
            recognizer.setRecognitionListener(this);
            listening=true;mic.setText("Stop");status.setText("Starting microphone…");
            recognizer.startListening(i);
        }catch(Exception ex){stopMic();status.setText("Enable Android speech recognition or type below.");}
    }
    @Override public void onRequestPermissionsResult(int code,String[] names,int[] results){
        super.onRequestPermissionsResult(code,names,results);
        if(code!=12)return;
        if(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED)listen();
        else denied();
    }
    private void denied(){
        permission.setVisibility(View.VISIBLE);
        status.setText("Allow Microphone in Permissions and turn on Android’s microphone access switch.");
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(code==42&&result==RESULT_OK&&data!=null)received(data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS));
    }
    private void stopMic(){
        listening=false;mic.setText("Talk");
        if(recognizer!=null){recognizer.destroy();recognizer=null;}
    }
    @Override protected void onStop(){stopMic();super.onStop();}
    private void received(ArrayList<String> words){
        stopMic();
        if(words==null||words.isEmpty()){status.setText("Please try again.");return;}
        if(words.get(0).length()>500){status.setText("Please use a shorter phrase.");return;}
        input.setText(words.get(0));runCommand();
    }
    public void onResults(Bundle b){if(listening)received(b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION));}
    public void onError(int code){
        if(!listening)return;
        stopMic();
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
