import { Injectable } from '@nestjs/common';

import { UpdateSettingDto } from '../dtos';
import { SettingRepository } from '../repositories/setting.repository';

@Injectable()
export class SettingService {
  constructor(private readonly settingRepo: SettingRepository) {}

  async getSetting() {
    const setting = await this.settingRepo.findFirst();

    if (!setting) {
      return {
        settingId: null,
        logo: null,
        backgroundImage: null,
        audioTest: null,
        logoUrl: null,
        backgroundImageUrl: null,
        audioTestUrl: null
      };
    }

    return setting;
  }

  async updateSetting(dto: UpdateSettingDto) {
    const setting = await this.settingRepo.upsert(dto);

    return {
      ...setting,
      logoUrl: setting.logo,
      backgroundImageUrl: setting.backgroundImage,
      audioTestUrl: setting.audioTest
    };
  }
}
