import { Logger, Module } from '@nestjs/common';
import { AppConfig } from '../config/config.module.js';
import { LocalStorage } from './local-storage.js';
import { ObjectStorage } from './object-storage.js';
import { S3Storage } from './s3-storage.js';

@Module({
  providers: [
    {
      provide: ObjectStorage,
      inject: [AppConfig],
      useFactory: ({ env, isProduction }: AppConfig): ObjectStorage => {
        if (env.STORAGE_DRIVER === 's3') {
          return new S3Storage({
            endpoint: env.S3_ENDPOINT,
            region: env.S3_REGION ?? '',
            bucket: env.S3_BUCKET ?? '',
            accessKeyId: env.S3_ACCESS_KEY_ID ?? '',
            secretAccessKey: env.S3_SECRET_ACCESS_KEY ?? '',
          });
        }
        if (isProduction) {
          new Logger('Storage').warn(
            'STORAGE_DRIVER=local in production: photographs are lost on redeploy unless ' +
              'STORAGE_LOCAL_DIR is on a persistent disk.',
          );
        }
        return new LocalStorage(env.STORAGE_LOCAL_DIR);
      },
    },
  ],
  exports: [ObjectStorage],
})
export class StorageModule {}
