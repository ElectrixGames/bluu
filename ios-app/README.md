# Bluu for iOS

A native iOS app for Bluu, built with [Capacitor](https://capacitorjs.com). The app is a full-screen
web view that opens the live site (https://bluuu-e2ls.onrender.com), so **every push to `main` shows
up in the app right away**. You only rebuild the app to change the icon, name, splash screen or
native settings.

- `capacitor.config.json`: app id (`com.electrixgames.bluu`), name, and the site the app loads.
- `www/index.html`: the page shown if the site can't be reached.
- `ios/App/App.xcodeproj`: the Xcode project (uses Swift Package Manager, no CocoaPods).
- `scripts/make-icons.js`: redraws the app icon, splash screen and the website's home-screen icons.

## Build it (needs a Mac with Xcode)

```bash
cd ios-app
npm install
npx cap sync ios
npx cap open ios
```

The Capacitor command line needs Node 24 or newer.

In Xcode: pick the **App** target, then **Signing & Capabilities**, choose your Apple team, then press
Run to put it on a simulator or a plugged-in iPhone.

## Put it on the App Store

1. Join the Apple Developer Program ($99 a year).
2. In Xcode: **Product, Archive**, then **Distribute App, App Store Connect**.
3. Fill in the listing at https://appstoreconnect.apple.com (screenshots, privacy policy, age rating).

Apple reviews apps that only wrap a website closely (guideline 4.2, "minimum functionality").
To make approval likelier, the app should feel native: no browser-style links out to other sites,
and ideally a native feature or two (push notifications, haptics, Game Center).
Bluu also has account sign-up, so Apple requires a way to **delete an account** from inside the app
(guideline 5.1.1(v)).

## Without the App Store

The website itself can be installed on an iPhone: open it in Safari, tap **Share**, then
**Add to Home Screen**. It opens full screen with the Bluu icon.
