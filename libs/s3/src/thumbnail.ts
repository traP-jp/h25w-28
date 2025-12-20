/**
 * Thumbnail generation using sharp
 */

import sharp from 'sharp';
import { GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { getS3Client, getDefaultS3Config } from './client';
import { buildThumbnailKey } from './presigned';
import type { ThumbnailOptions } from './types';

const DEFAULT_THUMBNAIL_OPTIONS: Required<ThumbnailOptions> = {
  width: 300,
  height: 300,
  fit: 'cover',
  quality: 80,
};

/**
 * Download object from S3 as buffer
 */
async function downloadFromS3(key: string): Promise<Buffer> {
  const client = getS3Client();
  const config = getDefaultS3Config();

  const command = new GetObjectCommand({
    Bucket: config.bucket,
    Key: key,
  });

  const response = await client.send(command);
  
  if (!response.Body) {
    throw new Error(`Empty body for key: ${key}`);
  }

  // Convert stream to buffer
  const chunks: Uint8Array[] = [];
  for await (const chunk of response.Body as AsyncIterable<Uint8Array>) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/**
 * Upload buffer to S3
 */
async function uploadToS3(key: string, buffer: Buffer, contentType: string): Promise<void> {
  const client = getS3Client();
  const config = getDefaultS3Config();

  const command = new PutObjectCommand({
    Bucket: config.bucket,
    Key: key,
    Body: buffer,
    ContentType: contentType,
  });

  await client.send(command);
}

/**
 * Generate thumbnail from buffer
 */
export async function generateThumbnailBuffer(
  imageBuffer: Buffer,
  options?: ThumbnailOptions
): Promise<Buffer> {
  const opts = { ...DEFAULT_THUMBNAIL_OPTIONS, ...options };

  return sharp(imageBuffer)
    .resize(opts.width, opts.height, { fit: opts.fit })
    .jpeg({ quality: opts.quality })
    .toBuffer();
}

/**
 * Generate thumbnail for an S3 object and upload it
 * Returns the thumbnail object key
 */
export async function generateAndUploadThumbnail(
  originalKey: string,
  options?: ThumbnailOptions
): Promise<string> {
  // Download original
  const originalBuffer = await downloadFromS3(originalKey);

  // Generate thumbnail
  const thumbnailBuffer = await generateThumbnailBuffer(originalBuffer, options);

  // Build thumbnail key
  const thumbnailKey = buildThumbnailKey(originalKey);

  // Upload thumbnail
  await uploadToS3(thumbnailKey, thumbnailBuffer, 'image/jpeg');

  return thumbnailKey;
}

/**
 * Process uploaded image: generate thumbnail and return both keys
 */
export async function processUploadedImage(
  originalKey: string,
  options?: ThumbnailOptions
): Promise<{ originalKey: string; thumbnailKey: string }> {
  const thumbnailKey = await generateAndUploadThumbnail(originalKey, options);
  return { originalKey, thumbnailKey };
}
