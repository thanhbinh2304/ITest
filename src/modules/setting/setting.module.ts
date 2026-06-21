import { Module } from '@nestjs/common';

import { SettingService } from './services/setting.service';
import { SettingController } from './controllers/setting.controller';
import { SettingRepository } from './repositories/setting.repository';

@Module({
  controllers: [SettingController],
  providers: [SettingService, SettingRepository],
  exports: [SettingService]
})
export class SettingModule {}
