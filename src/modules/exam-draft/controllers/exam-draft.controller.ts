import { Controller } from '@nestjs/common';

import { ExamDraftService } from '../services/exam-draft.service';

@Controller('exam-draft')
export class ExamDraftController {
  constructor(private readonly examDraftService: ExamDraftService) {}
}
