import { StudentService } from 'modules/student/services/student.service';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException
} from '@nestjs/common';
import { AccountStatusType } from 'generated/prisma/enums';
import { JwtService } from '@nestjs/jwt';
import { AppConfig } from 'common/constants';
import { env } from 'config';
import { AccountService } from 'modules/account/services/account.service';
import ms from 'ms';
import { comparePassword, hashToken } from 'shared/utils';
import { v4 as uuidv4 } from 'uuid';
import { IAccountRequest } from 'shared/interfaces';
import { Response } from 'express';
import { RoleService } from 'modules/role/services/role.service';
import { TeacherService } from 'modules/teacher/services/teacher.service';

import { AuthRepository } from '../repositories/auth.repository';

@Injectable()
export class AuthService {
  private readonly ALLOWED_EMAIL_DOMAINS = env.ALLOWED_EMAIL_DOMAINS.split(',');

  constructor(
    private readonly jwtService: JwtService,
    private readonly accountService: AccountService,
    private readonly authRepo: AuthRepository,
    private readonly roleService: RoleService,
    private readonly studentService: StudentService,
    private readonly teacherService: TeacherService
  ) {}

  private async resolveAccountCodeByRole(accountId: string, roleName: string) {
    if (roleName === AppConfig.ROLE.STUDENT) {
      return this.studentService.getIdByAccountId(accountId);
    }

    if (roleName === AppConfig.ROLE.TEACHER) {
      return this.teacherService.getIdByAccountId(accountId);
    }

    return undefined;
  }

  private validateEmailDomain(email: string): boolean {
    const domain = email.split('@')[1];
    return this.ALLOWED_EMAIL_DOMAINS.includes(domain);
  }

  private async buildAuthPayload(
    accountId: string,
    roleName: string
  ): Promise<{
    sub: string;
    numberCode: string | undefined;
    roleName: string;
    jti: string;
    needSetPassword?: boolean; // ← thêm optional field
  }> {
    let accountCode =
      roleName === AppConfig.ROLE.ADMIN ? undefined : await this.resolveAccountCodeByRole(accountId, roleName);
    if (accountCode === null) accountCode = undefined;

    return {
      sub: accountId,
      numberCode: accountCode,
      roleName,
      jti: uuidv4()
    };
  }

  async validateGoogleUser(googleData: { email: string; googleId: string; username: string }) {
    const { email, googleId } = googleData;
    // Validate email domain
    if (!this.validateEmailDomain(email)) {
      throw new BadRequestException('Email không được phép');
    }

    // Tìm account theo googleId
    let account = await this.accountService.findByGoogleId(googleId);

    if (!account) {
      // tìm thử user bằng email nếu ko tìm thấy bằng googleId
      account = await this.accountService.findByEmail(email);
      if (account) {
        const accountUpdated = await this.accountService.updateByGoogle(account.accountId, googleId);
        if (accountUpdated) account = accountUpdated;
      } else {
        account = await this.accountService.createByGoogle(googleData);
      }
    }

    // 2. Tạo access token & refresh token
    const roleName = await this.roleService.getRoleNameByRoleId(account.roleId);
    const isPasswordSet = Boolean(account.password);
    let payload = await this.buildAuthPayload(account.accountId, roleName!);
    if (!isPasswordSet) {
      payload = { ...payload, needSetPassword: true };
    }

    const refreshToken = await this.generateRefreshTokenResponse(payload);
    const accessToken = await this.jwtService.sign(payload);
    return {
      account,
      refreshToken,
      accessToken
    };
  }

