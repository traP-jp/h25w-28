import sharp from 'sharp';

export async function stripGeoTags(buffer: Buffer): Promise<Buffer> {
  // Rotate based on EXIF before stripping metadata
  // By default, sharp wipes all metadata when converting to buffer unless withMetadata() is used.
  // This effectively removes GPS tags and other private info.
  return sharp(buffer)
    .rotate() 
    .toBuffer();
}
