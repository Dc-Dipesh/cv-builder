import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configureApp } from './configure-app.js';

/**
 * The API as a request handler instead of a server, for hosts such as Vercel that call it when a
 * request arrives. It is set up once and then serves every request this copy receives.
 */
const app = await NestFactory.create<NestExpressApplication>(AppModule);
configureApp(app);
await app.init();

export default app.getHttpAdapter().getInstance();
