import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNumber, IsOptional, Min } from 'class-validator';
import { Type } from 'class-transformer';
import {
  RecommendationStatus,
  RecommendationType,
} from '../entities/recommendation.entity';

export class QueryRecommendationDto {
  @ApiPropertyOptional({
    enum: RecommendationStatus,
    description: 'Filter by recommendation status',
  })
  @IsOptional()
  @IsEnum(RecommendationStatus)
  status?: RecommendationStatus;

  @ApiPropertyOptional({
    enum: RecommendationType,
    description: 'Filter by recommendation type',
  })
  @IsOptional()
  @IsEnum(RecommendationType)
  recommendationType?: RecommendationType;

  @ApiPropertyOptional({
    description: 'Filter by application ID',
    example: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  applicationId?: number;

  @ApiPropertyOptional({
    description: 'Filter by applicant (student) ID — admin only',
    example: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  applicantId?: number;

  @ApiPropertyOptional({
    description: 'Filter by recommender (admin) ID — admin only',
    example: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  recommenderId?: number;

  @ApiPropertyOptional({ description: 'Page number', example: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Items per page',
    example: 10,
    default: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  limit?: number = 10;
}
