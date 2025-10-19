# 🧪 Phase 5: End-to-End Testing Guide

**Status**: Ready to Execute
**Estimated Time**: 1-2 hours
**Date**: 2025-10-19

---

## 📋 **TESTING OVERVIEW**

This guide walks through complete verification that the simulator desktop app and web app integration work together seamlessly without Clerk authentication.

### **Success Criteria**
- ✅ Desktop app launches without login screen
- ✅ HTTP server running on localhost:9001
- ✅ Web app detects desktop connection
- ✅ Real-time flight data streams from desktop to web
- ✅ Status indicators show correct state (🟢 LIVE, 🟡 READY, 🔴 OFFLINE)
- ✅ Reconnection logic works properly

---

## 🚀 **PHASE 5.1: DESKTOP APP LAUNCH TEST**

### **Objective**: Verify desktop app starts without authentication issues

### **Steps**:

1. **Clean Build Desktop App**
   ```bash
   cd C:\dev\avtheory_sim_win
   npm install
   npm run build
   ```
   **Expected Output**: Build succeeds with no errors
   **✓ Check**: Show build output with green checkmarks

2. **Start Desktop App in Development**
   ```bash
   npm run dev
   ```
   **Expected Output** (in console):
   ```
   [Main] Starting flight data server...
   [FlightDataServer] Initialized
   [FlightDataServer] Server running on http://localhost:9001
   [ElectronApp] Window created and shown
   ```
   **✓ Check**: Desktop window appears WITHOUT login screen
   **✓ Check**: No "Sign In" button visible
   **✓ Check**: Console shows HTTP server initialized

3. **Verify No Auth Errors**
   - [ ] Desktop window shows main UI (flight map/controls)
   - [ ] No error messages about Clerk
   - [ ] No timeout messages
   - [ ] Console is clean (no red errors)

**Pass/Fail**: __________
**Notes**:
```
(Add observations here)
```

---

## 📡 **PHASE 5.2: HTTP SERVER ENDPOINT VERIFICATION**

### **Objective**: Verify desktop HTTP server responds correctly

### **Steps**:

1. **Test Health Check Endpoint**
   ```bash
   curl http://localhost:9001/api/health
   ```
   **Expected Response**:
   ```json
   {"status":"ok","timestamp":"2025-10-19T..."}
   ```
   **✓ Check**: Status code 200
   **✓ Check**: Contains timestamp

2. **Test Status Endpoint**
   ```bash
   curl http://localhost:9001/api/status
   ```
   **Expected Response**:
   ```json
   {
     "serverStatus":"running",
     "connected":false,
     "isRecording":false,
     "aircraft":"N/A",
     "lastUpdate":null,
     "connectedClients":0
   }
   ```
   **✓ Check**: Status code 200
   **✓ Check**: `"serverStatus":"running"`
   **✓ Check**: `"connected":false` (no MSFS connected yet)

3. **Test Flight Data Endpoint**
   ```bash
   curl http://localhost:9001/api/flight-data
   ```
   **Expected Response** (before MSFS starts):
   ```json
   {"error":"No flight data available"}
   ```
   **✓ Check**: Status code 503 (no data yet)

**Pass/Fail**: __________
**Notes**:
```
(Add observations here)
```

---

## 🌐 **PHASE 5.3: WEB APP CONNECTION TEST**

### **Objective**: Verify web app connects to desktop server

### **Steps**:

1. **Start Web App** (in new terminal)
   ```bash
   cd C:\dev\avtheory
   npm run dev
   ```
   **Expected**: Web app starts on localhost:3000
   **✓ Check**: No build errors

2. **Navigate to Simulator Page**
   - Open browser: `http://localhost:3000/app/simulator`
   - **✓ Check**: Page loads without errors
   - **✓ Check**: "Flight Simulator" header visible

3. **Verify Desktop Connection Detection**
   - [ ] Look at "Desktop Connection Status" component
   - [ ] Should show one of three states:
     - 🔴 **OFFLINE** - Cannot reach localhost:9001
     - 🟡 **READY** - Desktop app running, waiting for MSFS
     - 🟢 **LIVE** - Desktop app + MSFS connected

   **Expected on start**: 🟡 **READY** (app running but no MSFS flight)

