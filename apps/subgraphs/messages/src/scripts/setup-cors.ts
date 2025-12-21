import * as dotenv from 'dotenv';
// Load env from the root of messages subgraph
dotenv.config({ path: '.env' });

import { PutBucketCorsCommand } from '@aws-sdk/client-s3';
import { getS3Client, getDefaultS3Config } from '@federation/s3';

async function main() {
    try {
        const config = getDefaultS3Config();
        const client = getS3Client();

        console.log('Using config:', {
            region: config.region,
            bucket: config.bucket,
            endpoint: config.endpoint
        });

        if (!config.bucket) {
            throw new Error('S3_BUCKET is not defined in environment variables.');
        }

        console.log(`Updating CORS configuration for bucket: ${config.bucket}...`);

        await client.send(new PutBucketCorsCommand({
            Bucket: config.bucket,
            CORSConfiguration: {
                CORSRules: [
                    {
                        AllowedHeaders: ['*'],
                        AllowedMethods: ['GET', 'PUT', 'POST', 'HEAD', 'DELETE'],
                        AllowedOrigins: [
                            'http://localhost:5173',
                            'http://localhost:4173',
                            '*' // For development flexibility
                        ],
                        ExposeHeaders: ['ETag'],
                        MaxAgeSeconds: 3600
                    }
                ]
            }
        }));

        console.log('Successfully updated CORS configuration.');
    } catch (error) {
        console.error('Failed to update CORS configuration:', error);
        process.exit(1);
    }
}

main();
