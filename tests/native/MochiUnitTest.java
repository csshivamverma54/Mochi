package codes.nexoraai.mochi;

import static org.junit.Assert.*;
import org.junit.Test;

public class MochiUnitTest {
    @Test public void agentRules(){AgentCheck.main(new String[0]);}
    @Test public void appCommands(){AppCheck.main(new String[0]);}
    @Test public void clockCommands(){ClockCheck.main(new String[0]);}
    @Test public void browserRules(){WebCheck.main(new String[0]);}
    @Test public void clockBoundaries() {
        assertEquals(0, ClockRequest.parse("alarm at 12 am").value);
        assertEquals(720, ClockRequest.parse("alarm at 12 pm").value);
        assertNull(ClockRequest.parse("alarm at 23:60"));
        assertNull(ClockRequest.parse("alarm at 13 pm"));
        assertEquals(86400, ClockRequest.parse("timer 24 hours").value);
        assertNull(ClockRequest.parse("timer 25 hours"));
        assertNull(ClockRequest.parse("timer 0 seconds"));
    }

    @Test public void appNamesAndRestrictions() {
        assertEquals("myapp", AppNames.key(" My_App- "));
        assertTrue(AppNames.restricted("com.android.settings"));
        assertFalse(AppNames.restricted("org.example.weather"));
    }

    @Test public void distinguishesBrowserAndAppCommands() {
        assertNull(WebTask.query("open Maps"));
        assertEquals("", WebTask.query("open browser"));
        assertEquals("weather", WebTask.query("search the web for weather"));
    }

    @Test public void publicHttpsOnly() {
        assertTrue(WebTask.safe("https://example.org/a"));
        for(String url : new String[]{null,"http://example.org","file:///etc","https://127.0.0.1",
                "https://user@example.org","https://device.local","https://example.org:8443"})
            assertFalse(url, WebTask.safe(url));
    }
}
