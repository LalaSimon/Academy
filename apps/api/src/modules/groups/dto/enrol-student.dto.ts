import { IsDateString, IsOptional, Matches } from 'class-validator';

export class EnrolStudentDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString()
  billFrom?: string;
}