  async validateUser(username: string, password: string) {
    const account = await this.accountService.findByUsername(username);

    // Tài khoản đã xóa mềm coi như không tồn tại; tài khoản bị khóa không được đăng nhập
    if (account?.deletedAt) return null;
    if (account && account.status === AccountStatusType.INACTIVE) {
      throw new ForbiddenException('Tài khoản đã bị khóa');
    }

    if (account && account.password) {
      const passwordTrue = await comparePassword(password, account.password);

      if (!passwordTrue) throw new BadRequestException('Mật khẩu không đúng');
      const roleName = await this.roleService.getRoleNameByRoleId(account.roleId);
      return {
        accountId: account.accountId,
        numberCode:
          roleName === AppConfig.ROLE.ADMIN
            ? undefined
            : await this.resolveAccountCodeByRole(account.accountId, roleName!),
        roleName
      } as IAccountRequest;
    }
    return null;
  }

  async login(account: IAccountRequest, response: Response) {
    const { accountId } = account;

    const payload = await this.buildAuthPayload(accountId, account.roleName);
    const refreshToken = await this.generateRefreshTokenResponse(payload);

    const expireStr = env.JWT_REFRESH_TOKEN_EXPIRE;
    const isProd = env.PROJECT_STAGE === AppConfig.STAGES.PRODUCTION;

    response.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      maxAge: ms(expireStr as ms.StringValue), // milliseconds
      secure: isProd, // chỉ bật trên HTTPS
      sameSite: 'none' // cross-site set 'none'
    });

    // refreshToken chỉ được gửi qua cookie HttpOnly, không trả trong body
    return {
      accessToken: this.jwtService.sign(payload)
    };
  }

  private async generateRefreshTokenResponse(payload) {
    const expiresIn = env.JWT_REFRESH_TOKEN_EXPIRE;
    const expiresInMs = ms(expiresIn as ms.StringValue);

    const refresh_token = this.jwtService.sign(payload, {
      secret: env.JWT_REFRESH_TOKEN_SECRET,
      expiresIn: expiresInMs / 1000
    });
    await this.authRepo.create({
      accountId: payload.sub,
      token: hashToken(refresh_token),
      expiresAt: new Date(Date.now() + expiresInMs)
    });

    return refresh_token;
  }

  async refreshToken(token: string) {
    try {
      if (!token) throw new UnauthorizedException('Vui lòng đăng nhập');
      //Verify chữ ký & lấy payload
      const payload = this.jwtService.verify(token, { secret: env.JWT_REFRESH_TOKEN_SECRET });

      token = hashToken(token);

      // Kiểm tra token có tồn tại trong db không
      const tokenInDb = await this.authRepo.findTokenByAccountIdAndToken(payload.sub, token);

      if (!tokenInDb) throw new UnauthorizedException('Token đã bị thu hồi');

      // Kiểm tra account có tồn tại không
      const account = await this.accountService.findById(payload.sub);
      if (!account || account.deletedAt) throw new NotFoundException('Tài khoản không tồn tại');
      if (account.status === AccountStatusType.INACTIVE) throw new ForbiddenException('Tài khoản đã bị khóa');

      // Tạo accessToken mới
      const roleName = await this.roleService.getRoleNameByRoleId(account.roleId);
      let payloadAccessToken = await this.buildAuthPayload(account.accountId, roleName!);
      const isPasswordSet = Boolean(account.password);

      if (!isPasswordSet) {
        payloadAccessToken = { ...payloadAccessToken, needSetPassword: true };
      }
      const accessToken = this.jwtService.sign(payloadAccessToken);

      return {
        accessToken
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (err: any) {
      if (err.name === 'TokenExpiredError') {
        throw new UnauthorizedException('Token đã hết hạn');
      }
      throw err;
    }
  }

  async logout(accountId: string, refreshToken: string, response: Response) {
    if (refreshToken) {
      const hashed = hashToken(refreshToken);
      await this.authRepo.deleteTokenByAccountIdAndToken(accountId, hashed);
    }

    response.clearCookie('refreshToken', {
      httpOnly: true,
      secure: env.PROJECT_STAGE === AppConfig.STAGES.PRODUCTION,
      sameSite: 'none'
    });
  }

  /**
   * Xóa tất cả refresh-token
   * @param accountId
   * @returns
   */
  async revokeAllRefreshTokens(accountId: string) {
    return await this.authRepo.deleteAllTokenByAccountId(accountId);
  }
}
