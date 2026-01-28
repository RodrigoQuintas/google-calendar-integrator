import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { google, calendar_v3 } from 'googleapis';
import { GoogleOAuthService } from './google-oauth.service';
import {
  GoogleCalendarEvent,
  CalendarEventResult,
  CreateEventParams,
  UpdateEventParams,
} from '../types/google-calendar.types';

/**
 * Serviço responsável pelas operações com o Google Calendar API
 *
 * Funcionalidades:
 * - Criar eventos no calendário
 * - Atualizar eventos existentes
 * - Buscar eventos por appointmentId
 * - Deletar eventos
 *
 * Todas as operações são realizadas no calendário principal (primary) do usuário
 */
@Injectable()
export class GoogleCalendarService {
  private readonly logger = new Logger(GoogleCalendarService.name);

  /** ID do calendário principal do usuário */
  private readonly PRIMARY_CALENDAR = 'primary';

  constructor(private readonly oauthService: GoogleOAuthService) {
    this.logger.log('GoogleCalendarService inicializado');
  }

  /**
   * Cria um novo evento no Google Calendar do usuário
   *
   * @param params - Parâmetros para criação do evento
   * @returns Resultado da criação com ID do evento e metadados
   *
   * O evento criado inclui:
   * - Dados básicos (título, descrição, local, horários)
   * - Participantes (opcional)
   * - Lembretes (opcional)
   * - appointmentId nas propriedades estendidas (para vinculação)
   */
  async createEvent(params: CreateEventParams): Promise<CalendarEventResult> {
    const { userId, appointmentId, event } = params;

    this.logger.debug(
      `Criando evento no Google Calendar para usuário ${userId}, appointment ${appointmentId}`,
    );

    try {
      // Obter cliente autenticado para o usuário
      const auth = await this.oauthService.getAuthenticatedClient(userId);
      const calendar = google.calendar({ version: 'v3', auth });

      // Preparar o evento com o appointmentId nas propriedades estendidas
      const eventPayload: calendar_v3.Schema$Event = {
        summary: event.summary,
        description: event.description,
        location: event.location,
        start: {
          dateTime: event.start.dateTime,
          timeZone: event.start.timeZone || 'America/Sao_Paulo',
        },
        end: {
          dateTime: event.end.dateTime,
          timeZone: event.end.timeZone || 'America/Sao_Paulo',
        },
        attendees: event.attendees,
        reminders: event.reminders,
        // Vincular o appointmentId para busca futura
        extendedProperties: {
          private: {
            appointmentId,
          },
        },
      };

      // Criar evento no Google Calendar
      const response = await calendar.events.insert({
        calendarId: this.PRIMARY_CALENDAR,
        requestBody: eventPayload,
        // Enviar notificações para os participantes
        sendUpdates: 'all',
      });

      if (!response.data.id) {
        throw new InternalServerErrorException(
          'Google Calendar não retornou ID do evento',
        );
      }

      this.logger.log(
        `Evento criado com sucesso: ${response.data.id} para appointment ${appointmentId}`,
      );

      return this.mapEventToResult(response.data);
    } catch (error) {
      this.logger.error(
        `Erro ao criar evento para usuário ${userId}`,
        error.stack,
      );
      throw new InternalServerErrorException(
        'Falha ao criar evento no Google Calendar',
      );
    }
  }

