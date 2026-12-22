import { Injectable } from '@nestjs/common';
import { PrismaService } from 'modules/prisma/prisma.service';
import { Profile } from 'generated/prisma/client';

import { UpdateProfileDto } from '../dtos/update-profile.dto';

@Injectable()
export class ProfileRepository {
  constructor(private readonly prisma: PrismaService) {}

  async updateByAccountId(accountId: string, data: UpdateProfileDto) {
    return this.prisma.profile.update({
      where: { accountId },
      data: {
        publicId: data.publicId,
        fullName: data.fullName,
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
        gender: data.gender,
        avatar: data.avatar,
        faceEmbedding: data.faceEmbedding,
        phoneNumber: data.phoneNumber
      }
    });
  }

  async findByAccountId(accountId: string): Promise<Profile | null> {
    return this.prisma.profile.findUnique({ where: { accountId } });
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async findFaceEmbeddingByAccountId(accountId: string): Promise<any | null> {
    const profile = await this.prisma.profile.findUnique({
      where: { accountId },
      select: { faceEmbedding: true }
    });
    return profile && profile.faceEmbedding;
  }

  async findDetailByAccountId(accountId: string) {
    return this.prisma.profile.findUnique({
      where: { accountId },
      select: {
        profileId: true,
        fullName: true,
        phoneNumber: true,
        dateOfBirth: true,
        avatar: true,
        gender: true,
        account: {
          select: {
            student: {
              select: { studentCode: true }
            },
            teacher: {
              select: { teacherCode: true }
            }
          }
        }
      }
    });
  }

  async getAllPublicIds(): Promise<(string | null)[]> {
    const profiles = await this.prisma.profile.findMany({
      select: { publicId: true }
    });
    return profiles.map((p) => p.publicId);
  }
}
