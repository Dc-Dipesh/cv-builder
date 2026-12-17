import { Global, Module } from '@nestjs/common';
import { type Env, loadEnvFiles, parseEnv } from './env.js';

/** Validated configuration. Injectable anywhere; the app refuses to start if it is invalid. */
export class AppConfig {
  readonly isProduction: boolean;

  constructor(readonly env: Env) {
    this.isProduction = env.NODE_ENV === 'production';
  }
}

@Global()
@Module({
  providers: [
    {
      provide: AppConfig,
      useFactory: () => {
        loadEnvFiles();
        return new AppConfig(parseEnv(process.env));
      },
    },
  ],
  exports: [AppConfig],
})
export class ConfigModule {}
