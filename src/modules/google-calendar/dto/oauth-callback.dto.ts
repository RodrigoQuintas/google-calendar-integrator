import { IsString, IsNotEmpty } from 'class-validator';

/**
 * DTO para o callback OAuth2 do Google
 */
export class OAuthCallbackDto {
  /**
   * Código de autorização retornado pelo Google
   */
  @IsString()
  @IsNotEmpty()
  code: string;

  /**
   * State para validação CSRF (opcional mas recomendado)
   */
  @IsString()
  state?: string;
}
