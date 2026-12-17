import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { AllExceptionsFilter } from './common/all-exceptions.filter.js';
import { requestValidationPipe } from './common/validation.js';
import { AppConfig } from './config/config.module.js';

/** HTTP setup shared by the server and the integration tests, so tests exercise the real thing. */
export function configureApp(app: NestExpressApplication): void {
  const { env } = app.get(AppConfig);

  app.setGlobalPrefix('api');
  app.set('trust proxy', env.TRUST_PROXY_HOPS);
  app.disable('x-powered-by');
  // The API serves only JSON and files; the strict policy would just break the Swagger page.
  app.use(helmet({ contentSecurityPolicy: env.SWAGGER_ENABLED ? false : undefined }));
  // Answers are personal data. Without this, a CDN in front of the API (Vercel's rewrites are one)
  // or a shared computer's browser might keep one person's data and show it to another.
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use(cookieParser());
  // The largest allowed CV is well under this.
  app.useBodyParser('json', { limit: '2mb' });
  app.enableCors({
    origin: env.WEB_ORIGINS,
    credentials: true,
    exposedHeaders: ['Content-Disposition'],
    maxAge: 600,
  });
  app.useGlobalPipes(requestValidationPipe);
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableShutdownHooks();

  if (env.SWAGGER_ENABLED) {
    const document = new DocumentBuilder()
      .setTitle('Europass CV Platform API')
      .setDescription(
        'Amounts are integers in paisa (NPR 200.00 is 20000). Sign in with POST /api/auth/login ' +
          'and send the access token as a bearer token.',
      )
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, document), {
      jsonDocumentUrl: 'api/docs-json',
    });
  }
}
