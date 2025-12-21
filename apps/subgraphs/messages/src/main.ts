import * as dotenv from 'dotenv';
dotenv.config();
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import express, { Request, Response } from 'express';
import { createHandler } from 'graphql-sse/lib/use/express';
import { makeExecutableSchema } from '@graphql-tools/schema';
import { printSchema, type ExecutionArgs } from 'graphql';
import { GraphQLSchemaHost } from '@nestjs/graphql';
import { AppModule } from './app.module';
import { pubsub, MESSAGE_EVENTS } from './pubsub';

async function bootstrap() {
  const server = express();
  const adapter = new ExpressAdapter(server);

  const app = await NestFactory.create(AppModule, adapter);

  // Get the schema from NestJS after initialization
  await app.init();
  const { schema } = app.get(GraphQLSchemaHost);

  // Create SSE handler for subscriptions
  // This handles subscription operations via Server-Sent Events
  const sseHandler = createHandler({
    schema,
    execute: async (args: ExecutionArgs) => {
      // For subscriptions, we need to handle the AsyncIterator
      const { subscribe, execute } = await import('graphql');
      const result = await subscribe(args);
      return result;
    },
    subscribe: async (args: ExecutionArgs) => {
      const { subscribe } = await import('graphql');
      return subscribe(args);
    },
  });

  // Add SSE endpoint for subscriptions
  // Use /graphql/stream for SSE subscriptions
  server.use('/graphql/stream', (req: Request, res: Response) => {
    // Set headers for SSE
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');

    if (req.method === 'OPTIONS') {
      res.status(200).end();
      return;
    }

    return sseHandler(req, res);
  });

  const port = Number(process.env['PORT'] || 4007);
  await app.listen(port);
  console.log(`Messages subgraph running on http://localhost:${port}/graphql`);
  console.log(`SSE subscriptions available at http://localhost:${port}/graphql/stream`);
}

bootstrap();
