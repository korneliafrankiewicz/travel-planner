// A real mailer must be added before production: the config refuses to start there with the console one.

export type Recipient = { email: string; name: string };

export interface Mailer {
  sendPasswordReset(to: Recipient, resetUrl: string): Promise<void>;
}

type Log = { info: (message: string) => void };

// The link works as a password, so this is never acceptable in production.
export const createConsoleMailer = (log: Log): Mailer => ({
  sendPasswordReset: async (to, resetUrl) => {
    log.info(`[dev mail] Password reset for ${to.email}: ${resetUrl}`);
  },
});
