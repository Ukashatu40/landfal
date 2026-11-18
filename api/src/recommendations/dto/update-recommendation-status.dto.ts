import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { RecommendationStatus } from '../entities/recommendation.entity';

export class UpdateRecommendationStatusDto {
  @ApiProperty({
    enum: [
      RecommendationStatus.SUBMITTED,
      RecommendationStatus.ACCEPTED,
      RecommendationStatus.REJECTED,
    ],
    description: 'New status for the recommendation',
    example: RecommendationStatus.ACCEPTED,
  })
  @IsEnum(RecommendationStatus, {
    message: 'Status must be one of: SUBMITTED, ACCEPTED, or REJECTED',
  })
  status:
    | RecommendationStatus.SUBMITTED
    | RecommendationStatus.ACCEPTED
    | RecommendationStatus.REJECTED;

  @ApiPropertyOptional({
    description: 'Reason for rejection — recommended when status is REJECTED',
    example: 'The recommendation does not meet the required academic standard.',
  })
  @IsOptional()
  @IsString()
  rejectionReason?: string;
}
