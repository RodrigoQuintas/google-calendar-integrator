import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { GoogleCalendarController } from './controller/google-calendar.controller';
import { GoogleCalendarService } from './service/google-calendar.service';
import { GoogleOAuthService } from './service/google-oauth.service';
import { GoogleCalendarRepository } from './repository/google-calendar.repository';
import { InMemoryGoogleCalendarRepository } from './repository/in-memory-google-calendar.repository';

/**
 * Módulo de integração com Google Calendar
 *
 * Funcionalidades:
 * - OAuth2 com Google
 * - Criação e atualização de eventos
 * - Sincronização de compromissos
 *
 * Configuração necessária (.env):
 * - GOOGLE_CLIENT_ID
 * - GOOGLE_CLIENT_SECRET
 * - GOOGLE_REDIRECT_URI
 *
 * Para usar este módulo:
 * 1. Configure as variáveis de ambiente
 * 2. Importe GoogleCalendarModule no AppModule
 * 3. Use os endpoints para conectar usuários
 * 4. Crie/atualize eventos via GoogleCalendarService ou endpoints REST
 *
 * Substituindo o Repository em Produção:
 *
 * Para usar MongoDB, Postgres ou outro banco:
 *
 * 1. Crie sua implementação (ex: MongoGoogleCalendarRepository)
 * 2. Substitua o provider:
 *
 * ```typescript
 * {
 *   provide: GoogleCalendarRepository,
 *   useClass: MongoGoogleCalendarRepository, // ou PostgresGoogleCalendarRepository
 * }
 * ```
 */
@Module({
  imports: [
    // ConfigModule necessário para acessar variáveis de ambiente
    ConfigModule,
  ],
  controllers: [GoogleCalendarController],
  providers: [
    GoogleCalendarService,
    GoogleOAuthService,
    {
      provide: GoogleCalendarRepository,
      // ⚠️ ATENÇÃO: Substitua InMemoryGoogleCalendarRepository em produção
      // Exemplos de substituição:
      // - useClass: MongoGoogleCalendarRepository
      // - useClass: PostgresGoogleCalendarRepository
      useClass: InMemoryGoogleCalendarRepository,
    },
  ],
  // Exportar serviços para uso em outros módulos
  exports: [GoogleCalendarService, GoogleOAuthService],
})
export class GoogleCalendarModule {}
