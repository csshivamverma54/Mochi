package codes.nexoraai.mochi;

import android.content.Intent;
import android.content.Context;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import static androidx.test.espresso.Espresso.onView;
import static androidx.test.espresso.action.ViewActions.*;
import static androidx.test.espresso.assertion.ViewAssertions.matches;
import static androidx.test.espresso.matcher.ViewMatchers.*;
import static org.junit.Assert.assertEquals;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class MochiUiTest {
    @Test public void commandDraftAndEmptyInput() {
        Context context=InstrumentationRegistry.getInstrumentation().getTargetContext();
        assertEquals("codes.nexoraai.mochi",context.getPackageName());
        Intent intent=new Intent(context,CommandActivity.class).putExtra("floating",true);
        try(ActivityScenario<CommandActivity> screen=ActivityScenario.launch(intent)){
            onView(withText("Run")).perform(scrollTo(),click());
            onView(withText("Enter a command first.")).check(matches(isDisplayed()));
            onView(withHint("Speak or type a command")).perform(replaceText("open browser"),closeSoftKeyboard());
            screen.recreate();
            onView(withHint("Speak or type a command")).check(matches(withText("open browser")));
            onView(withText("Run")).perform(scrollTo(),click());
            onView(withText("Mochi Browser")).check(matches(isDisplayed()));
            onView(withText("Close")).perform(click());
        }
    }

    @Test public void permissionDenialKeepsTypingAvailable() {
        Context context=InstrumentationRegistry.getInstrumentation().getTargetContext();
        Intent intent=new Intent(context,CommandActivity.class).putExtra("floating",true);
        try(ActivityScenario<CommandActivity> screen=ActivityScenario.launch(intent)){
            screen.onActivity(a->a.onRequestPermissionsResult(12,
                new String[]{android.Manifest.permission.RECORD_AUDIO},
                new int[]{android.content.pm.PackageManager.PERMISSION_DENIED}));
            screen.recreate();
            onView(withText("Open app permissions")).perform(scrollTo()).check(matches(isDisplayed()));
            onView(withHint("Speak or type a command")).perform(scrollTo(),replaceText("help"),closeSoftKeyboard());
            onView(withText("help")).check(matches(isDisplayed()));
        }
    }

    @Test public void browserRecreationDoesNotReplayLaunch() {
        Context context=InstrumentationRegistry.getInstrumentation().getTargetContext();
        Intent intent=new Intent(context,BrowserActivity.class).putExtra("query","http://original.example.org");
        try(ActivityScenario<BrowserActivity> screen=ActivityScenario.launch(intent)){
            onView(withText("Use a public HTTPS address.")).check(matches(isDisplayed()));
            onView(withHint("Search or enter an HTTPS address")).perform(replaceText("http://example.org"),closeSoftKeyboard());
            screen.recreate();
            onView(withText("Ready. Tap Go to retry.")).check(matches(isDisplayed()));
            onView(withText("http://example.org")).check(matches(isDisplayed()));
            onView(withText("Go")).perform(click());
            onView(withText("Use a public HTTPS address.")).check(matches(isDisplayed()));
            onView(withText("Close")).perform(click());
        }
    }

    @Test public void practicePreviewSurvivesRecreation() {
        try(ActivityScenario<Practice> screen=ActivityScenario.launch(Practice.class)){
            onView(withHint("Practice text")).perform(replaceText("Hello"),closeSoftKeyboard());
            onView(withText("Preview")).perform(click());
            screen.recreate();
            onView(withText("Result Hello")).check(matches(isDisplayed()));
        }
    }
}
