export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt?: number; // Epoch ms
}

/**
 * Storage abstraction implemented by the host app (e.g. expo-secure-store on React Native).
 */
export interface TokenStorage {
  getTokens(): Promise<AuthTokens | null>;
  setTokens(tokens: AuthTokens): Promise<void>;
  clearTokens(): Promise<void>;
}

export class MemoryTokenStorage implements TokenStorage {
  private tokens: AuthTokens | null = null;

  async getTokens(): Promise<AuthTokens | null> {
    return this.tokens;
  }

  async setTokens(tokens: AuthTokens): Promise<void> {
    this.tokens = tokens;
  }

  async clearTokens(): Promise<void> {
    this.tokens = null;
  }
}
