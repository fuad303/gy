/**
 * FCM (Firebase Cloud Messaging) gateway interface.
 *
 * Abstraction for push notification delivery.
 * Implementation uses Firebase Admin SDK.
 */
export interface IFcmGateway {
  /**
   * Send a push notification to a specific device token.
   * Returns true if sent successfully, false if token is invalid or delivery failed.
   * Does NOT throw on failure — failures are logged and returned as false.
   */
  sendToDevice(token: string, notification: { title: string; body: string }): Promise<boolean>;

  /**
   * Send a push notification to multiple device tokens.
   * Returns array of booleans indicating success/failure for each token.
   * Does NOT throw on failure — failures are logged and returned as false.
   */
  sendToDevices(
    tokens: string[],
    notification: { title: string; body: string },
  ): Promise<boolean[]>;
}

export const FCM_GATEWAY = 'FCM_GATEWAY';

// Made with Bob