/**
 * S3 Client factory for MinIO
 */

import { S3Client } from '@aws-sdk/client-s3';
import type { S3Config } from './types';

/**
 * Get default S3 config from environment variables
 */
/**
 * Get default S3 config from environment variables
 */
export function getDefaultS3Config(): S3Config {
  return {
    // endpoint is optional, no default here so it can be undefined for AWS S3
    endpoint: process.env['S3_ENDPOINT'],
    region: process.env['S3_REGION'] || 'us-east-1',
    accessKeyId: process.env['S3_ACCESS_KEY_ID'] || 'minioadmin',
    secretAccessKey: process.env['S3_SECRET_ACCESS_KEY'] || 'minioadmin',
    bucket: process.env['S3_BUCKET'] || 'federation-bucket',
    forcePathStyle: process.env['S3_FORCE_PATH_STYLE'] === 'true',
  };
}

/**
 * Create S3 client instance
 */
export function createS3Client(config?: Partial<S3Config>): S3Client {
  const finalConfig = { ...getDefaultS3Config(), ...config };

  const clientConfig: any = {
    region: finalConfig.region,
    credentials: {
      accessKeyId: finalConfig.accessKeyId,
      secretAccessKey: finalConfig.secretAccessKey,
    },
    forcePathStyle: finalConfig.forcePathStyle,
  };

  if (finalConfig.endpoint && finalConfig.endpoint !== '') {
    clientConfig.endpoint = finalConfig.endpoint;
  }

  return new S3Client(clientConfig);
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
