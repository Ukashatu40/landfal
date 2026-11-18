import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsBoolean,
} from 'class-validator';
import { RecommendationType } from '../entities/recommendation.entity';

export class CreateRecommendationDto {
  @ApiProperty({
    description: 'ID of the student this recommendation is for',
    example: 1,
  })
  @IsNumber()
  applicantId: number;

  @ApiPropertyOptional({
    description: 'Application ID to link this recommendation to',
    example: 1,
  })
  @IsOptional()
  @IsNumber()
  applicationId?: number;

  @ApiProperty({
    enum: RecommendationType,
    description: 'Type of recommendation',
    example: RecommendationType.ACADEMIC,
  })
  @IsEnum(RecommendationType)
  recommendationType: RecommendationType;

  @ApiProperty({
    description: 'Recommendation note content',
    example:
      'This student demonstrates exceptional academic performance and leadership qualities...',
  })
  @IsString()
  note: string;

  @ApiPropertyOptional({
    description: 'Whether this recommendation is visible to the student',
    default: true,
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  visibleToStudent?: boolean;

  @ApiPropertyOptional({
    description: 'Internal admin notes (never visible to student)',
    example: 'Discussed with academic board on 2024-03-01.',
  })
  @IsOptional()
  @IsString()
  adminNotes?: string;
}
