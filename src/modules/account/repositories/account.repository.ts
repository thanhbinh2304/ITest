import { Injectable } from '@nestjs/common';
import { Account, AccountType, Prisma } from 'generated/prisma/client';
import { PrismaService } from 'modules/prisma/prisma.service';

import { AccountSearchDto } from '../dtos/account-search.dto';

@Injectable()
export class AccountRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByGoogleId(googleId: string): Promise<Account | null> {
    return await this.prisma.account.findUnique({ where: { googleId } });
  }

  async findByEmail(email: string): Promise<Account | null> {
    return await this.prisma.account.findUnique({ where: { email } });
  }

  async findByUsername(username: string): Promise<Account | null> {
    return await this.prisma.account.findUnique({ where: { username } });
  }

  async findById(accountId: string): Promise<Account | null> {
    return await this.prisma.account.findUnique({ where: { accountId } });
  }

  async getRoleNameByAccountId(accountId: string): Promise<string | null> {
    const account = await this.prisma.account.findUnique({
      where: { accountId },
      select: { role: { select: { roleName: true } } }
    });
    return account?.role?.roleName ?? null;
  }

  async findAll(): Promise<Account[]> {
    return await this.prisma.account.findMany({
      orderBy: { createdAt: 'desc' }
    });
  }

  async update(
    accountId: string,
    data: Partial<Omit<Account, 'accountId' | 'createdAt' | 'updatedAt'>>
  ): Promise<Account> {
    return await this.prisma.account.update({
      where: { accountId },
      data
    });
  }

  async create(data: {
    email?: string;
    username: string;
    type: AccountType;
    roleId: string;
    googleId?: string;
    password?: string;
  }): Promise<Account> {
    return await this.prisma.account.create({ data });
  }

  async findExistingUsernames(usernames: string[]): Promise<{ username: string }[] | []> {
    return await this.prisma.account.findMany({
      where: { username: { in: usernames } },
      select: { username: true }
    });
  }

  private buildWhere(query: AccountSearchDto): Prisma.AccountWhereInput {
    const { search, type, roleName } = query;

    return {
      deletedAt: null, // tài khoản đã xóa mềm không hiện trong danh sách
      ...(search && {
        OR: [
          { username: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } }
        ]
      }),
      ...(type && { type }),
      ...(roleName && { role: { roleName: { contains: roleName, mode: 'insensitive' } } })
    };
  }

  async findMany(query: AccountSearchDto) {
    const { skip, limit, sortBy, sortOrder } = query;
    const where = this.buildWhere(query);

    return this.prisma.account.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortOrder },
      select: {
        accountId: true,
        username: true,
        type: true,
        email: true,
        status: true,
        role: {
          select: { roleName: true }
        }
      }
    });
  }

  async count(query: AccountSearchDto) {
    return this.prisma.account.count({
      where: this.buildWhere(query)
    });
  }
}
