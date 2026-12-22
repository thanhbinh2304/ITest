import { Test, TestingModule } from '@nestjs/testing';
import { ExamSet, ExamSetStatus } from 'generated/prisma/client';
import { ExamSetController } from 'modules/exam-set/controllers/exam-set.controller';
import { ExamSetService } from 'modules/exam-set/services/exam-set.service';
import { CreateExamSetDto, UpdateExamSetDto } from 'modules/exam-set/dtos';
import { IAccountRequest } from 'shared/interfaces';

describe('ExamSetController', () => {
  let controller: ExamSetController;
  let service: ExamSetService;

  const mockExamSetService = {
    create: jest.fn(),
    update: jest.fn(),
    softDelete: jest.fn()
  };

  const mockAccount: IAccountRequest = {
    accountId: 'account-456',
    roleName: 'TEACHER'
  };

  const mockExamSet: ExamSet = {
    examSetId: 'exam-set-123',
    name: 'Math Exam 2025',
    createdBy: 'account-456',
    courseId: 'course-123',
    createdAt: new Date('2025-01-01T00:00:00Z'),
    updatedAt: new Date('2025-01-01T00:00:00Z'),
    deletedAt: null
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ExamSetController],
      providers: [
        {
          provide: ExamSetService,
          useValue: mockExamSetService
        }
      ]
    }).compile();

    controller = module.get<ExamSetController>(ExamSetController);
    service = module.get<ExamSetService>(ExamSetService);

    jest.clearAllMocks();
  });

  // ============================================
  // SETUP TESTS
  // ============================================
  describe('setup', () => {
    it('should be defined', () => {
      expect(controller).toBeDefined();
      expect(service).toBeDefined();
    });
  });

  // ============================================
  // CREATE
  // ============================================
  describe('create', () => {
    it('should create exam set successfully', async () => {
      const createExamSetDto: CreateExamSetDto = {
        name: 'Math Exam 2025',
        courseId: 'course-123'
      };

      mockExamSetService.create.mockResolvedValue(mockExamSet);

      const result = await controller.create(mockAccount, createExamSetDto);

      expect(result).toEqual(mockExamSet);
      expect(service.create).toHaveBeenCalledWith(createExamSetDto, mockAccount);
      expect(service.create).toHaveBeenCalledTimes(1);
    });

    it('should pass account object when creating', async () => {
      const createExamSetDto: CreateExamSetDto = {
        name: 'Science Exam',
        courseId: 'course-123'
      };
      const createdExamSet = {
        ...mockExamSet,
        name: 'Science Exam',
        createdBy: 'account-456'
      };

      mockExamSetService.create.mockResolvedValue(createdExamSet);

      await controller.create(mockAccount, createExamSetDto);

      expect(service.create).toHaveBeenCalledWith(createExamSetDto, mockAccount);
    });

    it('should handle errors when creating exam set', async () => {
      const createExamSetDto: CreateExamSetDto = {
        name: 'Math Exam 2025',
        courseId: 'course-123'
      };
      const error = new Error('Failed to create exam set');

      mockExamSetService.create.mockRejectedValue(error);

      await expect(controller.create(mockAccount, createExamSetDto)).rejects.toThrow('Failed to create exam set');
    });
  });

  // ============================================
  // UPDATE
  // ============================================
  describe('update', () => {
    it('should update exam set successfully', async () => {
      const examSetId = 'exam-set-123';
      const updateExamSetDto: UpdateExamSetDto = {
        name: 'Updated Math Exam 2025'
      };
      const updatedExamSet = { ...mockExamSet, ...updateExamSetDto };

      mockExamSetService.update.mockResolvedValue(updatedExamSet);

      const result = await controller.update(examSetId, updateExamSetDto);

      expect(result).toEqual(updatedExamSet);
      expect(service.update).toHaveBeenCalledWith(examSetId, updateExamSetDto);
      expect(service.update).toHaveBeenCalledTimes(1);
    });

    it('should return updated exam set with modified fields', async () => {
      const examSetId = 'exam-set-123';
      const updateExamSetDto: UpdateExamSetDto = {
        name: 'New Name'
      };
      const updatedExamSet = { ...mockExamSet, name: 'New Name' };

      mockExamSetService.update.mockResolvedValue(updatedExamSet);

      const result = await controller.update(examSetId, updateExamSetDto);

      expect(result.name).toBe('New Name');
      expect(result.examSetId).toBe('exam-set-123');
    });

    it('should handle not found error when updating', async () => {
      const examSetId = 'non-existent-id';
      const updateExamSetDto: UpdateExamSetDto = {
        name: 'Updated Name'
      };
      const error = new Error('Exam set not found');

      mockExamSetService.update.mockRejectedValue(error);

      await expect(controller.update(examSetId, updateExamSetDto)).rejects.toThrow('Exam set not found');
    });

    it('should handle errors when updating exam set', async () => {
      const examSetId = 'exam-set-123';
      const updateExamSetDto: UpdateExamSetDto = {
        name: 'Updated Name'
      };
      const error = new Error('Database connection failed');

      mockExamSetService.update.mockRejectedValue(error);

      await expect(controller.update(examSetId, updateExamSetDto)).rejects.toThrow('Database connection failed');
    });
  });

  // ============================================
  // SOFT DELETE
  // ============================================
  describe('softDelete', () => {
    it('should soft delete exam set successfully', async () => {
      const examSetId = 'exam-set-123';
      const deletedExamSet = { ...mockExamSet, deletedAt: new Date() };

      mockExamSetService.softDelete.mockResolvedValue(deletedExamSet);

      const result = await controller.softDelete(examSetId);

      expect(result).toEqual(deletedExamSet);
      expect(service.softDelete).toHaveBeenCalledWith(examSetId);
      expect(service.softDelete).toHaveBeenCalledTimes(1);
    });

    it('should return exam set with deletedAt set', async () => {
      const examSetId = 'exam-set-123';
      const deletedExamSet = { ...mockExamSet, deletedAt: new Date() };

      mockExamSetService.softDelete.mockResolvedValue(deletedExamSet);

      const result = await controller.softDelete(examSetId);

      expect(result.deletedAt).toBeDefined();
      expect(result.deletedAt).toBeInstanceOf(Date);
      expect(result.examSetId).toBe('exam-set-123');
    });

    it('should handle not found error when soft deleting', async () => {
      const examSetId = 'non-existent-id';
      const error = new Error('Exam set not found');

      mockExamSetService.softDelete.mockRejectedValue(error);

      await expect(controller.softDelete(examSetId)).rejects.toThrow('Exam set not found');
    });

    it('should handle errors when soft deleting exam set', async () => {
      const examSetId = 'exam-set-123';
      const error = new Error('Database error');

      mockExamSetService.softDelete.mockRejectedValue(error);

      await expect(controller.softDelete(examSetId)).rejects.toThrow('Database error');
    });
  });
});
