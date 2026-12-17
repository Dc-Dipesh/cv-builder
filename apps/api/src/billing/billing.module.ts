import { Module } from '@nestjs/common';
import { PricingModule } from '../pricing/pricing.module.js';
import { AdminBillingController, BillingController } from './billing.controller.js';
import { BillingService } from './billing.service.js';

@Module({
  imports: [PricingModule],
  controllers: [BillingController, AdminBillingController],
  providers: [BillingService],
  exports: [BillingService],
})
export class BillingModule {}
