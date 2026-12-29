# Music Maker

Build your own songs, one block at a time. Works on Fire tablets, Android phones and tablets, iPhones, iPads and computers.

**Address once published:** https://goalmouthscramble.github.io/Music%20Maker/

No accounts, no adverts, no tracking. Songs are kept on the device they were made on, and so are recordings of your voice. A voice only leaves the device if you make a sound file of a song and send it to someone.

## Putting it on a device

Do this before making lots of songs: on iPhone and iPad the home screen version keeps its own separate set of songs.

- **iPhone or iPad:** open the address in Safari, tap Share, then Add to Home Screen.
- **Android:** open the address in Chrome, open the menu, then Install app or Add to Home screen.
- **Fire tablet:** open the address in Silk, open the menu and choose Add to Home Screen if it's offered. If it isn't, bookmark the page. It works the same either way. On a child's profile, the address may need allowing first in the Amazon Parent Dashboard's web browser settings.

After the first visit it works without internet, singing included.

## How a song gets made

1. **Beat.** Tap dots around the wheel. The rhythm draws a shape.
2. **Chords.** Pick a feeling. It sets the key, the scale, the chords on offer and the colours.
3. **Bass, tune, voice, air.** Each is a block. Add up to eight.
4. **Verse and chorus.** The chorus starts as a copy of the verse. Change it and the verse stays as it was.
5. **Song.** Stack the parts into towers and choose who plays in each.
6. **Save** and give it a name. Share it as a link that others can remix, or as a sound file.

The line at the top always suggests a next step. The Idea button fills in a starting point to change. Undo works everywhere.

## Voices

- **My voice.** Press Sing. Four clicks count you in, then you sing or rap over four bars while the music plays. Verse and chorus are recorded separately, and each can have words that follow along when the song plays. Then try Plain, Tuned, Trio, Robot, Giant or Mouse. The recording follows if you change the song's speed or home note.
- **Sing a word.** Record one word or silly noise, then draw a tune with it.
- **High singer, low singer, crowd, robot.** No microphone needed. Draw a tune and pick what they sing.
- **Beatbox** is in the beat sounds.

The first time, the device asks to use the microphone. On a child's tablet a grown-up may need to allow it. The microphone is only open while you're recording.

Headphones give the cleanest recording. Without them, choose Speaker, and the app turns the music down and asks the device to filter it out. If your singing sounds early or late, open More and move the Timing slider: the app remembers it.

A shared link carries the words and notes but not your voice, so whoever opens it can sing it themselves. Recordings no song uses are cleared the next time the app opens, once they're more than a day old.

## What's in the folder

There is nothing to build: these files are the app.

| File | What it does |
| --- | --- |
| `js/theory.js` | Scales, chords, feelings and note names |
| `js/synth.js` | Makes every instrument sound from scratch |
| `js/voice.js` | The built-in singers, and everything done to a recorded voice |
| `js/mic.js`, `js/mic-worklet.js` | Listening to the microphone |
| `js/clips.js` | Keeping recordings on the device |
| `js/render.js`, `js/synth-worker.js` | Make sounds in the background so the screen stays smooth |
| `js/engine.js` | Timing, mixing and saving sound files |
| `js/song.js` | What a song is, saving, and share links |
| `js/guide.js` | The suggestions and the 24 discoveries |
| `js/ideas.js` | The Idea button |
| `js/art.js` | Tiles, covers and icons |
| `js/app.js`, `js/ui.js` | The screens |
| `sw.js` | Makes it work offline |

If you add a new file, add it to the list in `sw.js` as well.

The typeface is Gabarito, used under the SIL Open Font License (`fonts/OFL.txt`).
