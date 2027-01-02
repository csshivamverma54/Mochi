package codes.nexoraai.mochi;

import android.app.Activity;
import android.content.Context;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;
import android.media.AudioManager;
import android.view.KeyEvent;
import android.net.Uri;
import android.provider.AlarmClock;
import android.provider.Settings;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.os.BatteryManager;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

/** First native action adapter, based on Phantom's local launcher/status path.
 * Only user-entered commands reach this class. No AI output or arbitrary intents.
 */
final class DeviceActions {
    interface Result { void done(String message); }

    private static final ExecutorService discovery=Executors.newSingleThreadExecutor();
    interface Lookup { void complete(Map<String,String> apps); }

    static void lookup(Activity activity,String name,boolean partial,Lookup callback){
        Context context=activity.getApplicationContext();
        discovery.execute(()->{
            try{
                Map<String,String> apps=find(context,name,partial);
                activity.runOnUiThread(()->callback.complete(apps));
            }catch(RuntimeException unavailable){
                activity.runOnUiThread(()->callback.complete(null));
            }
        });
    }

    static Map<String,String> find(Context activity,String name,boolean partialAllowed){
            String target=AppNames.key(name);
            PackageManager pm = activity.getPackageManager();
            Intent discover = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
            Map<String, String> exact = new LinkedHashMap<>();
            Map<String, String> partial = new LinkedHashMap<>();
            for (ResolveInfo info : pm.queryIntentActivities(discover, 0)) {
                if(info==null||info.activityInfo==null||info.activityInfo.packageName==null)continue;
                String pkg = info.activityInfo.packageName;
                if (pkg.equals(activity.getPackageName())) continue;
                String label;
                try{label=info.loadLabel(pm).toString();}
                catch(RuntimeException removed){continue;}
                String lower = AppNames.key(label);
                if (lower.equals(target)) exact.put(pkg, label);
                else if (partialAllowed && target.length()>=2 && lower.contains(target)) partial.put(pkg, label);
            }
            return exact.isEmpty()?partial:exact;
    }

    static String kind(String input){return DeviceRules.kind(normalize(input));}
    static String launchTarget(String input){
        String text=normalize(input);
        return text.substring(text.indexOf(' ')+1);
    }
    static boolean supports(String input) {
        String text = normalize(input);
        return !DeviceRules.kind(text).isEmpty();
    }

    private static int before=-1, after=-1;
    private static String audio(Activity a,String text){
        AudioManager manager=a.getSystemService(AudioManager.class);
        int stream=AudioManager.STREAM_MUSIC;
        int max=manager.getStreamMaxVolume(stream), old=manager.getStreamVolume(stream);
        if(max<=0||manager.isVolumeFixed())return "Android controls volume on this device.";
        int next=old;
        boolean undo=text.startsWith("undo");
        if(undo){
            if(before<0||old!=after)return "No unchanged Mochi volume adjustment to undo.";
            next=before;
        }else if(text.endsWith(" up"))next=Math.min(max,old+1);
        else if(text.endsWith(" down"))next=Math.max(0,old-1);
        else if(text.matches(".*[0-9].*")){
            int percent=Integer.parseInt(text.replaceAll("[^0-9]",""));
            if(percent>100)return "Choose 0 to 100 percent.";
            next=Math.round(max*percent/100f);
        }
        if(next!=old)manager.setStreamVolume(stream,next,AudioManager.FLAG_SHOW_UI);
        int actual=manager.getStreamVolume(stream);
        if(actual!=old){
            before=undo?-1:old;
            after=actual;
        }
        return "Media volume is "+Math.round(actual*100f/max)+"%."+(actual!=next?" Android limited the change.":"");
    }

    private static void confirm(Activity a,String summary,Result result,Runnable action){
        new AlertDialog.Builder(a).setTitle("Mochi • Device action").setMessage(summary)
            .setNegativeButton("Cancel",(d,i)->result.done("Cancelled."))
            .setOnCancelListener(d->result.done("Cancelled."))
            .setPositiveButton("Continue",(d,i)->{
                try{action.run();}catch(RuntimeException ex){result.done("Android blocked this action or no compatible app is installed.");}
            }).show();
    }

