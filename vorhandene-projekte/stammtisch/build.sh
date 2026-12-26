#!/bin/bash
# Baut Stammtisch.apk. Braucht (Ubuntu/Debian): aapt apksigner zipalign dalvik-exchange libandroid-23-java + JDK
set -e
cd "$(dirname "$0")"
SDK=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
rm -rf out; mkdir -p out/gen out/cls out/stub
[ -f stammtisch.jks ] || keytool -genkeypair -keystore stammtisch.jks -storepass stammtisch -keypass stammtisch -alias app -keyalg RSA -keysize 2048 -validity 20000 -dname "CN=Stammtisch"
aapt package -f -m -J out/gen -M AndroidManifest.xml -S res -A assets -I "$SDK" -F out/a.apk
javac -nowarn -source 8 -target 8 -bootclasspath "$SDK" -d out/stub $(find stubs -name '*.java')
javac -nowarn -Xlint:-options -source 8 -target 8 -bootclasspath "$SDK" -cp out/stub -encoding UTF-8 -d out/cls $(find src out/gen -name '*.java')
${DX:-dalvik-exchange} --dex --min-sdk-version=26 --output=out/classes.dex out/cls
(cd out && aapt add a.apk classes.dex >/dev/null)
zipalign -f 4 out/a.apk out/b.apk
apksigner sign --ks stammtisch.jks --ks-pass pass:stammtisch --out Stammtisch.apk out/b.apk
apksigner verify --min-sdk-version 26 Stammtisch.apk && ls -l Stammtisch.apk
