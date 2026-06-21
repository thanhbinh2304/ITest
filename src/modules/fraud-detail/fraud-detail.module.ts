import { Module } from '@nestjs/common';

import { FraudDetailController } from './controllers/fraud-detail.controller';
import { FraudDetailService } from './services/fraud-detail.service';
import { FraudDetailRepository } from './repositories/fraud-detail.repository';

@Module({
  controllers: [FraudDetailController],
  providers: [FraudDetailService, FraudDetailRepository],
  exports: [FraudDetailService]
})
export class FraudDetailModule {}
