package codes.nexoraai.mochi;
import android.app.*;
import android.content.*;
import android.os.*;
import android.view.accessibility.AccessibilityNodeInfo;
import android.widget.*;
import java.util.*;

final class Operator {
    private final Activity activity;
    private final TextView status;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private final SharedPreferences prefs;
    private String pkg,origin;
    private int window,index;
    private String[] steps;
    private boolean running;
    Operator(Activity activity,TextView status){
        this.activity=activity;this.status=status;prefs=activity.getSharedPreferences("screenPlans",0);
    }
    void stop(){
        handler.removeCallbacksAndMessages(null);
        if(running)status.setText("Stopped after "+index+" steps.");
        running=false;
    }
    void save(String raw){
        try{
            String[] actions=Plan.parse(raw);
            for(String s:actions)if(s.toLowerCase(Locale.ROOT).startsWith("type "))throw new IllegalArgumentException("Typed values cannot be saved.");
            ScreenAgent.ViewState source=ScreenAgent.snapshot();
            String target=source.origin==null?source.pkg:source.origin;
            new AlertDialog.Builder(activity).setTitle("Save one local routine?")
                .setMessage(target+"\n"+raw+"\nReplaces the previous routine. Labels are stored locally.")
                .setPositiveButton("Save",(d,i)->{prefs.edit().putString("plan",raw).putString("app",target).apply();status.setText("Saved. Say run routine to review it.");})
                .setNegativeButton("Cancel",null).show();
        }catch(RuntimeException ex){status.setText(ex.getMessage());}
    }
    void start(String raw){
        stop();
        try{
            if(raw.equalsIgnoreCase("screen help")){status.setText("Read screen • Tap Search • Type Python • Scroll down • Expect Search. Join up to six steps with then. Save one routine without typed values.");return;}
            boolean replay=raw.equalsIgnoreCase("run routine");
            String plan=replay?prefs.getString("plan",""):raw;
            if(plan.isEmpty())throw new IllegalStateException("No routine saved.");
            steps=Plan.parse(plan);
            ScreenAgent.ViewState view=ScreenAgent.snapshot();
            pkg=view.pkg;origin=view.origin;window=view.id;index=0;
            String site=origin==null?pkg:origin;
            if(replay&&!site.equals(prefs.getString("app","")))throw new IllegalStateException("Open the app used to save this routine.");
            new AlertDialog.Builder(activity).setTitle("Review screen actions")
              .setMessage(site+"\n\n"+android.text.TextUtils.join("\n",steps)+"\n\nTyping replaces the focused or only editable field. Stop if the screen changes unexpectedly.")
              .setPositiveButton("Run",(d,i)->{running=true;handler.postDelayed(()->step(0),400);})
              .setNegativeButton("Cancel",(d,i)->status.setText("Cancelled.")).show();
        }catch(RuntimeException e){status.setText(e.getMessage());}
    }
    private ScreenAgent.ViewState fresh(){
        ScreenAgent.ViewState v=ScreenAgent.snapshot();
        if(!pkg.equals(v.pkg)||window!=v.id||!Objects.equals(origin,v.origin))throw new IllegalStateException("App or window changed. Review again.");
        return v;
    }
    private void step(int retry){
        if(!running)return;
        String s=steps[index], lower=s.toLowerCase(Locale.ROOT);
        status.setText((index+1)+" / "+steps.length+"  "+s);
        try{
            ScreenAgent.ViewState view=fresh();
            if(lower.equals("show buttons")){advance(view.buttons());return;}
            if(lower.equals("read screen")){advance(view.read());return;}
            if(lower.startsWith("expect ")){
                for(String label:view.labels)if(label.equalsIgnoreCase(s.substring(7))){advance("Verified "+label);return;}
                if(retry<3){handler.postDelayed(()->step(retry+1),450);return;}
                throw new IllegalStateException("Expected label missing.");
            }
            AccessibilityNodeInfo n=view.target(s);
            if(!n.refresh()||!n.isVisibleToUser()||n.isPassword())throw new IllegalStateException("Target changed.");
            if(!fresh().target(s).equals(n))throw new IllegalStateException("Target changed.");
            int action=AccessibilityNodeInfo.ACTION_CLICK;
            Bundle args=new Bundle();
            if(lower.startsWith("type ")){
                action=AccessibilityNodeInfo.ACTION_SET_TEXT;
                args.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE,s.substring(5));
            }else if(lower.startsWith("scroll "))action=lower.endsWith("down")?AccessibilityNodeInfo.ACTION_SCROLL_FORWARD:AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD;
            if(!n.performAction(action,args))throw new IllegalStateException("Android rejected the action.");
            // Retry observations only. Never repeat a dispatched action.
            handler.postDelayed(()->verify(view,n,s,0),350);
        }catch(RuntimeException e){fail(e);}
    }
    private void verify(ScreenAgent.ViewState before,AccessibilityNodeInfo target,String step,int attempt){
        if(!running)return;
        try{
            ScreenAgent.ViewState next=fresh();
            boolean typed=step.toLowerCase(Locale.ROOT).startsWith("type ");
            boolean verified=false;
            if(typed){
                for(AccessibilityNodeInfo node:next.nodes){
                    if(node.equals(target)&&node.isVisibleToUser()&&node.isEditable()&&!node.isPassword()
                            &&node.getText()!=null&&step.substring(5).contentEquals(node.getText())){
                        verified=true;break;
                    }
                }
            }else verified=!next.labels.equals(before.labels);
            if(!verified&&attempt<4){
                handler.postDelayed(()->verify(before,target,step,attempt+1),400);
                return;
            }
            if(typed&&!verified)throw new IllegalStateException("Could not verify the edited field.");
            if(!verified&&index+1<steps.length&&!steps[index+1].toLowerCase(Locale.ROOT).startsWith("expect "))
                throw new IllegalStateException("No visible change. Stopping before the next action.");
            advance(typed?"Text verified.":verified?"Screen changed.":"Action accepted. Check the result.");
        }catch(RuntimeException e){fail(e);}
    }
    private void fail(RuntimeException e){running=false;status.setText("Stopped at step "+(index+1)+". "+e.getMessage());}
    private void advance(String result){
        if(++index==steps.length){running=false;status.setText(index+" / "+index+"  "+result);}
        else handler.postDelayed(()->step(0),500);
    }
}
