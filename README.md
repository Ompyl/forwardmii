# ForwardMii

**[Open ForwardMii](https://ompyl.github.io/forwardmii/)**

Make and edit Wii channels in your browser.

![The start page: empty places of the Wii Menu on the left, "Create a new channel" and "Edit an existing channel" on the right](docs/start.png)

ForwardMii turns a Wii game or a homebrew app into a channel (a forwarder WAD) for the Wii Menu, and changes channels you already have.
It does what [WiiGSC](https://github.com/modmii/WiiGSC) does, as a web page: nothing to install and nothing is uploaded, every file is
read in the browser. The page is in English, or in German when the language in the settings is German.

**Beta:** the channels were tested in Dolphin with the real Wii Menu, not on a console yet. Make a BootMii backup of the NAND before you
install anything.

## Create a new channel
1. **Game**: a game file (ISO, WBFS, also split, or CISO), a game ID, Retro Rewind, or any other app.
2. **Loader**: WiiFlow, USB Loader GX, Configurable USB Loader or uLoader. The page says where it has to be on the SD card or USB drive.
   For USB Loader GX and Configurable USB Loader you also choose whether the games are on a USB drive or the SD card, see below.
3. **Look**: name, icon, banner and music are taken from the game, and each of them can be changed.
4. **Preview**: icon and banner, animated and with music, and the result of the checks.
5. **Save**: the WAD, with a short guide to installing it.

Open channels are listed on the left in the shape they have in the Wii Menu, the current one has a blue frame. The path above the text shows
where you are, and every part of it can be clicked. The back and forward buttons of the browser and the mouse walk
through the pages of the panel, Escape goes one level up.

Nothing is saved or changed without a click, and every step can be opened again. Several games can be turned into channels at once; they are
saved as one ZIP.

## Edit an existing channel
A WAD is shown as its six parts: name, icon, banner, music, start program and channel ID. Each one can be replaced, copied or saved on its own.

- The **clipboard** carries parts from one channel to others, for example the music, the whole look, or only the start program. It can paste into many channels at once.
- **Single pictures** take any image file, the **music** any sound file the browser can play.
- A channel plays up to 38 seconds. **Three markers** in the wave choose which part of the music that is and where it jumps back to, by dragging, as a number, or in steps
  down to 14 samples (the block size of the format, less than half a millisecond). The page shows and plays the jump, and can look for a smooth place nearby.
  Volume, fade in and fade out can be set. The whole piece is kept while the page is open, so every choice can be changed again.
- **Undo and redo** (Ctrl+Z, Ctrl+Y) go through all changes of a channel.
- Before a file is saved, it is **opened again and compared** with what was wanted. If anything differs, it is not saved.
- Channels with their own program, such as **WiiWare**, keep it byte for byte; only what you change is replaced.
- Your file stays as it is, changes go into a new one.

A WAD or banner file dropped into the window joins the open channels at once. For games, music, pictures and files that cannot be edited, the page says
what it recognised and asks what to do with it. Hold a channel in the list to drag it to another place (or press Alt and an arrow key).
The picture next to the text shows the banner and, below it, the icon. Click the small one to swap them.

### Elements and movement
“Icon” and “Banner” lead to an editor for everything inside them. Elements are listed on the left (the top one lies in front), the picture is in the middle,
what can be set is on the right, and the time line is below.

- Click an element in the picture or in the list. Drag it, pull its corners, turn it, or type the numbers. Hide, copy, delete, mirror it, or change the order.
- Add **pictures**, **texts** (also with your own font file; they can still be typed later while the page is open) and **colour areas**, or replace a picture and keep its place, size and movement.
- **Movement** shows cards in plain words, such as “Flies in from the right” or “Floats”, each with a few sliders. One group runs once when the banner appears, the other
  repeats all the time. Movements that came with the channel stay as they are, can be made stronger or faster, and can be changed point by point.
- The whole icon or banner can be taken from another open channel or a file, and its length can be changed.
- Undo and redo work step by step. Ctrl+C and Ctrl+V carry elements from the banner to the icon or to another channel, and pictures and text from and to other programs.
- Nearly everything has a key; <kbd>?</kbd> shows the list.
- For an icon the page shows how much room is left in the Wii Menu.
- “Done” puts everything into the channel as one step, which “Undo” takes back.

## Games on the SD card
Started by a channel, USB Loader GX always looks for games on the USB drive; its SD card mode has to be passed as an argument.
"The games are on: SD card" adds `--sdmode=1` for USB Loader GX and `device=sdhc` for Configurable USB Loader. This follows from the source code of
the loaders and has not been tried on a console yet. WiiFlow uses the drive chosen in its own settings.

## Custom games and other apps
Custom games work by their own six-character ID; `x` as the fourth letter stands for any region.
"Another app" starts any `.dol` or `.elf` from the SD card or a USB drive, with arguments if needed.

Retro Rewind has two ways:

- **Official launcher**: the channel starts `sd:/apps/RetroRewind/boot.dol`. It needs the SD card with the Retro Rewind download and the Mario Kart Wii disc.
- **Patched game** made with the team's ISO patcher: started through a loader by its ID (`RMCPTO`, `RMCETO` or `RMCJTO`).

Both are built from what the Retro Rewind sources say, and have not been started on a console yet.

## Checks
Every channel is checked for damaged contents, wrong signatures, unusual IDs and banners that can brick a Wii.
A channel with a brick risk cannot be saved.

The Wii Menu has two limits for an icon, and crashes on every start if one is exceeded: 32,620 bytes of memory for its elements and movements, and 102,400 bytes for the
whole unpacked icon. The second one was measured in the 4.3U menu in Dolphin (102,400 works, 103,008 does not).

## On your own computer
`pythonw forwardmii.pyw [file or folder ...]` opens the page in its own window and hands over the given files.
The small server only listens on 127.0.0.1.

Optional: `node tools/setup.mjs [System Menu WAD]` takes the real menu layouts, system fonts and menu music out of your own System Menu
WAD and writes `local/wii.js`. The local version then shows banners in the original frame and plays the original menu music. **Never publish `local/`** (it is ignored by
Git). `?menu=drawn` shows the drawn frame anyway.
`python tools/font.py` then also makes the menu's font for the page out of it.

## Files
Plain JavaScript, no build step.

| File | Purpose |
|---|---|
| `js/app.js` | window, moving icons and banner, settings, sound, dropped files |
| `js/ui.js` | the list of channels and the panel: start page, the five steps, editing |
| `js/music.js`, `js/loop.js` | the music that is being changed; the wave with its markers |
| `js/editor/main.js` | connects the icon and banner editor to the rest of the page |
| `js/editor/editor.js`, `js/editor/focus.js`, `js/editor/keys.js` | the editor itself: list, picture, time line, settings; keyboard shortcuts |
| `js/editor/doc.js` | an icon or banner that is being changed |
| `js/editor/motion.js`, `js/editor/moves.js` | turn key frames into movement cards and back; the ready-made movements |
| `js/editor/texts.js`, `js/editor/kit.js` | texts as pictures; buttons, sliders and dialogs of the editor |
| `js/layout.js` | reads and writes BRLYT and BRLAN |
| `js/clip.js` | pictures on the computer's clipboard, menu of the right mouse button |
| `js/order.js` | moving channels in the list |
| `js/parts.js` | changes to channels, and the clipboard |
| `js/launch.js` | loaders: their paths, and what a channel starts |
| `js/check.js` | all warnings; `iconHeap` is the banner brick check from wii-banner-brick |
| `js/build.js` | writes LZ77, U8, TPL, BNS, banners, WADs and ZIP |
| `js/wad.js`, `js/disc.js` | open a WAD or opening.bnr; read ID and banner from a game image |
| `js/format.js`, `js/crypto.js` | file formats; AES, MD5, signatures, common keys |
| `js/render.js` | WebGL2 renderer with TEV emulation |
| `js/menu.js`, `js/drawn.js` | the banner screen, and the same screen without any original files |
| `js/seq.js`, `js/config.js` | menu music |
| `js/text.js`, `js/de.js` | texts: English in the code, German in the table |
| `loaders/` | start programs and empty WADs for new channels, see Credits |
| `forwarder/` | source of `loaders/app.dol`, which starts other apps (devkitPPC, libogc) |
| `tools/stamp.mjs` | run before every commit, so that browsers do not keep old files |
| `tools/font.py` | makes `local/wii.ttf` from the system font in `local/`, for your own computer only (needs fonttools, scikit-image) |
| `tools/icon.py` | draws `icon.ico` (needs Pillow) |

## Tests
- `node test/text.mjs`: every English text has a German one
- `node test/build.mjs <folders with WADs>`: takes WADs apart, puts them together again and compares
- `node test/layout.mjs <folders with WADs>`: writes the layouts and movements of real banners again, changes every element, and checks the room for icons
- `node test/motion.mjs <folders with WADs>`: turns the movements of real channels into cards and back (`PART=0/4` takes a quarter of the files)
- `node test/music.mjs`: markers, volume and fades of the music
- `node test/games.mjs <folder with games> [WAD made for WiiFlow]`: builds and checks a channel per game and loader
- `node test/cases.mjs <good channel.wad> <samples folder>`: damages a WAD in many ways and expects the right warning
- `node test/check.mjs <files or folders>`: prints all warnings
- `test/flow.js`: clicks through the whole page. Start the server with the files it names, then run
  `await (await import('/test/flow.js')).default()` in the browser console.
- `test/lab.html` on the running server: contact sheets, `sheet('banner', [120])`

## Limits
- Only the file is checked, not the console: installed IOS, cIOS, free blocks and Priiloader settings are unknown.
- The start program is only checked for a sane header, it is never run.
- Compressed images (RVZ, WIA, GCZ) and GameCube games cannot become channels.
- Nothing is kept when the page is closed. It warns you if something is not saved yet.
- Without the system fonts, banners that use them show their text in a similar font.

## Earlier version
Until January 2027 this repository held another version that could only change existing channels. It is kept in the branch
[`archive/editor-only`](https://github.com/Ompyl/forwardmii/tree/archive/editor-only).

## Credits
`loaders/wiiflow.dol`, `usbloadergx.dol`, `cfg.dol`, `uloader.dol` and the two `base*.bin` come from [WiiGSC](https://github.com/modmii/WiiGSC)
(GPL 2, see `loaders/GPL-2.0.txt`, source code there). `loaders/app.dol` is built from `forwarder/`.
The pictures in `loaders/icons/` are the loaders' own Homebrew Channel icons, from the repositories of [USB Loader GX](https://github.com/wiidev/usbloadergx),
[WiiFlow Lite](https://github.com/Fledge68/WiiFlow_Lite), [Configurable USB Loader](https://github.com/brink182/cfg-loader) and [uLoader](https://github.com/spacemanspiff/uLoader).

The hand pointer matches drmr's [Wii Homebrew Cursors](https://www.wiibrew.org/wiki/Wii_Homebrew_Cursors) (public domain).
Not affiliated with Nintendo. Wii is a trademark of Nintendo.
