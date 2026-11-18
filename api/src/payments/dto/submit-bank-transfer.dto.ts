import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class SubmitBankTransferDto {
  @ApiProperty({
    description: 'Bank transfer teller or reference number',
    example: 'TRF20260101XYZ123',
  })
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  manualReference: string;

  @ApiPropertyOptional({ example: 'First Bank' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  bankName?: string;
}
