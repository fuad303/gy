import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs/promises';
import * as path from 'path';
import { randomUUID } from 'crypto';
import type { IStorageService } from './storage.interface.js';

/**
 * LocalStorageService — Stores files on local disk.
 * 
 * Files are stored in LOCAL_UPLOAD_PATH/{folder}/{uuid}.{ext}
 * Public URL format: /uploads/{folder}/{uuid}.{ext}
 * 
 * The main.ts file serves these files statically when STORAGE_DRIVER=local.
 */
@Injectable()
export class LocalStorageService implements IStorageService {
  private readonly uploadPath: string;

  constructor(private readonly configService: ConfigService) {
    this.uploadPath = this.configService.get<string>('LOCAL_UPLOAD_PATH') || './uploads';
  }

  async upload(file: Express.Multer.File, folder: string): Promise<string> {
    try {
      // Generate unique filename
      const ext = path.extname(file.originalname);
      const filename = `${randomUUID()}${ext}`;
      const folderPath = path.join(this.uploadPath, folder);
      const filePath = path.join(folderPath, filename);

      // Ensure folder exists
      await fs.mkdir(folderPath, { recursive: true });

      // Write file
      await fs.writeFile(filePath, file.buffer);

      // Return public URL
      return `/uploads/${folder}/${filename}`;
    } catch (error) {
      throw new InternalServerErrorException(
        `Failed to upload file: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }

  async delete(fileUrl: string): Promise<void> {
    try {
      // Extract path from URL (e.g., /uploads/profiles/uuid.jpg -> profiles/uuid.jpg)
      const urlPath = fileUrl.replace(/^\/uploads\//, '');
      const filePath = path.join(this.uploadPath, urlPath);

      // Check if file exists
      try {
        await fs.access(filePath);
      } catch {
        // File doesn't exist, silently return (idempotent delete)
        return;
      }

      // Delete file
      await fs.unlink(filePath);
    } catch (error) {
      throw new InternalServerErrorException(
        `Failed to delete file: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }
}

// Made with Bob
