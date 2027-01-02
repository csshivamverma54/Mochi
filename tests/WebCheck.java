package codes.nexoraai.mochi;
public class WebCheck {
    public static void main(String[] args){
        for(String u:new String[]{"http://example.org","javascript:alert(1)","file:///root","https://localhost","https://127.0.0.1","https://user@example.org","https://host.local","intent://foo","https://example.org:8443/"})
            if(WebTask.safe(u))throw new AssertionError(u);
        if(!WebTask.safe("https://example.org/page?q=test"))throw new AssertionError();
        if(WebTask.query("open YouTube")!=null||!"Python".equals(WebTask.query("Search the web for Python")))throw new AssertionError();
    }
}
