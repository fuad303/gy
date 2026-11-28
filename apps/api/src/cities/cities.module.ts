import { Module } from '@nestjs/common';
import { CitiesController } from './cities.controller.js';
import { CitiesService } from './cities.service.js';
import { CitiesDb } from './repo/cities.db.js';
import { CITIES_REPO } from './repo/cities.repo.js';

@Module({
  controllers: [CitiesController],
  providers: [
    CitiesService,
    {
      provide: CITIES_REPO,
      useClass: CitiesDb,
    },
  ],
  exports: [CitiesService],
})
export class CitiesModule {}

// Made with Bob