4. **Check Browser Console** (F12 → Console)
   - [ ] Look for WebSocket messages
   - [ ] Should see: `[WebSocket] Connected to flight data server`
   - [ ] No red error messages

**Pass/Fail**: __________
**Notes**:
```
(Add observations here)
```

---

## 🛫 **PHASE 5.4: FLIGHT DATA STREAMING TEST**

### **Objective**: Verify real-time flight data flows from MSFS → Desktop → Web

### **Prerequisites**:
- ✅ Desktop app running on localhost:9001
- ✅ Web app running on localhost:3000
- ✅ MSFS 2024 available
- ✅ Simulator page showing 🟡 **READY** status

### **Steps**:

1. **Start MSFS 2024**
   - Launch Microsoft Flight Simulator 2024
   - Wait for it to fully load
   - Desktop connection status should change to 🟢 **LIVE**

2. **Create a Flight**
   - Select any aircraft
   - Select any airport
   - Start the flight
   - **✓ Check**: Desktop app shows flight data in console
   - **✓ Check**: Web app still shows 🟢 **LIVE**

3. **Verify Live Flight Data Display**
   - On simulator page, look for "Live Flight Data" section (green background)
   - Should show real-time telemetry:
     - **Altitude** (feet)
     - **Airspeed** (knots)
     - **Heading** (degrees)
     - **Vertical Speed** (feet per minute)
     - **Ground Speed** (knots)
     - **Latitude** (decimal degrees)
     - **Longitude** (decimal degrees)
     - **Last Update** (timestamp)
   - [ ] Data updates every 1-2 seconds
   - [ ] Pulsing green dot animation visible
   - [ ] All values are realistic numbers (not NaN or undefined)

4. **Test Data Accuracy**
   - Perform maneuvers in MSFS:
     - [ ] Climb: Altitude should increase, Vertical Speed should be positive
     - [ ] Descend: Altitude should decrease, Vertical Speed should be negative
     - [ ] Turn: Heading should change smoothly
     - [ ] Accelerate: Airspeed should increase
   - **✓ Check**: Web app telemetry reflects changes within 1-2 seconds

**Pass/Fail**: __________
**Notes**:
```
(Add observations here)
```

---

## 🔄 **PHASE 5.5: RECONNECTION LOGIC TEST**

### **Objective**: Verify app handles connection loss and recovery

### **Prerequisites**:
- ✅ Desktop app running
- ✅ Web app showing 🟢 **LIVE** or 🟡 **READY**
- ✅ Flight data streaming (or at least connection established)

### **Steps**:

1. **Test Disconnect - Stop Desktop App**
   - In desktop app terminal, press `Ctrl+C`
   - **✓ Check**: Desktop process stops
   - **✓ Check**: Web app status changes to 🔴 **OFFLINE**
   - **✓ Check**: Error message appears: "Unable to connect to desktop app"

2. **Test Auto-Reconnect - Restart Desktop App**
   ```bash
   npm run dev
   ```
   - **✓ Check**: Desktop app restarts
   - **✓ Check**: Console shows "Server running on http://localhost:9001"
   - **✓ Check**: Web app status auto-updates to 🟡 **READY** (within 5 seconds)
   - **✓ Check**: WebSocket reconnection message in browser console

3. **Test Manual Reconnect Button**
   - Stop desktop app again (Ctrl+C)
   - Click "Reconnect" button on web app
   - Restart desktop app
   - **✓ Check**: Web app status updates (no need to refresh page)

4. **Test Multiple Reconnections**
   - Stop/start desktop app 2-3 times
   - **✓ Check**: Web app handles each cycle gracefully
   - **✓ Check**: No crashes or stuck states

**Pass/Fail**: __________
**Notes**:
```
(Add observations here)
```

---

## 📊 **PHASE 5.6: STATISTICS DISPLAY TEST**

### **Objective**: Verify flight statistics display correctly

### **Prerequisites**:
- ✅ Completed at least one flight in MSFS
- ✅ Desktop app saved flight data locally

