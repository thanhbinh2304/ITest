import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { AccountStatusType } from 'generated/prisma/enums';
import { AccountService } from 'modules/account/services/account.service';
import { ConfigService } from '@nestjs/config';
import { IAccountRequest } from 'shared/interfaces';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private configService: ConfigService,
    private readonly accountService: AccountService
  ) {
    const secret = configService.get<string>('JWT_ACCESS_TOKEN_SECRET');
    if (!secret) throw new Error('JWT_ACCESS_TOKEN_SECRET not configured');

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async validate(payload: any): Promise<IAccountRequest> {
    // Tài khoản bị khóa/xóa mềm sau khi cấp token thì token cũ không còn hiệu lực
    const account = await this.accountService.findById(payload.sub);
    if (!account || account.deletedAt) throw new UnauthorizedException('Tài khoản không tồn tại');
    if (account.status === AccountStatusType.INACTIVE) throw new ForbiddenException('Tài khoản đã bị khóa');

    return {
      accountId: payload.sub,
      roleName: payload.roleName,
      numberCode: payload.numberCode,
      ...(payload.needSetPassword && { needSetPassword: true })
    };
  }
}
