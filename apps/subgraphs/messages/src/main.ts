import * as dotenv from 'dotenv';
dotenv.config();
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const port = Number(process.env['PORT'] || 4007);
  await app.listen(port);
  console.log(`Messages subgraph running on http://localhost:${port}/graphql`);
  console.log(`WebSocket subscriptions available at ws://localhost:${port}/graphql`);
}

bootstrap();
