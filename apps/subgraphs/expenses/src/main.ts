import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const port = Number(process.env['PORT'] || 4005);
  await app.listen(port);
  console.log('Expenses subgraph running on http://localhost:' + port + '/graphql');
}

bootstrap();
