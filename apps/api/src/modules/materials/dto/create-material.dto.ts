import { MaterialType } from '@prisma/client';
import { IsEnum, IsOptional, IsString, IsUrl } from 'class-validator';

export class CreateMaterialDto {
  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsEnum(MaterialType)
  type: MaterialType;

  // `javascript:` w linku to stored XSS u każdego, kto otworzy materiał.
  // `fileKey` celowo nie jest polem DTO: ustawia go wyłącznie upload — podany
  // przez klienta pozwalał czytać i kasować cudze pliki.
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  url: string;
}
