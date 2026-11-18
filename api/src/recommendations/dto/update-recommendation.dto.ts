import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';
import { RecommendationType } from '../entities/recommendation.entity';

export class UpdateRecommendationDto {
  @ApiPropertyOptional({
    enum: RecommendationType,
    description: 'Updated recommendation type',
  })
  @IsOptional()
  @IsEnum(RecommendationType)
  recommendationType?: RecommendationType;

  @ApiPropertyOptional({
    description: 'Updated recommendation note content',
    example: 'Updated note with more detail...',
  })
  @IsOptional()
  @IsString()
  note?: string;

  @ApiPropertyOptional({
    description: 'Update visibility to student',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  visibleToStudent?: boolean;

  @ApiPropertyOptional({
    description: 'Internal admin notes',
    example: 'Revised after board review.',
  })
  @IsOptional()
  @IsString()
  adminNotes?: string;
}
