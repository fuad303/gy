/**
 * Promote a user's role — admin-only operation, run from the CLI.
 *
 * Usage:
 *   pnpm --filter maidan-api promote you@example.com ADMIN
 *   pnpm --filter maidan-api promote you@example.com CLUB_OWNER
 *
 * Roles: PLAYER | CLUB_OWNER | ADMIN
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, Role } from '../generated/prisma/client.js';

const VALID_ROLES = Object.values(Role) as string[];

async function main() {
  const [email, roleArg] = process.argv.slice(2);

  if (!email || !roleArg) {
    console.error('Usage: pnpm --filter maidan-api promote <email> <ROLE>');
    console.error(`Roles: ${VALID_ROLES.join(' | ')}`);
    process.exit(1);
  }

  const role = roleArg.toUpperCase() as Role;
  if (!VALID_ROLES.includes(role)) {
    console.error(`Invalid role "${roleArg}". Valid roles: ${VALID_ROLES.join(' | ')}`);
    process.exit(1);
  }

  const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
  });

  try {
    const user = await db.user.findUnique({ where: { email } });
    if (!user) {
      console.error(`No user found with email "${email}". Register first, then promote.`);
      process.exit(1);
    }

    if (user.role === role) {
      console.log(`${email} already has role ${role} — nothing to do.`);
      return;
    }

    const updated = await db.user.update({
      where: { id: user.id },
      data: { role },
      select: { email: true, role: true },
    });

    console.log(`✓ ${updated.email}: ${user.role} → ${updated.role}`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
