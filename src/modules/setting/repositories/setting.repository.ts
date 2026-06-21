import { Injectable } from '@nestjs/common';
import { PrismaService } from 'modules/prisma/prisma.service';
import { Setting } from 'generated/prisma/client';

import { UpdateSettingDto } from '../dtos';

@Injectable()
export class SettingRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findFirst(): Promise<Setting | null> {
    return await this.prisma.setting.findFirst();
  }

  async upsert(data: UpdateSettingDto): Promise<Setting> {
    const existing = await this.findFirst();

    if (existing) {
      return await this.prisma.setting.update({
        where: { settingId: existing.settingId },
        data
      });
    }

    return await this.prisma.setting.create({
      data
    });
  }
}
