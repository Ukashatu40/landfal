import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class VerifyPaymentDto {
  @ApiProperty({
    description:
      'For Paystack: the reference string. For Stripe: the PaymentIntent ID (pi_xxxxx).',
    example: 'lf_pst_1711800000000_abc123',
  })
  @IsString()
  @IsNotEmpty()
  reference: string;
}
