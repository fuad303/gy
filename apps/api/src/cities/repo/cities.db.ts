import { Injectable } from '@nestjs/common';
import type { City } from '../../generated/prisma/client.js';
import { DbService } from '../../db.service.js';
import { handlePrismaError } from '../../utils/db.helper.js';
import type { ICitiesRepo } from './cities.repo.js';

@Injectable()
export class CitiesDb implements ICitiesRepo {
  constructor(private readonly db: DbService) {}

  async findAll(activeOnly = false): Promise<City[]> {
    try {
      return await this.db.city.findMany({
        where: activeOnly ? { isActive: true } : {},
        orderBy: { sortOrder: 'asc' },
      });
    } catch (error) {
      handlePrismaError(error, { entity: 'City' });
    }
  }

  async findById(id: string): Promise<City | null> {
    try {
      return await this.db.city.findUnique({ where: { id } });
    } catch (error) {
      handlePrismaError(error, { entity: 'City' });
    }
  }

  async activate(id: string): Promise<City> {
    try {
      return await this.db.city.update({
        where: { id },
        data: { isActive: true },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'City',
        onNotFound: `City ${id} not found`,
      });
    }
  }

  async deactivate(id: string): Promise<City> {
    try {
      return await this.db.city.update({
        where: { id },
        data: { isActive: false },
      });
    } catch (error) {
      handlePrismaError(error, {
        entity: 'City',
        onNotFound: `City ${id} not found`,
      });
    }
  }
}

// Made with Bob
