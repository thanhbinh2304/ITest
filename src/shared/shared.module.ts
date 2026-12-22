import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { GlobalExceptionFilter } from 'common/exceptions';
import { LoggerModule } from 'logger/logger.module';
import { AuditLogModule } from 'modules/audit-log/audit-log.module';
import { PrismaModule } from 'modules/prisma/prisma.module';
import { SupabaseModule } from 'modules/supabase/supabase.module';

@Global()
@Module({
  imports: [
    LoggerModule,
    AuditLogModule,
    PrismaModule,
    SupabaseModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_ACCESS_TOKEN_SECRET'),
        signOptions: {
          expiresIn: configService.get('JWT_ACCESS_TOKEN_EXPIRE') || '100m'
        }
      })
    })
  ],
  providers: [
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter
    }
  ],
  exports: [LoggerModule, AuditLogModule, PrismaModule, JwtModule, SupabaseModule]
})
export class SharedModule {}
