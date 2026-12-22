import { PassportStrategy } from '@nestjs/passport';
import { Strategy, VerifyCallback } from 'passport-google-oauth20';
import { Injectable } from '@nestjs/common';
import { env } from 'config';

import { AuthService } from '../services/auth.service';

export interface GoogleProfile {
  id: string;
  emails: Array<{ value: string; verified: boolean }>;
  provider: string;
  displayName: string;
}

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(private authService: AuthService) {
    super({
      clientID: env.GOOGLE_CLIENT_ID as string,
      clientSecret: env.GOOGLE_CLIENT_SECRET as string,
      callbackURL: env.GOOGLE_CALLBACK_URL as string,
      scope: ['email', 'profile']
    });
  }

  async validate(accessToken: string, refreshToken: string, profile: GoogleProfile, done: VerifyCallback) {
    try {
      const email = profile.emails?.[0]?.value || '';
      const username = (email.split('@')[0] || email).toUpperCase();

      const account = await this.authService.validateGoogleUser({
        googleId: profile.id,
        email,
        username
      });

      if (!account) return done(null, false);
      done(null, account);
    } catch (error) {
      if (error instanceof Error) {
        // Trả lỗi qua user object để controller redirect về FE với thông báo
        done(null, { authError: error.message } as never);
      } else {
        done(error as Error, false as never);
      }
    }
  }
}
