import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { PaymentCurrency, PaymentType } from '../entities/payment.entity';

/** A payment request raised by staff; the student then pays exactly this amount. */
export class CreateInvoiceDto {
  @ApiProperty({ description: 'Student the invoice is for', example: 12 })
  @IsInt()
  @IsPositive()
  userId: number;

  @ApiPropertyOptional({
    description: "One of the student's applications",
    example: 5,
  })
  @IsOptional()
  @IsInt()
  @IsPositive()
  applicationId?: number;

  @ApiProperty({ enum: PaymentType, example: PaymentType.APPLICATION_FEE })
  @IsEnum(PaymentType)
  paymentType: PaymentType;

  @ApiProperty({
    description:
      'Amount in minor units (kobo for NGN, cents for USD/GBP/EUR/CAD/AUD)',
    example: 5000000,
  })
  @IsInt()
  @Min(100)
  amount: number;

  @ApiProperty({ enum: PaymentCurrency, example: PaymentCurrency.NGN })
  @IsEnum(PaymentCurrency)
  currency: PaymentCurrency;

  @ApiPropertyOptional({ example: 'Application fee for MSc Data Science' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;
}
