const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function deleteExactE1Tests() {
  try {
    console.log('🔍 Searching for tests with exact name "e1"...');
    
    // Find tests with exact title "e1"
    const mockTests = await prisma.mockTest.findMany({
      where: {
        title: 'm1'
      },
      include: {
        questions: true,
        attempts: true,
        sections: true
      }
    });

    const exams = await prisma.exam.findMany({
      where: {
        title: 'e1'
      }
    });

    console.log(`📊 Found ${mockTests.length} MockTests and ${exams.length} Exams with exact title "e1"`);

    if (mockTests.length === 0 && exams.length === 0) {
      console.log('✅ No tests found with exact name "e1".');
      return;
    }

    // Display what will be deleted
    console.log('\n📋 MockTests to be deleted:');
    mockTests.forEach(test => {
      console.log(`  - ID: ${test.id}, Title: "${test.title}", Questions: ${test.questions.length}, Attempts: ${test.attempts.length}, Sections: ${test.sections.length}`);
    });

    console.log('\n📋 Exams to be deleted:');
    exams.forEach(exam => {
      console.log(`  - ID: ${exam.id}, Title: "${exam.title}"`);
    });

    let deletedCount = 0;

    // Delete MockTests (cascade will handle related records)
    for (const mockTest of mockTests) {
      console.log(`🗑️  Deleting MockTest: "${mockTest.title}" (ID: ${mockTest.id})`);
      
      await prisma.mockTest.delete({
        where: { id: mockTest.id }
      });
      
      deletedCount++;
      console.log(`   ✅ Deleted MockTest: ${mockTest.title}`);
    }

    // Delete Exams
    for (const exam of exams) {
      console.log(`🗑️  Deleting Exam: "${exam.title}" (ID: ${exam.id})`);
      
      await prisma.exam.delete({
        where: { id: exam.id }
      });
      
      deletedCount++;
      console.log(`   ✅ Deleted Exam: ${exam.title}`);
    }

    console.log(`\n🎉 Successfully deleted ${deletedCount} tests with exact name "e1"!`);
    console.log('   All related data (questions, attempts, sections) has been automatically deleted.');

  } catch (error) {
    console.error('❌ Error deleting tests:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run the deletion
deleteExactE1Tests()
  .catch((error) => {
    console.error('💥 Script failed:', error);
    process.exit(1);
  });

