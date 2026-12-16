# ScratchBlock Importer

A Chrome Manifest V3 extension prototype for Scratch and TurboWarp.

## Install

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Choose **Load unpacked**.
4. Select this `scratchblock-importer` folder (after downloading/cloning the repository).
5. Open or refresh a project at Scratch or TurboWarp.
6. Click the extension icon, paste supported Scratch-style code, and choose **Insert Blocks**.

## Current prototype status

This is an early proof of concept, not a complete Scratchblocks compiler. It recognises common event, looks, motion, variable assignment, broadcast, clone, repeat, forever, and basic if/equality blocks. Variables and broadcast messages referenced by imported scripts are declared automatically. Unsupported lines are reported.

Scratch and TurboWarp editor builds do not consistently expose their Blockly workspace as a page global. If the extension reports that the workspace is not exposed, the messaging connection is working but a version-specific editor integration adapter is still required. Refresh the editor tab after installing or reloading the extension.

## Files

- `manifest.json` — extension permissions and content-script matching.
- `popup.html` / `popup.js` — code input and insert action.
- `content.js` — message receiver, parser prototype, and Blockly XML insertion attempt.
