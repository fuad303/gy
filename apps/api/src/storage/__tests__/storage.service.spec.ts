import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { LocalStorageService } from '../local-storage.service.js';

// Uses a real temp directory — fs cannot be reliably mocked under @swc/jest.
describe('LocalStorageService', () => {
  let service: LocalStorageService;
  let uploadDir: string;

  const mockFile: Express.Multer.File = {
    fieldname: 'file',
    originalname: 'test-image.jpg',
    encoding: '7bit',
    mimetype: 'image/jpeg',
    size: 1024,
    buffer: Buffer.from('fake-image-data'),
    stream: null as any,
    destination: '',
    filename: '',
    path: '',
  };

  beforeEach(async () => {
    uploadDir = mkdtempSync(join(tmpdir(), 'maidan-storage-'));

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LocalStorageService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue(uploadDir),
          },
        },
      ],
    }).compile();

    service = module.get<LocalStorageService>(LocalStorageService);
  });

  afterEach(() => {
    rmSync(uploadDir, { recursive: true, force: true });
  });

  describe('upload', () => {
    it('should upload file and return public URL', async () => {
      const result = await service.upload(mockFile, 'profiles');

      expect(result).toMatch(/^\/uploads\/profiles\/[a-f0-9-]+\.jpg$/);

      // File exists on disk with the uploaded content
      const diskPath = join(uploadDir, 'profiles', result.split('/').pop()!);
      expect(existsSync(diskPath)).toBe(true);
      expect(readFileSync(diskPath).toString()).toBe('fake-image-data');
    });
  });

  describe('delete', () => {
    it('should delete file successfully', async () => {
      const url = await service.upload(mockFile, 'profiles');
      const diskPath = join(uploadDir, 'profiles', url.split('/').pop()!);
      expect(existsSync(diskPath)).toBe(true);

      await service.delete(url);

      expect(existsSync(diskPath)).toBe(false);
    });

    it('should handle non-existent files gracefully', async () => {
      await expect(
        service.delete('/uploads/profiles/nonexistent.jpg'),
      ).resolves.not.toThrow();
    });
  });
});

// Made with Bob
