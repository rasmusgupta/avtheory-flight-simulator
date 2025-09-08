// Direct SimConnect test script
console.log('=== AvTheory MSFS24 SimConnect Test ===');
console.log('Testing direct connection to Microsoft Flight Simulator 2024...\n');

const { open, Protocol } = require('node-simconnect');

async function testSimConnect() {
    console.log('1. Attempting to connect to MSFS24...');
    console.log('   Protocol: FSX_SP2');
    console.log('   Port: 2048 (default)\n');
    
    try {
        console.log('⏳ Connecting...');
        const simConnect = await open('AvTheory Test', Protocol.FSX_SP2);
        
        console.log('✅ SUCCESS! Connected to MSFS24');
        console.log('📡 SimConnect Details:');
        console.log('   App Name:', simConnect.recvOpen.applicationName);
        console.log('   App Version:', simConnect.recvOpen.applicationVersion);
        console.log('   SimConnect Version:', simConnect.recvOpen.simConnectVersion);
        console.log('   Build Version:', simConnect.recvOpen.simConnectBuildVersion);
        console.log('');
        
        // Test data request
        console.log('2. Testing data request...');
        
        simConnect.requestDataOnSimObject({
            requestID: 1,
            objectID: 0, // User aircraft
            period: 'once',
            dataDefinition: [
                { datumName: 'TITLE', unitsName: 'string', datumType: 'string256' },
                { datumName: 'INDICATED_ALTITUDE', unitsName: 'feet', datumType: 'float64' },
                { datumName: 'AIRSPEED_INDICATED', unitsName: 'knots', datumType: 'float64' },
                { datumName: 'PLANE_HEADING_DEGREES_TRUE', unitsName: 'degrees', datumType: 'float64' }
            ]
        }, (error, data) => {
            if (error) {
                console.log('❌ Data request failed:', error);
                return;
            }
            
            if (data && data.data) {
                console.log('✅ Data received successfully!');
                console.log('📊 Live Flight Data:');
                console.log('   Aircraft:', data.data[0] || 'Unknown');
                console.log('   Altitude:', Math.round(data.data[1] || 0), 'feet');
                console.log('   Airspeed:', Math.round(data.data[2] || 0), 'knots');
                console.log('   Heading:', Math.round(data.data[3] || 0), '°');
                console.log('');
                console.log('🎉 SimConnect integration is working perfectly!');
                console.log('✈️ The main application should work when MSFS24 is running.');
            }
        });
        
    } catch (error) {
        console.log('❌ CONNECTION FAILED');
        console.log('📋 Error Details:');
        console.log('   Error:', error.message);
        console.log('   Code:', error.code);
        console.log('   Port:', error.port);
        console.log('   Address:', error.address);
        console.log('');
        
        console.log('🔧 TROUBLESHOOTING STEPS:');
        console.log('');
        
        if (error.code === 'ECONNREFUSED') {
            console.log('   The error ECONNREFUSED means:');
            console.log('   • MSFS24 is not running, OR');
            console.log('   • SimConnect is disabled in MSFS24, OR');
            console.log('   • MSFS24 is not accepting external connections');
            console.log('');
            console.log('   📋 To fix this:');
            console.log('   1. Make sure MSFS2024 is fully loaded (not just on main menu)');
            console.log('   2. Load into a flight (any aircraft, any location)');
            console.log('   3. In MSFS2024, go to Options > General > Developers');
            console.log('   4. Make sure "Developer Mode" is ON');
            console.log('   5. Also check if there\'s a "SimConnect" option to enable');
            console.log('');
            console.log('   🛡️ Windows Firewall:');
            console.log('   • Windows may be blocking port 2048');
            console.log('   • Try running as Administrator');
            console.log('   • Or add firewall exception for MSFS2024');
        }
        
        console.log('');
        console.log('🧪 Alternative Tests:');
        console.log('   • Try with a different SimConnect app to verify MSFS24 setup');
        console.log('   • Check Windows Event Viewer for SimConnect errors');
        console.log('   • Verify MSFS2024 is the Steam/Microsoft Store version (not Game Pass)');
    }
}

// Handle process exit
process.on('SIGINT', () => {
    console.log('\n👋 Test interrupted by user');
    process.exit(0);
});

process.on('uncaughtException', (error) => {
    console.log('\n💥 Uncaught error:', error.message);
    process.exit(1);
});

console.log('Starting test in 2 seconds...\n');
setTimeout(testSimConnect, 2000);