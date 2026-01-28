import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsDateString,
  IsArray,
  ValidateNested,
  IsEmail,
  IsBoolean,
  IsEnum,
  IsNumber,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

/**
 * DTO para data/hora do evento
 */
export class EventDateTimeDto {
  @IsDateString()
  @IsNotEmpty()
  dateTime: string;

  @IsString()
  @IsOptional()
  timeZone?: string;
}

/**
 * DTO para participante do evento
 */
export class EventAttendeeDto {
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsOptional()
  displayName?: string;

  @IsEnum(['needsAction', 'declined', 'tentative', 'accepted'])
  @IsOptional()
  responseStatus?: 'needsAction' | 'declined' | 'tentative' | 'accepted';
}

/**
 * DTO para lembrete personalizado
 */
export class ReminderOverrideDto {
  @IsEnum(['email', 'popup'])
  @IsNotEmpty()
  method: 'email' | 'popup';

  @IsNumber()
  @Min(0)
  minutes: number;
}

/**
 * DTO para lembretes do evento
 */
export class EventRemindersDto {
  @IsBoolean()
  useDefault: boolean;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReminderOverrideDto)
  @IsOptional()
  overrides?: ReminderOverrideDto[];
}

/**
 * DTO para criação de evento no Google Calendar
 */
export class CreateEventDto {
  /**
   * ID do usuário no sistema
   */
  @IsString()
  @IsNotEmpty()
  userId: string;

  /**
   * ID do compromisso no sistema (usado para vincular com o evento do Google)
   */
  @IsString()
  @IsNotEmpty()
  appointmentId: string;

  /**
   * Título do evento
   */
  @IsString()
  @IsNotEmpty()
  summary: string;

  /**
   * Descrição do evento
   */
  @IsString()
  @IsOptional()
  description?: string;

  /**
   * Localização do evento
   */
  @IsString()
  @IsOptional()
  location?: string;

  /**
   * Data e hora de início
   */
  @ValidateNested()
  @Type(() => EventDateTimeDto)
  @IsNotEmpty()
  start: EventDateTimeDto;

  /**
   * Data e hora de término
   */
  @ValidateNested()
  @Type(() => EventDateTimeDto)
  @IsNotEmpty()
  end: EventDateTimeDto;

  /**
   * Lista de participantes
   */
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EventAttendeeDto)
  @IsOptional()
  attendees?: EventAttendeeDto[];

  /**
   * Configuração de lembretes
   */
  @ValidateNested()
  @Type(() => EventRemindersDto)
  @IsOptional()
  reminders?: EventRemindersDto;
}
