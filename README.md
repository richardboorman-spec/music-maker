# Music Maker

Build your own songs, one block at a time. Works on Fire tablets, Android phones and tablets, iPhones, iPads and computers.

**Address once published:** https://goalmouthscramble.github.io/Music%20Maker/

No accounts, no adverts, no tracking. Songs are kept on the device they were made on.

## Putting it on a device

Do this before making lots of songs: on iPhone and iPad the home screen version keeps its own separate set of songs.

- **iPhone or iPad:** open the address in Safari, tap Share, then Add to Home Screen.
- **Android:** open the address in Chrome, open the menu, then Install app or Add to Home screen.
- **Fire tablet:** open the address in Silk, open the menu and choose Add to Home Screen if it's offered. If it isn't, bookmark the page. It works the same either way. On a child's profile, the address may need allowing first in the Amazon Parent Dashboard's web browser settings.

After the first visit it works without internet.

## How a song gets made

1. **Beat.** Tap dots around the wheel. The rhythm draws a shape.
2. **Chords.** Pick a feeling. It sets the key, the scale, the chords on offer and the colours.
3. **Bass, tune, air.** Each is a block. Add up to eight.
4. **Verse and chorus.** The chorus starts as a copy of the verse. Change it and the verse stays as it was.
5. **Song.** Stack the parts into towers and choose who plays in each.
6. **Save** and give it a name. Share it as a link that others can remix, or as a sound file.

The line at the top always suggests a next step. The Idea button fills in a starting point to change. Undo works everywhere.

## What's in the folder

There is nothing to build: these files are the app.

| File | What it does |
| --- | --- |
| `js/theory.js` | Scales, chords, feelings and note names |
| `js/synth.js` | Makes every instrument sound from scratch |
| `js/engine.js` | Timing, mixing and saving recordings |
| `js/song.js` | What a song is, saving, and share links |
| `js/guide.js` | The suggestions and the 20 discoveries |
| `js/ideas.js` | The Idea button |
| `js/art.js` | Tiles, covers and icons |
| `js/app.js`, `js/ui.js` | The screens |
| `sw.js` | Makes it work offline |

If you add a new file, add it to the list in `sw.js` as well.

The typeface is Gabarito, used under the SIL Open Font License (`fonts/OFL.txt`).
