// Creates roles, templates, the first price and the first administrator.
// Run with "npm run db:seed". Safe to run again.
import { PrismaPg } from '@prisma/adapter-pg';
import { emailSchema, parseMoneyToMinor, passwordSchema } from '@europass/shared';
import { PasswordService } from '../auth/password.service.js';
import { loadEnvFiles } from '../config/env.js';
import { PrismaClient } from '../generated/prisma/client.js';
import { seedReferenceData } from './reference-data.js';

loadEnvFiles();

const initialPrice = parseMoneyToMinor(process.env.INITIAL_CV_PRICE || '200');
if (initialPrice === null) throw new Error('INITIAL_CV_PRICE must be an amount such as 200 or 199.50');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

try {
  await seedReferenceData(prisma, initialPrice);
  const admins = await prisma.user.count({ where: { role: { name: 'ADMIN' } } });
  if (admins > 0) {
    console.log('Reference data is up to date. An administrator already exists.');
  } else {
    const email = emailSchema.safeParse(process.env.ADMIN_EMAIL);
    const password = passwordSchema.safeParse(process.env.ADMIN_PASSWORD);
    if (!email.success || !password.success) {
      const problem = email.success
        ? `ADMIN_PASSWORD: ${password.error?.issues[0]?.message}`
        : 'ADMIN_EMAIL: Enter a valid email address';
      throw new Error(`Cannot create the first administrator. ${problem}`);
    }
    await prisma.user.create({
      data: {
        email: email.data,
        fullName: process.env.ADMIN_NAME?.trim() || 'Administrator',
        passwordHash: await new PasswordService().hash(password.data),
        role: { connect: { name: 'ADMIN' } },
      },
    });
    console.log(`Created the first administrator: ${email.data}`);
  }
} finally {
  await prisma.$disconnect();
}
