/**
 * S3 Types for MinIO integration
 */

export type S3Config = {
  endpoint?: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  forcePathStyle?: boolean;
};

export type UploadType = 'receipt' | 'album_photo' | 'avatar';

export type PresignedUrlOptions = {
  /** Object key (path in bucket) */
  key: string;
  /** Expiry in seconds (default: 3600) */
  expiresIn?: number;
  /** Content type for upload */
  contentType?: string;
};

export type GenerateUploadUrlInput = {
  type: UploadType;
  referenceId: string;
  filename: string;
  contentType: string;
};

export type UploadUrlResult = {
  uploadUrl: string;
  objectKey: string;
};

export type ThumbnailOptions = {
  width?: number;
  height?: number;
  fit?: 'cover' | 'contain' | 'fill' | 'inside' | 'outside';
  quality?: number;
};
