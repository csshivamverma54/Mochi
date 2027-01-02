package codes.nexoraai.mochi;

public class ClockCheck {
    public static void main(String[] args){
        check("alarm at 12 am",0);
        check("set an alarm for 12:30 pm",750);
        check("alarm at 7:30 pm",1170);
        check("alarm 23:59",1439);
        check("timer for 10 minutes",600);
        check("set a timer for 24 hours",86400);
        for(String bad:new String[]{"alarm 24:00","alarm 0 pm","alarm 12:60","timer 0 seconds","timer 25 hours","timer for 5 minutes then open maps"})
            if(ClockRequest.parse(bad)!=null)throw new AssertionError(bad);
        for(String[] pair:new String[][]{{"open wifi settings","settings"},{"open camera","launch"},{"undo volume","audio"},{"pause music","media"},{"note open camera",""},{"search maps for mumbai","maps"}})
            if(!DeviceRules.kind(pair[0]).equals(pair[1]))throw new AssertionError(pair[0]);
    }
    static void check(String raw,int value){
        if(DeviceRules.kind(raw).isEmpty()||ClockRequest.parse(raw).value!=value)throw new AssertionError(raw);
    }
}
