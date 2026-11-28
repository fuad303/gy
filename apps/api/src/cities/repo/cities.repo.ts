import type { City } from '../../generated/prisma/client.js';

export const CITIES_REPO = 'CITIES_REPO';

export interface ICitiesRepo {
  findAll(activeOnly?: boolean): Promise<City[]>;
  findById(id: string): Promise<City | null>;
  activate(id: string): Promise<City>;
  deactivate(id: string): Promise<City>;
}

// Made with Bob
