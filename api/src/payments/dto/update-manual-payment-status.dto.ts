import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { PaymentStatus } from '../entities/payment.entity';

export class UpdateManualPaymentStatusDto {
  @ApiProperty({
    enum: PaymentStatus,
    description:
      'New status for the manual payment (PAID, FAILED, or REFUNDED)',
    example: PaymentStatus.PAID,
  })
  @IsEnum(PaymentStatus, {
    message: `Status must be one of: ${Object.values(PaymentStatus)
      .filter((s) =>
        [
          PaymentStatus.PAID,
          PaymentStatus.FAILED,
          PaymentStatus.REFUNDED,
        ].includes(s as PaymentStatus),
      )
      .join(', ')}`,
  })
  status: PaymentStatus.PAID | PaymentStatus.FAILED | PaymentStatus.REFUNDED;

  @ApiPropertyOptional({
    description: 'Admin notes about this payment update',
    example: 'Payment confirmed via bank statement dated 2026-04-02.',
  })
  @IsOptional()
  @IsString()
  adminNotes?: string;
}
