# Quick Start Guide

## First Time Setup

1. **Install Rust** (if not already installed):
   ```bash
   curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
   ```

2. **Install Node.js** from https://nodejs.org (v16 or higher)

3. **Install System Dependencies**:
   
   **Ubuntu/Debian**:
   ```bash
   sudo apt update
   sudo apt install libwebkit2gtk-4.0-dev build-essential curl wget file libssl-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev
   ```
   
   **macOS**: Already included with Xcode Command Line Tools
   ```bash
   xcode-select --install
   ```
   
   **Windows**: Install Visual Studio C++ Build Tools and WebView2

4. **Install Project Dependencies**:
   ```bash
   cd notes-app
   npm install
   ```

5. **Run the App**:
   ```bash
   npm run dev
   ```

## Development Commands

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build production executable
- `npm run tauri` - Access Tauri CLI directly

## First Steps in the App

1. **Create a Folder**: Click the + button next to "Notes" in the sidebar
2. **Add a Note**: Select your folder, then click "New Note"
3. **Customize**: Choose a background color for your note
4. **Switch Views**: Use the grid/list toggle to change how notes are displayed

## Tips

- All data is stored locally - no internet required
- Notes auto-save when you click "Save"
- You can organize notes by subject using folders
- Each folder remembers its view mode preference
- Use keyboard shortcut `Esc` to close any modal

Enjoy your offline note-taking! 📝
