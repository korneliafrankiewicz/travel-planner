export type User = {
  id: string;
  name: string;
  email: string;
};

export type Credentials = {
  email: string;
  password: string;
};

export type SignUpInput = Credentials & {
  name: string;
};

export type AuthResult = {
  token: string;
  user: User;
};

export type AuthErrorCode =
  | 'invalidCredentials'
  | 'emailTaken'
  | 'invalidSession'
  | 'invalidResetToken'
  | 'rateLimited'
  | 'network'
  | 'unknown';

export class AuthError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, message = code) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
  }
}

export type AuthService = {
  signIn: (credentials: Credentials) => Promise<AuthResult>;
  signUp: (input: SignUpInput) => Promise<AuthResult>;
  signOut: (token: string) => Promise<void>;
  getUser: (token: string) => Promise<User>;
  deleteAccount: (token: string, password: string) => Promise<void>;
  // Starts a password reset. Resolves in the same way whether or not the address has an
  // account, so the answer cannot be used to find out who has one.
  requestPasswordReset: (email: string) => Promise<void>;
  confirmPasswordReset: (token: string, password: string) => Promise<void>;
};