  /**
   * Atualiza um evento existente no Google Calendar
   *
   * @param params - Parâmetros para atualização do evento
   * @returns Resultado da atualização com dados atualizados
   *
   * Permite atualização parcial dos campos do evento
   */
  async updateEvent(params: UpdateEventParams): Promise<CalendarEventResult> {
    const { userId, googleEventId, appointmentId, event } = params;

    this.logger.debug(
      `Atualizando evento ${googleEventId} para usuário ${userId}`,
    );

    try {
      // Obter cliente autenticado para o usuário
      const auth = await this.oauthService.getAuthenticatedClient(userId);
      const calendar = google.calendar({ version: 'v3', auth });

      // Buscar evento existente primeiro para garantir que existe
      const existingEvent = await calendar.events.get({
        calendarId: this.PRIMARY_CALENDAR,
        eventId: googleEventId,
      });

      if (!existingEvent.data) {
        throw new NotFoundException(`Evento ${googleEventId} não encontrado`);
      }

      // Preparar payload de atualização (merge com dados existentes)
      const updatePayload: calendar_v3.Schema$Event = {
        ...existingEvent.data,
        ...(event.summary && { summary: event.summary }),
        ...(event.description !== undefined && {
          description: event.description,
        }),
        ...(event.location !== undefined && { location: event.location }),
        ...(event.start && {
          start: {
            dateTime: event.start.dateTime,
            timeZone: event.start.timeZone || 'America/Sao_Paulo',
          },
        }),
        ...(event.end && {
          end: {
            dateTime: event.end.dateTime,
            timeZone: event.end.timeZone || 'America/Sao_Paulo',
          },
        }),
        ...(event.attendees && { attendees: event.attendees }),
        ...(event.reminders && { reminders: event.reminders }),
      };

      // Atualizar appointmentId se fornecido
      if (appointmentId) {
        updatePayload.extendedProperties = {
          private: {
            appointmentId,
          },
        };
      }

      // Atualizar evento no Google Calendar
      const response = await calendar.events.update({
        calendarId: this.PRIMARY_CALENDAR,
        eventId: googleEventId,
        requestBody: updatePayload,
        // Enviar notificações de atualização para os participantes
        sendUpdates: 'all',
      });

      this.logger.log(
        `Evento ${googleEventId} atualizado com sucesso para usuário ${userId}`,
      );

      return this.mapEventToResult(response.data);
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }

      this.logger.error(
        `Erro ao atualizar evento ${googleEventId} para usuário ${userId}`,
        error.stack,
      );
      throw new InternalServerErrorException(
        'Falha ao atualizar evento no Google Calendar',
      );
    }
  }

  /**
   * Busca um evento por appointmentId
   *
   * @param userId - ID do usuário
   * @param appointmentId - ID do compromisso no sistema
   * @returns Evento encontrado ou null
   *
   * Usa as propriedades estendidas privadas para encontrar o evento
   */
  async findEventByAppointmentId(
    userId: string,
    appointmentId: string,
  ): Promise<calendar_v3.Schema$Event | null> {
    this.logger.debug(
      `Buscando evento para appointment ${appointmentId} do usuário ${userId}`,
    );

    try {
      const auth = await this.oauthService.getAuthenticatedClient(userId);
      const calendar = google.calendar({ version: 'v3', auth });

      // Buscar eventos com o appointmentId nas propriedades privadas
      const response = await calendar.events.list({
        calendarId: this.PRIMARY_CALENDAR,
        privateExtendedProperty: [`appointmentId=${appointmentId}`],
        maxResults: 1,
      });

      const event = response.data.items?.[0] || null;

      if (event) {
        this.logger.debug(
          `Evento encontrado: ${event.id} para appointment ${appointmentId}`,
        );
      } else {
        this.logger.debug(
          `Nenhum evento encontrado para appointment ${appointmentId}`,
        );
      }

      return event;
    } catch (error) {
      this.logger.error(
        `Erro ao buscar evento por appointmentId ${appointmentId}`,
        error.stack,
      );
      throw new InternalServerErrorException(
        'Falha ao buscar evento no Google Calendar',
      );
    }
  }

  /**
   * Deleta um evento do Google Calendar
   *
   * @param userId - ID do usuário
   * @param googleEventId - ID do evento no Google Calendar
   */
  async deleteEvent(userId: string, googleEventId: string): Promise<void> {
    this.logger.debug(`Deletando evento ${googleEventId} do usuário ${userId}`);

    try {
      const auth = await this.oauthService.getAuthenticatedClient(userId);
      const calendar = google.calendar({ version: 'v3', auth });

      await calendar.events.delete({
        calendarId: this.PRIMARY_CALENDAR,
        eventId: googleEventId,
        // Notificar participantes sobre o cancelamento
        sendUpdates: 'all',
      });

      this.logger.log(
        `Evento ${googleEventId} deletado com sucesso para usuário ${userId}`,
      );
    } catch (error) {
      this.logger.error(
        `Erro ao deletar evento ${googleEventId} para usuário ${userId}`,
        error.stack,
      );
      throw new InternalServerErrorException(
        'Falha ao deletar evento no Google Calendar',
      );
    }
  }

  /**
   * Mapeia um evento do Google Calendar para o resultado padronizado
   *
   * @param event - Evento do Google Calendar
   * @returns Resultado formatado
   * @private
   */
  private mapEventToResult(
    event: calendar_v3.Schema$Event,
  ): CalendarEventResult {
    return {
      googleEventId: event.id!,
      htmlLink: event.htmlLink!,
      status:
        (event.status as 'confirmed' | 'tentative' | 'cancelled') ||
        'confirmed',
      created: event.created!,
      updated: event.updated!,
    };
  }

  /**
   * Cria ou atualiza um evento de forma idempotente
   *
   * @param params - Parâmetros de criação
   * @returns Resultado da operação
   *
   * Se já existe um evento para o appointmentId, atualiza.
   * Caso contrário, cria um novo.
   */
  async upsertEvent(params: CreateEventParams): Promise<CalendarEventResult> {
    const { userId, appointmentId } = params;

    this.logger.debug(
      `Upsert de evento para appointment ${appointmentId} do usuário ${userId}`,
    );

    // Verificar se já existe evento para este appointment
    const existingEvent = await this.findEventByAppointmentId(
      userId,
      appointmentId,
    );

    if (existingEvent && existingEvent.id) {
      // Atualizar evento existente
      this.logger.debug(
        `Evento existente encontrado (${existingEvent.id}), atualizando...`,
      );

      return this.updateEvent({
        userId,
        googleEventId: existingEvent.id,
        appointmentId,
        event: params.event,
      });
    } else {
      // Criar novo evento
      this.logger.debug('Nenhum evento existente, criando novo...');
      return this.createEvent(params);
    }
  }
}
