/**
 * Database Setup Helper Script
 * This script helps verify your database connection
 */

// Load environment variables from .env file
require('dotenv').config();

const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function checkSetup() {
  console.log('🔍 Checking your database setup...\n');

  // Check if DATABASE_URL is set
  if (!process.env.DATABASE_URL) {
    console.error('❌ DATABASE_URL is not set in your .env file');
    console.log('\n📝 Please add this to your .env file:');
    console.log('   DATABASE_URL="your-database-connection-string"');
    console.log('\n💡 See DATABASE_SETUP_GUIDE.md for instructions');
    process.exit(1);
  }

  console.log('✅ DATABASE_URL is set');
  console.log(`   Connection: ${process.env.DATABASE_URL.replace(/:[^:@]+@/, ':****@')}\n`);

  // Try to connect
  try {
    await prisma.$connect();
    console.log('✅ Successfully connected to database!\n');

    // Check if tables exist
    try {
      const userCount = await prisma.user.count();
      console.log(`✅ Database tables exist`);
      console.log(`   Found ${userCount} users in database\n`);

      if (userCount === 0) {
        console.log('💡 Your database is empty. Run this to add initial data:');
        console.log('   npm run db:seed\n');
      }
    } catch (error) {
      if (error.message.includes('does not exist')) {
        console.log('⚠️  Database is connected but tables are not created yet');
        console.log('\n📝 Run this command to create tables:');
        console.log('   npx prisma migrate deploy\n');
      } else {
        throw error;
      }
    }

    console.log('🎉 Your database is ready to use!');
  } catch (error) {
    console.error('❌ Failed to connect to database\n');
    console.error('Error:', error.message);
    
    if (error.message.includes('Authentication failed')) {
      console.log('\n💡 This usually means:');
      console.log('   1. Wrong password in DATABASE_URL');
      console.log('   2. Database user doesn\'t exist');
      console.log('   3. Database server is not accessible\n');
      console.log('📝 Check your DATABASE_URL in .env file');
      console.log('   Format: postgresql://username:password@host:port/database\n');
    } else if (error.message.includes('does not exist')) {
      console.log('\n💡 The database does not exist yet.');
      console.log('   Create it first, then run migrations.\n');
    } else if (error.message.includes('ECONNREFUSED') || error.message.includes('connect')) {
      console.log('\n💡 Cannot connect to database server.');
      console.log('   Make sure PostgreSQL is running (if local)');
      console.log('   Or check your cloud database connection string\n');
    }
    
    console.log('📖 See DATABASE_SETUP_GUIDE.md for detailed setup instructions\n');
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

checkSetup();

