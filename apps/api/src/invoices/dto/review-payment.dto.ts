import { IsIn, IsNumber, IsOptional, IsPositive, IsString, MaxLength } from 'class-validator';

/**
 * Stephen's decision on a payment the client reported:
 * FULL settles the remaining balance, PARTIAL confirms only `amount`, REJECT declines it.
 */
export class ReviewPaymentDto {
  @IsIn(['FULL', 'PARTIAL', 'REJECT'])
  decision: 'FULL' | 'PARTIAL' | 'REJECT';

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @IsOptional()
  amount?: number;

  @IsString()
  @IsOptional()
  @MaxLength(1000)
  note?: string;
}
