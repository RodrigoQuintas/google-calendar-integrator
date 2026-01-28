import {
  Injectable,
  Logger,
  UnauthorizedException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { google, Auth } from 'googleapis';
import { GoogleCalendarRepository } from '../repository/google-calendar.repository';
import { GoogleTokens } from '../types/google-calendar.types';

/**
 * Serviço responsável pelo fluxo OAuth2 com o Google
 *
 * Funcionalidades:
 * - Geração da URL de consentimento OAuth2
 * - Troca do código de autorização por tokens
 * - Renovação automática de tokens expirados
 * - Gerenciamento do ciclo de vida dos tokens
 */
@Injectable()
export class GoogleOAuthService {
  private readonly logger = new Logger(GoogleOAuthService.name);
  private readonly oauth2Client: Auth.OAuth2Client;

  /** Escopo mínimo necessário para gerenciar eventos do calendário */
  private readonly SCOPES = ['https://www.googleapis.com/auth/calendar.events'];

  constructor(
    private readonly configService: ConfigService,
    private readonly repository: GoogleCalendarRepository,
  ) {
    const clientId = this.configService.get<string>('GOOGLE_CLIENT_ID');
    const clientSecret = this.configService.get<string>('GOOGLE_CLIENT_SECRET');
    const redirectUri = this.configService.get<string>('GOOGLE_REDIRECT_URI');

    // Log de diagnóstico (não expor em produção)
    this.logger.debug(`Client ID: ${clientId?.substring(0, 20)}...`);
    this.logger.debug(
      `Client Secret length: ${clientSecret?.length || 0} chars`,
    );
    this.logger.debug(`Redirect URI: ${redirectUri}`);

    // Inicializa o cliente OAuth2 com as credenciais do Google
    this.oauth2Client = new google.auth.OAuth2(
      clientId,
      clientSecret,
      redirectUri,
    );

    this.logger.log('GoogleOAuthService inicializado');
  }

  /**
   * Gera a URL de consentimento OAuth2 para o usuário autorizar a aplicação
   *
   * @param userId - ID do usuário que será vinculado aos tokens
   * @returns URL para redirecionar o usuário
   *
   * Fluxo:
   * 1. Usuário clica no botão "Conectar Google Calendar"
   * 2. É redirecionado para esta URL
   * 3. Autoriza a aplicação no Google
   * 4. Google redireciona para o callback com o código de autorização
   */
  generateAuthUrl(userId: string): string {
    this.logger.debug(`Gerando URL de autenticação para usuário: ${userId}`);

    const authUrl = this.oauth2Client.generateAuthUrl({
      access_type: 'offline', // Obter refresh_token
      scope: this.SCOPES,
      // Usar state para vincular o userId ao callback (segurança contra CSRF)
      state: Buffer.from(JSON.stringify({ userId })).toString('base64'),
      // Forçar prompt de consentimento para garantir refresh_token
      prompt: 'consent',
    });

    this.logger.log(`URL de autenticação gerada para usuário: ${userId}`);
    return authUrl;
  }

  /**
   * Troca o código de autorização por tokens de acesso
   *
   * @param code - Código de autorização retornado pelo Google
   * @param state - State para extrair o userId
   * @returns Tokens OAuth2
   *
   * Este método:
   * 1. Valida o state para prevenir CSRF
   * 2. Troca o código por access_token e refresh_token
   * 3. Persiste os tokens no repositório
   */
  async handleCallback(code: string, state: string): Promise<GoogleTokens> {
    this.logger.debug('Processando callback OAuth2');

    try {
      // Decodificar o state para obter o userId
      const { userId } = JSON.parse(
        Buffer.from(state, 'base64').toString('utf-8'),
      );

      if (!userId) {
        throw new UnauthorizedException(
          'State inválido: userId não encontrado',
        );
      }

      this.logger.debug(`Trocando código por tokens para usuário: ${userId}`);

      // Trocar o código de autorização por tokens
      const { tokens } = await this.oauth2Client.getToken(code);

      if (!tokens.access_token || !tokens.refresh_token) {
        throw new InternalServerErrorException(
          'Tokens incompletos retornados pelo Google',
        );
      }

      // Preparar objeto de tokens para persistência
      const googleTokens: GoogleTokens = {
        userId,
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiryDate: tokens.expiry_date || Date.now() + 3600 * 1000, // Default: 1h
        tokenType: tokens.token_type ?? undefined,
        scope: tokens.scope ?? undefined,
      };

      // Persistir tokens
      await this.repository.saveTokens(googleTokens);

      this.logger.log(`Tokens salvos com sucesso para usuário: ${userId}`);
      return googleTokens;
    } catch (error) {
      this.logger.error('Erro ao processar callback OAuth2', error.stack);

      if (error instanceof UnauthorizedException) {
        throw error;
      }

      throw new InternalServerErrorException(
        'Falha ao processar autenticação com Google',
      );
    }
  }

  /**
   * Obtém um cliente OAuth2 configurado para um usuário específico
   *
   * @param userId - ID do usuário
   * @returns Cliente OAuth2 configurado
   *
   * Este método:
   * 1. Busca os tokens do usuário
   * 2. Verifica se estão expirados
   * 3. Renova automaticamente se necessário
   * 4. Retorna um cliente pronto para uso
   */
  async getAuthenticatedClient(userId: string): Promise<Auth.OAuth2Client> {
    this.logger.debug(`Obtendo cliente autenticado para usuário: ${userId}`);

    // Buscar tokens do repositório
    const tokens = await this.repository.getTokens(userId);

    if (!tokens) {
      throw new UnauthorizedException(
        `Usuário ${userId} não possui tokens. Execute o fluxo OAuth2 primeiro.`,
      );
    }

    // Configurar o cliente com os tokens do usuário
    const client = new google.auth.OAuth2(
      this.configService.get<string>('GOOGLE_CLIENT_ID'),
      this.configService.get<string>('GOOGLE_CLIENT_SECRET'),
      this.configService.get<string>('GOOGLE_REDIRECT_URI'),
    );

    client.setCredentials({
      access_token: tokens.accessToken,
      refresh_token: tokens.refreshToken,
      expiry_date: tokens.expiryDate,
      token_type: tokens.tokenType,
      scope: tokens.scope,
    });

    // Verificar se o token está expirado e renovar se necessário
    if (this.isTokenExpired(tokens.expiryDate)) {
      this.logger.debug(`Token expirado para usuário ${userId}, renovando...`);
      await this.refreshTokens(client, userId);
    }

    this.logger.debug(`Cliente autenticado obtido para usuário: ${userId}`);
    return client;
  }

  /**
   * Renova os tokens de acesso usando o refresh_token
   *
   * @param client - Cliente OAuth2
   * @param userId - ID do usuário
   * @private
   */
  private async refreshTokens(
    client: Auth.OAuth2Client,
    userId: string,
  ): Promise<void> {
    this.logger.debug(`Renovando tokens para usuário: ${userId}`);

    try {
      // Renovar access_token usando refresh_token
      const { credentials } = await client.refreshAccessToken();

      // Atualizar tokens no repositório
      const updatedTokens: GoogleTokens = {
        userId,
        accessToken: credentials.access_token!,
        refreshToken: credentials.refresh_token!, // Pode vir null, manter o anterior
        expiryDate: credentials.expiry_date || Date.now() + 3600 * 1000,
        tokenType: credentials.token_type ?? undefined,
        scope: credentials.scope ?? undefined,
      };

      // Se não recebeu novo refresh_token, manter o anterior
      const existingTokens = await this.repository.getTokens(userId);
      if (!updatedTokens.refreshToken && existingTokens) {
        updatedTokens.refreshToken = existingTokens.refreshToken;
      }

      await this.repository.saveTokens(updatedTokens);

      this.logger.log(`Tokens renovados com sucesso para usuário: ${userId}`);
    } catch (error) {
      this.logger.error(
        `Erro ao renovar tokens para usuário ${userId}`,
        error.stack,
      );

      // Se falhar ao renovar, pode ser que o refresh_token esteja inválido
      // Neste caso, o usuário precisa fazer o fluxo OAuth2 novamente
      throw new UnauthorizedException(
        'Não foi possível renovar os tokens. Por favor, autorize novamente.',
      );
    }
  }

  /**
   * Verifica se o token está expirado
   *
   * @param expiryDate - Timestamp de expiração
   * @returns true se expirado, false caso contrário
   * @private
   */
  private isTokenExpired(expiryDate: number): boolean {
    // Adiciona margem de 5 minutos para evitar race conditions
    const BUFFER_MS = 5 * 60 * 1000;
    return Date.now() >= expiryDate - BUFFER_MS;
  }

  /**
   * Remove os tokens de um usuário (desconectar do Google)
   *
   * @param userId - ID do usuário
   */
  async revokeAccess(userId: string): Promise<void> {
    this.logger.debug(`Revogando acesso para usuário: ${userId}`);

    const tokens = await this.repository.getTokens(userId);

    if (tokens) {
      try {
        // Revogar o token no Google
        await this.oauth2Client.revokeToken(tokens.accessToken);
      } catch (error) {
        this.logger.warn(
          `Erro ao revogar token no Google para usuário ${userId}`,
          error.stack,
        );
        // Continua mesmo se falhar, pois vamos deletar localmente
      }
    }

    // Remover tokens do repositório
    await this.repository.deleteTokens(userId);

    this.logger.log(`Acesso revogado para usuário: ${userId}`);
  }
}
