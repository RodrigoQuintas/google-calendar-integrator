import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Query,
  Body,
  Param,
  HttpCode,
  HttpStatus,
  Logger,
  Redirect,
} from '@nestjs/common';
import { GoogleOAuthService } from '../service/google-oauth.service';
import { GoogleCalendarService } from '../service/google-calendar.service';
import { OAuthCallbackDto } from '../dto/oauth-callback.dto';
import { CreateEventDto } from '../dto/create-event.dto';
import { UpdateEventDto } from '../dto/update-event.dto';
import {
  CalendarEventResult,
  CreateEventParams,
  UpdateEventParams,
} from '../types/google-calendar.types';

/**
 * Controller responsável pelos endpoints de integração com Google Calendar
 *
 * Endpoints:
 * - OAuth2: autenticação e autorização
 * - Events: gerenciamento de eventos do calendário
 */
@Controller('google-calendar')
export class GoogleCalendarController {
  private readonly logger = new Logger(GoogleCalendarController.name);

  constructor(
    private readonly oauthService: GoogleOAuthService,
    private readonly calendarService: GoogleCalendarService,
  ) {}

  /**
   * GET /google-calendar/oauth/start?userId=123
   *
   * Inicia o fluxo OAuth2 gerando a URL de consentimento do Google
   *
   * @param userId - ID do usuário que está conectando sua conta Google
   * @returns Redirecionamento para a página de consentimento do Google
   *
   * Fluxo:
   * 1. Usuário acessa este endpoint
   * 2. É redirecionado para o Google para autorizar a aplicação
   * 3. Google redireciona para /oauth/callback com o código
   */
  @Get('oauth/start')
  @Redirect()
  startOAuthFlow(@Query('userId') userId: string) {
    this.logger.log(`Iniciando fluxo OAuth para usuário: ${userId}`);

    if (!userId) {
      throw new Error('userId é obrigatório');
    }

    const authUrl = this.oauthService.generateAuthUrl(userId);

    return {
      url: authUrl,
      statusCode: HttpStatus.FOUND,
    };
  }

  /**
   * GET /google-calendar/oauth/callback?code=...&state=...
   *
   * Callback do OAuth2 que recebe o código de autorização do Google
   *
   * @param query - Dados do callback (code e state)
   * @returns Confirmação de sucesso com dados dos tokens
   *
   * Este endpoint:
   * 1. Recebe o código de autorização
   * 2. Troca por access_token e refresh_token
   * 3. Persiste os tokens
   * 4. Retorna confirmação
   *
   * Em produção, você pode redirecionar para uma página de sucesso no frontend
   */
  @Get('oauth/callback')
  async handleOAuthCallback(@Query() query: OAuthCallbackDto) {
    this.logger.log('Processando callback OAuth');

    const tokens = await this.oauthService.handleCallback(
      query.code,
      query.state || '',
    );

    this.logger.log(`Tokens salvos com sucesso para usuário: ${tokens.userId}`);

    // Em produção, redirecione para uma página de sucesso do frontend
    return {
      success: true,
      message: 'Google Calendar conectado com sucesso!',
      userId: tokens.userId,
      // NÃO retornar tokens em produção - apenas para debug
      // accessTokenPreview: tokens.accessToken.substring(0, 10) + '...',
    };
  }

  /**
   * DELETE /google-calendar/oauth/revoke?userId=123
   *
   * Revoga o acesso ao Google Calendar e remove os tokens
   *
   * @param userId - ID do usuário
   * @returns Confirmação de sucesso
   */
  @Delete('oauth/revoke')
  @HttpCode(HttpStatus.OK)
  async revokeAccess(@Query('userId') userId: string) {
    this.logger.log(`Revogando acesso para usuário: ${userId}`);

    if (!userId) {
      throw new Error('userId é obrigatório');
    }

    await this.oauthService.revokeAccess(userId);

    return {
      success: true,
      message: 'Acesso ao Google Calendar revogado com sucesso',
    };
  }

  /**
   * POST /google-calendar/events
   *
   * Cria um novo evento no Google Calendar do usuário
   *
   * @param createEventDto - Dados do evento a ser criado
   * @returns Detalhes do evento criado
   *
   * Body exemplo:
   * ```json
   * {
   *   "userId": "user123",
   *   "appointmentId": "appt456",
   *   "summary": "Consulta médica",
   *   "description": "Consulta de rotina",
   *   "location": "Clínica ABC",
   *   "start": {
   *     "dateTime": "2026-02-15T14:00:00-03:00",
   *     "timeZone": "America/Sao_Paulo"
   *   },
   *   "end": {
   *     "dateTime": "2026-02-15T15:00:00-03:00",
   *     "timeZone": "America/Sao_Paulo"
   *   },
   *   "attendees": [
   *     { "email": "paciente@example.com" }
   *   ],
   *   "reminders": {
   *     "useDefault": false,
   *     "overrides": [
   *       { "method": "popup", "minutes": 30 }
   *     ]
   *   }
   * }
   * ```
   */
  @Post('events')
  @HttpCode(HttpStatus.CREATED)
  async createEvent(
    @Body() createEventDto: CreateEventDto,
  ): Promise<CalendarEventResult> {
    this.logger.log(
      `Criando evento para usuário ${createEventDto.userId}, appointment ${createEventDto.appointmentId}`,
    );

    const params: CreateEventParams = {
      userId: createEventDto.userId,
      appointmentId: createEventDto.appointmentId,
      event: {
        summary: createEventDto.summary,
        description: createEventDto.description,
        location: createEventDto.location,
        start: createEventDto.start,
        end: createEventDto.end,
        attendees: createEventDto.attendees,
        reminders: createEventDto.reminders,
      },
    };

    const result = await this.calendarService.createEvent(params);

    this.logger.log(
      `Evento criado com sucesso: ${result.googleEventId} para appointment ${createEventDto.appointmentId}`,
    );

    return result;
  }

