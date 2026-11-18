import { toBoolean } from '../../common/transformers/normalize.transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { CurrencyCode } from '../../scholarship/entities/enums/scholarship.enums';

export class FilterProgramDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Matches the course name' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  schoolId?: number;

  @ApiPropertyOptional({ example: 1, description: "The school's country" })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  countryId?: number;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  degreeTypeId?: number;

  @ApiPropertyOptional({ example: 'September' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  intake?: string;

  @ApiPropertyOptional({ enum: CurrencyCode })
  @IsOptional()
  @IsEnum(CurrencyCode)
  currency?: CurrencyCode;

  @ApiPropertyOptional({ example: 20000, description: 'Maximum tuition fee' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxTuition?: number;

  @ApiPropertyOptional({
    description:
      'Admin only: filter by active flag. Ignored on the public list.',
  })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  isActive?: boolean;
}
