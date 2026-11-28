import { Controller, Get, Param, Patch } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import type { City } from '../generated/prisma/client.js';
import { CitiesService } from './cities.service.js';

@Controller('cities')
export class CitiesController {
  constructor(private readonly citiesService: CitiesService) {}

  @Get()
  @Public()
  findActive(): Promise<City[]> {
    return this.citiesService.getActive();
  }

  @Get('admin/all')
  @Roles('ADMIN')
  findAll(): Promise<City[]> {
    return this.citiesService.getAll();
  }

  @Patch(':id/activate')
  @Roles('ADMIN')
  activate(@Param('id') id: string): Promise<City> {
    return this.citiesService.activate(id);
  }

  @Patch(':id/deactivate')
  @Roles('ADMIN')
  deactivate(@Param('id') id: string): Promise<City> {
    return this.citiesService.deactivate(id);
  }
}

// Made with Bob
