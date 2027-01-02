package codes.nexoraai.mochi;

import java.util.Locale;
import java.text.Normalizer;

final class AppNames {
    static String key(String name){
        return Normalizer.normalize(name,Normalizer.Form.NFKC).toLowerCase(Locale.ROOT)
            .replaceAll("[\\s\\p{Z}._-]+","");
    }
    static boolean restricted(String pkg){
        String name=pkg.toLowerCase(Locale.ROOT);
        return name.equals("android")||name.contains("permissioncontroller")||name.contains("packageinstaller")
            ||name.contains("systemui")||name.contains("settings")||name.contains("launcher")
            ||name.matches(".*(bank|wallet|password|authenticator|keychain|keyguard|paytm|phonepe|gpay|apps.nbu.paisa|paypal|bitwarden|keepass|crypto|credential|payments|creditcard|passkey|vault|finance|securefolder).*");
    }
}
