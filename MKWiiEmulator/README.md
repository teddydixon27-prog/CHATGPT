# MKWii Emulator (Windows build)

This project currently provides a desktop GUI for selecting and validating Wii disc image files. It is **not yet a functional Wii emulator** and cannot boot Mario Kart Wii.

## Build Windows EXE
A GitHub Actions workflow builds a single-file Windows executable:
1. Open the repository's **Actions** tab.
2. Select **Build MKWii Emulator Windows EXE**.
3. Click **Run workflow** (or wait for the push build).
4. Open the completed run and download artifact **MKWiiEmulator-Windows-EXE**.
5. Extract the ZIP and run `MKWiiEmulator.exe`.

Supported picker extensions: ISO, WBFS, GCM, IMG. Validation is basic; WBFS embedded game validation is not implemented.

