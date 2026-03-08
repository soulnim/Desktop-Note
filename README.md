# Notes App

A beautiful, fully offline desktop note-taking application built with Tauri. Lightweight, fast, and private - all your notes are stored locally on your device.

## Features

- 📁 **Folder Organization** - Organize notes into folders by subject or topic
- ✏️ **Rich Note Editing** - Create and edit notes with custom styling
- 🎨 **Customizable Appearance** - Choose from 8 background colors for each note
- 👁️ **Flexible Views** - Switch between grid and list view modes per folder
- 💾 **Fully Offline** - All data is stored locally, no internet required
- ⚡ **Lightweight** - Built with Tauri for minimal resource usage
- 🎯 **Simple & Clean** - Editorial-inspired design with warm aesthetics

## Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** (v16 or higher) - [Download here](https://nodejs.org/)
- **Rust** (latest stable) - [Download here](https://www.rust-lang.org/tools/install)
- **System Dependencies** (varies by OS):
  
  **Linux (Debian/Ubuntu)**:
  ```bash
  sudo apt update
  sudo apt install libwebkit2gtk-4.0-dev \
    build-essential \
    curl \
    wget \
    file \
    libssl-dev \
    libgtk-3-dev \
    libayatana-appindicator3-dev \
    librsvg2-dev
  ```
  
  **macOS**:
  ```bash
  xcode-select --install
  ```
  
  **Windows**:
  - Install [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/)
  - Install [WebView2](https://developer.microsoft.com/en-us/microsoft-edge/webview2/)

## Installation

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Run in Development Mode**:
   ```bash
   npm run dev
   ```

3. **Build for Production**:
   ```bash
   npm run build
   ```
   
   The compiled application will be in `src-tauri/target/release/`

## Usage

### Creating Folders

1. Click the **+** button in the sidebar header
2. Enter a folder name
3. Click **Save**

### Creating Notes

1. Select a folder from the sidebar
2. Click the **New Note** button in the header
3. Enter a title and content
4. Choose a background color (optional)
5. Click **Save**

### Editing Notes

- **Edit Note**: Click on any note card to edit it
- **Delete Note**: Hover over a note and click the trash icon

### Editing Folders

- **Edit Folder**: Hover over a folder and click the edit icon
- **Delete Folder**: Hover over a folder and click the trash icon (this will also delete all notes in the folder)

### View Modes

Each folder can have its own view mode:
- **Grid View**: Notes displayed in a card grid (default)
- **List View**: Notes displayed in a compact list

Switch views using the toggle buttons in the header.

## Data Storage

All notes are stored locally in a JSON file at:
- **Linux**: `~/.local/share/notes-app/notes_data.json`
- **macOS**: `~/Library/Application Support/notes-app/notes_data.json`
- **Windows**: `C:\Users\<username>\AppData\Roaming\notes-app\notes_data.json`

## Architecture

- **Frontend**: Vanilla HTML, CSS, and JavaScript with a warm editorial design
- **Backend**: Rust with Tauri framework
- **Storage**: Local JSON file (no database required)
- **Fonts**: Crimson Pro (display) and DM Sans (body)

## Customization

### Color Palette

The app includes 8 predefined background colors for notes:
- White (#ffffff)
- Warm Cream (#fff4e6)
- Soft Pink (#ffe8e8)
- Light Blue (#e8f4ff)
- Lavender (#f0e8ff)
- Mint Green (#e8ffe8)
- Peach (#fff0e8)
- Rose (#ffe8f4)

You can modify these in `src/index.html` by editing the color picker section.

### Theme Colors

Edit the CSS variables in `src/styles.css` to customize the app's color scheme:

```css
:root {
    --color-bg: #faf8f5;
    --color-surface: #ffffff;
    --color-accent: #c47752;
    /* ... more variables */
}
```

## Building for Different Platforms

### Windows
```bash
npm run build
```
Output: `src-tauri/target/release/notes-app.exe` and installer in `src-tauri/target/release/bundle/`

### macOS
```bash
npm run build
```
Output: `src-tauri/target/release/bundle/dmg/Notes App.dmg`

### Linux
```bash
npm run build
```
Output: `src-tauri/target/release/bundle/deb/notes-app_1.0.0_amd64.deb` (and other formats)

## Troubleshooting

### App won't start
- Ensure all prerequisites are installed
- Check that WebView2 is installed (Windows)
- Verify Rust and Node.js versions

### Data not persisting
- Check file permissions for the app data directory
- Ensure the app has write access to the storage location

### Build errors
- Run `cargo clean` in the `src-tauri` directory
- Delete `node_modules` and run `npm install` again
- Update Rust: `rustup update`

## License

This is a simple notes app for personal use. Feel free to modify and customize it to your needs.

## Why Tauri?

Tauri was chosen over Electron because it:
- Uses 10-20x less memory
- Produces smaller executables (~3MB vs ~100MB)
- Uses system webview instead of bundling Chromium
- Provides better security by default
- Has a smaller attack surface

Your notes app is lightweight and respects your system resources!
