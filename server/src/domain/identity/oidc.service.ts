import { Injectable, Logger } from '@nestjs/common';
import { Issuer, generators, TokenSet, Client } from 'openid-client';
import { AuthOptions } from '../../common/general';
import { BffException } from '../../bff';

@Injectable()
export class OidcService {
  private readonly logger = new Logger(OidcService.name);
  private issuer: Issuer | null = null;

  async getIssuer(): Promise<Issuer> {
    if (!this.issuer) {
      try {
        this.issuer = await Issuer.discover(AuthOptions.ISSUER_URL);
      } catch (error) {
        this.logger.error(
          `Failed to discover OIDC issuer at ${AuthOptions.ISSUER_URL}`,
          error instanceof Error ? error.stack : error,
        );
        throw error;
      }
    }
    return this.issuer;
  }

  async getClient(redirectUri?: string): Promise<Client> {
    const issuer = await this.getIssuer();
    return new issuer.Client({
      client_id: AuthOptions.CLIENT_ID,
      client_secret: AuthOptions.CLIENT_SECRET,
      redirect_uris: [redirectUri ?? AuthOptions.REDIRECT_URI],
      response_types: ['code'],
    });
  }

  async buildAuthorizationUrl(params: {
    redirectUri: string;
    codeChallenge?: string;
    prompt?: 'login' | 'consent';
    screenHint?: 'login' | 'signup';
  }): Promise<{
    authorizeUrl: string;
    state: string;
  }> {
    const client = await this.getClient(params.redirectUri);
    const state = generators.state();

    const oidcAuthorizeUrl = client.authorizationUrl({
      scope: AuthOptions.SCOPES.join(' '),
      redirect_uri: params.redirectUri,
      state,
      code_challenge: params.codeChallenge,
      code_challenge_method: 'S256',
      prompt: params.prompt,
    });

    if (params.screenHint === 'signup') {
      const parsedOidc = new URL(oidcAuthorizeUrl);
      const signupUrl = new URL(
        '/if/flow/app-enrollment/',
        parsedOidc.origin,
      );
      signupUrl.searchParams.set(
        'next',
        `${parsedOidc.pathname}${parsedOidc.search}`,
      );

      return {
        authorizeUrl: signupUrl.toString(),
        state,
      };
    }

    return {
      authorizeUrl: oidcAuthorizeUrl,
      state,
    };
  }

  async exchangeCode(body: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
  }): Promise<TokenSet> {
    const client = await this.getClient(body.redirectUri);
    try {
      return await client.grant({
        grant_type: 'authorization_code',
        code: body.code,
        redirect_uri: body.redirectUri,
        code_verifier: body.codeVerifier,
      });
    } catch (error) {
      this.logger.warn(
        `OIDC PKCE code exchange failed: ${(error as Error).message}`,
      );
      throw new BffException(
        'OIDC_EXCHANGE_FAILED',
        'Invalid or expired authorization code',
        401,
      );
    }
  }
}
