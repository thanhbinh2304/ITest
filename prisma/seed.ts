import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcrypt';
import {
  AccountStatusType,
  AccountType,
  ExamAttemptStatus,
  ExamRegistrationStatusType,
  ExamSessionStatus,
  ExamStatus,
  FaceVerificationResult,
  FraudLevel,
  FraudType,
  GenderType,
  GradingStatus,
  QuestionType,
  ResultGradingRole,
  ResultStatus
} from '../src/generated/prisma/enums';
import { PrismaClient } from '../src/generated/prisma/client';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL
});

const prisma = new PrismaClient({ adapter });

const SALT_ROUNDS = 10;

async function main() {
  console.log('Starting ITest database seed...');

  // 1. Roles
  const roleDefs = [
    { roleName: 'ADMIN', description: 'Quản trị viên hệ thống' },
    { roleName: 'TEACHER', description: 'Giảng viên' },
    { roleName: 'STUDENT', description: 'Sinh viên' }
  ] as const;

  const roles: Record<string, string> = {};
  for (const r of roleDefs) {
    const role = await prisma.role.upsert({
      where: { roleName: r.roleName },
      update: { description: r.description, deletedAt: null },
      create: { roleName: r.roleName, description: r.description }
    });
    roles[r.roleName] = role.roleId;
  }

  // 2. Setting singleton
  await prisma.setting.upsert({
    where: { singleton: true },
    update: {},
    create: { singleton: true }
  });

  // 3. Departments
  const deptNames = [
    'Khoa Công nghệ Thông tin và Kinh tế số',
    'Khoa Ngân hàng',
    'Khoa Tài chính'
  ];
  const depts: Record<string, string> = {};
  for (const name of deptNames) {
    const d = await prisma.department.upsert({
      where: { name },
      update: {},
      create: { name }
    });
    depts[name] = d.departmentId;
  }

  const deptIT = depts['Khoa Công nghệ Thông tin và Kinh tế số'];
  const deptBank = depts['Khoa Ngân hàng'];
  const deptFin = depts['Khoa Tài chính'];

  // 4. Courses
  const courseDefs = [
    { name: 'Cơ sở dữ liệu', departmentId: deptIT },
    { name: 'Lập trình Web', departmentId: deptIT },
    { name: 'Mạng máy tính', departmentId: deptIT },
    { name: 'Nghiệp vụ Ngân hàng Thương mại', departmentId: deptBank },
    { name: 'Tài chính Doanh nghiệp', departmentId: deptFin }
  ];
  const courses: Record<string, string> = {};
  for (const c of courseDefs) {
    const course = await prisma.course.upsert({
      where: { name: c.name },
      update: { departmentId: c.departmentId },
      create: c
    });
    courses[c.name] = course.courseId;
  }

  // 5. Admin account
  const adminPassword = await bcrypt.hash('Admin@ITest2026!', SALT_ROUNDS);
  const adminAccount = await prisma.account.upsert({
    where: { username: 'admin' },
    update: { roleId: roles.ADMIN, status: AccountStatusType.ACTIVE, deletedAt: null },
    create: {
      username: 'admin',
      email: 'admin@hvnh.edu.vn',
      password: adminPassword,
      type: AccountType.LOCAL,
      status: AccountStatusType.ACTIVE,
      roleId: roles.ADMIN
    }
  });
  await prisma.profile.upsert({
    where: { accountId: adminAccount.accountId },
    update: { fullName: 'System Admin' },
    create: {
      accountId: adminAccount.accountId,
      fullName: 'System Admin',
      phoneNumber: '0900000001',
      gender: GenderType.MALE
    }
  });

  // 6. Teachers
  const teacherPassword = await bcrypt.hash('Teacher@123', SALT_ROUNDS);
  const teacherDefs = [
    {
      username: 'gv001',
      teacherCode: 'GV001',
      email: 'minhnv@hvnh.edu.vn',
      fullName: 'TS. Nguyễn Văn Minh',
      phoneNumber: '0912345001',
      gender: GenderType.MALE,
      dateOfBirth: new Date('1984-05-12'),
      departmentId: deptIT,
      courses: ['Cơ sở dữ liệu', 'Lập trình Web']
    },
    {
      username: 'gv002',
      teacherCode: 'GV002',
      email: 'lantt@hvnh.edu.vn',
      fullName: 'ThS. Trần Thị Lan',
      phoneNumber: '0912345002',
      gender: GenderType.FEMALE,
      dateOfBirth: new Date('1989-11-20'),
      departmentId: deptIT,
      courses: ['Lập trình Web', 'Mạng máy tính']
    },
    {
      username: 'gv003',
      teacherCode: 'GV003',
      email: 'namlh@hvnh.edu.vn',
      fullName: 'TS. Lê Hoàng Nam',
      phoneNumber: '0912345003',
      gender: GenderType.MALE,
      dateOfBirth: new Date('1982-03-08'),
      departmentId: deptBank,
      courses: ['Nghiệp vụ Ngân hàng Thương mại', 'Tài chính Doanh nghiệp']
    }
  ];

  const teacherMap: Record<string, { teacherId: string; accountId: string }> = {};
  for (const t of teacherDefs) {
    const acc = await prisma.account.upsert({
      where: { username: t.username },
      update: {
        email: t.email,
        roleId: roles.TEACHER,
        status: AccountStatusType.ACTIVE,
        deletedAt: null
      },
      create: {
        username: t.username,
        email: t.email,
        password: teacherPassword,
        type: AccountType.LOCAL,
        status: AccountStatusType.ACTIVE,
        roleId: roles.TEACHER
      }
    });

    await prisma.profile.upsert({
      where: { accountId: acc.accountId },
      update: { fullName: t.fullName, phoneNumber: t.phoneNumber, gender: t.gender, dateOfBirth: t.dateOfBirth },
      create: {
        accountId: acc.accountId,
        fullName: t.fullName,
        phoneNumber: t.phoneNumber,
        gender: t.gender,
        dateOfBirth: t.dateOfBirth
      }
    });

    const teacher = await prisma.teacher.upsert({
      where: { accountId: acc.accountId },
      update: { teacherCode: t.teacherCode, departmentId: t.departmentId },
      create: {
        accountId: acc.accountId,
        teacherCode: t.teacherCode,
        departmentId: t.departmentId
      }
    });

    teacherMap[t.teacherCode] = { teacherId: teacher.teacherId, accountId: acc.accountId };

    for (const courseName of t.courses) {
      await prisma.teacherCourse.upsert({
        where: {
          teacherId_courseId: {
            teacherId: teacher.teacherId,
            courseId: courses[courseName]
          }
        },
        update: {},
        create: {
          teacherId: teacher.teacherId,
          courseId: courses[courseName]
        }
      });
    }
  }

  // 7. Students
  const studentPassword = await bcrypt.hash('Student@123', SALT_ROUNDS);
  const studentDefs = [
    {
      username: '26a4041001',
      studentCode: '26A4041001',
      email: '26a4041001@hvnh.edu.vn',
      fullName: 'Nguyễn Minh Anh',
      phoneNumber: '0981000001',
      gender: GenderType.FEMALE,
      dateOfBirth: new Date('2005-02-14'),
      departmentId: deptIT,
      enrollmentYear: 2023
    },
    {
      username: '26a4041002',
      studentCode: '26A4041002',
      email: '26a4041002@hvnh.edu.vn',
      fullName: 'Trần Đức Huy',
      phoneNumber: '0981000002',
      gender: GenderType.MALE,
      dateOfBirth: new Date('2005-07-22'),
      departmentId: deptIT,
      enrollmentYear: 2023
    },
    {
      username: '26a4041003',
      studentCode: '26A4041003',
      email: '26a4041003@hvnh.edu.vn',
      fullName: 'Lê Thu Thảo',
      phoneNumber: '0981000003',
      gender: GenderType.FEMALE,
      dateOfBirth: new Date('2005-09-10'),
      departmentId: deptIT,
      enrollmentYear: 2023
    },
    {
      username: '26a4041004',
      studentCode: '26A4041004',
      email: '26a4041004@hvnh.edu.vn',
      fullName: 'Phạm Quốc Bảo',
      phoneNumber: '0981000004',
      gender: GenderType.MALE,
      dateOfBirth: new Date('2005-04-03'),
      departmentId: deptBank,
      enrollmentYear: 2023
    },
    {
      username: '26a4041005',
      studentCode: '26A4041005',
      email: '26a4041005@hvnh.edu.vn',
      fullName: 'Vũ Thị Ngọc Mai',
      phoneNumber: '0981000005',
      gender: GenderType.FEMALE,
      dateOfBirth: new Date('2006-01-19'),
      departmentId: deptBank,
      enrollmentYear: 2024
    },
    {
      username: '26a4041006',
      studentCode: '26A4041006',
      email: '26a4041006@hvnh.edu.vn',
      fullName: 'Hoàng Gia Khánh',
      phoneNumber: '0981000006',
      gender: GenderType.MALE,
      dateOfBirth: new Date('2006-08-28'),
      departmentId: deptFin,
      enrollmentYear: 2024
    }
  ];

  const studentMap: Record<string, { studentId: string; accountId: string; fullName: string; dateOfBirth: Date }> = {};
  for (const s of studentDefs) {
    const acc = await prisma.account.upsert({
      where: { username: s.username },
      update: {
        email: s.email,
        roleId: roles.STUDENT,
        status: AccountStatusType.ACTIVE,
        deletedAt: null
      },
      create: {
        username: s.username,
        email: s.email,
        password: studentPassword,
        type: AccountType.LOCAL,
        status: AccountStatusType.ACTIVE,
        roleId: roles.STUDENT
      }
    });

    await prisma.profile.upsert({
      where: { accountId: acc.accountId },
      update: { fullName: s.fullName, phoneNumber: s.phoneNumber, gender: s.gender, dateOfBirth: s.dateOfBirth },
      create: {
        accountId: acc.accountId,
        fullName: s.fullName,
        phoneNumber: s.phoneNumber,
        gender: s.gender,
        dateOfBirth: s.dateOfBirth
      }
    });

    const student = await prisma.student.upsert({
      where: { accountId: acc.accountId },
      update: { studentCode: s.studentCode, departmentId: s.departmentId, enrollmentYear: s.enrollmentYear },
      create: {
        accountId: acc.accountId,
        studentCode: s.studentCode,
        departmentId: s.departmentId,
        enrollmentYear: s.enrollmentYear
      }
    });

    studentMap[s.studentCode] = {
      studentId: student.studentId,
      accountId: acc.accountId,
      fullName: s.fullName,
      dateOfBirth: s.dateOfBirth
    };
  }

  // 8. ExamSets
  const examSetDb = await prisma.examSet.upsert({
    where: { name_courseId: { name: 'Bộ đề Cơ sở dữ liệu HK1 2026-2027', courseId: courses['Cơ sở dữ liệu'] } },
    update: { deletedAt: null },
    create: {
      name: 'Bộ đề Cơ sở dữ liệu HK1 2026-2027',
      courseId: courses['Cơ sở dữ liệu'],
      createdBy: teacherMap['GV001'].accountId
    }
  });

  const examSetWeb = await prisma.examSet.upsert({
    where: { name_courseId: { name: 'Bộ đề Lập trình Web HK1 2026-2027', courseId: courses['Lập trình Web'] } },
    update: { deletedAt: null },
    create: {
      name: 'Bộ đề Lập trình Web HK1 2026-2027',
      courseId: courses['Lập trình Web'],
      createdBy: teacherMap['GV002'].accountId
    }
  });

  const examSetBank = await prisma.examSet.upsert({
    where: {
      name_courseId: {
        name: 'Bộ đề Nghiệp vụ NHTM HK1 2026-2027',
        courseId: courses['Nghiệp vụ Ngân hàng Thương mại']
      }
    },
    update: { deletedAt: null },
    create: {
      name: 'Bộ đề Nghiệp vụ NHTM HK1 2026-2027',
      courseId: courses['Nghiệp vụ Ngân hàng Thương mại'],
      createdBy: teacherMap['GV003'].accountId
    }
  });

  // 9. Exams + Parts + QuestionGroups + Questions + QuestionAnswers
  const examDb = await prisma.exam.upsert({
    where: { title: 'Đề thi giữa kỳ Cơ sở dữ liệu - Mã 101' },
    update: { status: ExamStatus.ACCEPTED, deletedAt: null },
    create: {
      title: 'Đề thi giữa kỳ Cơ sở dữ liệu - Mã 101',
      examCodes: ['101', '102'],
      objectKey: 'seed/csdl-101.pdf',
      examSetId: examSetDb.examSetId,
      createdBy: teacherMap['GV001'].accountId,
      status: ExamStatus.ACCEPTED,
      hasEssay: false
    }
  });

  const dbQuestionsData = [
    {
      num: 1,
      content: 'Khóa chính (Primary Key) trong mô hình quan hệ có đặc điểm nào sau đây?',
      options: [
        { label: 'A', text: 'Có thể chứa giá trị NULL' },
        { label: 'B', text: 'Duy nhất và không được chứa giá trị NULL' },
        { label: 'C', text: 'Chỉ gồm đúng một thuộc tính' },
        { label: 'D', text: 'Có thể trùng lặp giữa các bộ dữ liệu' }
      ],
      correct: ['B'],
      points: 2
    },
    {
      num: 2,
      content: 'Câu lệnh SQL nào dùng để lọc kết quả sau khi đã nhóm bằng GROUP BY?',
      options: [
        { label: 'A', text: 'WHERE' },
        { label: 'B', text: 'ORDER BY' },
        { label: 'C', text: 'HAVING' },
        { label: 'D', text: 'DISTINCT' }
      ],
      correct: ['C'],
      points: 2
    },
    {
      num: 3,
      content: 'Chuẩn 3NF (Third Normal Form) yêu cầu quan hệ ở 2NF và không có loại phụ thuộc nào?',
      options: [
        { label: 'A', text: 'Phụ thuộc hàm bắc cầu vào khóa chính' },
        { label: 'B', text: 'Phụ thuộc hàm đầy đủ' },
        { label: 'C', text: 'Khóa ngoại tham chiếu bảng khác' },
        { label: 'D', text: 'Thuộc tính đơn trị' }
      ],
      correct: ['A'],
      points: 2
    },
    {
      num: 4,
      content: 'Thuộc tính "A" trong ACID của giao dịch (Transaction) đại diện cho điều gì?',
      options: [
        { label: 'A', text: 'Availability' },
        { label: 'B', text: 'Atomicity' },
        { label: 'C', text: 'Authorization' },
        { label: 'D', text: 'Aggregation' }
      ],
      correct: ['B'],
      points: 2
    },
    {
      num: 5,
      content: 'Loại chỉ mục (Index) mặc định phổ biến nhất trong PostgreSQL là gì?',
      options: [
        { label: 'A', text: 'Hash Index' },
        { label: 'B', text: 'GIN Index' },
        { label: 'C', text: 'B-Tree Index' },
        { label: 'D', text: 'BRIN Index' }
      ],
      correct: ['C'],
      points: 2
    }
  ];

  const dbPart = await prisma.part.upsert({
    where: { examId_partIndex: { examId: examDb.examId, partIndex: 1 } },
    update: {},
    create: {
      examId: examDb.examId,
      partIndex: 1,
      content: 'Phần 1: Trắc nghiệm Cơ sở dữ liệu (10 điểm)',
      mediaUrls: []
    }
  });

  let dbGroup = await prisma.questionGroup.findFirst({ where: { partId: dbPart.partId, groupIndex: 1 } });
  if (!dbGroup) {
    dbGroup = await prisma.questionGroup.create({
      data: {
        partId: dbPart.partId,
        groupIndex: 1,
        instruction: 'Chọn một đáp án đúng nhất cho mỗi câu hỏi dưới đây.',
        mediaUrls: []
      }
    });
  }

  const dbQuestionIds: string[] = [];
  for (const q of dbQuestionsData) {
    const question = await prisma.question.upsert({
      where: { groupId_questionNumber: { groupId: dbGroup.groupId, questionNumber: q.num } },
      update: { content: q.content, options: q.options },
      create: {
        groupId: dbGroup.groupId,
        questionNumber: q.num,
        questionType: QuestionType.SINGLE_CHOICE,
        content: q.content,
        options: q.options
      }
    });
    dbQuestionIds.push(question.questionId);

    await prisma.questionAnswer.upsert({
      where: { questionId: question.questionId },
      update: { correctAnswer: q.correct, points: q.points },
      create: {
        examId: examDb.examId,
        questionId: question.questionId,
        correctAnswer: q.correct,
        points: q.points
      }
    });
  }

  // Exam 2: Web (ACCEPTED, hasEssay: true)
  const examWeb = await prisma.exam.upsert({
    where: { title: 'Đề thi cuối kỳ Lập trình Web - Mã 201' },
    update: { status: ExamStatus.ACCEPTED, deletedAt: null },
    create: {
      title: 'Đề thi cuối kỳ Lập trình Web - Mã 201',
      examCodes: ['201', '202'],
      objectKey: 'seed/web-201.pdf',
      examSetId: examSetWeb.examSetId,
      createdBy: teacherMap['GV002'].accountId,
      status: ExamStatus.ACCEPTED,
      hasEssay: true
    }
  });

  const webPart1 = await prisma.part.upsert({
    where: { examId_partIndex: { examId: examWeb.examId, partIndex: 1 } },
    update: {},
    create: { examId: examWeb.examId, partIndex: 1, content: 'Phần 1: Trắc nghiệm (6 điểm)', mediaUrls: [] }
  });
  let webGroup1 = await prisma.questionGroup.findFirst({ where: { partId: webPart1.partId, groupIndex: 1 } });
  if (!webGroup1) {
    webGroup1 = await prisma.questionGroup.create({
      data: { partId: webPart1.partId, groupIndex: 1, instruction: 'Chọn đáp án đúng nhất.', mediaUrls: [] }
    });
  }
  const webMcq = [
    {
      num: 1,
      content: 'Mã trạng thái HTTP 401 mang ý nghĩa nào?',
      options: [
        { label: 'A', text: 'Unauthorized (Chưa xác thực)' },
        { label: 'B', text: 'Forbidden (Không đủ quyền)' },
        { label: 'C', text: 'Not Found' },
        { label: 'D', text: 'Method Not Allowed' }
      ],
      correct: ['A'],
      points: 2
    },
    {
      num: 2,
      content: 'Thuộc tính Cookie nào giúp ngăn JavaScript phía client đọc cookie?',
      options: [
        { label: 'A', text: 'SameSite' },
        { label: 'B', text: 'HttpOnly' },
        { label: 'C', text: 'Max-Age' },
        { label: 'D', text: 'Path' }
      ],
      correct: ['B'],
      points: 2
    },
    {
      num: 3,
      content: 'Phương thức HTTP nào vừa an toàn (safe) vừa lũy đẳng (idempotent)?',
      options: [
        { label: 'A', text: 'POST' },
        { label: 'B', text: 'PATCH' },
        { label: 'C', text: 'GET' },
        { label: 'D', text: 'DELETE' }
      ],
      correct: ['C'],
      points: 2
    }
  ];
  for (const q of webMcq) {
    const question = await prisma.question.upsert({
      where: { groupId_questionNumber: { groupId: webGroup1.groupId, questionNumber: q.num } },
      update: { content: q.content, options: q.options },
      create: {
        groupId: webGroup1.groupId,
        questionNumber: q.num,
        questionType: QuestionType.SINGLE_CHOICE,
        content: q.content,
        options: q.options
      }
    });
    await prisma.questionAnswer.upsert({
      where: { questionId: question.questionId },
      update: { correctAnswer: q.correct, points: q.points },
      create: { examId: examWeb.examId, questionId: question.questionId, correctAnswer: q.correct, points: q.points }
    });
  }

  const webPart2 = await prisma.part.upsert({
    where: { examId_partIndex: { examId: examWeb.examId, partIndex: 2 } },
    update: {},
    create: { examId: examWeb.examId, partIndex: 2, content: 'Phần 2: Tự luận (4 điểm)', mediaUrls: [] }
  });
  let webGroup2 = await prisma.questionGroup.findFirst({ where: { partId: webPart2.partId, groupIndex: 1 } });
  if (!webGroup2) {
    webGroup2 = await prisma.questionGroup.create({
      data: { partId: webPart2.partId, groupIndex: 1, instruction: 'Trình bày ngắn gọn, rõ ràng.', mediaUrls: [] }
    });
  }
  const webEssay = await prisma.question.upsert({
    where: { groupId_questionNumber: { groupId: webGroup2.groupId, questionNumber: 4 } },
    update: {},
    create: {
      groupId: webGroup2.groupId,
      questionNumber: 4,
      questionType: QuestionType.ESSAY,
      content: 'Trình bày cơ chế hoạt động của Access Token và Refresh Token trong xác thực JWT.',
      options: []
    }
  });
  await prisma.questionAnswer.upsert({
    where: { questionId: webEssay.questionId },
    update: {},
    create: {
      examId: examWeb.examId,
      questionId: webEssay.questionId,
      correctAnswer: ['Access Token ngắn hạn dùng gọi API; Refresh Token dài hạn lưu HttpOnly cookie để cấp lại Access Token.'],
      points: 4
    }
  });

  // Exam 3: Banking (PENDING — để Admin test duyệt đề)
  await prisma.exam.upsert({
    where: { title: 'Đề thi Nghiệp vụ NHTM - Mã 301' },
    update: { deletedAt: null },
    create: {
      title: 'Đề thi Nghiệp vụ NHTM - Mã 301',
      examCodes: ['301'],
      objectKey: 'seed/nhtm-301.pdf',
      examSetId: examSetBank.examSetId,
      createdBy: teacherMap['GV003'].accountId,
      status: ExamStatus.PENDING,
      hasEssay: false
    }
  });

  // 10. ExamSessions + ExamSessionTeachers + ExamRegistrations + Attempts + Results
  const now = new Date();
  const yesterday = new Date(now.getTime() - 24 * 3600 * 1000);
  const tomorrow = new Date(now.getTime() + 24 * 3600 * 1000);

  // Ca 1: FINISHED
  const session1 = await prisma.examSession.upsert({
    where: { examSessionCode: 'CSDL-2026-CA1' },
    update: {},
    create: {
      examSessionCode: 'CSDL-2026-CA1',
      examSetId: examSetDb.examSetId,
      date: yesterday,
      room: 'A201',
      duration: 60,
      status: ExamSessionStatus.FINISHED,
      isCameraRequired: true,
      isLocked: true,
      createdBy: adminAccount.accountId
    }
  });

  // Ca 2: NOT_STARTED (sẵn sàng mở ca thi mới)
  const session2 = await prisma.examSession.upsert({
    where: { examSessionCode: 'WEB-2026-CA2' },
    update: {},
    create: {
      examSessionCode: 'WEB-2026-CA2',
      examSetId: examSetWeb.examSetId,
      date: tomorrow,
      room: 'B305',
      duration: 90,
      status: ExamSessionStatus.NOT_STARTED,
      isCameraRequired: true,
      isLocked: false,
      createdBy: adminAccount.accountId
    }
  });

  // Ca 3: IN_PROGRESS (đang thi)
  const session3 = await prisma.examSession.upsert({
    where: { examSessionCode: 'CSDL-2026-CA3' },
    update: {},
    create: {
      examSessionCode: 'CSDL-2026-CA3',
      examSetId: examSetDb.examSetId,
      date: now,
      room: 'A203',
      duration: 60,
      status: ExamSessionStatus.IN_PROGRESS,
      isCameraRequired: false,
      isLocked: false,
      createdBy: adminAccount.accountId
    }
  });

  // Assign teachers to sessions
  const sessionTeacherPairs = [
    { examSessionId: session1.examSessionId, teacherId: teacherMap['GV001'].teacherId },
    { examSessionId: session2.examSessionId, teacherId: teacherMap['GV001'].teacherId },
    { examSessionId: session2.examSessionId, teacherId: teacherMap['GV002'].teacherId },
    { examSessionId: session3.examSessionId, teacherId: teacherMap['GV001'].teacherId }
  ];
  for (const st of sessionTeacherPairs) {
    await prisma.examSessionTeacher.upsert({
      where: { examSessionId_teacherId: st },
      update: {},
      create: st
    });
  }

  // Registrations
  const regDefs = [
    { sessionId: session1.examSessionId, code: '26A4041001', candidateNumber: 'SBD001', passed: true },
    { sessionId: session1.examSessionId, code: '26A4041002', candidateNumber: 'SBD002', passed: true },
    { sessionId: session1.examSessionId, code: '26A4041003', candidateNumber: 'SBD003', passed: false },
    { sessionId: session2.examSessionId, code: '26A4041001', candidateNumber: 'SBD101', passed: true },
    { sessionId: session2.examSessionId, code: '26A4041002', candidateNumber: 'SBD102', passed: true },
    { sessionId: session2.examSessionId, code: '26A4041003', candidateNumber: 'SBD103', passed: true },
    { sessionId: session2.examSessionId, code: '26A4041004', candidateNumber: 'SBD104', passed: true },
    { sessionId: session3.examSessionId, code: '26A4041004', candidateNumber: 'SBD201', passed: true },
    { sessionId: session3.examSessionId, code: '26A4041005', candidateNumber: 'SBD202', passed: true },
    { sessionId: session3.examSessionId, code: '26A4041006', candidateNumber: 'SBD203', passed: true }
  ];
  for (const reg of regDefs) {
    const st = studentMap[reg.code];
    await prisma.examRegistration.upsert({
      where: { studentCode_examSessionId: { studentCode: reg.code, examSessionId: reg.sessionId } },
      update: {},
      create: {
        studentCode: reg.code,
        fullName: st.fullName,
        dateOfBirth: st.dateOfBirth,
        examSessionId: reg.sessionId,
        status: ExamRegistrationStatusType.REGISTERED,
        faceVerificationResult: reg.passed ? FaceVerificationResult.PASSED : null,
        isAccessGranted: reg.passed,
        candidateNumber: reg.candidateNumber
      }
    });
  }

  // Completed Attempts & Published Results for Session 1
  const attempt1 = await prisma.examAttempt.upsert({
    where: {
      studentId_examSessionId: {
        studentId: studentMap['26A4041001'].studentId,
        examSessionId: session1.examSessionId
      }
    },
    update: {},
    create: {
      studentId: studentMap['26A4041001'].studentId,
      examSessionId: session1.examSessionId,
      examId: examDb.examId,
      examCode: '101',
      status: ExamAttemptStatus.COMPLETED,
      warningCount: 0,
      ip: '192.168.1.10',
      startTime: yesterday,
      endTime: new Date(yesterday.getTime() + 45 * 60 * 1000),
      consumedTime: 2700
    }
  });

  const attempt2 = await prisma.examAttempt.upsert({
    where: {
      studentId_examSessionId: {
        studentId: studentMap['26A4041002'].studentId,
        examSessionId: session1.examSessionId
      }
    },
    update: {},
    create: {
      studentId: studentMap['26A4041002'].studentId,
      examSessionId: session1.examSessionId,
      examId: examDb.examId,
      examCode: '102',
      status: ExamAttemptStatus.COMPLETED,
      warningCount: 1,
      fraudLevel: FraudLevel.LOW,
      ip: '192.168.1.11',
      startTime: yesterday,
      endTime: new Date(yesterday.getTime() + 52 * 60 * 1000),
      consumedTime: 3120
    }
  });

  // Student answers for attempt1 (all 5 right = 10đ) & attempt2 (4/5 right = 8đ)
  const answers1 = ['B', 'C', 'A', 'B', 'C'];
  const answers2 = ['B', 'C', 'A', 'A', 'C'];
  for (let i = 0; i < dbQuestionIds.length; i++) {
    await prisma.studentAnswer.upsert({
      where: { examAttemptId_questionId: { examAttemptId: attempt1.examAttemptId, questionId: dbQuestionIds[i] } },
      update: { answerText: answers1[i] },
      create: { examAttemptId: attempt1.examAttemptId, questionId: dbQuestionIds[i], answerText: answers1[i], fileUrls: [] }
    });
    await prisma.studentAnswer.upsert({
      where: { examAttemptId_questionId: { examAttemptId: attempt2.examAttemptId, questionId: dbQuestionIds[i] } },
      update: { answerText: answers2[i] },
      create: { examAttemptId: attempt2.examAttemptId, questionId: dbQuestionIds[i], answerText: answers2[i], fileUrls: [] }
    });
  }

  const res1 = await prisma.result.upsert({
    where: { examAttemptId: attempt1.examAttemptId },
    update: {},
    create: {
      examAttemptId: attempt1.examAttemptId,
      status: ResultStatus.PUBLISHED,
      scoreDetail: { totalScore: 10, objectiveScore: 10, essayScore: 0, correctCount: 5, totalQuestions: 5 }
    }
  });
  const res2 = await prisma.result.upsert({
    where: { examAttemptId: attempt2.examAttemptId },
    update: {},
    create: {
      examAttemptId: attempt2.examAttemptId,
      status: ResultStatus.PUBLISHED,
      scoreDetail: { totalScore: 8, objectiveScore: 8, essayScore: 0, correctCount: 4, totalQuestions: 5 }
    }
  });

  await prisma.resultGrading.upsert({
    where: {
      resultId_teacherId_role: {
        resultId: res1.resultId,
        teacherId: teacherMap['GV001'].teacherId,
        role: ResultGradingRole.FINAL_APPROVER
      }
    },
    update: {},
    create: {
      resultId: res1.resultId,
      teacherId: teacherMap['GV001'].teacherId,
      role: ResultGradingRole.FINAL_APPROVER,
      status: GradingStatus.COMPLETED,
      totalScore: 10,
      scoreDetail: { totalScore: 10 },
      comment: 'Bài làm xuất sắc'
    }
  });
  await prisma.resultGrading.upsert({
    where: {
      resultId_teacherId_role: {
        resultId: res2.resultId,
        teacherId: teacherMap['GV001'].teacherId,
        role: ResultGradingRole.FINAL_APPROVER
      }
    },
    update: {},
    create: {
      resultId: res2.resultId,
      teacherId: teacherMap['GV001'].teacherId,
      role: ResultGradingRole.FINAL_APPROVER,
      status: GradingStatus.COMPLETED,
      totalScore: 8,
      scoreDetail: { totalScore: 8 },
      comment: 'Làm tốt, nhầm 1 câu về ACID'
    }
  });

  // In-progress attempt + 1 FraudDetail in Session 3
  const attempt3 = await prisma.examAttempt.upsert({
    where: {
      studentId_examSessionId: {
        studentId: studentMap['26A4041004'].studentId,
        examSessionId: session3.examSessionId
      }
    },
    update: {},
    create: {
      studentId: studentMap['26A4041004'].studentId,
      examSessionId: session3.examSessionId,
      examId: examDb.examId,
      examCode: '101',
      status: ExamAttemptStatus.IN_PROGRESS,
      warningCount: 1,
      fraudLevel: FraudLevel.LOW,
      ip: '192.168.1.24',
      startTime: now,
      consumedTime: 300
    }
  });

  const existingFraud = await prisma.fraudDetail.findFirst({ where: { examAttemptId: attempt3.examAttemptId } });
  if (!existingFraud) {
    await prisma.fraudDetail.create({
      data: {
        examAttemptId: attempt3.examAttemptId,
        fraudType: FraudType.TAB_SWITCHING
      }
    });
  }

  console.log('ITest database seed completed successfully!');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
