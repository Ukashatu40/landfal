import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  Length,
  Matches,
} from 'class-validator';
import { normalizeEmail } from 'src/common/transformers/normalize.transformer';

export class VerifyEmailDto {
  @ApiProperty({ example: 'jane.doe@example.com' })
  @Transform(normalizeEmail)
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @IsNotEmpty()
  email: string;

  @ApiProperty({
    description: 'Token from the verification link sent by email',
    example: 'f3a9c1…',
  })
  @IsString()
  @Length(64, 64, { message: 'Invalid verification token' })
  @Matches(/^[a-f0-9]{64}$/i, { message: 'Invalid verification token' })
  token: string;
}
