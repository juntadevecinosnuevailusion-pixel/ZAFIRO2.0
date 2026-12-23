// ============================================================================
// ZAFIRO LOGISTIC & CARGO - NOTIFICATION CONTRACTS (PREPARADO PARA FASE 3+)
// “Mensajería y WhatsApp Business API para fruta fresca”
// ============================================================================

import { NotificationRecord, WhatsAppNotificationLog } from '../../types';

export interface WhatsAppTemplatePayload {
  templateName: string;
  languageCode: string; // 'es_CL'
  recipientPhoneNumber: string;
  parameters: Record<string, string>;
  mediaUrl?: string;
}

export interface IWhatsAppProvider {
  sendDirectMessage(phoneNumber: string, messageText: string, dispatchId?: string): Promise<WhatsAppNotificationLog>;
  sendTemplateNotification(payload: WhatsAppTemplatePayload, dispatchId?: string): Promise<WhatsAppNotificationLog>;
  getDeliveryStatus(notificationId: string): Promise<'DELIVERED' | 'SENT' | 'FAILED' | 'PENDING'>;
}

export interface IEmailNotificationProvider {
  sendReportEmail(recipientEmail: string, subject: string, reportPdfBase64: string, dispatchId: string): Promise<NotificationRecord>;
}
