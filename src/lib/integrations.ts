export type CaptivePortalGateway = {
  authorize(input: { sessionId: string; storeId: string }): {
    type: 'simulated' | 'gateway';
    reference: string;
  };
};
export type PhoneVerification = {
  verifyExample(number: string): { type: 'simulated'; accepted: boolean };
};
export type RadiusAdapter = {
  issueAccess(input: { sessionId: string; gatewayId: string }): Promise<{ reference: string }>;
};
export type SingleSignOnAdapter = { signInUrl(returnTo: string): Promise<URL> };
export type SmsOtpAdapter = {
  send(number: string): Promise<{ challengeId: string }>;
  verify(challengeId: string, code: string): Promise<boolean>;
};
export type PosAdapter = {
  record(input: {
    voucherCode: string;
    storeCode: string;
    transactionId: string;
  }): Promise<{ reference: string }>;
};
export type SponsorAdapter = {
  reportEngagement(input: { campaignId: string; eventId: string }): Promise<void>;
};
export const demoGateway: CaptivePortalGateway = {
  authorize: ({ sessionId }) => ({ type: 'simulated', reference: 'demo-' + sessionId }),
};
export const demoPhone: PhoneVerification = {
  verifyExample: (number) => ({ type: 'simulated', accepted: /^8\d{8,11}$/.test(number) }),
};
