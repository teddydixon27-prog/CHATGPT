# N64 Lite

A small Windows game-library launcher for Nintendo 64 games.

## Included library entries

- Super Mario 64
- Mario Kart 64

N64 Lite remembers the ROM file selected for each entry. It does not include commercial ROMs.

## Emulator engine

N64 Lite uses [Gopher64](https://github.com/gopher64/gopher64), an open-source N64 emulator. The launcher downloads the official standalone Windows x64 executable from the Gopher64 project's latest GitHub release when you press **Install / Update Engine** (or when you first try to play).

Gopher64 provides the actual N64 emulation, keyboard/controller mapping, fullscreen, and save-state functionality. N64 Lite provides the library and per-game ROM selection.

## Build the Windows EXE

Every push affecting `N64Lite/` or its build workflow triggers GitHub Actions.

1. Open the repository's **Actions** tab.
2. Select **Build N64 Lite for Windows**.
3. Open the latest successful run.
4. Download the `N64Lite-Windows-x64` artifact.
5. Extract it and run `N64Lite.exe`.

You can also run the workflow manually from **Actions → Build N64 Lite for Windows → Run workflow**.

## Run from source

Python 3.10+ is recommended:

```powershell
python N64Lite/n64_lite.py
```

## Data storage

The launcher stores the selected ROM paths and downloaded engine under:

```
%APPDATA%\\N64Lite
```

The ROM files themselves are not copied or modified.

## Legal note

No game ROMs or Nintendo firmware are included. Select game images you are legally entitled to use. The Gopher64 emulator is a separate open-source project; see its repository for license and attribution details.
