// student.controller.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { StudentController } from 'modules/student/controllers/student.controller';
import { StudentService } from 'modules/student/services/student.service';

describe('StudentController', () => {
  let controller: StudentController;
  let service: StudentService;

  const mockStudentService = {
    update: jest.fn()
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StudentController],
      providers: [
        {
          provide: StudentService,
          useValue: mockStudentService
        }
      ]
    }).compile();

    controller = module.get<StudentController>(StudentController);
    service = module.get<StudentService>(StudentService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ============================================
  // BASIC SETUP TESTS
  // ============================================
  describe('setup', () => {
    it('should be defined', () => {
      expect(controller).toBeDefined();
      expect(service).toBeDefined();
    });
  });
});
