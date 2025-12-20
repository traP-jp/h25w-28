import * as ngeohash from 'ngeohash';
import * as ExifReader from 'exifreader';

export function extractAndHashLocation(buffer: Buffer): string | null {
  try {
    const tags = ExifReader.load(buffer);
    
    // GPSLatitude / GPSLongitude in ExifReader value can be numerical or fractional array.
    // Standard way to get decimal is from tags['GPSLatitude'] and tags['GPSLongitude']
    // if they exist.
    
    const lat = tags['GPSLatitude']?.value;
    const latRef = tags['GPSLatitudeRef']?.value as string;
    const lon = tags['GPSLongitude']?.value;
    const lonRef = tags['GPSLongitudeRef']?.value as string;
    
    if (lat && lon) {
      // ExifReader 'value' for GPS is usually [degrees, minutes, seconds] as numbers or Rationals
      // But ExifReader also provides 'description' which parseFloat might fail on if it has units.
      // The most reliable way for decimal is to use the helper if available, or manual calculation.
      // Actually, ExifReader's 'description' for GPS is often just the decimal string if simple.
      // Let's use a more robust way to get decimal.
      
      let latitude = Number(lat);
      let longitude = Number(lon);

      // If lat/lon are arrays (DMS), we need to convert.
      if (Array.isArray(lat) && lat.length === 3) {
        latitude = Number(lat[0]) + Number(lat[1]) / 60 + Number(lat[2]) / 3600;
      }
      if (Array.isArray(lon) && lon.length === 3) {
        longitude = Number(lon[0]) + Number(lon[1]) / 60 + Number(lon[2]) / 3600;
      }

      if (latRef === 'S') latitude = -latitude;
      if (lonRef === 'W') longitude = -longitude;
      
      if (!isNaN(latitude) && !isNaN(longitude)) {
        return ngeohash.encode(latitude, longitude, 7);
      }
    }
  } catch (error) {
    // Silently fail if no valid GPS data found or parse error
  }
  return null;
}
