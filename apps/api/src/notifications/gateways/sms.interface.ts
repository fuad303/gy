/**
 * SMS gateway interface.
 *
 * Abstraction for SMS delivery.
 * Implementation uses Afghan SMS gateway provider.
 */
export interface ISmsGateway {
  /**
   * Send an SMS to a phone number.
   * Returns true if sent successfully, false if delivery failed.
   * Does NOT throw on failure — failures are logged and returned as false.
   *
   * @param phoneNumber - Phone number in international format (e.g., +93701234567)
   * @param message - SMS message body (max 160 characters recommended)
   */
  send(phoneNumber: string, message: string): Promise<boolean>;
}

export const SMS_GATEWAY = 'SMS_GATEWAY';

// Made with Bob