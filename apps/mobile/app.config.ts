// One codebase, three targets: Android, iOS and the browser. The native projects are generated from this
// file with `expo prebuild` (android/ and ios/ are gitignored — CI regenerates them on every build, see
// .github/workflows/app-android.yml and app-ios.yml). The web build is the SAME app exported with
// `expo export --platform web`; scripts/build_webapp.py places it at public/app/web/ on the MONTE WO site.
//
// Environment overrides (all optional, used by the GitHub Actions builds; defaults keep local commands
// — `expo start`, `npm run web`, `npm run export:web` — exactly as before):
//   MONTEWO_WEB_BASE_URL          "/app/web" when the web export is hosted under the site (build_webapp.py)
//   MONTEWO_APP_VERSION           marketing version shown in the stores (semver, default 1.0.0)
//   MONTEWO_ANDROID_VERSION_CODE  Google Play versionCode (positive integer, must only ever increase)
//   MONTEWO_IOS_BUILD_NUMBER      App Store build number (positive integer, must only ever increase)
//   MONTE_WO_SUPABASE_*           optional public URL/publishable key; sign-up requires an explicit true opt-in
const webBaseUrl = (process.env.MONTEWO_WEB_BASE_URL || "").trim().replace(/\/+$/, "");

function positiveInteger(raw: string | undefined, fallback: number): number {
  const value = (raw || "").trim();
  if (!value) return fallback;
  if (!/^\d{1,9}$/.test(value) || Number(value) < 1) {
    throw new Error(`Expected a positive integer, got "${value}"`);
  }
  return Number(value);
}

function semver(raw: string | undefined, fallback: string): string {
  const value = (raw || "").trim();
  if (!value) return fallback;
  if (!/^\d+\.\d+\.\d+$/.test(value)) {
    throw new Error(`Expected a MAJOR.MINOR.PATCH version, got "${value}"`);
  }
  return value;
}

const version = semver(process.env.MONTEWO_APP_VERSION, "1.0.0");
const androidVersionCode = positiveInteger(process.env.MONTEWO_ANDROID_VERSION_CODE, 1);
const iosBuildNumber = String(positiveInteger(process.env.MONTEWO_IOS_BUILD_NUMBER, 1));
// Supabase URL + publishable key are public client configuration. Never pass a secret/service-role key here.
// Public Supabase config (URL + publishable key are client-side by design — never a secret key).
// Env vars override the committed defaults so builds stay reproducible without extra setup.
const supabaseUrl = (process.env.MONTE_WO_SUPABASE_URL || "https://oldohuuwqxcsgjotrfat.supabase.co").trim();
const supabasePublishableKey = (process.env.MONTE_WO_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_heka8CXXaLUXFzNmw7vD_g_kizBtpjQ").trim();
const supabaseSignUpEnabled = process.env.MONTE_WO_SUPABASE_SIGNUP_ENABLED !== "false";
if (supabaseUrl && !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(supabaseUrl)) throw new Error("MONTE_WO_SUPABASE_URL must be a bare https://<project>.supabase.co URL");
if (supabasePublishableKey && (!/^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(supabasePublishableKey) || /service_role|sb_secret_/i.test(supabasePublishableKey))) throw new Error("MONTE_WO_SUPABASE_PUBLISHABLE_KEY must be a Supabase publishable key; never provide a secret or service-role key");

// Approved MONTE WO emblem artwork, with the app's shared Black Steel launch background.
// The adaptive-icon foreground is re-padded for Android's safe zone by scripts/make-native-icons.cjs.
const BRAND_BACKGROUND = "#0A0A0C";

export default {
  expo: {
    name: "MONTE WO",
    slug: "monte-wo",
    version,
    // Deep-link scheme used by the sign-in redirect (src/api.ts: montewo://auth) — must match the server's
    // MOBILE_REDIRECT_URIS allow-list (server/mobile/security.js).
    scheme: "montewo",
    orientation: "default",
    icon: "./assets/brand-icon.png",
    userInterfaceStyle: "dark",
    // Keep launch and route surfaces on the shared Black Steel background to avoid a flash on rotation.
    backgroundColor: "#0A0A0C",
    plugins: [
      "expo-notifications",
      [
        "expo-splash-screen",
        {
          image: "./assets/brand-icon.png",
          imageWidth: 200,
          resizeMode: "contain",
          backgroundColor: BRAND_BACKGROUND
        }
      ],
      [
        "expo-image-picker",
        {
          photosPermission: "MONTE WO uses your photos so you can set a profile picture.",
          microphonePermission: false
        }
      ]
    ],
    android: {
      package: "com.vitaflex.montewovitaflex",
      versionCode: androidVersionCode,
      adaptiveIcon: {
        foregroundImage: "./assets/native/adaptive-icon-foreground.png",
        backgroundColor: BRAND_BACKGROUND
      },
      // Notifications request permission only when the user enables a reminder. Evidence files use the system document picker
      // (Storage Access Framework), so the storage permissions Expo adds by default are not required —
      // keeping the manifest minimal keeps the Play Console data-safety / permissions declaration honest.
      blockedPermissions: [
        "android.permission.READ_EXTERNAL_STORAGE",
        "android.permission.WRITE_EXTERNAL_STORAGE",
        "android.permission.SYSTEM_ALERT_WINDOW",
        "android.permission.RECORD_AUDIO",
        "android.permission.VIBRATE"
      ]
    },
    ios: {
      // Not registered with Apple yet — it can still be changed until the first App Store Connect record
      // is created (docs/release/IOS_RELEASE.md). Mirrors the Android application id of the same app.
      bundleIdentifier: "com.vitaflex.montewovitaflex",
      buildNumber: iosBuildNumber,
      supportsTablet: true,
      infoPlist: {
        // HTTPS-only networking (exempt encryption). The owner confirms this on the App Store Connect
        // "Export Compliance" question; the key just avoids the prompt on every upload.
        ITSAppUsesNonExemptEncryption: false
      }
    },
    web: {
      name: "MONTE WO",
      shortName: "MONTE WO",
      lang: "en",
      bundler: "metro",
      output: "single"
    },
    experiments: {
      typedRoutes: true,
      ...(webBaseUrl ? { baseUrl: webBaseUrl } : {})
    },
    extra: {
      eas: {
        projectId: "9df7e721-09d7-47a7-b74e-adae504dee37"
      },
      supabase: { url: supabaseUrl, publishableKey: supabasePublishableKey, signUpEnabled: supabaseSignUpEnabled }
    }
  }
};
