package codes.nexoraai.mochi;
public class AppCheck {
    public static void main(String[] args){
        if(!AppNames.key("You Tube").equals(AppNames.key("YouTube")))throw new AssertionError();
        if(!AppNames.restricted("com.android.settings")||AppNames.restricted("org.wikipedia"))throw new AssertionError();
        for(String s:new String[]{"click Search","press the Search button","click on Search."}){
            if(!Plan.matches(s)||!Plan.parse(s)[0].equals("tap Search"))throw new AssertionError(s);
        }
        if(!Plan.parse("click Search then type Python")[1].equals("type Python"))throw new AssertionError();
        try{Plan.parse("click the Send button");throw new AssertionError();}catch(IllegalArgumentException expected){}
    }
}
