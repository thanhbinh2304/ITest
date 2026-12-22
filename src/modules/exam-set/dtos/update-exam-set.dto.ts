import { PartialType } from '@nestjs/mapped-types';

import { CreateExamSetDto } from './create-exam-set.dto';

export class UpdateExamSetDto extends PartialType(CreateExamSetDto) {}
