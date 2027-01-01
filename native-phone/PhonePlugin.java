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
        Intent intent=new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE,call.getString("language","en-IN"));
        intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE,true);
        intent.putExtra(RecognizerIntent.EXTRA_PROMPT,"Talk to Mochi");
        try{startActivityForResult(call,intent,"heard");}
        catch(Exception ex){call.reject("No Android speech recognizer available. Try keyboard dictation.");}
    }
    @ActivityCallback private void heard(PluginCall call,ActivityResult result){
        if(call==null)return;
        Intent data=result.getData();
        ArrayList<String> words=data==null?null:data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
        if(result.getResultCode()!=Activity.RESULT_OK||words==null||words.isEmpty()){call.reject("Listening cancelled.");return;}
        call.resolve(new JSObject().put("text",words.get(0)));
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
            intent.putExtra("motion",call.getBoolean("motion",true).booleanValue());
            if(Build.VERSION.SDK_INT>=26)getContext().startForegroundService(intent);
            else getContext().startService(intent);
            call.resolve();
        }catch(Exception e){call.reject("Android blocked floating mode.");}
    }
    @Override protected void handleOnDestroy(){if(engine!=null){engine.stop();engine.shutdown();}}
}
