import {
  IsString,
  IsNotEmpty,
  IsOptional,
  ValidateNested,
  IsArray,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  EventDateTimeDto,
  EventAttendeeDto,
  EventRemindersDto,
} from './create-event.dto';

/**
 * DTO para atualização de evento no Google Calendar
 * Todos os campos são opcionais exceto userId
 */
export class UpdateEventDto {
  /**
   * ID do usuário no sistema
   */
  @IsString()
  @IsNotEmpty()
  userId: string;

  /**
   * ID do compromisso no sistema
   */
  @IsString()
  @IsOptional()
  appointmentId?: string;

  /**
   * Título do evento
   */
  @IsString()
  @IsOptional()
  summary?: string;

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
  @IsOptional()
  start?: EventDateTimeDto;

  /**
   * Data e hora de término
   */
  @ValidateNested()
  @Type(() => EventDateTimeDto)
  @IsOptional()
  end?: EventDateTimeDto;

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
