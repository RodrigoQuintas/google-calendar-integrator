import { Injectable, Logger } from '@nestjs/common';
import { GoogleTokens } from '../types/google-calendar.types';
import { GoogleCalendarRepository } from './google-calendar.repository';

/**
 * Implementação em memória do repositório de tokens
 *
 * ⚠️ ATENÇÃO: Esta implementação é apenas para desenvolvimento/teste
 * Em produção, substitua por uma implementação persistente (MongoDB, Postgres, etc.)
 *
 * Características:
 * - Armazena tokens em memória (perdidos ao reiniciar a aplicação)
 * - Adequado para desenvolvimento e testes
 * - Não escalável horizontalmente
 */
@Injectable()
export class InMemoryGoogleCalendarRepository extends GoogleCalendarRepository {
  private readonly logger = new Logger(InMemoryGoogleCalendarRepository.name);
  private readonly tokensStore = new Map<string, GoogleTokens>();

  /**
   * Salva ou atualiza os tokens OAuth2 de um usuário
   */
  async saveTokens(tokens: GoogleTokens): Promise<void> {
    this.logger.debug(`Salvando tokens para usuário: ${tokens.userId}`);
    this.tokensStore.set(tokens.userId, {
      ...tokens,
      // Garantir que os campos essenciais estão presentes
      userId: tokens.userId,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiryDate: tokens.expiryDate,
    });
    this.logger.log(`Tokens salvos com sucesso para usuário: ${tokens.userId}`);
  }

  /**
   * Busca os tokens OAuth2 de um usuário
   */
  async getTokens(userId: string): Promise<GoogleTokens | null> {
    this.logger.debug(`Buscando tokens para usuário: ${userId}`);
    const tokens = this.tokensStore.get(userId);

    if (!tokens) {
      this.logger.warn(`Nenhum token encontrado para usuário: ${userId}`);
      return null;
    }

    this.logger.debug(`Tokens encontrados para usuário: ${userId}`);
    return tokens;
  }

  /**
   * Remove os tokens OAuth2 de um usuário
   */
  async deleteTokens(userId: string): Promise<void> {
    this.logger.debug(`Removendo tokens para usuário: ${userId}`);
    const existed = this.tokensStore.delete(userId);

    if (existed) {
      this.logger.log(`Tokens removidos com sucesso para usuário: ${userId}`);
    } else {
      this.logger.warn(`Nenhum token encontrado para remover: ${userId}`);
    }
  }

  /**
   * Verifica se um usuário possui tokens salvos
   */
  async hasTokens(userId: string): Promise<boolean> {
    const has = this.tokensStore.has(userId);
    this.logger.debug(
      `Usuário ${userId} ${has ? 'possui' : 'não possui'} tokens`,
    );
    return has;
  }

  /**
   * Método auxiliar para limpar todos os tokens (útil para testes)
   * @internal
   */
  async clearAll(): Promise<void> {
    this.logger.warn('Limpando todos os tokens da memória');
    this.tokensStore.clear();
  }

  /**
   * Método auxiliar para listar todos os usuários com tokens (útil para debug)
   * @internal
   */
  async listUserIds(): Promise<string[]> {
    return Array.from(this.tokensStore.keys());
  }
}
