import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNumber,
  IsOptional,
  IsString,
  IsDecimal,
  MaxLength,
  Min,
  Max,
  IsArray,
  ValidateNested,
  IsEmail,
  ArrayMaxSize,
  IsInt,
  IsPositive,
} from 'class-validator';
import { Type } from 'class-transformer';

class ReferenceDto {
  @ApiProperty({ example: 'Dr. John Smith' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'jsmith@university.edu' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'University of Lagos' })
  @IsString()
  institution: string;

  @ApiProperty({ example: 'Academic Supervisor' })
  @IsString()
  relationship: string;
}

export class CreateApplicationDto {
  @ApiPropertyOptional({
    description:
      'Scholarship to apply with. Omit to apply to the program directly.',
    example: 1,
  })
  @IsOptional()
  @IsInt()
  @IsPositive()
  scholarshipId?: number;

  @ApiProperty({ description: 'Program ID to apply for', example: 1 })
  @IsInt()
  @IsPositive()
  programId: number;

  @ApiPropertyOptional({ description: 'Personal statement essay' })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  personalStatement?: string;

  @ApiPropertyOptional({
    description: 'Current GPA (0.00 - 4.00)',
    example: 3.75,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(4)
  currentGpa?: number;

  @ApiPropertyOptional({
    description: 'Intended major/field of study',
    example: 'Computer Science',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  intendedMajor?: string;

  @ApiPropertyOptional({
    description: "IDs of the student's own uploaded documents to attach",
    type: [Number],
    example: [3, 7],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsInt({ each: true })
  @IsPositive({ each: true })
  documentIds?: number[];

  @ApiPropertyOptional({
    description: 'Reference contacts',
    type: [ReferenceDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReferenceDto)
  references?: ReferenceDto[];

  @ApiPropertyOptional({
    description: 'Additional scholarship-specific answers',
    example: { 'Why do you deserve this scholarship?': 'Because...' },
  })
  @IsOptional()
  additionalAnswers?: Record<string, string>;
}
