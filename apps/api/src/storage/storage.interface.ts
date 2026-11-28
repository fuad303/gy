/**
 * IStorageService — Abstraction for file storage operations.
 * 
 * Implementations:
 * - LocalStorageService: Stores files on local disk
 * - S3StorageService: Stores files on AWS S3
 * 
 * The active implementation is determined by STORAGE_DRIVER env variable.
 */
export interface IStorageService {
  /**
   * Upload a file to storage.
   * 
   * @param file - The Multer file object
   * @param folder - The folder/prefix to store the file in (e.g., 'profiles', 'clubs', 'teams')
   * @returns The public URL of the uploaded file
   */
  upload(file: Express.Multer.File, folder: string): Promise<string>;

  /**
   * Delete a file from storage.
   * 
   * @param fileUrl - The public URL of the file to delete
   */
  delete(fileUrl: string): Promise<void>;
}

export const STORAGE_SERVICE = 'STORAGE_SERVICE';

// Made with Bob
