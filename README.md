# ForwardMii

**[Open ForwardMii](https://ompyl.github.io/forwardmii/)**

![The banner editor with the example banner: elements on the left, the picture with handles in the middle, movements on the right, the time line below](docs/editor.jpg)

Change Wii channels in your browser. Open a WAD, change what you like, save a new WAD.

- **Name**, one for all languages or one for each
- **Icon and banner**: move, resize, turn, mirror, recolour, hide, copy or delete every element, replace pictures, add
  pictures, texts and colour areas
- **Movements**: ready-made ones such as "from the left", "drop and bounce", "float" or "sway", each with a few sliders. Movements
  that came with the channel stay and can be changed point by point
- **Music**: any sound file the browser can play, or the music of another channel, with loop markers, fades and volume
- **Start**: the game ID, app path or arguments of common forwarders
- **Channel ID and region**
- The whole look can be taken from another channel

Almost everything works from the keyboard, press <kbd>?</kbd> for the list. The page is in English and German.

Everything happens in the browser, no file is uploaded. The repository contains no Nintendo files.

## Before you install a channel

An icon that is too large bricks a Wii ("banner brick"). The page shows how much room is left and refuses to save such a channel.
It also opens every WAD again after building it and compares the contents.

Changed channels were tested in the Wii Menu in the Dolphin emulator, **not on a real Wii yet**. Make a BootMii backup of the NAND first.

## What it does not do

- It does not make channels out of games, it changes channels that exist
- Colour changes, picture changes and distortions that came with a banner are kept, but cannot be edited

## Files

There is no build step and there are no dependencies.

| File | Purpose |
|---|---|
| `js/core/` | Wii file formats: WAD, U8, LZ77, TPL, BRLYT, BRLAN, BNS, encryption, checks, WebGL2 renderer |
| `js/channel.js` | an open channel: its changes, undo, building the new WAD |
| `js/doc.js` | an icon or banner that is being changed |
| `js/motion.js`, `js/moves.js` | turns key frames into movement cards and back; the ready-made movements |
| `js/editor.js` | the icon and banner editor |
| `js/music.js`, `js/pages.js` | the other pages |
| `js/keys.js` | all keyboard shortcuts |
| `js/de.js` | German texts |

`python tools/serve.py` serves the page on http://localhost:8790. Run `node tools/stamp.mjs` before every commit, so that browsers
load the changed files.

## Tests

| Command | What it checks |
|---|---|
| `node test/text.mjs` | every text has a German translation |
| `node test/layout.mjs <folders>`, `node test/build.mjs <folders>` | real channels taken apart and put together again |
| `node test/motion.mjs <folders>` | movements of real channels as cards and back |
| `node test/channel.mjs <files>` | many random changes, then building and reopening |
| `node test/cases.mjs <good.wad> <folder>` | damaged WADs get the right warning |
| `test/clicks.js` | presses buttons at random in the open page |

The channels for the tests are not included.
