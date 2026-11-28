import {
  BadRequestException,
  InternalServerErrorException,
  NotFoundException,
  RequestTimeoutException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';

interface HandlePrismaErrorOptions {
  entity: string;
  onConflict?: string;
  onNotFound?: string;
}

export function handlePrismaError(error: unknown, options: HandlePrismaErrorOptions): never {
  const { entity, onConflict, onNotFound } = options;

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    const { code } = error;

    switch (code) {
      case 'P2001':
      case 'P2015':
      case 'P2025':
        throw new NotFoundException(onNotFound ?? `${entity} not found`);

      case 'P2002':
        throw new BadRequestException(onConflict ?? `${entity} already exists`);

      case 'P2003':
        throw new BadRequestException(`Invalid reference: a related record does not exist`);

      case 'P2011':
      case 'P2012':
        throw new BadRequestException(`A required field is missing for ${entity}`);

      case 'P2014':
        throw new BadRequestException(`Relation constraint violated for ${entity}`);

      case 'P2000':
      case 'P2019':
      case 'P2020':
        throw new BadRequestException(`Invalid input data for ${entity}`);

      case 'P2024':
        throw new RequestTimeoutException('Database connection pool timed out');

      case 'P2028':
      case 'P2034':
        throw new InternalServerErrorException('Transaction failed — please retry');

      default:
        throw new InternalServerErrorException('An unexpected database error occurred');
    }
  }

  if (error instanceof Prisma.PrismaClientValidationError) {
    throw new BadRequestException(`Invalid data provided for ${entity}`);
  }

  if (error instanceof Prisma.PrismaClientInitializationError) {
    throw new InternalServerErrorException('Database connection failed');
  }

  throw new InternalServerErrorException('An unexpected database error occurred');
}
