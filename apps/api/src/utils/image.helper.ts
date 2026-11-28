import { BadRequestException } from '@nestjs/common';

// ─────────────────────────────────────────────────────────────────────────────
// IMAGE HELPERS
//
// Club.images[] (max 5) and Team.images[] (max 3) have identical logic.
// All are String[] in Postgres. Use these helpers in both ClubsService
// and TeamsService — never duplicate the logic inline.
// ─────────────────────────────────────────────────────────────────────────────

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'] as const;

/**
 * Validates that adding `newCount` images to `currentImages` does not
 * exceed `maxImages`. Throws BadRequestException if it would.
 *
 * @example
 * assertImageLimit(club.images, files.length, 5, 'Club');
 * assertImageLimit(team.images, files.length, 3, 'Team');
 */
export function assertImageLimit(
  currentImages: string[],
  newCount: number,
  maxImages: number,
  entity: string,
): void {
  if (currentImages.length + newCount > maxImages) {
    const remaining = maxImages - currentImages.length;
    throw new BadRequestException(
      `${entity} already has ${currentImages.length} image(s). ` +
      `Maximum allowed is ${maxImages}. You can add at most ${Math.max(0, remaining)} more.`,
    );
  }
}

/**
 * Returns the updated images array after removing a URL.
 * Throws BadRequestException if the URL is not present in the array.
 *
 * @example
 * const updatedImages = removeImage(club.images, urlToRemove, 'Club');
 * // then persist: await repo.update(id, { images: updatedImages })
 */
export function removeImage(
  currentImages: string[],
  urlToRemove: string,
  entity: string,
): string[] {
  if (!currentImages.includes(urlToRemove)) {
    throw new BadRequestException(
      `Image not found on this ${entity}: "${urlToRemove}"`,
    );
  }
  return currentImages.filter((url) => url !== urlToRemove);
}

/**
 * Validates a Multer file is an allowed image type (jpeg, png, webp)
 * and does not exceed maxSizeBytes. Throws BadRequestException if invalid.
 * Call inside the service before calling IStorageService.upload().
 *
 * @example
 * assertValidImageFile(file, 5 * 1024 * 1024);  // 5 MB limit
 */
export function assertValidImageFile(
  file: Express.Multer.File,
  maxSizeBytes: number,
): void {
  const mimeType = file.mimetype.toLowerCase();
  if (!(ALLOWED_MIME_TYPES as readonly string[]).includes(mimeType)) {
    throw new BadRequestException(
      `Invalid file type "${file.mimetype}". Only JPEG, PNG, and WebP images are allowed.`,
    );
  }

  if (file.size > maxSizeBytes) {
    const maxMb = (maxSizeBytes / (1024 * 1024)).toFixed(0);
    const fileMb = (file.size / (1024 * 1024)).toFixed(2);
    throw new BadRequestException(
      `File "${file.originalname}" is ${fileMb} MB, which exceeds the ${maxMb} MB limit.`,
    );
  }
}
