import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { City } from '../generated/prisma/client.js';
import { assertFound } from '../utils/status.helper.js';
import { CITIES_REPO, type ICitiesRepo } from './repo/cities.repo.js';

@Injectable()
export class CitiesService {
  constructor(@Inject(CITIES_REPO) private readonly repo: ICitiesRepo) {}

  /** Public — returns active cities only for dropdowns */
  async getActive(): Promise<City[]> {
    return this.repo.findAll(true);
  }

  /** Admin — returns all cities regardless of active status */
  async getAll(): Promise<City[]> {
    return this.repo.findAll(false);
  }

  /** Used internally to validate cityId before saving Club/Team */
  async assertCityActive(cityId: string): Promise<void> {
    const city = await this.repo.findById(cityId);
    if (!city) {
      throw new NotFoundException(`City ${cityId} not found`);
    }
    if (!city.isActive) {
      throw new BadRequestException(`City ${cityId} is not active`);
    }
  }

  /** Admin only */
  async activate(id: string): Promise<City> {
    const city = await this.repo.findById(id);
    assertFound(city, 'City', id);
    return this.repo.activate(id);
  }

  /** Admin only */
  async deactivate(id: string): Promise<City> {
    const city = await this.repo.findById(id);
    assertFound(city, 'City', id);
    return this.repo.deactivate(id);
  }
}

// Made with Bob
