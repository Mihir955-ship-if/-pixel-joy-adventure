# Pixel Joy Adventure

> **মনে রাখবেন:** Claude সরাসরি `.apk` বাইনারি ফাইল দিতে পারে না। নিচের ধাপে লোকাল বা ক্লাউড বিল্ড থেকে APK নিতে হবে।

## ফাইল
| ফাইল | কাজ |
|---|---|
| `www/index.html` | UI, বাটন, অ্যাড কন্টেইনার |
| `www/game.js` | ফিজিক্স, ৮টি লেভেল, স্প্রাইট, সাউন্ড, সেভ |
| `www/adsConfig.js` | অ্যাড স্লট (Banner, Native, Social Bar চালু; Popunder বন্ধ) |
| `www/manifest.json`, `icon.svg` | ওয়েব অ্যাপ ম্যানিফেস্ট |
| `capacitor.config.json` | Android র‍্যাপার সেটিং |

প্রিভিউ: `www/index.html` ব্রাউজারে খুলুন। কিবোর্ড: ←/→ বা A/D, Space/↑ লাফ, P বিরতি, M মিউট।

## APK বিল্ড (Capacitor 9)
প্রয়োজন: Node.js 24+, Android Studio 2026.1.4+ (JDK সাথে থাকে)।
অন্য সংস্করণ হলে https://capacitorjs.com/docs/getting-started/environment-setup দেখুন।

প্রথমে `capacitor.config.json`-এ `appId` (`com.example.pixeljoy`) নিজের আইডিতে বদলান।

```bash
npm install
npx cap add android
npx cap sync android
cd android
./gradlew assembleDebug        # Windows: gradlew.bat assembleDebug
```
Debug APK: `android/app/build/outputs/apk/debug/app-debug.apk`

`www/` বদলালে আবার `npx cap sync android` চালান (ফাইল যায় `android/app/src/main/assets/public`-এ; সেখানে হাতে এডিট করবেন না)।

টার্মিনালে SDK না পেলে `ANDROID_HOME` সেট করুন, অথবা `npx cap open android` দিয়ে Android Studio থেকে বিল্ড করুন।

### Release APK
```bash
keytool -genkeypair -v -keystore pixeljoy.jks -alias pixeljoy -keyalg RSA -keysize 2048 -validity 10000
cd android && ./gradlew assembleRelease
# নিচের দুটি টুল থাকে $ANDROID_HOME/build-tools/<version>/ ফোল্ডারে
zipalign -p -f 4 app/build/outputs/apk/release/app-release-unsigned.apk aligned.apk
apksigner sign --ks ../pixeljoy.jks --out pixel-joy-release.apk aligned.apk
```
`.jks` ফাইল ও পাসওয়ার্ড নিরাপদে রাখুন; Git-এ দেবেন না। Play Store-এর জন্য AAB লাগে: `./gradlew bundleRelease` (সাইন করতে হবে)।

### ক্লাউড বিল্ড
প্রজেক্ট GitHub-এ তুলে Actions → `debug-apk` → Run workflow। APK পাবেন Artifacts-এ।

## AndroidManifest.xml
ফাইল: `android/app/src/main/AndroidManifest.xml`। `INTERNET` পারমিশন Capacitor নিজেই দেয়। নেটওয়ার্ক স্টেট ও ল্যান্ডস্কেপের জন্য যোগ করুন:

```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />

<application android:usesCleartextTraffic="false" ... >
    <activity android:screenOrientation="sensorLandscape" ... >
```
- গেম লোকাল ফাইল থেকে চলে, তাই `cleartext` দরকার নেই। অ্যাড URL-ও `https` রাখুন।
- অ্যাড একেবারে না রাখলে গেমের কোনো ফিচারে ইন্টারনেট লাগে না।
- বড় স্ক্রিনের (ট্যাবলেট) ডিভাইসে Android অরিয়েন্টেশন লক উপেক্ষা করতে পারে; গেম পোর্ট্রেটেও চলে।

আইকন: 1024×1024 PNG `assets/icon.png`-এ রেখে `npx @capacitor/assets generate --android`।

## বাচ্চাদের অ্যাপে অ্যাড (চালুর আগে পড়ুন)
- Google Play-তে শিশুদের টার্গেট করা অ্যাপে অ্যাড দেখাতে Families নীতি মানতে হয়, যার মধ্যে সার্টিফায়েড অ্যাড SDK-র শর্ত আছে। Adsterra-কে সেই তালিকায় পাইনি। তাই অ্যাপ রিজেক্ট হওয়ার ঝুঁকি বেশি।
  https://support.google.com/googleplay/android-developer/answer/9893335
- Popunder/Social Bar শিশুদের অ্যাপের বাইরে নিয়ে যেতে পারে বা অনুপযুক্ত কনটেন্ট দেখাতে পারে। বাচ্চাদের বিল্ডে বন্ধ রাখাই ভালো।
- Adsterra অ্যাপের WebView ট্রাফিক অনুমোদন করে কিনা তাদের শর্তে যাচাই করুন (আমি যাচাই করিনি)।

### বর্তমান অ্যাড সেটিং
- Banner (728×90, শুধু মূল মেনুতে), Native (লেভেল সিলেক্ট ও গেম ওভার), Social Bar: চালু।
- Popunder: বন্ধ।
- সব বন্ধ করতে `adsConfig.js`-এ মাস্টার `enabled: false`; শুধু APK-তে Social Bar বন্ধ করতে `allowInNativeApp: false`।
- ফোনের জন্য Adsterra-তে 320×50 ইউনিট বানিয়ে কোড, `width`, `height` বদলালে ব্যানার পড়ার মতো বড় দেখাবে।
- টেস্টের সময় নিজের অ্যাডে ক্লিক করবেন না।
