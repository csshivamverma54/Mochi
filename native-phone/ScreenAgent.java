package codes.nexoraai.mochi;

import android.accessibilityservice.AccessibilityService;
import android.app.KeyguardManager;
import android.os.Bundle;
import android.view.accessibility.*;
import java.util.*;

public class ScreenAgent extends AccessibilityService {
    static ScreenAgent active;
    @Override protected void onServiceConnected(){active=this;}
    @Override public void onDestroy(){if(active==this){active=null;granted=null;}super.onDestroy();}
    public void onInterrupt(){granted=null;}
    public void onAccessibilityEvent(AccessibilityEvent e){} // No event collection.
    private static final Set<String> supported=new HashSet<>(Arrays.asList(
        "com.google.android.youtube","org.wikipedia","com.google.android.calculator",
        "com.android.calculator2","com.coloros.calculator","com.oneplus.calculator"));
    static String granted;
    static String candidate(){
        ScreenAgent service=active;
        if(service==null)throw new IllegalStateException("Enable Mochi screen controls in Accessibility.");
        if(service.getSystemService(KeyguardManager.class).isKeyguardLocked())throw new IllegalStateException("Unlock your phone first.");
        for(AccessibilityWindowInfo window:service.getWindows()){
            if(window.getType()!=AccessibilityWindowInfo.TYPE_APPLICATION)continue;
            AccessibilityNodeInfo root=window.getRoot();
            if(root==null)throw new IllegalStateException("Window inaccessible.");
            String pkg=String.valueOf(root.getPackageName());
            if(service.getPackageName().equals(pkg))continue;
            if(AppNames.restricted(pkg)||service.getPackageManager().getLaunchIntentForPackage(pkg)==null)
                throw new IllegalStateException("Protected or unavailable app. Use its controls directly.");
            return pkg;
        }
        throw new IllegalStateException("Open an app behind Float first.");
    }
    static class ViewState {
        String pkg,origin;
        int id;
        List<AccessibilityNodeInfo> nodes=new ArrayList<>();
        LinkedHashSet<String> labels=new LinkedHashSet<>();
        void visit(AccessibilityNodeInfo n,int depth){
            if(n==null||depth>32||nodes.size()>=500)return;
            if(n.isPassword())throw new IllegalStateException("Password field detected. Stopped.");
            nodes.add(n);
            if(n.isVisibleToUser()){
                for(CharSequence label:new CharSequence[]{n.getText(),n.getContentDescription()})
                    if(label!=null&&!label.toString().trim().isEmpty())labels.add(label.toString().trim());
            }
            for(int i=0;i<n.getChildCount()&&nodes.size()<500;i++)visit(n.getChild(i),depth+1);
        }
        String buttons(){
            Set<String> names=new LinkedHashSet<>();
            for(AccessibilityNodeInfo n:nodes){
                if(!n.isVisibleToUser()||!n.isEnabled())continue;
                CharSequence label=n.getText();
                if(label==null||label.length()==0)label=n.getContentDescription();
                if(label==null||label.length()==0||label.length()>100)continue;
                AccessibilityNodeInfo p=n;
                for(int i=0;i<5&&p!=null&&nodes.contains(p);i++,p=p.getParent()){
                    if(p.isClickable()&&p.isEnabled()){names.add(label.toString());break;}
                }
            }
            return names.isEmpty()?"No labelled buttons found.":android.text.TextUtils.join(" • ",names);
        }
        String read(){
            StringBuilder out=new StringBuilder();
            for(String s:labels){if(out.length()>800)break;out.append(s.substring(0,Math.min(120,s.length()))).append("\n");}
            return out.length()==0?"No accessible labels.":out.toString();
        }
        AccessibilityNodeInfo target(String step){
            String op=step.split(" ")[0].toLowerCase(Locale.ROOT);
            String arg=step.substring(op.length()+1);
            Set<AccessibilityNodeInfo> hits=new HashSet<>();
            for(AccessibilityNodeInfo n:nodes){
                if(!n.isVisibleToUser()||!n.isEnabled()||!pkg.contentEquals(String.valueOf(n.getPackageName())))continue;
                if(op.equals("type")&&n.isEditable()){if(n.isFocused())return n;hits.add(n);}
                if(op.equals("scroll")&&n.isScrollable())hits.add(n);
                if(op.equals("tap")&&!arg.equalsIgnoreCase("null")&&(arg.equalsIgnoreCase(String.valueOf(n.getText()))||arg.equalsIgnoreCase(String.valueOf(n.getContentDescription())))){
                    AccessibilityNodeInfo p=n;
                    for(int i=0;p!=null&&i<5&&nodes.contains(p);i++,p=p.getParent()){
                        if(p.isClickable()&&p.isEnabled()&&p.isVisibleToUser()&&pkg.equals(String.valueOf(p.getPackageName()))){hits.add(p);break;}
                    }
                }
            }
            if(hits.size()!=1)throw new IllegalStateException(hits.isEmpty()?"Control not found.":"Multiple targets. Narrow the screen first.");
            AccessibilityNodeInfo hit=hits.iterator().next();
            if(op.equals("tap")){
                for(CharSequence value:new CharSequence[]{hit.getText(),hit.getContentDescription()})
                    if(value!=null)Plan.parse("tap "+value);
            }
            return hit;
        }
    }
    static ViewState snapshot(){
        ScreenAgent service=active;
        if(service==null)throw new IllegalStateException("Enable Mochi screen controls in Android Accessibility.");
        if(service.getSystemService(KeyguardManager.class).isKeyguardLocked())throw new IllegalStateException("Unlock your phone first.");
        for(AccessibilityWindowInfo w:service.getWindows()){
            if(w.getType()!=AccessibilityWindowInfo.TYPE_APPLICATION)continue;
            AccessibilityNodeInfo root=w.getRoot();
            if(root==null)throw new IllegalStateException("Window inaccessible.");
            String pkg=String.valueOf(root.getPackageName());
            if(pkg.equals(service.getPackageName())){
                if(BrowserActivity.origin!=null){
                    for(AccessibilityNodeInfo node:root.findAccessibilityNodeInfosByText("Mochi public browser viewport")){
                        if(node.isVisibleToUser()&&"android.webkit.WebView".contentEquals(String.valueOf(node.getClassName()))&&"Mochi public browser viewport".contentEquals(String.valueOf(node.getContentDescription()))){
                            ViewState browser=new ViewState();browser.pkg=pkg;browser.id=w.getId();browser.origin=BrowserActivity.origin;
                            browser.visit(node,0);return browser;
                        }
                    }
                }
                if(!"Mochi practice".equals(String.valueOf(w.getTitle())) && root.findAccessibilityNodeInfosByText("Mochi practice").isEmpty())continue;
            }else if(AppNames.restricted(pkg)||(!supported.contains(pkg)&&!pkg.equals(granted)))throw new IllegalStateException("Tap Use app to review access for this session.");
            ViewState view=new ViewState();view.pkg=pkg;view.id=w.getId();view.visit(root,0);
            if(pkg.equals(service.getPackageName())&&!view.labels.contains("Mochi practice"))continue;
            return view;
        }
        throw new IllegalStateException("Open a supported app behind Float.");
    }
}
