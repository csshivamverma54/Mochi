package codes.nexoraai.mochi;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.os.BatteryManager;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

/** First native action adapter, based on Phantom's local launcher/status path.
 * Only user-entered commands reach this class. No AI output or arbitrary intents.
 */
final class DeviceActions {
    interface Result { void done(String message); }

    static boolean supports(String input) {
        String text = normalize(input);
        return text.equals("battery level") || text.equals("battery status")
            || text.equals("what is my battery level")
            || text.matches("(open|launch) .{1,80}");
    }

    private static String normalize(String text) {
        return text.trim().replaceAll("[.?!]+$", "").trim().toLowerCase(Locale.ROOT);
    }

    static void execute(Activity activity, String input, Result result) {
        if (!supports(input)) { result.done("Unsupported device command."); return; }
        activity.runOnUiThread(() -> {
            if (activity.isFinishing() || activity.isDestroyed()) {
                result.done("Mochi is no longer active."); return;
            }
            String text = normalize(input);
            if (text.contains("battery") && !text.startsWith("open ") && !text.startsWith("launch ")) {
                BatteryManager battery = activity.getSystemService(BatteryManager.class);
                int percent = battery == null ? -1 : battery.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);
                result.done(percent >= 0 && percent <= 100 ? "Battery is at " + percent + "%." : "Battery reading unavailable.");
                return;
            }
            String target = text.substring(text.indexOf(' ') + 1);
            PackageManager pm = activity.getPackageManager();
            Intent discover = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
            Map<String, String> exact = new LinkedHashMap<>();
            Map<String, String> partial = new LinkedHashMap<>();
            for (ResolveInfo info : pm.queryIntentActivities(discover, 0)) {
                String pkg = info.activityInfo.packageName;
                if (pkg.equals(activity.getPackageName())) continue;
                String label = info.loadLabel(pm).toString();
                String lower = label.toLowerCase(Locale.ROOT);
                if (lower.equals(target)) exact.put(pkg, label);
                else if (lower.contains(target)) partial.put(pkg, label);
            }
            Map<String, String> matches = exact.isEmpty() ? partial : exact;
            if (matches.size() != 1) {
                result.done(matches.isEmpty() ? "I couldn't find an installed app with that name." : "More than one app matches. Use the full app name.");
                return;
            }
            String pkg = matches.keySet().iterator().next();
            String label = matches.get(pkg);
            new AlertDialog.Builder(activity)
                .setTitle("Open " + label + "?")
                .setMessage("Mochi will launch " + label + " (" + pkg + ").")
                .setNegativeButton("Cancel", (d, which) -> result.done("Cancelled."))
                .setOnCancelListener(d -> result.done("Cancelled."))
                .setPositiveButton("Open", (d, which) -> {
                    try {
                        Intent launch = pm.getLaunchIntentForPackage(pkg);
                        if (launch == null) { result.done("That app cannot be launched."); return; }
                        activity.startActivity(launch);
                        result.done("Launch requested for " + label + ".");
                    } catch (Exception e) { result.done("Android could not open " + label + "."); }
                }).show();
        });
    }
}
