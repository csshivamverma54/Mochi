package codes.nexoraai.mochi;

import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.Locale;

final class ClockRequest {
    final int value;
    final String summary;
    private ClockRequest(int value,String summary){this.value=value;this.summary=summary;}
    static ClockRequest parse(String text) {
        Matcher timer=Pattern.compile("(?:set )?(?:a )?timer(?: for)? ([0-9]{1,5}) (second|minute|hour)s?").matcher(text);
        if(timer.matches()){
            int n=Integer.parseInt(timer.group(1));
            String unit=timer.group(2);
            int seconds=n*(unit.equals("hour")?3600:unit.equals("minute")?60:1);
            if(seconds<1||seconds>86400)return null;
            return new ClockRequest(seconds,"Timer for "+n+" "+unit+(n==1?"":"s"));
        }
        Matcher alarm=Pattern.compile("(?:set )?(?:an )?alarm(?: for| at)? ([0-9]{1,2})(?::([0-9]{2}))?(?: ?(am|pm))?").matcher(text);
        if(!alarm.matches())return null;
        int hour=Integer.parseInt(alarm.group(1));
        int minute=alarm.group(2)==null?0:Integer.parseInt(alarm.group(2));
        if(minute>59||hour>23)return null;
        if(alarm.group(3)!=null){
            if(hour<1||hour>12)return null;
            hour=hour%12+(alarm.group(3).equals("pm")?12:0);
        }
        return new ClockRequest(hour*60+minute,String.format(Locale.ROOT,"Alarm at %02d:%02d",hour,minute));
    }
}
