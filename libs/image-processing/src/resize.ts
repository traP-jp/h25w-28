import sharp from 'sharp';
import { stripGeoTags } from './exif';

export async function generateThumbnail(buffer: Buffer): Promise<Buffer> {
  return sharp(buffer)
    .rotate()
    .resize(400, 400, {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 }
    })
    .toFormat('webp') // Convert to WebP for efficiency
    .toBuffer();
}

export async function processImage(buffer: Buffer): Promise<{ cleanImage: Buffer; thumbnail: Buffer; mimeType: string; width: number | null; height: number | null }> {
  /*
   * Helper to do all processing:
   * 1. Strip metadata (cleaning)
   * 2. Generate thumbnail
   */
  const cleanImage = await stripGeoTags(buffer);
  const thumbnail = await generateThumbnail(buffer);
  
  const metadata = await sharp(cleanImage).metadata();
  const mimeType = metadata.format ? `image/${metadata.format}` : 'application/octet-stream';
  const width = metadata.width || null;
  const height = metadata.height || null;

  return { cleanImage, thumbnail, mimeType, width, height };
}
