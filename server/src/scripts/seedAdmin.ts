/**
 * Trusted administrative script to create or update the initial WicketPulse admin user.
 * Public signup NEVER grants admin privileges.
 *
 * Usage:
 *   Set ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD in server/.env (or shell env), then run:
 *   npm --prefix server run seed:admin
 */
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { z } from 'zod';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { UserModel } from '../models/User.js';

dotenv.config();

const adminSeedSchema = z.object({
  ADMIN_NAME: z.string().trim().min(2).max(80).default('WicketPulse Admin'),
  ADMIN_EMAIL: z.string().trim().toLowerCase().email('ADMIN_EMAIL must be a valid email'),
  ADMIN_PASSWORD: z.string().min(10, 'ADMIN_PASSWORD must be at least 10 characters').max(128)
});

async function run(): Promise<void> {
  if (!env.isMongoConfigured) {
    throw new Error('MONGODB_URI is not configured in server/.env');
  }

  const parsed = adminSeedSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid admin seed environment variables: ${details}`);
  }

  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = parsed.data;
  const dbStatus = await connectDatabase(env.mongodbUri);
  if (!dbStatus.connected) {
    throw new Error(`Failed to connect to MongoDB: ${dbStatus.error ?? dbStatus.state}`);
  }

  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);
  const existing = await UserModel.findOne({ email: ADMIN_EMAIL });

  if (existing) {
    existing.name = ADMIN_NAME;
    existing.passwordHash = passwordHash;
    existing.role = 'admin';
    await existing.save();
    console.log(`[SEED] Updated existing user "${ADMIN_EMAIL}" with role "admin".`);
  } else {
    await UserModel.create({
      name: ADMIN_NAME,
      email: ADMIN_EMAIL,
      passwordHash,
      role: 'admin'
    });
    console.log(`[SEED] Created admin user "${ADMIN_EMAIL}".`);
  }
}

run()
  .catch((err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[SEED] Error: ${message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
  });
