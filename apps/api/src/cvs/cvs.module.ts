import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module.js';
import { CvTemplatesModule } from '../cv-templates/cv-templates.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { CvPhotosService } from './cv-photos.service.js';
import { AdminCvsController, CvsController } from './cvs.controller.js';
import { CvsService } from './cvs.service.js';

@Module({
  imports: [BillingModule, CvTemplatesModule, StorageModule],
  controllers: [CvsController, AdminCvsController],
  providers: [CvsService, CvPhotosService],
  exports: [CvsService],
})
export class CvsModule {}
