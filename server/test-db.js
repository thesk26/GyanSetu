const prisma = require('./src/config/prisma');

async function testDatabase() {
  try {
    await prisma.$connect();
    console.log('PostgreSQL connected successfully!');
  } catch (error) {
    console.error('Database connection failed:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

testDatabase();
