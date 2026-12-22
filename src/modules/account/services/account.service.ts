import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AccountStatusType, AccountType } from 'generated/prisma/enums';
import { comparePassword, hashPassword } from 'shared/utils';
import { RoleService } from 'modules/role/services/role.service';
import { AppConfig } from 'common/constants';
import { StudentService } from 'modules/student/services/student.service';
import { PrismaService } from 'modules/prisma/prisma.service';
import { Account, Prisma } from 'generated/prisma/client';
import { paginate } from 'shared/helpers';
import { TeacherService } from 'modules/teacher/services/teacher.service';
import { ExamRegistrationService } from 'modules/exam-registration/services/exam-registration.service';
import { ExamSessionTeacherService } from 'modules/exam-session-teacher/services/exam-session-teacher.service';
import { IAccountRequest } from 'shared/interfaces';

import { AccountRepository } from '../repositories/account.repository';
import {
  AccountSearchDto,
  ChangePasswordDto,
  CreateAccountLocalBulkDto,
  CreateAccountLocalDto,
  CreateAccountLocalItemDto,
  UpdatePasswordDto
} from '../dtos';

@Injectable()
export class AccountService {
  constructor(
    private readonly accountRepo: AccountRepository,
    private readonly roleService: RoleService,
    private readonly studentService: StudentService,
    private readonly teacherService: TeacherService,
    private readonly examSessionTeacherService: ExamSessionTeacherService,
    private readonly examRegistrationService: ExamRegistrationService,
    private readonly prisma: PrismaService
  ) {}

  async findByGoogleId(googleId: string) {
    return await this.accountRepo.findByGoogleId(googleId);
  }

  async findByEmail(email: string) {
    return await this.accountRepo.findByEmail(email);
  }

  async findByUsername(username: string) {
    return await this.accountRepo.findByUsername(username);
  }

  async findById(accountId: string) {
    return await this.accountRepo.findById(accountId);
  }

  async findAll(query: AccountSearchDto) {
    const [raw, total] = await Promise.all([this.accountRepo.findMany(query), this.accountRepo.count(query)]);

    const data = raw.map(({ role, ...account }) => ({
      ...account,
      roleName: role?.roleName ?? null
    }));

    return paginate(data, total, query);
  }

  async getRoleNameByAccountId(accountId: string) {
    return this.accountRepo.getRoleNameByAccountId(accountId);
  }

  async updateByGoogle(accountId: string, googleId: string) {
    return await this.accountRepo.update(accountId, { googleId });
  }

  async createByGoogle(data: { googleId: string; email: string; username: string }) {
    const roleId = (await this.roleService.findRoleIdByName(AppConfig.ROLE.STUDENT)) as string;

    // Transaction: Tạo account và student cùng lúc, nếu lỗi thì rollback cả hai
    return await this.prisma.$transaction(async (tx) => {
      const account = await tx.account.create({
        data: {
          googleId: data.googleId,
          email: data.email,
          username: data.username,
          type: AccountType.GOOGLE,
          roleId
        }
      });

      // Tạo profile
      await tx.profile.create({
        data: {
          accountId: account.accountId
        }
      });

      // Tạo student record
      const studentCode = data.email.split('@')[0].toUpperCase();
      await tx.student.create({
        data: {
          accountId: account.accountId,
          studentCode
        }
      });

      return account;
    });
  }

  async createByLocal(createdBy: IAccountRequest, accountDto: CreateAccountLocalDto, examSessionId?: string) {
    const creatorRoleName = createdBy.roleName.toUpperCase();

    if (creatorRoleName === AppConfig.ROLE.TEACHER) {
      if (!examSessionId) {
        throw new BadRequestException('Thiếu ca thi để giám thị tạo tài khoản');
      }

      await this.handleCreateAccountForTeacher(examSessionId, createdBy.accountId);
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { roleName, ...accountDtoFinal } = accountDto;

      // Với teacher thì chỉ tạo được cái tài khoản role là student
      return this.createLocalAccount({ roleName: AppConfig.ROLE.STUDENT, ...accountDtoFinal });
    }

    if (creatorRoleName === AppConfig.ROLE.ADMIN) {
      return this.createLocalAccount(accountDto);
    }
  }

