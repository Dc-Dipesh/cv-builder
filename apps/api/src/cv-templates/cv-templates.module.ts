import { Module } from '@nestjs/common';
import { CvTemplatesController } from './cv-templates.controller.js';
import { CvTemplatesService } from './cv-templates.service.js';

@Module({
  controllers: [CvTemplatesController],
  providers: [CvTemplatesService],
  exports: [CvTemplatesService],
})
export class CvTemplatesModule {}
