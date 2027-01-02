# The Android app

Music Maker as an app you install, made for Fire tablets. It also works on ordinary Android phones and tablets from Android 5.1 on, as long as their system software is fairly recent.

It's the same page as the website, carried inside the app, with a small wrapper around it. There is no second version of Music Maker to look after.

- **Songs and recordings** are kept inside the app. They're separate from the browser's, and are never backed up or sent anywhere.
- **Offline** from the very first start.
- **It keeps itself up to date.** Up to four times a day, when it's opened with internet, it asks GitHub whether `main` has changed. If it has, it fetches the new page and uses it from the next start. So merging a change is enough: nobody has to install anything again. If a new page won't start on the device, the app goes back to the one it came with.
- **What the wrapper does:** serves the files (`WebFiles.java`), lets the page use the microphone, keeps the screen on while music plays, sends and saves sound files (`Sharing.java`), and matches the strip behind the clock to the page. `js/native.js` is the page's side of that.

## Changing the wrapper

Only changes in this folder need a new download. A newer page can run in an older app, so keep everything in `Bridge.java` working.

1. Add one to `versionCode` in `app/build.gradle`, and change `versionName`.
2. Push. The **Android app** workflow builds it and uses it on pretend devices running Android 14, 11 and 9 (`test/drive.mjs`). The unsigned app is in that run's `apks` download, and photos of each screen are beside it.
3. Once it passes, run `android/sign.sh app-release-unsigned.apk <signing key folder>` and commit the new `MusicMaker.apk`. When that's merged, the website's **Get the app** button gives out the new one.

Never change the app's id (`family.musicmaker.app`), the signing key, or the address in `MainActivity.java`. Each of them would cut people off from their songs.

The signing key isn't here because this repository is public. It's in the project's files, under `fire-app/signing-key`.
