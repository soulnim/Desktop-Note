# Debugging Guide - Buttons Not Working

If buttons are not working, here's how to debug:

## Step 1: Check if Tauri is Loading

Open the app and press **F12** (or **Ctrl+Shift+I** on Windows/Linux, **Cmd+Option+I** on Mac) to open DevTools.

In the **Console** tab, you should see:
```
DOM loaded
Tauri available: true
Tauri API keys: tauri, event, path, ...
Initializing app...
```

If you see `Tauri available: false`, the Tauri API is not loading.

## Step 2: Check for JavaScript Errors

Look in the Console for any red error messages. Common ones:

### "Cannot read property 'tauri' of undefined"
**Problem**: Tauri API not loaded
**Solution**: 
- Make sure you're running `npm run dev` (not opening index.html directly)
- Try stopping and restarting the dev server
- Run `cargo clean` in src-tauri folder and try again

### "Uncaught ReferenceError: selectFolder is not defined"
**Problem**: Functions not in global scope
**Solution**: Already fixed in the latest version, re-download the zip

## Step 3: Test with Simple HTML

1. Navigate to `http://localhost:1420/test.html` in your browser (while dev server is running)
2. Click "Test Tauri API" button
3. Should show "✓ Tauri API is loaded!"

## Step 4: Verify File Structure

Make sure all files exist:
```
notes-app/
├── src/
│   ├── index.html  ✓
│   ├── app.js      ✓
│   ├── styles.css  ✓
│   └── test.html   ✓
└── src-tauri/
    ├── Cargo.toml
    ├── tauri.conf.json
    └── icons/
        ├── icon.ico  ✓
        └── ...
```

## Step 5: Clean Rebuild

If nothing works, try a complete clean rebuild:

```bash
# Stop dev server (Ctrl+C)
cd notes-app

# Clean everything
rm -rf node_modules
cd src-tauri
cargo clean
cd ..

# Reinstall
npm install

# Try again
npm run dev
```

## Step 6: Check DevTools Network Tab

1. Open DevTools (F12)
2. Go to Network tab
3. Reload the page
4. Check if `app.js`, `styles.css`, and `index.html` are loading (Status 200)

If files show 404, there's a path configuration issue.

## Common Solutions

### Solution 1: Update tauri.conf.json
Make sure `devPath` and `distDir` are set correctly:
```json
"build": {
  "devPath": "../src",
  "distDir": "../src"
}
```

### Solution 2: Check CSP
If you modified Content Security Policy, make sure scripts are allowed:
```json
"security": {
  "csp": "default-src 'self'; script-src 'self' 'unsafe-inline'; ..."
}
```

### Solution 3: Restart Everything
```bash
# Kill all node/cargo processes
# Then run fresh
npm run dev
```

## Still Not Working?

Create a minimal test:

**Create `src/minimal.html`:**
```html
<!DOCTYPE html>
<html>
<body>
    <button onclick="alert('Click works!')">Test Click</button>
    <button onclick="testTauri()">Test Tauri</button>
    <script>
        function testTauri() {
            alert(window.__TAURI__ ? 'Tauri works!' : 'Tauri NOT loaded');
        }
    </script>
</body>
</html>
```

Change `tauri.conf.json` temporarily:
```json
"windows": [{
  ...
  "url": "minimal.html"  // Add this line
}]
```

Run `npm run dev` and test both buttons.

## Get More Details

Post these details for help:
1. Output from DevTools Console
2. OS and version (Windows 10/11, macOS, Linux)
3. Node.js version: `node --version`
4. Rust version: `rustc --version`
5. Any error messages from terminal when running `npm run dev`
