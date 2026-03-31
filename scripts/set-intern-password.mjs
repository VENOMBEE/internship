import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

(async () => {
  const email = 'intern@sarkariparcha.in';
  const password = 'intern1234'; 
  
  // Check if user exists
  const existingUser = await prisma.user.findUnique({
    where: { email }
  });

  const passwordHash = await bcrypt.hash(password, 12);
  
  if (existingUser) {
    // Update existing user
    await prisma.user.update({
      where: { email },
      data: { 
        password: passwordHash, 
        role: 'intern',
        isPremium: true // Interns get premium access like admins
      },
    });
    console.log(`Intern user updated. Password set to: ${password}`);
  } else {
    // Create new user
    await prisma.user.create({
      data: {
        email,
        name: 'Intern',
        password: passwordHash,
        role: 'intern',
        isPremium: true
      },
    });
    console.log(`Intern user created. Email: ${email}, Password: ${password}`);
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
}).finally(async () => {
  await prisma.$disconnect();
});

