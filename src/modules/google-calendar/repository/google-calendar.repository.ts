import { GoogleTokens } from '../types/google-calendar.types';

/**
 * Interface abstrata para o repositório de tokens do Google Calendar
 * Permite implementações diversas (in-memory, MongoDB, Postgres, etc.)
 */
export abstract class GoogleCalendarRepository {
  /**
   * Salva ou atualiza os tokens OAuth2 de um usuário
   * @param tokens - Tokens do Google OAuth2
   */
  abstract saveTokens(tokens: GoogleTokens): Promise<void>;

  /**
   * Busca os tokens OAuth2 de um usuário
   * @param userId - ID do usuário
   * @returns Tokens do usuário ou null se não encontrado
   */
  abstract getTokens(userId: string): Promise<GoogleTokens | null>;

  /**
   * Remove os tokens OAuth2 de um usuário
   * @param userId - ID do usuário
   */
  abstract deleteTokens(userId: string): Promise<void>;

  /**
   * Verifica se um usuário possui tokens salvos
   * @param userId - ID do usuário
   * @returns true se o usuário tem tokens, false caso contrário
   */
  abstract hasTokens(userId: string): Promise<boolean>;
}
