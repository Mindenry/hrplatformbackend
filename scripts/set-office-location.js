/**
 * สลับพิกัดสำนักงานสำหรับเดโม
 *   node scripts/set-office-location.js bangkok     -> 13.7563, 100.5018 (ค่า seed)
 *   node scripts/set-office-location.js emulator    -> 37.421998, -122.084 (พิกัด default ของ Android emulator)
 *
 * ใช้ตอนเดโม clock-in บน emulator ที่อ่านพิกัด GPS ไม่ได้
 */
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const PRESETS = {
    bangkok: { lat: 13.7563, lng: 100.5018, address: 'Bangkok, Thailand' },
    emulator: { lat: 37.421998, lng: -122.084, address: 'Mountain View, CA (Android emulator)' },
};

const presetName = (process.argv[2] || '').toLowerCase();
const preset = PRESETS[presetName];

if (!preset) {
    console.error(`ไม่รู้จักพิกัด "${process.argv[2] || ''}" — เลือกได้: ${Object.keys(PRESETS).join(' | ')}`);
    process.exit(1);
}

(async () => {
    const existing = await prisma.companyLocation.findFirst({ where: { isActive: true } });

    const location = existing
        ? await prisma.companyLocation.update({
              where: { id: existing.id },
              data: { lat: preset.lat, lng: preset.lng, address: preset.address },
          })
        : await prisma.companyLocation.create({
              data: {
                  name: 'Main Office',
                  nameTh: 'สำนักงานใหญ่',
                  address: preset.address,
                  lat: preset.lat,
                  lng: preset.lng,
                  radius: 1000,
                  isActive: true,
              },
          });

    console.log(`✓ company location = ${presetName} (${location.lat}, ${location.lng}) radius ${location.radius}m`);
    await prisma.$disconnect();
})().catch(async (error) => {
    console.error('update failed:', error.message);
    await prisma.$disconnect();
    process.exit(1);
});
