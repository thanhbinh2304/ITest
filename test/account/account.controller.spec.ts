import { Test, TestingModule } from '@nestjs/testing';
import { AccountController } from 'modules/account/controllers/account.controller';
import { ChangePasswordDto, UpdatePasswordDto } from 'modules/account/dtos';
import { AccountService } from 'modules/account/services/account.service';

import { IAccountRequest } from 'shared/interfaces';

describe('AccountController', () => {
  let controller: AccountController;
  let service: AccountService;

  const mockAccountService = {
    updatePassword: jest.fn(),
    changePassword: jest.fn(),
    softDelete: jest.fn()
  };

  const mockAccount: IAccountRequest = {
    accountId: 'test-account-id',
    roleName: 'TEACHER'
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AccountController],
      providers: [
        {
          provide: AccountService,
          useValue: mockAccountService
        }
      ]
    }).compile();

    controller = module.get<AccountController>(AccountController);
    service = module.get<AccountService>(AccountService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('updatePassword', () => {
    it('should update password successfully', async () => {
      const updatePasswordDto: UpdatePasswordDto = {
        password: 'newPassword123',
        passwordConfirm: 'newPassword123'
      };

      const expectedResult = { success: true };
      mockAccountService.updatePassword.mockResolvedValue(expectedResult);

      const result = await controller.updatePassword(mockAccount, updatePasswordDto);

      expect(service.updatePassword).toHaveBeenCalledWith(mockAccount.accountId, updatePasswordDto);
      expect(result).toEqual(expectedResult);
    });

    it('should handle errors when updating password', async () => {
      const updatePasswordDto: UpdatePasswordDto = {
        password: 'newPassword123',
        passwordConfirm: 'newPassword123'
      };

      const error = new Error('Update password failed');
      mockAccountService.updatePassword.mockRejectedValue(error);

      await expect(controller.updatePassword(mockAccount, updatePasswordDto)).rejects.toThrow(error);
    });
  });

  describe('changePassword', () => {
    it('should change password successfully', async () => {
      const changePasswordDto: ChangePasswordDto = {
        oldPassword: 'oldPassword123',
        password: 'newPassword123',
        passwordConfirm: 'newPassword123'
      };

      const expectedResult = { success: true };
      mockAccountService.changePassword.mockResolvedValue(expectedResult);

      const result = await controller.changePassword(mockAccount, changePasswordDto);

      expect(service.changePassword).toHaveBeenCalledWith(mockAccount.accountId, changePasswordDto);
      expect(result).toEqual(expectedResult);
    });

    it('should handle errors when changing password', async () => {
      const changePasswordDto: ChangePasswordDto = {
        oldPassword: 'oldPassword123',
        password: 'newPassword123',
        passwordConfirm: 'newPassword123'
      };

      const error = new Error('Change password failed');
      mockAccountService.changePassword.mockRejectedValue(error);

      await expect(controller.changePassword(mockAccount, changePasswordDto)).rejects.toThrow(error);
    });
  });

  describe('softDelete', () => {
    it('should soft delete account successfully', async () => {
      const accountId = 'account-123';
      const expectedResult = { success: true, message: 'Account deleted successfully' };
      mockAccountService.softDelete.mockResolvedValue(expectedResult);

      const result = await controller.softDelete({ accountId: 'admin-1' } as any, accountId);

      expect(service.softDelete).toHaveBeenCalledWith(accountId, 'admin-1');
      expect(service.softDelete).toHaveBeenCalledTimes(1);
      expect(result).toEqual(expectedResult);
    });

    it('should handle NotFoundException when account not found', async () => {
      const accountId = 'non-existent-account';
      const error = new Error('Account not found');
      mockAccountService.softDelete.mockRejectedValue(error);

      await expect(controller.softDelete({ accountId: 'admin-1' } as any, accountId)).rejects.toThrow(
        'Account not found'
      );
      expect(service.softDelete).toHaveBeenCalledWith(accountId, 'admin-1');
    });

    it('should handle errors when soft deleting account', async () => {
      const accountId = 'account-123';
      const error = new Error('Database error');
      mockAccountService.softDelete.mockRejectedValue(error);

      await expect(controller.softDelete({ accountId: 'admin-1' } as any, accountId)).rejects.toThrow('Database error');
    });
  });
});