    private static void dispatch(Activity a,String kind,String text,Result result){
        if(kind.equals("storage")){
            long bytes=new android.os.StatFs(android.os.Environment.getDataDirectory().getPath()).getAvailableBytes();
            result.done(android.text.format.Formatter.formatFileSize(a,bytes)+" available on internal storage.");return;
        }
        if(kind.equals("audio")){
            if(text.matches(".*[0-9].*"))confirm(a,text,result,()->result.done(audio(a,text)));
            else result.done(audio(a,text));
            return;
        }
        if(kind.equals("media")){
            int key=text.startsWith("pause")?KeyEvent.KEYCODE_MEDIA_PAUSE:text.startsWith("next")?KeyEvent.KEYCODE_MEDIA_NEXT:
                text.startsWith("previous")?KeyEvent.KEYCODE_MEDIA_PREVIOUS:KeyEvent.KEYCODE_MEDIA_PLAY;
            confirm(a,text,result,()->{
                AudioManager m=a.getSystemService(AudioManager.class);
                m.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN,key));
                m.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_UP,key));
                result.done("Media request sent. Playback depends on the active player.");
            });return;
        }
        Intent intent;
        String summary=text;
        switch(kind){
            case "settings":
                switch(text){
                    case "open wifi settings":case "open wi-fi settings":intent=new Intent(Settings.ACTION_WIFI_SETTINGS);break;
                    case "open bluetooth settings":intent=new Intent(Settings.ACTION_BLUETOOTH_SETTINGS);break;
                    case "open display settings":intent=new Intent(Settings.ACTION_DISPLAY_SETTINGS);break;
                    case "open sound settings":intent=new Intent(Settings.ACTION_SOUND_SETTINGS);break;
                    case "open battery settings":intent=new Intent(Settings.ACTION_BATTERY_SAVER_SETTINGS);break;
                    case "open accessibility settings":intent=new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);break;
                    case "open notification settings":intent=new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,a.getPackageName());break;
                    case "open app settings":intent=new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+a.getPackageName()));break;
                    default:intent=new Intent(Settings.ACTION_SETTINGS);
                }break;
            case "home":intent=new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);break;
            case "alarm":case "timer":
                ClockRequest clock=ClockRequest.parse(text);
                if(clock==null){result.done("Try “timer for 10 minutes” (up to 24 hours) or “alarm at 7:30 am”.");return;}
                summary=clock.summary+" via Android Clock";
                intent=kind.equals("alarm")?new Intent(AlarmClock.ACTION_SET_ALARM).putExtra(AlarmClock.EXTRA_HOUR,clock.value/60).putExtra(AlarmClock.EXTRA_MINUTES,clock.value%60):
                    new Intent(AlarmClock.ACTION_SET_TIMER).putExtra(AlarmClock.EXTRA_LENGTH,clock.value);
                intent.putExtra(AlarmClock.EXTRA_SKIP_UI,false);break;
            case "youtube":case "maps":
                String target=kind.equals("youtube")?"https://www.youtube.com/results?search_query=":"https://www.google.com/maps/search/?api=1&query=";
                intent=new Intent(Intent.ACTION_VIEW,Uri.parse(target+Uri.encode(text.substring(text.indexOf(" for ")+5))));
                summary="Share this search with "+(kind.equals("youtube")?"YouTube":"Google Maps")+"?\n"+text;break;
            default:result.done("Unsupported device action.");return;
        }
        final Intent request=intent;
        confirm(a,summary,result,()->{a.startActivity(request);result.done("Request handed to Android. Check the app to finish.");});
    }
    private static String normalize(String text) {
        return text.trim().replaceAll("[.?!]+$", "").trim().toLowerCase(Locale.ROOT);
    }

    static void execute(Activity activity, String input, Result result) {
        if (!supports(input)) { result.done("Unsupported device command."); return; }
        activity.runOnUiThread(() -> {
            if (activity.isFinishing() || activity.isDestroyed()) {
                result.done("Mochi is no longer active."); return;
            }
            String text = normalize(input);
            String kind=DeviceRules.kind(text);
            if(!kind.equals("launch")&&!kind.equals("battery")){
                try{dispatch(activity,kind,text,result);}
                catch(RuntimeException e){result.done("Device action unavailable on this phone.");}
                return;
            }
            if(kind.equals("battery")) {
                BatteryManager battery = activity.getSystemService(BatteryManager.class);
                int percent = battery == null ? -1 : battery.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);
                result.done(percent >= 0 && percent <= 100 ? "Battery is at " + percent + "%." : "Battery reading unavailable.");
                return;
            }
            String target = launchTarget(text);
            lookup(activity,target,true,matches->present(activity,matches,result));
        });
    }

    static void present(Activity activity,Map<String,String> matches,Result result){
            if(activity.isDestroyed()||activity.isFinishing()||!activity.hasWindowFocus()){
                result.done("Mochi is no longer active.");return;
            }
            if(matches==null){result.done("Unable to check installed apps.");return;}
            if(matches.isEmpty()){result.done("No matching launchable app. Try its full name.");return;}
            if(matches.size()>1){
                String[] packages=matches.keySet().toArray(new String[0]);
                String[] choices=new String[packages.length];
                for(int i=0;i<packages.length;i++)choices[i]=matches.get(packages[i])+" ("+packages[i]+")";
                new AlertDialog.Builder(activity).setTitle("Which app?")
                    .setItems(choices,(d,i)->launch(activity,packages[i],matches.get(packages[i]),result))
                    .setNegativeButton("Cancel",(d,i)->result.done("Cancelled."))
                    .setOnCancelListener(d->result.done("Cancelled.")).show();
                return;
            }
            String pkg=matches.keySet().iterator().next();
            launch(activity,pkg,matches.get(pkg),result);
    }
    private static void launch(Activity activity,String pkg,String label,Result result){
            PackageManager pm=activity.getPackageManager();
            new AlertDialog.Builder(activity)
                .setTitle("Open " + label + "?")
                .setMessage("Mochi will launch " + label + " (" + pkg + ").")
                .setNegativeButton("Cancel", (d, which) -> result.done("Cancelled."))
                .setOnCancelListener(d -> result.done("Cancelled."))
                .setPositiveButton("Open", (d, which) -> {
                    try {
                        Intent launch = pm.getLaunchIntentForPackage(pkg);
                        if (launch == null) { result.done("That app cannot be launched."); return; }
                        activity.startActivity(launch);
                        result.done("Launch requested for " + label + ".");
                    } catch (Exception e) { result.done("Android could not open " + label + "."); }
                }).show();
    }
}
