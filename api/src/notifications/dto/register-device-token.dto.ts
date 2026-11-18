import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { DevicePlatform } from '../entities/device-token.entity';

export class RegisterDeviceTokenDto {
  @ApiProperty({
    description: 'Firebase Cloud Messaging (FCM) device token',
    example: 'fxG8kP2mT...',
  })
  @IsString()
  token: string;

  @ApiProperty({
    enum: DevicePlatform,
    description: 'Platform of the device',
    example: DevicePlatform.ANDROID,
  })
  @IsEnum(DevicePlatform)
  platform: DevicePlatform;

  @ApiPropertyOptional({
    description: 'Human-readable device name for identification',
    example: "Bright's Samsung Galaxy S23",
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  deviceName?: string;
}
