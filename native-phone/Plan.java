package codes.nexoraai.mochi;
import java.util.*;
final class Plan {
    static final String DEMO="type Hello Mochi then tap Preview then expect Result Hello Mochi";
    static boolean matches(String raw){
        return raw.trim().toLowerCase(Locale.ROOT).matches("(read screen|scroll up|scroll down|tap|type|expect|run routine|screen help)( .*|)");
    }
    static String[] parse(String raw){
        String[] steps=raw.trim().split("(?i) +then +",-1);
        if(steps.length>6||raw.length()>500)throw new IllegalArgumentException("Use one to six steps.");
        for(String step:steps){
            if(!step.matches("(?i)(read screen|scroll (up|down)|(tap|type|expect) [^\\p{Cntrl}]{1,100})"))
                throw new IllegalArgumentException("Try tap Search then type Python, or scroll down.");
            if(step.matches("(?i)tap .*\\b(send|delete|buy|pay|purchase|install|allow|post|subscribe|sign|confirm|remove|share|order|checkout|transfer|submit|publish|join|save)\\b.*"))
                throw new IllegalArgumentException("Complete sensitive actions yourself.");
        }
        return steps;
    }
}
