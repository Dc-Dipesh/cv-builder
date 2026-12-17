import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { AppConfig } from './config/config.module.js';
import { configureApp } from './configure-app.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule);
configureApp(app);
const { env } = app.get(AppConfig);
await app.listen(env.PORT, '0.0.0.0');
new Logger('Bootstrap').log(`API listening on port ${env.PORT} (${env.NODE_ENV})`);