  private async createLocalAccount(accountDto: CreateAccountLocalDto) {
    const { roleName, code, ...accountDtoFinal } = accountDto;
    const roleId = await this.roleService.getRoleIdByNameOrThrow(roleName);

    return await this.prisma.$transaction(async (tx) => {
      const account = await tx.account.create({
        data: {
          ...accountDtoFinal,
          type: AccountType.LOCAL,
          roleId,
          password: await hashPassword(accountDtoFinal.password)
        }
      });

      // Tạo profile
      await tx.profile.create({
        data: {
          accountId: account.accountId
        }
      });
      // Nếu role là STUDENT thì tạo student record (không có studentCode)
      if (roleName.toUpperCase() === AppConfig.ROLE.STUDENT) {
        await tx.student.create({
          data: {
            accountId: account.accountId,
            studentCode: code
          }
        });
      } else if (roleName.toLocaleUpperCase() === AppConfig.ROLE.TEACHER) {
        await tx.teacher.create({
          data: { accountId: account.accountId, teacherCode: code }
        });
      }
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { password, ...response } = account;
      return response;
    });
  }

  private async handleCreateAccountForTeacher(examSessionId: string, accountId: string) {
    // Kiểm tra xem ca thi có hợp lệ và giám thị có thuộc ca thi ko (ca thi phải chưa kết thúc)
    await this.examSessionTeacherService.validateNotFinishedInvigilatorAssignment(examSessionId, accountId);
  }

  // Insert nhiều tài khoản
  async createManyByLocalSameRole(payload: CreateAccountLocalBulkDto) {
    // 1. Early validation
    if (!payload.accounts.length) {
      throw new BadRequestException('Accounts array cannot be empty');
    }

    const roleNameKey = payload.roleName.toUpperCase();
    const roleId = await this.roleService.getRoleIdByNameOrThrow(roleNameKey);

    // 2. Extract data
    const usernames = payload.accounts.map((a) => a.username);
    const codes = payload.accounts.map((a) => a.code);

    // 3. Check duplicates in request
    this.validateNoDuplicates(usernames, 'username');
    this.validateNoDuplicates(codes, 'code');

    // 4. Check existing data in DB (parallel)
    await Promise.all([this.validateUsernamesNotExist(usernames), this.validateCodesNotExist(codes, roleNameKey)]);

    // 5. Hash passwords (parallel, outside transaction)
    const hashedPasswords = await Promise.all(payload.accounts.map((item) => hashPassword(item.password)));

    // Prepare data
    const accountsData = payload.accounts.map((item, index) => ({
      username: item.username,
      password: hashedPasswords[index],
      type: AccountType.LOCAL,
      roleId
    }));

    // 6. Transaction - bulk operations only
    return await this.prisma.$transaction(
      async (tx) => {
        // Bulk insert accounts
        const createdAccounts = await tx.account.createManyAndReturn({
          data: accountsData
        });

        // Bulk insert profiles
        await tx.profile.createMany({
          data: createdAccounts.map((acc) => ({
            accountId: acc.accountId
          })),
          skipDuplicates: false
        });

        // Bulk insert role-specific data
        await this.createRoleSpecificData(tx, roleNameKey, createdAccounts, payload.accounts);

        return createdAccounts;
      },
      {
        maxWait: 5000, // Max 5s chờ acquire lock
        timeout: 10000 // Max 10s transaction timeout
      }
    );
  }

  // Validate trùng lặp dữ liệu
  private validateNoDuplicates(values: string[], field: string) {
    const duplicates = values.filter((v, i) => values.indexOf(v) !== i);
    if (duplicates.length) {
      throw new BadRequestException(`Duplicate ${field}s in request: ${[...new Set(duplicates)].join(', ')}`);
    }
  }

  // Kiểm tra xem username đã tồn tại chưa
  private async validateUsernamesNotExist(usernames: string[]) {
    const existing = await this.accountRepo.findExistingUsernames(usernames);

    if (existing.length) {
      throw new ConflictException(`Usernames already exist: ${existing.map((a) => a.username).join(', ')}`);
    }
  }

  // Kiểm tra xem code đã tồn tại chưa
  private async validateCodesNotExist(codes: string[], roleNameKey: string) {
    if (roleNameKey === AppConfig.ROLE.STUDENT) {
      const existing = await this.studentService.getExistingStudentCodes(codes);
      if (existing.length) {
        throw new ConflictException(`Student codes already exist: ${existing.map((s) => s.studentCode).join(', ')}`);
      }
    } else if (roleNameKey === AppConfig.ROLE.TEACHER) {
      const existing = await this.teacherService.getExistingTeacherCodes(codes);
      if (existing.length) {
        throw new ConflictException(`Teacher codes already exist: ${existing.map((t) => t.teacherCode).join(', ')}`);
      }
    }
  }

