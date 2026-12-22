import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { AccountModule } from 'modules/account/account.module';
import { RoleModule } from 'modules/role/role.module';
import { StudentModule } from 'modules/student/student.module';
import { TeacherModule } from 'modules/teacher/teacher.module';

import { AuthService } from './services/auth.service';
import { AuthController } from './controllers/auth.controller';
import { JwtStrategy } from './strategies/jwt.strategy';
import { AuthRepository } from './repositories/auth.repository';
import { AuthLegacyController } from './controllers/auth-legacy.controller';
import { GoogleStrategy, LocalStrategy } from './strategies';

@Module({
  imports: [PassportModule, AccountModule, RoleModule, StudentModule, TeacherModule],
  controllers: [AuthController, AuthLegacyController],
  providers: [AuthService, AuthRepository, JwtStrategy, GoogleStrategy, LocalStrategy]
})
export class AuthModule {}
