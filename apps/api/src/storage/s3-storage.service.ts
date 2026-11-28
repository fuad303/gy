import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { randomUUID } from 'crypto';
import * as path from 'path';
import type { IStorageService } from './storage.interface.js';

/**
 * S3StorageService — Stores files on AWS S3.
 * 
 * Files are stored in AWS_BUCKET_NAME/{folder}/{uuid}.{ext}
 * Public URL format: https://{bucket}.s3.{region}.amazonaws.com/{folder}/{uuid}.{ext}
 * 
 * Requires AWS credentials in environment variables:
 * - AWS_BUCKET_NAME
 * - AWS_REGION
 * - AWS_ACCESS_KEY_ID
 * - AWS_SECRET_ACCESS_KEY
 */
@Injectable()
export class S3StorageService implements IStorageService {
  private s3Client?: S3Client;
  private bucketName?: string;
  private region?: string;

  constructor(private readonly configService: ConfigService) {}

  private ensureClient(): void {
    if (this.s3Client) return;

    this.bucketName = this.configService.getOrThrow<string>('AWS_BUCKET_NAME');
    this.region = this.configService.getOrThrow<string>('AWS_REGION');

    this.s3Client = new S3Client({
      region: this.region,
      credentials: {
        accessKeyId: this.configService.getOrThrow<string>('AWS_ACCESS_KEY_ID'),
        secretAccessKey: this.configService.getOrThrow<string>('AWS_SECRET_ACCESS_KEY'),
      },
    });
  }

  async upload(file: Express.Multer.File, folder: string): Promise<string> {
    try {
      this.ensureClient();
      // Generate unique filename
      const ext = path.extname(file.originalname);
      const filename = `${randomUUID()}${ext}`;
      const key = `${folder}/${filename}`;

      // Upload to S3
      const command = new PutObjectCommand({
        Bucket: this.bucketName,
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype,
        ACL: 'public-read', // Make file publicly accessible
      });

      await this.s3Client.send(command);

      // Return public URL
      return `https://${this.bucketName}.s3.${this.region}.amazonaws.com/${key}`;
    } catch (error) {
      throw new InternalServerErrorException(
        `Failed to upload file to S3: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }

  async delete(fileUrl: string): Promise<void> {
    try {
      this.ensureClient();
      // Extract key from URL
      // URL format: https://{bucket}.s3.{region}.amazonaws.com/{folder}/{filename}
      const urlObj = new URL(fileUrl);
      const key = urlObj.pathname.substring(1); // Remove leading slash

      // Delete from S3
      const command = new DeleteObjectCommand({
        Bucket: this.bucketName,
        Key: key,
      });

      await this.s3Client.send(command);
    } catch (error) {
      // S3 delete is idempotent - if file doesn't exist, it still returns success
      // Only throw on actual errors
      if (error instanceof Error && !error.message.includes('NoSuchKey')) {
        throw new InternalServerErrorException(
          `Failed to delete file from S3: ${error.message}`,
        );
      }
    }
  }
}

// Made with Bob
