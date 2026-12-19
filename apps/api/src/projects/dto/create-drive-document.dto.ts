import { IsString, IsNotEmpty, IsOptional, IsEnum, MaxLength } from 'class-validator';

export enum DriveDocumentCategoryDto {
  BRIEF = 'BRIEF',
  SPECIFICATION = 'SPECIFICATION',
  BRAND_GUIDELINES = 'BRAND_GUIDELINES',
  CONTRACT = 'CONTRACT',
  CONTENT = 'CONTENT',
  MEDIA = 'MEDIA',
  DESIGN = 'DESIGN',
  DELIVERABLE = 'DELIVERABLE',
  OTHER = 'OTHER',
}

/** A shared link to project files on Google Drive, Dropbox, OneDrive, WeTransfer, etc. */
export class CreateDriveDocumentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  title!: string;

  /** Validated further by the service (https only, no embedded credentials). */
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  driveUrl!: string;

  @IsEnum(DriveDocumentCategoryDto)
  @IsOptional()
  category?: DriveDocumentCategoryDto = DriveDocumentCategoryDto.OTHER;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  sharedStatusNote?: string;
}
