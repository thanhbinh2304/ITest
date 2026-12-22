import { Injectable } from '@nestjs/common';
import { Setting } from 'generated/prisma/client';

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

    return this.withUrls(setting);
  }

  async updateSetting(dto: UpdateSettingDto) {
    const setting = await this.settingRepo.upsert(dto);

    return this.withUrls(setting);
  }

  private withUrls(setting: Setting) {
    return {
      ...setting,
      logoUrl: setting.logo,
      backgroundImageUrl: setting.backgroundImage,
      audioTestUrl: setting.audioTest
    };
  }
}
