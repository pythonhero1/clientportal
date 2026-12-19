import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateProjectUpdateDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(140)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  done?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  next?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  needsFromClient?: string;
}
