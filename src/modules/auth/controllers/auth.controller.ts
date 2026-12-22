import { Controller, Delete, Get, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import { Public, ResponseMessage, User } from 'common/decorators';
import { Request, Response } from 'express';
import { IAccountRequest, RequestWithAccountGoogle, RequestWithUserLocal } from 'shared/interfaces';
import { AppConfig } from 'common/constants';
import { env } from 'config';
import ms from 'ms';
import { SwaggerDoc } from 'common/swagger';
import { ApiBearerAuth } from '@nestjs/swagger';

import { AuthService } from '../services/auth.service';
import { GoogleOAuthGuard, LocalAuthGuard } from '../guards';
import { LoginLocalDto } from '../dtos';
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @SwaggerDoc({
    summary: 'Google OAuth Login',
    description: 'Redirect to Google OAuth for authentication'
  })
  @Public()
  @UseGuards(GoogleOAuthGuard)
  @Get('google')

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async googleAuth(@Req() req: Request) {
    // This endpoint initiates Google OAuth flow
    // The actual redirect is handled by GoogleAuthGuard
  }

  @SwaggerDoc({
    summary: 'Google OAuth Callback',
    description: 'Handle Google OAuth callback and redirect to frontend'
  })
  @Public()
  @UseGuards(GoogleOAuthGuard)
  @Get('google-redirect')
  async googleAuthRedirect(@Req() req: RequestWithAccountGoogle, @Res() res: Response) {
    try {
      const account = req.user;

      if (!account) {
        res.redirect(`${AppConfig.DOMAIN.FE}/api/v1/auth/error?error=LOGIN_FAILED`);
        return;
      }

      if (account.authError) {
        res.redirect(`${AppConfig.DOMAIN.FE}/api/v1/auth/error?error=${encodeURIComponent(account.authError)}`);
        return;
      }
      const expireStr = env.JWT_REFRESH_TOKEN_EXPIRE;

      res.cookie('refreshToken', account.refreshToken, {
        httpOnly: true,
        secure: env.PROJECT_STAGE === AppConfig.STAGES.PRODUCTION,
        sameSite: 'none',
        maxAge: ms(expireStr as ms.StringValue) // ms() sẽ trả ra số milliseconds,
      });
      res.redirect(
        `${AppConfig.DOMAIN.FE}/auth/callback?token=${account.accessToken}&needPasswordSet=${account.isPasswordSet}`
      );
    } catch {
      res.redirect(`${AppConfig.DOMAIN.FE}/api/v1/auth/error?error=LOGIN_FAILED`);
    }
  }

  @SwaggerDoc({
    summary: 'Local Login',
    description: 'Login with username/email and password',
    bodyType: LoginLocalDto,
    status: 200
  })
  @Public()
  @UseGuards(LocalAuthGuard)
  @Post('login')
  @HttpCode(200)
  @ResponseMessage('Đăng nhập thành công')
  async login(@Req() req: RequestWithUserLocal, @Res({ passthrough: true }) response: Response) {
    return await this.authService.login(req.user, response);
  }

  @Public()
  @SwaggerDoc({
    summary: 'Refresh Token',
    status: 200
  })
  @ApiBearerAuth()
  @Post('refresh-token')
  @ResponseMessage('Lấy lại accessToken thành công')
  async refreshToken(@Req() req: Request) {
    const refreshToken = req.cookies?.refreshToken;
    return await this.authService.refreshToken(refreshToken);
  }

  @SwaggerDoc({
    summary: 'Logout',
    description: 'Logout current device by revoking the refresh token in cookie',
    status: 200
  })
  @ApiBearerAuth()
  @Post('logout')
  @HttpCode(200)
  @ResponseMessage('Đăng xuất thành công')
  async logout(@User() account: IAccountRequest, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const refreshToken = req.cookies?.refreshToken;
    await this.authService.logout(account.accountId, refreshToken, res);
  }

  @SwaggerDoc({
    summary: 'Logout all devices',
    status: 200
  })
  @ApiBearerAuth()
  @Delete('logout-devices')
  @ResponseMessage('Đăng xuất ra khỏi tất cả thiết bị thành công')
  async logoutAllDevices(@User() account: IAccountRequest) {
    return this.authService.revokeAllRefreshTokens(account.accountId);
  }
}
