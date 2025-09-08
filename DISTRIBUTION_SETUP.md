# AvTheory Flight Simulator - Distribution Setup

## 🎯 Standalone Windows Distribution (No SDK Required)

This guide shows how to create a standalone .exe installer that works on any Windows machine without requiring users to install the MSFS SDK.

## 📁 Required SimConnect Files

You need to copy these files from your MSFS SDK installation to the `resources` folder:

### Step 1: Locate MSFS SDK Files

Find your MSFS SDK installation (one of these locations):

**Steam Version:**
```
C:\Program Files (x86)\Steam\steamapps\common\MicrosoftFlightSimulator\SDK\Core Utilities Kit\SimConnect SDK\lib\
```

**Microsoft Store Version:**
```
C:\Program Files\WindowsApps\Microsoft.FlightSimulator_*\SDK\Core Utilities Kit\SimConnect SDK\lib\
```

**Game Pass Version:**
```
C:\XboxGames\Microsoft Flight Simulator\Content\SDK\Core Utilities Kit\SimConnect SDK\lib\
```

### Step 2: Copy Required Files

Copy these files to `resources/simconnect/`:

```
resources/
└── simconnect/
    ├── SimConnect.dll        (Required - Main library)
    ├── SimConnect.lib        (Required - Static library)
    └── SimConnect.h          (Optional - Header file)
```

**Commands to copy files:**

```bash
# Create the directory
mkdir resources\simconnect

# Copy from your SDK location (adjust path as needed)
copy "C:\Program Files (x86)\Steam\steamapps\common\MicrosoftFlightSimulator\SDK\Core Utilities Kit\SimConnect SDK\lib\SimConnect.dll" resources\simconnect\
copy "C:\Program Files (x86)\Steam\steamapps\common\MicrosoftFlightSimulator\SDK\Core Utilities Kit\SimConnect SDK\lib\SimConnect.lib" resources\simconnect\
```

## 🔨 Building Distribution

### Step 3: Install Build Dependencies

```bash
npm install electron-builder --save-dev
```

### Step 4: Build Commands

```bash
# Build for development (unpacked)
npm run pack

# Build Windows installer (.exe)
npm run dist:win

# Build all platforms
npm run dist
```

## 📦 Distribution Files

After running `npm run dist:win`, you'll find:

```
release/
├── AvTheory Flight Simulator Setup 1.0.0.exe    (Windows Installer)
├── AvTheory Flight Simulator 1.0.0.exe         (Portable Executable)
└── win-unpacked/                                (Unpacked Application)
```

## 🚀 User Experience

**For your users:**
1. ✅ Download `AvTheory Flight Simulator Setup 1.0.0.exe`
2. ✅ Run installer (no admin required)
3. ✅ Launch application
4. ✅ Connect to MSFS24 immediately (no SDK installation needed)

**What's included:**
- ✅ Complete Electron application
- ✅ All Node.js dependencies
- ✅ SimConnect.dll bundled
- ✅ Desktop shortcut
- ✅ Start menu entry
- ✅ Automatic updates (optional)

## 🔧 Advanced Configuration

### Custom Icon

Replace `assets/icon.ico` with your custom application icon (256x256 recommended).

### Code Signing

For production distribution, add code signing:

```json
"win": {
  "target": "nsis",
  "icon": "assets/icon.ico",
  "certificateFile": "path/to/certificate.p12",
  "certificatePassword": "certificate-password"
}
```

### Auto-Updates

Add auto-update capability:

```json
"publish": {
  "provider": "github",
  "owner": "your-username",
  "repo": "avtheory-flight-sim"
}
```

## 🧪 Testing Distribution

### Test on Clean System

1. Test on Windows machine **without MSFS SDK**
2. Verify SimConnect connection works
3. Test all application features
4. Confirm no external dependencies required

### Validation Checklist

- [ ] Application installs without errors
- [ ] Connects to MSFS24 when simulator running
- [ ] Real-time data displays correctly
- [ ] No console/terminal windows visible
- [ ] Application uninstalls cleanly

## 🎯 Production Deployment

### Release Process

1. **Version bump**: Update version in `package.json`
2. **Build**: Run `npm run dist:win`
3. **Test**: Validate on clean Windows system
4. **Sign**: Code sign the installer (recommended)
5. **Distribute**: Upload to your distribution platform

### File Sizes

Expected installer sizes:
- **Installer**: ~150-200 MB
- **Installed**: ~400-500 MB
- **SimConnect overhead**: ~2-5 MB

## 📞 Troubleshooting

### If SimConnect fails to load:

1. Verify `SimConnect.dll` is in `resources/simconnect/`
2. Check Windows Event Viewer for DLL load errors
3. Ensure DLL architecture matches (x64 vs x86)
4. Test with different SimConnect protocol versions

### If build fails:

1. Ensure electron-builder is installed
2. Check all file paths in build config
3. Verify icon file exists and is valid ICO format

## 🏁 Result

Your users get a professional, standalone Windows application that:
- ✅ Works immediately after installation
- ✅ Requires no technical setup
- ✅ Connects to MSFS24 automatically
- ✅ Looks and feels like a native Windows app
- ✅ Updates seamlessly (if configured)

No more "install the SDK first" instructions! 🎉