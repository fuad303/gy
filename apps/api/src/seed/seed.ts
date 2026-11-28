/**
 * Standalone seed runner — used by `pnpm db:seed`
 * Mirrors what SeedService does at bootstrap, but runs outside NestJS.
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

const CITY_SEEDS = [
  { nameFa: 'کابل',               namePs: 'کابل',              sortOrder: 1  },
  { nameFa: 'هرات',               namePs: 'هرات',              sortOrder: 2  },
  { nameFa: 'کندهار',             namePs: 'کندهار',            sortOrder: 3  },
  { nameFa: 'مزارشریف',           namePs: 'مزارشریف',          sortOrder: 4  },
  { nameFa: 'جلال‌آباد',          namePs: 'جلال‌آباد',         sortOrder: 5  },
  { nameFa: 'کندز',               namePs: 'کندز',              sortOrder: 6  },
  { nameFa: 'غزنی',               namePs: 'غزنی',              sortOrder: 7  },
  { nameFa: 'هلمند / لشکرگاه',    namePs: 'هلمند / لښکرګاه',   sortOrder: 8  },
  { nameFa: 'بامیان',             namePs: 'بامیان',            sortOrder: 9  },
  { nameFa: 'تخار / تالقان',      namePs: 'تالقان',            sortOrder: 10 },
  { nameFa: 'بدخشان / فیض‌آباد',  namePs: 'فیض‌آباد',          sortOrder: 11 },
  { nameFa: 'بغلان / پل‌خمری',    namePs: 'پل‌خمري',           sortOrder: 12 },
  { nameFa: 'لوگر / پل‌عالم',     namePs: 'پل‌عالم',           sortOrder: 13 },
  { nameFa: 'خوست',               namePs: 'خوست',              sortOrder: 14 },
  { nameFa: 'پکتیا / گردیز',      namePs: 'ګردیز',             sortOrder: 15 },
  { nameFa: 'پکتیکا / شران',      namePs: 'شران',              sortOrder: 16 },
  { nameFa: 'زابل / قلات',        namePs: 'قلات',              sortOrder: 17 },
  { nameFa: 'ارزگان / ترین‌کوت',  namePs: 'ترین کوټ',          sortOrder: 18 },
  { nameFa: 'نیمروز / زرنج',      namePs: 'زرنج',              sortOrder: 19 },
  { nameFa: 'فراه',               namePs: 'فراه',              sortOrder: 20 },
  { nameFa: 'بادغیس / قلعه‌نو',   namePs: 'قلعه نو',           sortOrder: 21 },
  { nameFa: 'غور / چغچران',      namePs: 'چغچران',            sortOrder: 22 },
  { nameFa: 'دایکندی / نیلی',     namePs: 'نیلي',              sortOrder: 23 },
  { nameFa: 'وردک / میدان‌شهر',   namePs: 'میدان ښار',         sortOrder: 24 },
  { nameFa: 'پروان / چاریکار',    namePs: 'چاریکار',           sortOrder: 25 },
  { nameFa: 'کاپیسا / محمودراقی', namePs: 'محمودراقي',         sortOrder: 26 },
  { nameFa: 'پنجشیر / بازارک',    namePs: 'بازارک',            sortOrder: 27 },
  { nameFa: 'لغمان / مهترلام',    namePs: 'مهترلام',           sortOrder: 28 },
  { nameFa: 'کنر / اسدآباد',      namePs: 'اسدآباد',           sortOrder: 29 },
  { nameFa: 'نورستان / کامدیش',  namePs: 'کامدیش',            sortOrder: 30 },
  { nameFa: 'سمنگان / ایبک',      namePs: 'ایبک',              sortOrder: 31 },
  { nameFa: 'سرپل',               namePs: 'سرپل',              sortOrder: 32 },
  { nameFa: 'جوزجان / شبرغان',    namePs: 'شبرغان',            sortOrder: 33 },
  { nameFa: 'فاریاب / میمنه',     namePs: 'میمنه',             sortOrder: 34 },
] as const;

const PLATFORM_CONFIG_DEFAULTS = [
  {
    key: 'booking_cut_percent',
    value: '5',
    isActive: false,
    description: 'Platform % cut deducted from each online booking',
  },
  {
    key: 'team_creation_fee_afn',
    value: '200',
    isActive: false,
    description: 'One-time fee (AFN) charged when a player creates a team',
  },
  {
    key: 'matchmaking_fee_afn',
    value: '100',
    isActive: false,
    description: 'Fee (AFN) charged to the requesting team per match request sent',
  },
  {
    key: 'user_profile_image_upload',
    value: '',
    isActive: false,
    description: 'Allow players to upload a profile photo',
  },
  {
    key: 'club_registration_fee_afn',
    value: '500',
    isActive: false,
    description: 'One-time fee (AFN) charged for registering a 2nd+ club',
  },
  {
    key: 'club_registration_fee_active',
    value: '',
    isActive: false,
    description: 'Toggle — when true, 2nd+ club registrations require payment',
  },
  {
    key: 'subscription_pro_price_afn',
    value: '500',
    isActive: false,
    description: 'Monthly price (AFN) for the Pro subscription tier',
  },
  {
    key: 'subscription_plus_price_afn',
    value: '1000',
    isActive: false,
    description: 'Monthly price (AFN) for the Plus subscription tier',
  },
  {
    key: 'subscriptions_active',
    value: '',
    isActive: false,
    description: 'Master toggle — when false all features are free regardless of gate config',
  },
  {
    key: 'slot_booking_gate',
    value: 'free',
    isActive: true,
    description: 'Gate for booking a slot: free | pro | plus',
  },
  {
    key: 'team_creation_gate',
    value: 'plus',
    isActive: true,
    description: 'Gate for creating a team: pro | plus',
  },
  {
    key: 'team_invite_gate',
    value: 'plus',
    isActive: true,
    description: 'Gate for inviting team members: pro | plus',
  },
  {
    key: 'matchmaking_gate',
    value: 'plus',
    isActive: true,
    description: 'Gate for matchmaking: pro | plus | fee',
  },
] as const;

async function main() {
  console.log('🌱 Seeding cities...');
  await db.city.createMany({
    data: CITY_SEEDS.map((c) => ({ ...c, isActive: false })),
    skipDuplicates: true,
  });
  console.log(`  ✓ ${CITY_SEEDS.length} cities seeded`);

  console.log('🌱 Seeding platform config...');
  for (const config of PLATFORM_CONFIG_DEFAULTS) {
    await db.platformConfig.upsert({
      where: { key: config.key },
      update: {},
      create: config,
    });
    console.log(`  ✓ ${config.key}`);
  }

  console.log('✅  Seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
