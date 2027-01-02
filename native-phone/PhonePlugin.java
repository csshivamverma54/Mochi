package codes.nexoraai.mochi;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.speech.RecognizerIntent;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.*;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.*;

@CapacitorPlugin(name="MochiPhone")
public class PhonePlugin extends Plugin {
    private TextToSpeech engine;
    private volatile boolean ready;
    @PluginMethod public void browse(PluginCall call){
        String query=call.getString("query","");
        getActivity().runOnUiThread(()->{BrowserActivity.open(getActivity(),query);call.resolve();});
    }
    @PluginMethod public void practice(PluginCall call){getActivity().runOnUiThread(()->{getActivity().startActivity(new Intent(getActivity(),Practice.class));call.resolve();});}
    @PluginMethod public void appMatch(PluginCall call){
        String name=call.getString("name","").trim();
        try{
        boolean found=!name.isEmpty()&&name.length()<=80&&!DeviceActions.find(getActivity(),name,false).isEmpty();
        call.resolve(new JSObject().put("found",found));
        }catch(RuntimeException unavailable){call.reject("Unable to check installed apps.");}
    }
    @PluginMethod public void deviceCommand(PluginCall call){
        String text=call.getString("text","");
        DeviceActions.execute(getActivity(),text,reply->call.resolve(new JSObject().put("text",reply)));
    }
    private volatile Groq request;
    private void groqStatus(PluginCall call,Groq client){
        call.resolve(new JSObject().put("saved",client.configured()).put("memory",client.remember()));
    }
    @PluginMethod public void groqSettings(PluginCall call){
        Groq client=new Groq(getContext());
        String action=call.getString("action","status");
        if(action.equals("save")){
            getActivity().runOnUiThread(()->{
                android.widget.EditText field=new android.widget.EditText(getActivity());
                field.setInputType(129);
                field.setHint("New Groq API key");
                field.setSaveEnabled(false);
                if(Build.VERSION.SDK_INT>=26)field.setImportantForAutofill(2);
                android.app.AlertDialog dialog=new android.app.AlertDialog.Builder(getActivity())
                    .setTitle("Connect Groq").setMessage("Enter a new key. Saving replaces your key and clears Groq history.").setView(field)
                    .setNegativeButton("Cancel",(d,i)->groqStatus(call,client))
                    .setOnCancelListener(d->groqStatus(call,client))
                    .setPositiveButton("Save",(d,i)->{
                        String value=field.getText().toString().trim();field.setText("");
                        new Thread(()->{
                            try{client.configure("save",value);groqStatus(call,client);}
                            catch(Exception e){call.reject("Check your key format and Android Keystore.");}
                        }).start();
                    }).create();
                dialog.getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
                dialog.show();
            });
            return;
        }
        try{if(!action.equals("status"))client.configure(action,"");groqStatus(call,client);}
        catch(Exception e){call.reject("Could not update Groq settings.");}
    }
    @PluginMethod public void groqStop(PluginCall call){
        Groq active=request;if(active!=null)active.cancel();call.resolve();
    }
    @PluginMethod public void groqAsk(PluginCall call){
        String prompt=call.getString("text","").trim();
        if(prompt.isEmpty()||prompt.length()>500||request!=null){call.reject("Use one prompt of up to 500 characters.");return;}
        Groq client=new Groq(getContext());
        request=client;
        String id=call.getString("id","");
        client.ask(prompt,call.getString("tone","Companion"),new Groq.Listener(){
            public void update(String text){notifyListeners("groqChunk",new JSObject().put("id",id).put("text",text));}
            public void finish(String text,String error){
                request=null;
                if(error!=null)call.reject(error);
                else call.resolve(new JSObject().put("text",text));
            }
        });
    }
    @Override public void load(){
        engine=new TextToSpeech(getContext(),status->ready=status==TextToSpeech.SUCCESS);
        engine.setOnUtteranceProgressListener(new UtteranceProgressListener(){
            public void onStart(String id){}
            public void onDone(String id){finish(id);}
            public void onError(String id){finish(id);}
            private void finish(String id){notifyListeners("spoken",new JSObject().put("id",id));}
        });
    }
    @PluginMethod public void speak(PluginCall call){
        if(!ready){call.reject("Check Android text-to-speech settings.");return;}
        String text=call.getString("text","");
        if(text.trim().isEmpty()){call.reject("There is no text to read.");return;}
        String id=call.getString("id","reply");
        String language=call.getString("language","en-IN");
        android.speech.tts.Voice chosen=null;
        Set<android.speech.tts.Voice> voices=engine.getVoices();
        if(voices!=null)for(android.speech.tts.Voice v:voices){
            if(!v.isNetworkConnectionRequired()&&v.getLocale().getLanguage().equals(Locale.forLanguageTag(language).getLanguage())){
                chosen=v;
                if(v.getLocale().toLanguageTag().equalsIgnoreCase(language))break;
            }
        }
        if(chosen==null||engine.setVoice(chosen)==TextToSpeech.ERROR){call.reject("Install an offline voice for this language in Android settings.");return;}
        engine.setSpeechRate(call.getDouble("rate",1.0).floatValue());
        engine.stop();
        int limit=TextToSpeech.getMaxSpeechInputLength()-16;
        for(int i=0;i<text.length();i+=limit){
            int end=Math.min(text.length(),i+limit);
            if(engine.speak(text.substring(i,end),TextToSpeech.QUEUE_ADD,null,end==text.length()?id:"part")==TextToSpeech.ERROR){
                call.reject("Android could not play this voice.");return;
            }
        }
        call.resolve();
    }
    @PluginMethod public void stopSpeech(PluginCall call){if(engine!=null)engine.stop();call.resolve();}
    @PluginMethod public void listen(PluginCall call){
        Intent intent=new Intent(getActivity(),CommandActivity.class);
        intent.putExtra("language",call.getString("language","en-IN"));
        startActivityForResult(call,intent,"heard");
    }
    @ActivityCallback private void heard(PluginCall call,ActivityResult result){
        if(call==null)return;
        Intent data=result.getData();
        if(result.getResultCode()!=Activity.RESULT_OK||data==null){call.reject("Listening cancelled.");return;}
        call.resolve(new JSObject().put("text",data.getStringExtra("text")));
    }
    @PluginMethod public void takeCommand(PluginCall call){
        call.resolve(new JSObject().put("text",CommandActivity.pending.getAndSet("")));
    }
    @PluginMethod public void status(PluginCall call){
        JSObject state=new JSObject();
        state.put("allowed",Settings.canDrawOverlays(getContext()));
        state.put("active",FloatService.active);
        call.resolve(state);
    }
    @PluginMethod public void permission(PluginCall call){
        try{
            getActivity().startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,Uri.parse("package:"+getContext().getPackageName())));
            call.resolve();
        }catch(Exception e){call.reject("Open Display over other apps in Android settings.");}
    }
    @PluginMethod public void floating(PluginCall call){
        Intent intent=new Intent(getContext(),FloatService.class);
        if(!call.getBoolean("on",false)){getContext().stopService(intent);call.resolve();return;}
        if(!Settings.canDrawOverlays(getContext())){call.reject("Allow display over other apps first.");return;}
        try{
            String image=call.getString("image","");
            if(image.length()<400000)intent.putExtra("image",image);
            intent.putExtra("language",call.getString("language","en-IN"));
            intent.putExtra("motion",call.getBoolean("motion",true).booleanValue());
            if(Build.VERSION.SDK_INT>=26)getContext().startForegroundService(intent);
            else getContext().startService(intent);
            call.resolve();
        }catch(Exception e){call.reject("Android blocked floating mode.");}
    }
    @Override protected void handleOnDestroy(){Groq active=request;if(active!=null)active.cancel();if(engine!=null){engine.stop();engine.shutdown();}}
}
