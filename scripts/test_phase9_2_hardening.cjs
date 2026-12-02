const fs = require('fs');
const zlib = require('zlib');
const path = require('path');
const db = require('../backend/database/database');
const { assessLoanApplication } = require('../backend/services/lenderVerificationEngine');
const { extractApkIcon } = require('../backend/services/apkCertificateExtractor');

// Helper to build a minimal valid ZIP in memory
function createMockZip(entries) {
    const localHeaders = [];
    const cdHeaders = [];
    let offset = 0;

    for (const entry of entries) {
        const nameBuf = Buffer.from(entry.name, 'utf8');
        const dataBuf = entry.data || Buffer.alloc(0);
        const comp = 0; // stored

        // Local file header
        const lh = Buffer.alloc(30 + nameBuf.length + dataBuf.length);
        lh.writeUInt32LE(0x04034b50, 0); // signature
        lh.writeUInt16LE(20, 4); // min version
        lh.writeUInt16LE(0, 6); // flags
        lh.writeUInt16LE(comp, 8); // compression
        lh.writeUInt16LE(0, 10); // time
        lh.writeUInt16LE(0, 12); // date
        lh.writeUInt32LE(0, 14); // crc32
        lh.writeUInt32LE(dataBuf.length, 18); // comp size
        lh.writeUInt32LE(dataBuf.length, 22); // uncomp size
        lh.writeUInt16LE(nameBuf.length, 26);
        lh.writeUInt16LE(0, 28);
        nameBuf.copy(lh, 30);
        dataBuf.copy(lh, 30 + nameBuf.length);
        localHeaders.push(lh);

        // CD header
        const cd = Buffer.alloc(46 + nameBuf.length);
        cd.writeUInt32LE(0x02014b50, 0); // signature
        cd.writeUInt16LE(20, 4); // version made by
        cd.writeUInt16LE(20, 6); // version needed
        cd.writeUInt16LE(0, 8); // flags
        cd.writeUInt16LE(comp, 10); // compression
        cd.writeUInt16LE(0, 12); // time
        cd.writeUInt16LE(0, 14); // date
        cd.writeUInt32LE(0, 16); // crc32
        cd.writeUInt32LE(dataBuf.length, 20); // comp size
        cd.writeUInt32LE(dataBuf.length, 24); // uncomp size
        cd.writeUInt16LE(nameBuf.length, 28);
        cd.writeUInt16LE(0, 30); // extra len
        cd.writeUInt16LE(0, 32); // comment len
        cd.writeUInt16LE(0, 34); // disk start
        cd.writeUInt16LE(0, 36); // internal attr
        cd.writeUInt32LE(0, 38); // external attr
        cd.writeUInt32LE(offset, 42); // local header offset
        nameBuf.copy(cd, 46);
        cdHeaders.push(cd);

        offset += lh.length;
    }

    const cdStart = offset;
    const cdSize = cdHeaders.reduce((sum, h) => sum + h.length, 0);

    // EOCD
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(0, 4); // disk number
    eocd.writeUInt16LE(0, 6); // cd disk number
    eocd.writeUInt16LE(entries.length, 8); // cd entries on disk
    eocd.writeUInt16LE(entries.length, 10); // total cd entries
    eocd.writeUInt32LE(cdSize, 12); // cd size
    eocd.writeUInt32LE(cdStart, 16); // cd offset
    eocd.writeUInt16LE(0, 20); // comment len

    return Buffer.concat([...localHeaders, ...cdHeaders, eocd]);
}

async function runTests() {
    console.log('=== TEST 1: APK Vector XML vs Raster Icon Extraction ===');
    // Case 1A: Only Vector XML
    const vectorZip = createMockZip([
        { name: 'res/mipmap-anydpi-v26/ic_launcher.xml', data: Buffer.from('<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android" />') }
    ]);
    const resVector = extractApkIcon(vectorZip);
    console.log('Vector APK Result:', resVector);

    // Case 1B: Raster PNG
    const pngHeader = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52]);
    const rasterZip = createMockZip([
        { name: 'res/mipmap-xxhdpi/ic_launcher.png', data: pngHeader }
    ]);
    const resRaster = extractApkIcon(rasterZip);
    console.log('Raster APK Result:', { success: resRaster.success, iconFile: resRaster.iconFile, hasBase64: !!resRaster.iconBase64 });

    console.log('\n=== TEST 2: Fuzzy Impersonation Defense ===');
    const fakeAppRes = await assessLoanApplication({ appName: 'Speed Rupee Fast Cash' });
    console.log('Fake App Package:', fakeAppRes.packageName);
    console.log('Fake App Logo is placeholder:', fakeAppRes.appLogo.startsWith('data:image/svg+xml') || !fakeAppRes.appLogo.includes('googleusercontent'));
    console.log('Fake App Verified Status:', fakeAppRes.verificationStatus);

    console.log('\n=== TEST 3: Play Store 24h TTL Caching ===');
    // First lookup for legitimate app
    const start1 = Date.now();
    const verified1 = await assessLoanApplication({ packageName: 'com.kreditbee.android' });
    const elapsed1 = Date.now() - start1;
    console.log('First lookup elapsed:', elapsed1, 'ms, isLiveStoreAvailable:', verified1.isLiveStoreAvailable);

    // Second lookup (must hit cache)
    const start2 = Date.now();
    const verified2 = await assessLoanApplication({ packageName: 'com.kreditbee.android' });
    const elapsed2 = Date.now() - start2;
    console.log('Second lookup elapsed:', elapsed2, 'ms, isLiveStoreAvailable:', verified2.isLiveStoreAvailable);

    // Verify cache record in sqlite
    const cacheRecord = db.prepare("SELECT target, status, expires_at FROM external_evidence_cache WHERE provider = 'playstore' AND target = 'com.kreditbee.android'").get();
    console.log('SQLite Cache Record:', cacheRecord);
}

runTests().catch(e => console.error(e));
