import { IsDateString, IsNotEmpty, IsNumber, IsOptional, IsPositive, IsString, IsUrl, MaxLength } from 'class-validator';

export class SubmitPaymentEvidenceDto {
  /** Bank transfer reference / narration. */
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  reference: string;

  /** Amount the client says they paid. Defaults to the balance due. */
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @IsOptional()
  amount?: number;

  /** Date of the transfer (YYYY-MM-DD). */
  @IsDateString()
  @IsOptional()
  paidOn?: string;

  /** Link to a receipt on Google Drive, Dropbox, OneDrive, etc. */
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @IsOptional()
  @MaxLength(1000)
  proofUrl?: string;

  @IsString()
  @IsOptional()
  @MaxLength(1000)
  evidenceNote?: string;
}
