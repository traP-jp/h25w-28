/**
 * Presigned URL generation for S3/MinIO
 */

import { GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { getS3Client, getDefaultS3Config } from './client';
import type { PresignedUrlOptions, GenerateUploadUrlInput, UploadUrlResult, UploadType } from './types';

const DEFAULT_EXPIRY = 3600; // 1 hour

/**
 * Build object key based on upload type and reference
 */
export function buildObjectKey(type: UploadType, referenceId: string, filename: string): string {
  const safeFilename = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  const timestamp = Date.now();

  switch (type) {
    case 'receipt':
      return `receipts/${referenceId}/${timestamp}_${safeFilename}`;
    case 'album_photo':
      return `albums/${referenceId}/${timestamp}_${safeFilename}`;
    case 'avatar':
      return `avatars/${referenceId}/${timestamp}_${safeFilename}`;
    default:
      return `misc/${referenceId}/${timestamp}_${safeFilename}`;
  }
}

/**
 * Build thumbnail object key from original key
 */
export function buildThumbnailKey(originalKey: string): string {
  const lastDot = originalKey.lastIndexOf('.');
  if (lastDot === -1) {
    return `${originalKey}_thumb`;
  }
  return `${originalKey.slice(0, lastDot)}_thumb${originalKey.slice(lastDot)}`;
}

/**
 * Generate presigned URL for uploading (PUT)
 */
export async function generateUploadUrl(options: PresignedUrlOptions): Promise<string> {
  const client = getS3Client();
  const config = getDefaultS3Config();

  const command = new PutObjectCommand({
    Bucket: config.bucket,
    Key: options.key,
    ContentType: options.contentType,
  });

  return getSignedUrl(client, command, {
    expiresIn: options.expiresIn ?? DEFAULT_EXPIRY,
  });
}

/**
 * Generate presigned URL for downloading (GET)
 */
export async function generateDownloadUrl(options: PresignedUrlOptions): Promise<string> {
  const client = getS3Client();
  const config = getDefaultS3Config();

  const command = new GetObjectCommand({
    Bucket: config.bucket,
    Key: options.key,
  });

  return getSignedUrl(client, command, {
    expiresIn: options.expiresIn ?? DEFAULT_EXPIRY,
  });
}

/**
 * High-level function to generate upload URL with proper key
 */
export async function createUploadUrl(input: GenerateUploadUrlInput): Promise<UploadUrlResult> {
  const objectKey = buildObjectKey(input.type, input.referenceId, input.filename);
  const uploadUrl = await generateUploadUrl({
    key: objectKey,
    contentType: input.contentType,
  });

  return { uploadUrl, objectKey };
}
