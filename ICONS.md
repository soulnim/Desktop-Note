# Icons Setup

For a complete Tauri application, you need to provide icons for different platforms. The configuration in `tauri.conf.json` references these icon files:

## Required Icons

Create an `icons` folder in `src-tauri/` with the following files:

- `32x32.png` - 32x32 pixels (Windows)
- `128x128.png` - 128x128 pixels (Linux)
- `128x128@2x.png` - 256x256 pixels (macOS Retina)
- `icon.icns` - macOS icon file
- `icon.ico` - Windows icon file

## Quick Setup

### Option 1: Use Tauri Icon Generator (Recommended)

```bash
npm install --save-dev @tauri-apps/tauricon
```

Then place a 1024x1024 PNG image at `app-icon.png` and run:

```bash
npx @tauri-apps/tauricon ./app-icon.png
```

This will automatically generate all required icon sizes.

### Option 2: Manual Creation

1. Create a simple icon design (1024x1024)
2. Use an online tool like https://redketchup.io/icon-converter
3. Generate all required formats
4. Place them in `src-tauri/icons/`

### Option 3: Use Default Icons (Development Only)

For development, you can temporarily use placeholder icons:

```bash
mkdir -p src-tauri/icons
# Create simple colored squares as placeholders
```

## Notes

- Icons are referenced in `src-tauri/tauri.conf.json`
- Without icons, the build will fail
- You can use any design - consider something that represents note-taking (📝, 📄, 📓)

## Recommended Icon Design

For a notes app, consider:
- Simple notebook/notepad icon
- Pencil and paper
- Folded paper/document
- Minimalist "N" lettermark

Use warm colors to match the app's aesthetic (#c47752 - the accent color).