  /**
   * PATCH /google-calendar/events/:eventId
   *
   * Atualiza um evento existente no Google Calendar
   *
   * @param eventId - ID do evento no Google Calendar
   * @param updateEventDto - Dados a serem atualizados
   * @returns Detalhes do evento atualizado
   *
   * Body exemplo (todos os campos são opcionais):
   * ```json
   * {
   *   "userId": "user123",
   *   "summary": "Consulta médica - Remarcada",
   *   "start": {
   *     "dateTime": "2026-02-16T14:00:00-03:00"
   *   },
   *   "end": {
   *     "dateTime": "2026-02-16T15:00:00-03:00"
   *   }
   * }
   * ```
   */
  @Patch('events/:eventId')
  @HttpCode(HttpStatus.OK)
  async updateEvent(
    @Param('eventId') eventId: string,
    @Body() updateEventDto: UpdateEventDto,
  ): Promise<CalendarEventResult> {
    this.logger.log(
      `Atualizando evento ${eventId} para usuário ${updateEventDto.userId}`,
    );

    const params: UpdateEventParams = {
      userId: updateEventDto.userId,
      googleEventId: eventId,
      appointmentId: updateEventDto.appointmentId || '',
      event: {
        ...(updateEventDto.summary && { summary: updateEventDto.summary }),
        ...(updateEventDto.description !== undefined && {
          description: updateEventDto.description,
        }),
        ...(updateEventDto.location !== undefined && {
          location: updateEventDto.location,
        }),
        ...(updateEventDto.start && { start: updateEventDto.start }),
        ...(updateEventDto.end && { end: updateEventDto.end }),
        ...(updateEventDto.attendees && {
          attendees: updateEventDto.attendees,
        }),
        ...(updateEventDto.reminders && {
          reminders: updateEventDto.reminders,
        }),
      },
    };

    const result = await this.calendarService.updateEvent(params);

    this.logger.log(`Evento ${eventId} atualizado com sucesso`);

    return result;
  }

  /**
   * DELETE /google-calendar/events/:eventId?userId=123
   *
   * Deleta um evento do Google Calendar
   *
   * @param eventId - ID do evento no Google Calendar
   * @param userId - ID do usuário
   * @returns Confirmação de sucesso
   */
  @Delete('events/:eventId')
  @HttpCode(HttpStatus.OK)
  async deleteEvent(
    @Param('eventId') eventId: string,
    @Query('userId') userId: string,
  ) {
    this.logger.log(`Deletando evento ${eventId} do usuário ${userId}`);

    if (!userId) {
      throw new Error('userId é obrigatório');
    }

    await this.calendarService.deleteEvent(userId, eventId);

    this.logger.log(`Evento ${eventId} deletado com sucesso`);

    return {
      success: true,
      message: 'Evento deletado com sucesso',
    };
  }

  /**
   * POST /google-calendar/events/upsert
   *
   * Cria ou atualiza um evento de forma idempotente
   *
   * @param createEventDto - Dados do evento
   * @returns Detalhes do evento criado/atualizado
   *
   * Se já existe um evento para o appointmentId, atualiza.
   * Caso contrário, cria um novo.
   */
  @Post('events/upsert')
  @HttpCode(HttpStatus.OK)
  async upsertEvent(
    @Body() createEventDto: CreateEventDto,
  ): Promise<CalendarEventResult> {
    this.logger.log(
      `Upsert de evento para usuário ${createEventDto.userId}, appointment ${createEventDto.appointmentId}`,
    );

    const params: CreateEventParams = {
      userId: createEventDto.userId,
      appointmentId: createEventDto.appointmentId,
      event: {
        summary: createEventDto.summary,
        description: createEventDto.description,
        location: createEventDto.location,
        start: createEventDto.start,
        end: createEventDto.end,
        attendees: createEventDto.attendees,
        reminders: createEventDto.reminders,
      },
    };

    const result = await this.calendarService.upsertEvent(params);

    this.logger.log(
      `Evento upsert com sucesso: ${result.googleEventId} para appointment ${createEventDto.appointmentId}`,
    );

    return result;
  }

  /**
   * GET /google-calendar/events/by-appointment?userId=123&appointmentId=456
   *
   * Busca um evento do Google Calendar vinculado a um appointmentId
   *
   * @param userId - ID do usuário
   * @param appointmentId - ID do compromisso
   * @returns Evento encontrado ou null
   */
  @Get('events/by-appointment')
  async findEventByAppointment(
    @Query('userId') userId: string,
    @Query('appointmentId') appointmentId: string,
  ) {
    this.logger.log(
      `Buscando evento para appointment ${appointmentId} do usuário ${userId}`,
    );

    if (!userId || !appointmentId) {
      throw new Error('userId e appointmentId são obrigatórios');
    }

    const event = await this.calendarService.findEventByAppointmentId(
      userId,
      appointmentId,
    );

    if (!event) {
      return {
        found: false,
        message: 'Nenhum evento encontrado para este appointment',
      };
    }

    return {
      found: true,
      event: {
        id: event.id,
        summary: event.summary,
        description: event.description,
        location: event.location,
        start: event.start,
        end: event.end,
        htmlLink: event.htmlLink,
        status: event.status,
      },
    };
  }
}
