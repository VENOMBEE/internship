const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function clearAlerts() {
  try {
    console.log('Deleting all alerts...');
    
    const result = await prisma.alert.deleteMany({});
    
    console.log(`✅ Successfully deleted ${result.count} alert(s)`);
  } catch (error) {
    console.error('❌ Error deleting alerts:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

clearAlerts();

