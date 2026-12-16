# ScratchBlock Importer

A Chrome Manifest V3 extension for inserting Scratchblocks-style text as real blocks in Scratch and TurboWarp.

## Install

1. Download or clone this repository.
2. Open `chrome://extensions`.
3. Enable **Developer mode**.
4. Choose **Load unpacked**.
5. Select the `ScratchBlockImporter` folder.
6. Open a Scratch or TurboWarp project and reload the editor tab.
7. Select the sprite that should receive the blocks.
8. Open the extension, paste code, and choose **Insert Blocks**.

## Current support

- Green-flag and sprite-click hats
- Hide and show
- Forever and repeat loops
- If and if/else container parsing
- Set/change variable (creates a missing sprite variable where the VM supports it)
- Broadcast
- Create clone of myself / delete this clone
- Go to x/y
- Switch costume
- Wait and wait-until
- Mouse-down and touching-mouse-pointer conditions

Use `end` to close a control block. This is an initial implementation, not a complete Scratch language compiler. Unsupported lines are reported rather than silently claimed as inserted.

## Notes and limitations

- The editor must be open and a sprite selected.
- The bridge uses the editor's in-page Scratch VM. Scratch/TurboWarp may change internal VM APIs, so compatibility can vary by editor version.
- This first version focuses on common command blocks and simple conditions. Nested reporter expressions, custom procedures, lists, sounds, and every Scratch block are not yet implemented.
- Only use code you trust. The extension inserts blocks into the currently open project; it does not execute pasted JavaScript.

## Development

The extension has no build step and no external runtime dependencies.
