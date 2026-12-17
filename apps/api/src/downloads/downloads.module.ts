import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module.js';
import { CvsModule } from '../cvs/cvs.module.js';
import { DownloadsController } from './downloads.controller.js';
import { DownloadsService } from './downloads.service.js';

@Module({
  imports: [BillingModule, CvsModule],
  controllers: [DownloadsController],
  providers: [DownloadsService],
})
export class DownloadsModule {}
