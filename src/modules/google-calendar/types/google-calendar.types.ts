/**
 * Tipos e interfaces para o módulo Google Calendar
 */

/**
 * Representa os tokens OAuth2 do Google armazenados por usuário
 */
export interface GoogleTokens {
  /** ID do usuário no sistema */
  userId: string;
  /** Token de acesso para chamadas à API */
  accessToken: string;
  /** Token para renovar o access_token quando expirar */
  refreshToken: string;
  /** Timestamp de expiração do access_token */
  expiryDate: number;
  /** Tipo do token (geralmente "Bearer") */
  tokenType?: string;
  /** Escopo concedido pelo usuário */
  scope?: string;
}

/**
 * Dados do evento do Google Calendar
 */
export interface GoogleCalendarEvent {
  /** ID do evento no Google Calendar */
  id?: string;
  /** Resumo/título do evento */
  summary: string;
  /** Descrição detalhada do evento */
  description?: string;
  /** Localização do evento */
  location?: string;
  /** Data e hora de início */
  start: {
    /** ISO 8601 timestamp */
    dateTime: string;
    /** Timezone (ex: "America/Sao_Paulo") */
    timeZone?: string;
  };
  /** Data e hora de término */
  end: {
    /** ISO 8601 timestamp */
    dateTime: string;
    /** Timezone (ex: "America/Sao_Paulo") */
    timeZone?: string;
  };
  /** Participantes do evento */
  attendees?: Array<{
    email: string;
    displayName?: string;
    responseStatus?: 'needsAction' | 'declined' | 'tentative' | 'accepted';
  }>;
  /** Lembretes do evento */
  reminders?: {
    useDefault: boolean;
    overrides?: Array<{
      method: 'email' | 'popup';
      minutes: number;
    }>;
  };
  /** Propriedades estendidas privadas (usado para vincular com appointmentId) */
  extendedProperties?: {
    private?: {
      appointmentId?: string;
    };
  };
}

/**
 * Resultado da criação/atualização de um evento
 */
export interface CalendarEventResult {
  /** ID do evento no Google Calendar */
  googleEventId: string;
  /** URL do evento no Google Calendar */
  htmlLink: string;
  /** Status da operação */
  status: 'confirmed' | 'tentative' | 'cancelled';
  /** Data de criação */
  created: string;
  /** Data da última atualização */
  updated: string;
}

/**
 * Parâmetros para criação de evento
 */
export interface CreateEventParams {
  /** ID do usuário */
  userId: string;
  /** ID do compromisso no sistema */
  appointmentId: string;
  /** Dados do evento */
  event: GoogleCalendarEvent;
}

/**
 * Parâmetros para atualização de evento
 */
export interface UpdateEventParams {
  /** ID do usuário */
  userId: string;
  /** ID do evento no Google Calendar */
  googleEventId: string;
  /** ID do compromisso no sistema */
  appointmentId: string;
  /** Dados atualizados do evento */
  event: Partial<GoogleCalendarEvent>;
}
