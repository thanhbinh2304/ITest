import { Injectable } from '@nestjs/common';
import { Token } from 'generated/prisma/client';
import { PrismaService } from 'modules/prisma/prisma.service';

@Injectable()
export class AuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: { accountId: string; token: string; expiresAt: Date }): Promise<Token> {
    return await this.prisma.token.create({ data });
  }

  async findTokenByAccountIdAndToken(accountId: string, token: string): Promise<Token | null> {
    return await this.prisma.token.findUnique({ where: { accountId, token } });
  }

  async deleteAllTokenByAccountId(accountId: string): Promise<number> {
    const result = await this.prisma.token.deleteMany({ where: { accountId } });
    return result.count;
  }

  async deleteTokenByAccountIdAndToken(accountId: string, token: string): Promise<void> {
    await this.prisma.token.deleteMany({ where: { accountId, token } });
  }
}
