# Microsoft Flight Simulator 2024 SDK Setup Guide

## 🎯 MISSING COMPONENT: MSFS SDK Core

The `ECONNREFUSED` error indicates that **SimConnect is not available** because the MSFS SDK is not installed.

## 📥 REQUIRED INSTALLATION: MSFS SDK

### **Step 1: Download MSFS SDK**
1. Go to Microsoft Flight Simulator Developer Portal
2. Download **Microsoft Flight Simulator SDK**
3. Or find it in MSFS2024 installation folder under `\SDK\`

### **Step 2: Install SDK Core Components**
The SDK installer includes:
- ✅ **SimConnect Client Library** (Required for our app)
- ✅ **Core SDK Tools**
- ✅ **Documentation and Examples**

### **Step 3: Verify Installation**
After SDK installation:
1. **Restart MSFS2024**
2. Go to **Options → General → Developers**
3. Enable **"Developer Mode"**
4. **SimConnect should now be accessible on port 2048**

## 🔧 ALTERNATIVE: Manual SimConnect Installation

If you can't find the full SDK, look for:
- `SimConnect.msi` in MSFS2024 installation directory
- Usually located in: `\Microsoft Flight Simulator\SDK\Core Utilities Kit\SimConnect SDK\lib\`

## 🧪 TEST AFTER SDK INSTALLATION

Run our test again to verify:
```bash
cd "C:\dev\avtheory\avtheory_sim_v2"
node test-simconnect-advanced.js
```

Expected result after SDK installation:
```
✅ FSX SP2 (Default) SUCCESS!
   Connected to: Microsoft Flight Simulator
```

## 📋 COMMON LOCATIONS FOR MSFS SDK:

### **Steam Version:**
```
C:\Program Files (x86)\Steam\steamapps\common\MicrosoftFlightSimulator\SDK\
```

### **Microsoft Store Version:**
```
C:\Program Files\WindowsApps\Microsoft.FlightSimulator_*\SDK\
```

### **Game Pass Version:**
```
C:\XboxGames\Microsoft Flight Simulator\Content\SDK\
```

## 🎯 EXPECTED OUTCOME

Once the SDK is installed:
1. ✅ SimConnect will be available on port 2048
2. ✅ Our test script will show "SUCCESS!"
3. ✅ AvTheory Flight Simulator app will connect immediately
4. ✅ Live flight data will stream in real-time

## 📞 TROUBLESHOOTING

If SDK installation doesn't work:
1. **Restart Windows** after SDK installation
2. **Run as Administrator** - both MSFS2024 and our app
3. **Check Windows Services** - look for "SimConnect" service
4. **Verify MSFS2024 version** - SDK compatibility varies by version

---

**Note:** This is why our application couldn't connect - SimConnect requires the SDK to be installed separately from the base MSFS2024 installation.