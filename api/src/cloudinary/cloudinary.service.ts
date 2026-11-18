import { Injectable, BadRequestException } from '@nestjs/common';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';
import { requireIntegration } from '../common/utils/integration';
import { ALLOWED_IMAGE_TYPES, MAX_FILE_SIZE } from '../common/constants';

export type CloudinaryResourceType = 'image' | 'raw';

/** Cloudinary stores PDFs and images as `image` assets and Office files as `raw`. */
export function resourceTypeFor(mimeType: string): CloudinaryResourceType {
  return mimeType.startsWith('image/') || mimeType === 'application/pdf'
    ? 'image'
    : 'raw';
}

const DOWNLOAD_FORMATS: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
};

/** Fails with a clear 503 when Cloudinary credentials are not set (development). */
function assertConfigured() {
  requireIntegration(
    cloudinary.config().api_secret,
    'File storage (Cloudinary)',
  );
}

@Injectable()
export class CloudinaryService {
  async uploadImage(
    file: Express.Multer.File,
    folder: string = 'landfall',
  ): Promise<{ url: string; publicId: string }> {
    assertConfigured();
    // Validate file type
    if (!ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
      throw new BadRequestException(
        `Invalid file type. Allowed types: ${ALLOWED_IMAGE_TYPES.join(', ')}`,
      );
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      throw new BadRequestException(
        `File size exceeds the maximum limit of ${MAX_FILE_SIZE / (1024 * 1024)}MB`,
      );
    }

    return new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          {
            folder,
            resource_type: 'auto',
            transformation: [
              { width: 800, height: 800, crop: 'limit' },
              { quality: 'auto', fetch_format: 'auto' },
            ],
          },
          (error, result: UploadApiResponse) => {
            if (error) {
              reject(
                new BadRequestException(
                  `Failed to upload image: ${error.message}`,
                ),
              );
            } else {
              resolve({
                url: result.secure_url,
                publicId: result.public_id,
              });
            }
          },
        )
        .end(file.buffer);
    });
  }

  async deleteImage(publicId: string): Promise<void> {
    try {
      const result = (await cloudinary.uploader.destroy(publicId)) as {
        result: string;
      };
      if (result.result !== 'ok') {
        throw new BadRequestException(
          `Failed to delete image: ${result.result} with public ID: ${publicId}`,
        );
      }
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new BadRequestException(
        `Failed to delete image: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Stores a sensitive user document (passport, transcript, ...) as an
   * `authenticated` asset: it is not reachable by URL and can only be fetched
   * through {@link getDocumentDownloadUrl}. The file is kept byte-for-byte —
   * no resizing or re-encoding.
   */
  async uploadDocument(
    file: Express.Multer.File,
    folder: string,
  ): Promise<{ url: string; publicId: string }> {
    assertConfigured();
    const resourceType = resourceTypeFor(file.mimetype);

    return new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          {
            folder,
            resource_type: resourceType,
            type: 'authenticated',
            use_filename: false,
            unique_filename: true,
          },
          (error, result?: UploadApiResponse) => {
            if (error || !result) {
              reject(
                new BadRequestException(
                  `Failed to upload document: ${error?.message ?? 'unknown error'}`,
                ),
              );
            } else {
              resolve({ url: result.secure_url, publicId: result.public_id });
            }
          },
        )
        .end(file.buffer);
    });
  }

  /** Documents stored before private delivery was introduced are plain public uploads. */
  isAuthenticatedAsset(fileUrl: string | null | undefined): boolean {
    return !!fileUrl && fileUrl.includes('/authenticated/');
  }

  /** Best-effort removal of a stored document; never throws. */
  async deleteDocument(
    publicId: string,
    mimeType: string,
    fileUrl?: string | null,
  ): Promise<void> {
    try {
      await cloudinary.uploader.destroy(publicId, {
        resource_type: resourceTypeFor(mimeType),
        type: this.isAuthenticatedAsset(fileUrl) ? 'authenticated' : 'upload',
        invalidate: true,
      });
    } catch {
      // The DB record is the source of truth; an orphaned asset is not fatal.
    }
  }

  /** Time-limited download link for an authenticated document. */
  getDocumentDownloadUrl(
    publicId: string,
    mimeType: string,
    ttlSeconds = 300,
  ): { url: string; expiresAt: Date } {
    assertConfigured();
    const expiresAtSeconds = Math.floor(Date.now() / 1000) + ttlSeconds;

    const url = cloudinary.utils.private_download_url(
      publicId,
      DOWNLOAD_FORMATS[mimeType] ?? '',
      {
        resource_type: resourceTypeFor(mimeType),
        type: 'authenticated',
        expires_at: expiresAtSeconds,
      },
    );

    return { url, expiresAt: new Date(expiresAtSeconds * 1000) };
  }
}
