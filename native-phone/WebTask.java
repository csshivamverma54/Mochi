package codes.nexoraai.mochi;
import java.net.URI;
import java.util.Locale;
final class WebTask {
    static String query(String text){
        String raw=text.trim();
        if(raw.equalsIgnoreCase("open browser"))return "";
        String q=raw.replaceFirst("(?i)^(?:browse|research online|search (?:the )?web for|open browser to|open) +","");
        if(q.equals(raw)||raw.toLowerCase(Locale.ROOT).startsWith("open ")&&!raw.toLowerCase(Locale.ROOT).startsWith("open browser to ")&&!q.startsWith("https://"))return null;
        return q;
    }
    static boolean safe(String url){
        try{
            URI u=new URI(url);
            if(!"https".equalsIgnoreCase(u.getScheme())||u.getHost()==null||u.getRawUserInfo()!=null||u.getPort()!=-1)return false;
            String host=u.getHost().toLowerCase(Locale.ROOT);
            return host.matches("[a-z0-9.-]+[.][a-z]{2,}")&&!host.matches(".*[.](local|internal|localhost|lan|home|test|invalid|onion)");
        }catch(Exception e){return false;}
    }
}
