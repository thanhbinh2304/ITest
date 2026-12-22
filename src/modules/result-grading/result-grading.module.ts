import { Module } from '@nestjs/common';

import { ResultGradingService } from './services/result-grading.service';
import { ResultGradingController } from './controllers/result-grading.controller';
import { ResultGradingRepository } from './repositories/result-grading.repository';

@Module({
  controllers: [ResultGradingController],
  providers: [ResultGradingService, ResultGradingRepository]
})
export class ResultGradingModule {}