### **Steps**:

1. **Check Stats Grid**
   On simulator page, look for three statistics cards:
   - [ ] **Total Flights** - Should show count of flights
   - [ ] **Total Hours** - Should show cumulative flight time
   - [ ] **Total Distance (NM)** - Should show total nautical miles

2. **Check Recent Flights List**
   - [ ] "Recent Flights" section shows completed flights
   - [ ] Each flight entry shows:
     - Aircraft name
     - Start date
     - Duration in minutes
     - Route (if applicable)
     - Max altitude
     - Max speed
     - Total distance
   - [ ] Can click on a flight to view details

3. **Check Date Filters**
   - [ ] Filter buttons visible: "All Time", "Last 7 Days", "Last 30 Days", "Last 90 Days"
   - [ ] Selecting filters updates the displayed flights
   - [ ] Data accurately reflects selected time period

**Pass/Fail**: __________
**Notes**:
```
(Add observations here)
```

---

## 🔧 **PHASE 5.7: ERROR HANDLING TEST**

### **Objective**: Verify graceful error handling

### **Test Cases**:

1. **Port Already in Use**
   - [ ] Start desktop app on port 9001
   - [ ] Try to start second instance
   - [ ] **Expected**: Second instance shows "Port 9001 in use" error
   - [ ] **✓ Check**: First instance unaffected

2. **CORS Requests**
   - [ ] Open browser console at web app
   - [ ] Run: `fetch('http://localhost:9001/api/status')`
   - [ ] **✓ Check**: Request succeeds (CORS headers correct)

3. **Invalid Endpoints**
   - [ ] Run: `curl http://localhost:9001/api/invalid`
   - [ ] **✓ Check**: Returns 404 status
   - [ ] **✓ Check**: No server crash

4. **WebSocket Errors**
   - [ ] Close browser DevTools network tab while connected
   - [ ] Artificially kill WebSocket connection
   - [ ] **✓ Check**: Web app shows "Connecting..." message
   - [ ] **✓ Check**: Auto-reconnect attempts

**Pass/Fail**: __________
**Notes**:
```
(Add observations here)
```

---

## ✅ **FINAL VERIFICATION CHECKLIST**

Complete this checklist to confirm Phase 5 success:

### **Desktop App**
- [ ] Launches without login screen
- [ ] Shows main UI (flight controls/map)
- [ ] HTTP server starts on localhost:9001
- [ ] Console shows no Clerk or authentication errors
- [ ] Can restart without issues

### **HTTP Server**
- [ ] `/api/health` returns 200
- [ ] `/api/status` returns correct status
- [ ] `/api/flight-data` returns data or 503 appropriately
- [ ] CORS headers allow localhost:3000
- [ ] WebSocket `/api/stream` accepts connections

### **Web App**
- [ ] Simulator page loads without errors
- [ ] Desktop connection status displays correctly
- [ ] Shows 🔴🟡🟢 indicators appropriately
- [ ] Real-time flight data displays when available
- [ ] Telemetry updates match MSFS values
- [ ] Auto-reconnects on disconnect
- [ ] Statistics display correctly

### **Integration**
- [ ] Flight data flows from MSFS → Desktop → Web
- [ ] Status updates within 2-5 seconds
- [ ] No authentication errors anywhere
- [ ] Clean browser console (no JavaScript errors)
- [ ] Graceful handling of connection loss

### **Code Quality**
- [ ] No TypeScript compilation errors
- [ ] No console warnings
- [ ] No memory leaks (monitor RAM usage)
- [ ] No stuck processes

---

## 📝 **SUMMARY**

**Phase 5 Completion Time**: __________

**Overall Success**:
- [ ] All tests passed
- [ ] Minor issues (specify): _______________
- [ ] Major blocking issues (specify): _______________

**Next Steps**:
1. If all tests pass → Proceed to Phase 6 (Documentation)
2. If issues found → Debug and re-run failing test section
3. If blocked → Document issue and create ticket

---

**Generated**: 2025-10-19
**Status**: Ready for Execution
**Confidence**: High (architecture verified, builds succeeded)
