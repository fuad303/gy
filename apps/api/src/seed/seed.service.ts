import { Inject, Injectable, Logger } from '@nestjs/common';
import { UnitOfWork } from '../unit-of-work.js';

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
  // ── User fee (global, applies to all non-PRO users on each booking) ────────
  {
    key: 'user_fee_type',
    value: 'FLAT',
    isActive: false,
    description: 'How the user platform fee is calculated: FLAT (fixed AFN) or PERCENTAGE',
  },
  {
    key: 'user_fee_value',
    value: '0',
    isActive: false,
    description: 'User fee value — AFN if user_fee_type=FLAT, percentage if PERCENTAGE',
  },
  {
    key: 'user_fee_active',
    value: '',
    isActive: false,
    description: 'Toggle — when true, non-PRO users are charged a platform fee on each booking',
  },

  // ── Online payment toggle ──────────────────────────────────────────────────
  {
    key: 'online_payment_active',
    value: '',
    isActive: true,
    description: 'Toggle — when false, only in-person payments are accepted',
  },

  // ── Team creation fee ──────────────────────────────────────────────────────
  {
    key: 'team_creation_fee_afn',
    value: '200',
    isActive: false,
    description: 'Flat fee (AFN) charged when a non-PRO player creates a team',
  },
  {
    key: 'team_creation_fee_active',
    value: '',
    isActive: false,
    description: 'Toggle — when true, non-PRO users must pay to create a team',
  },

  // ── Matchmaking fee ────────────────────────────────────────────────────────
  {
    key: 'matchmaking_fee_afn',
    value: '100',
    isActive: false,
    description: 'Flat fee (AFN) charged per match request sent by a non-PRO player',
  },
  {
    key: 'matchmaking_fee_active',
    value: '',
    isActive: false,
    description: 'Toggle — when true, non-PRO users must pay to send a match request',
  },

  // ── Subscriptions ─────────────────────────────────────────────────────────
  {
    key: 'subscription_price_afn',
    value: '500',
    isActive: false,
    description: 'Monthly price (AFN) for the PRO subscription (single tier, admin-configurable)',
  },
  {
    key: 'subscription_active',
    value: '',
    isActive: false,
    description: 'Toggle — when false, subscriptions cannot be purchased',
  },

  // ── Misc feature gates ─────────────────────────────────────────────────────
  {
    key: 'user_profile_image_upload',
    value: '',
    isActive: false,
    description: 'Toggle — when true, players can upload a profile photo',
  },

  // ── Club registration fee ──────────────────────────────────────────────────
  // NOTE: No global toggle — registration fees are set per-request by admin at approval time.
  // This key is kept for reference / admin reporting only.
  {
    key: 'club_registration_fee_afn',
    value: '500',
    isActive: false,
    description: 'Reference value only — actual fee is set per request by admin at approval time',
  },
] as const;

@Injectable()
export class SeedService {
  private readonly logger = new Logger(SeedService.name);

  constructor(@Inject(UnitOfWork) private uow: UnitOfWork) {}

  async seed(): Promise<void> {
    this.logger.log('Seeding database...');

    await this.uow.run(async (tx) => {
      // Seed cities
      await tx.city.createMany({
        data: CITY_SEEDS.map((c) => ({ ...c, isActive: false })),
        skipDuplicates: true,
      });

      // Seed platform config
      for (const config of PLATFORM_CONFIG_DEFAULTS) {
        await tx.platformConfig.upsert({
          where: { key: config.key },
          update: {},   // never overwrite on re-seed
          create: config,
        });
      }
    });

    this.logger.log('Seeding complete.');
  }
}
