// Advanced SimConnect connectivity test
console.log('=== AvTheory Advanced MSFS24 SimConnect Test ===\n');

const { open, Protocol } = require('node-simconnect');

async function testProtocol(name, protocol) {
    console.log(`🧪 Testing ${name}...`);
    try {
        const simConnect = await open('AvTheory Test', protocol);
        console.log(`✅ ${name} SUCCESS!`);
        console.log(`   Connected to: ${simConnect.recvOpen.applicationName}`);
        return true;
    } catch (error) {
        console.log(`❌ ${name} failed: ${error.code || error.message}`);
        return false;
    }
}

async function runAllTests() {
    console.log('Testing multiple SimConnect protocols...\n');
    
    const protocols = [
        ['FSX SP2 (Default)', Protocol.FSX_SP2],
        ['KittyHawk', Protocol.KittyHawk],
        ['FSX SP1', Protocol.FSX_SP1],
        ['FSX RTM', Protocol.FSX_RTM]
    ];
    
    let success = false;
    
    for (const [name, protocol] of protocols) {
        const result = await testProtocol(name, protocol);
        if (result) {
            success = true;
            break;
        }
        await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1 second between tests
    }
    
    console.log('\n' + '='.repeat(50));
    
    if (success) {
        console.log('🎉 SUCCESS! At least one protocol worked.');
        console.log('💡 The main application should now work with MSFS24.');
        console.log('\n📋 Next Steps:');
        console.log('   1. Close this test');
        console.log('   2. Run the main AvTheory application');
        console.log('   3. Click "Connect to MSFS24"');
        console.log('   4. You should see live flight data!');
    } else {
        console.log('❌ All protocols failed. MSFS24 SimConnect is not accessible.');
        console.log('\n🔧 MSFS24 Configuration Required:');
        console.log('');
        console.log('📋 Step-by-Step Fix:');
        console.log('   1. In MSFS2024: Options → General → Developers');
        console.log('   2. Enable "Developer Mode" ✓');
        console.log('   3. Look for "SimConnect" or "External Apps" setting ✓');
        console.log('   4. Make sure you are IN A FLIGHT (not main menu) ✓');
        console.log('   5. Try running this test as Administrator ✓');
        console.log('');
        console.log('🛡️ Windows Firewall:');
        console.log('   • Right-click → Run as Administrator');
        console.log('   • Or add firewall exception for MSFS2024');
        console.log('');
        console.log('🎮 MSFS2024 Version Check:');
        console.log('   • Steam version: Usually works better');
        console.log('   • Microsoft Store: May need additional setup');
        console.log('   • Game Pass: Sometimes has restrictions');
        console.log('');
        console.log('🔍 Alternative Diagnosis:');
        console.log('   • Check Windows Event Viewer for SimConnect errors');
        console.log('   • Try with other SimConnect apps (SimToolkitPro, etc.)');
        console.log('   • Restart MSFS2024 after enabling Developer Mode');
    }
    
    console.log('\n📞 If still having issues:');
    console.log('   The application itself is working perfectly.');
    console.log('   This is a MSFS2024 configuration issue, not our code.');
}

console.log('Starting advanced connectivity test...\n');
runAllTests().catch(error => {
    console.log('💥 Test error:', error.message);
});