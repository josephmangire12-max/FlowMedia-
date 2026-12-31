"""apk/add_permissions.py on a fake Capacitor Android project."""
import os, re, shutil, subprocess, sys, tempfile, unittest

APK = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "apk")
MANIFEST = """<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <application android:label="ZyvoPlay">
        <activity android:name=".MainActivity" />
    </application>
    <uses-permission android:name="android.permission.INTERNET" />
</manifest>
"""


class T(unittest.TestCase):
    def project(self, cfg, variables="ext {\n    minSdkVersion = 22\n}\n"):
        d = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, d, True)
        os.makedirs(os.path.join(d, "android/app/src/main"))
        open(os.path.join(d, "android/app/src/main/AndroidManifest.xml"), "w").write(MANIFEST)
        open(os.path.join(d, "android/variables.gradle"), "w").write(variables)
        shutil.copy(os.path.join(APK, "add_permissions.py"), d)
        open(os.path.join(d, "config.apk.js"), "w").write(cfg)
        return d

    def run_script(self, d):
        r = subprocess.run([sys.executable, "add_permissions.py"], cwd=d, capture_output=True, text=True)
        return r, open(os.path.join(d, "android/app/src/main/AndroidManifest.xml")).read(), open(os.path.join(d, "android/variables.gradle")).read()

    def test_adds_permissions_admob_id_and_minsdk(self):
        cfg = 'window.FLOW_CONFIG = {\n  admob: {\n    enabled: true,\n    androidAppId: "ca-app-pub-1234567890123456~1112223334",\n    androidInterstitial: "x"\n  },\n  scope: "public"\n};'
        r, man, var = self.run_script(self.project(cfg))
        self.assertEqual(r.returncode, 0, r.stderr)
        for p in ["CAMERA", "RECORD_AUDIO", "MODIFY_AUDIO_SETTINGS", "com.google.android.gms.permission.AD_ID"]:
            self.assertIn(p, man)
        self.assertEqual(man.count("android.permission.INTERNET"), 1)                # was already there: not duplicated
        self.assertIn('android:value="ca-app-pub-1234567890123456~1112223334"', man)
        self.assertLess(man.index("APPLICATION_ID"), man.index("</application>"))   # inside <application>
        self.assertIn("minSdkVersion = 23", var)

    def test_is_idempotent_and_updates_the_id(self):
        d = self.project('window.FLOW_CONFIG = { admob: { enabled: true, androidAppId: "ca-app-pub-1111111111111111~2222222222" } };')
        self.run_script(d)
        _, man1, _ = self.run_script(d)
        self.assertEqual(man1.count("APPLICATION_ID"), 1)
        self.assertEqual(man1.count("permission.CAMERA"), 1)
        open(os.path.join(d, "config.apk.js"), "w").write('window.FLOW_CONFIG = { admob: { enabled: true, androidAppId: "ca-app-pub-9999999999999999~8888888888" } };')
        _, man2, _ = self.run_script(d)
        self.assertIn("9999999999999999~8888888888", man2)
        self.assertNotIn("1111111111111111", man2)
        self.assertEqual(man2.count("APPLICATION_ID"), 1)

    def test_never_leaves_the_app_without_an_id(self):
        r, man, _ = self.run_script(self.project('window.FLOW_CONFIG = { admob: { enabled: true } };'))
        self.assertEqual(r.returncode, 0)
        self.assertIn("ca-app-pub-3940256099942544~3347511713", man)                 # Google's test id, so the SDK cannot crash at start
        self.assertIn("WARNING", r.stderr)
        r, man, _ = self.run_script(self.project("window.FLOW_CONFIG = {};"))
        self.assertIn("APPLICATION_ID", man)

    def test_shipped_config_has_valid_admob_ids_and_stays_in_test_mode(self):
        cfg = open(os.path.join(APK, "config.apk.js")).read()
        app = re.search(r'androidAppId:\s*"(ca-app-pub-(\d{16})~\d{10})"', cfg)
        unit = re.search(r'androidInterstitial:\s*"ca-app-pub-(\d{16})/\d{10}"', cfg)
        self.assertTrue(app and unit)
        self.assertEqual(app.group(2), unit.group(1))                    # the app id and the ad unit belong to the same publisher
        self.assertIn("testing: true", cfg)
        self.assertIn('serverUrl: "https://web-production-57afa3b4.up.railway.app"', cfg)
        self.assertNotIn("YOUR-DOMAIN", cfg)

if __name__ == "__main__":
    unittest.main()
