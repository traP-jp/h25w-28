/**
 * S3 Client factory for MinIO
 */

import { S3Client } from '@aws-sdk/client-s3';
import type { S3Config } from './types';

/**
 * Get default S3 config from environment variables
 */
export function getDefaultS3Config(): S3Config {
  return {
    endpoint: process.env['S3_ENDPOINT'] || 'http://localhost:9000',
    region: process.env['S3_REGION'] || 'us-east-1',
    accessKeyId: process.env['S3_ACCESS_KEY_ID'] || 'minioadmin',
    secretAccessKey: process.env['S3_SECRET_ACCESS_KEY'] || 'minioadmin',
    bucket: process.env['S3_BUCKET'] || 'federation-bucket',
    forcePathStyle: true, // Required for MinIO
  };
}

/**
 * Create S3 client instance
 */
export function createS3Client(config?: Partial<S3Config>): S3Client {
  const finalConfig = { ...getDefaultS3Config(), ...config };

  return new S3Client({
    endpoint: finalConfig.endpoint,
    region: finalConfig.region,
    credentials: {
      accessKeyId: finalConfig.accessKeyId,
      secretAccessKey: finalConfig.secretAccessKey,
    },
    forcePathStyle: finalConfig.forcePathStyle,
  });
}

let defaultClient: S3Client | null = null;

/**
 * Get singleton S3 client instance
 */
export function getS3Client(): S3Client {
  if (!defaultClient) {
    defaultClient = createS3Client();
  }
  return defaultClient;
}
