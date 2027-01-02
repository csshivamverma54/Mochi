package codes.nexoraai.mochi;
public class AgentCheck {
    public static void main(String[] args){
        for(String s:new String[]{Plan.DEMO,"read screen","scroll down then scroll up","tap Search then type Python","expect Results"})
            if(!Plan.matches(s)||Plan.parse(s).length==0)throw new AssertionError(s);
        for(String s:new String[]{"tap Send","tap Buy now","type ","tap Delete then type hi","tap A then tap B then tap C then tap D then tap E then tap F then tap G","launch shell","scroll down then delete file"}){
            try{Plan.parse(s);throw new AssertionError(s);}catch(IllegalArgumentException expected){}
        }
    }
}