  private async createRoleSpecificData(
    tx: Prisma.TransactionClient,
    roleNameKey: string,
    accounts: Account[],
    items: CreateAccountLocalItemDto[]
  ) {
    const handlers = {
      [AppConfig.ROLE.STUDENT]: () =>
        tx.student.createMany({
          data: accounts.map((acc, i) => ({
            accountId: acc.accountId,
            studentCode: items[i].code
          }))
        }),

      [AppConfig.ROLE.TEACHER]: () =>
        tx.teacher.createMany({
          data: accounts.map((acc, i) => ({
            accountId: acc.accountId,
            teacherCode: items[i].code
          }))
        })
    };

    const handler = handlers[roleNameKey];
    if (handler) {
      await handler();
    }
  }

  /**
   * Cập nhật mật khẩu nếu tài khoản chưa có mk(tk đăng nhập bằng google)
   * @param accountId
   * @param passwordDto
   * @returns
   */
  async updatePassword(accountId: string, passwordDto: UpdatePasswordDto) {
    if (passwordDto.password !== passwordDto.passwordConfirm) throw new BadRequestException('Mật khẩu không khớp');
    const password = await hashPassword(passwordDto.password);
    return this.accountRepo.update(accountId, { password });
  }

  async updatePasswrodInExamSession(
    invigilatorAccountId: string,
    examSessionId: string,
    studentAccountId: string,
    passwordDto: UpdatePasswordDto
  ) {
    if (passwordDto.password !== passwordDto.passwordConfirm) {
      throw new BadRequestException('Mật khẩu không khớp');
    }

    await this.examSessionTeacherService.validateNotFinishedInvigilatorAssignment(examSessionId, invigilatorAccountId);

    const studentId = await this.studentService.getIdByAccountId(studentAccountId);
    if (!studentId) {
      throw new BadRequestException('Tài khoản không phải thí sinh thuộc ca thi này');
    }

    const studentCode = await this.studentService.getStudentCodeByStudentId(studentId);
    if (!studentCode) {
      throw new BadRequestException('Tài khoản không phải thí sinh thuộc ca thi này');
    }

    const registration = await this.examRegistrationService.findRegisteredInExamSessionByStudentCode(
      examSessionId,
      studentCode
    );

    if (!registration) {
      throw new BadRequestException('Tài khoản không phải thí sinh thuộc ca thi này');
    }

    const password = await hashPassword(passwordDto.password);
    return this.accountRepo.update(studentAccountId, { password });
  }

  /**
   * Đổi mật khẩu
   * @param accountId id tài khoản
   * @param oldPassword mật khẩu cũ
   * @param passwordDto { password: mật khẩu mới, passwordConfirm: mật khẩu xác nhận }
   * @returns
   */
  async changePassword(accountId: string, passwordDto: ChangePasswordDto) {
    const account = await this.accountRepo.findById(accountId);
    if (!account) throw new NotFoundException('Tài khoản không tồn tại');
    if (!account.password) throw new BadRequestException('Bạn chưa cập nhật mật khẩu');
    if (!(await comparePassword(passwordDto.oldPassword, account.password)))
      throw new BadRequestException('Mật khẩu cũ không đúng');
    if (passwordDto.password !== passwordDto.passwordConfirm)
      throw new BadRequestException('Mật khẩu xác nhận không khớp');
    const password = await hashPassword(passwordDto.password);
    return await this.accountRepo.update(accountId, { password });
  }

  async softDelete(accountId: string, currentAccountId?: string) {
    if (currentAccountId && accountId === currentAccountId) {
      throw new BadRequestException('Không thể xóa tài khoản của chính mình');
    }
    return await this.accountRepo.update(accountId, { deletedAt: new Date() });
  }

  async changeStatus(accountId: string, status: AccountStatusType, currentAccountId: string) {
    if (status === AccountStatusType.INACTIVE && accountId === currentAccountId) {
      throw new BadRequestException('Không thể khóa tài khoản của chính mình');
    }

    if (![AccountStatusType.ACTIVE, AccountStatusType.INACTIVE].includes(status)) {
      throw new BadRequestException('Trạng thái không hợp lệ');
    }

    return await this.accountRepo.update(accountId, { status });
  }
}
