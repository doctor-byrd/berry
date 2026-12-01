import { Injectable, Logger } from '@nestjs/common';
import { createClient, fetchExchange, Client } from '@urql/core';
import { environment } from '../../common/environment';
import { BffException } from '../../bff';


@Injectable()
export class VendureAdminClient {
  private readonly logger = new Logger(VendureAdminClient.name);
  private adminToken: string | null = null;

  private buildClient(channelToken?: string): Client {
    return createClient({
      url: environment.VENDURE_ADMIN_API_URL,
      exchanges: [fetchExchange],
      requestPolicy: 'network-only',
      fetchOptions: () => {
        const headers: Record<string, string> = {};
        if (this.adminToken) {
          headers['Authorization'] = `Bearer ${this.adminToken}`;
        }
        if (channelToken) {
          headers['vendure-token'] = channelToken;
        }
        return { headers };
      },
    });
  }

  private async ensureAuthenticated(): Promise<void> {
    if (this.adminToken) return;

    const LOGIN_MUTATION = `
      mutation AdminLogin($username: String!, $password: String!) {
        login(username: $username, password: $password) {
          ... on CurrentUser { id identifier }
          ... on ErrorResult { errorCode message }
        }
      }
    `;

    const res = await fetch(environment.VENDURE_ADMIN_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: LOGIN_MUTATION,
        variables: {
          username: environment.VENDURE_ADMIN_USERNAME,
          password: environment.VENDURE_ADMIN_PASSWORD,
        },
      }),
    });

    const token = res.headers.get('vendure-auth-token');
    const json = (await res.json()) as {
      data?: { login?: { id?: string; message?: string } };
    };

    if (!token || !json.data?.login?.id) {
      throw new BffException(
        'VENDURE_ADMIN_AUTH_FAILED',
        json.data?.login?.message || 'Failed to authenticate with Vendure Admin API',
        502,
      );
    }

    this.adminToken = token;
  }

  async execute<TData = Record<string, unknown>>(
    query: string,
    variables?: Record<string, unknown>,
    channelToken?: string,
  ): Promise<TData> {
    await this.ensureAuthenticated();
    const client = this.buildClient(channelToken);
    const result = await client.query<TData>(query, variables ?? {}).toPromise();

    if (result.error) {
      // Retry once if admin session expired
      if (result.error.message.includes('FORBIDDEN') || result.error.message.includes('401')) {
        this.adminToken = null;
        await this.ensureAuthenticated();
        const retryClient = this.buildClient(channelToken);
        const retryRes = await retryClient.query<TData>(query, variables ?? {}).toPromise();
        if (!retryRes.error && retryRes.data) {
          return retryRes.data;
        }
      }

      this.logger.error(`Vendure Admin GraphQL error: ${result.error.message}`);
      throw new BffException(
        'VENDURE_ADMIN_ERROR',
        result.error.message,
        502,
      );
    }

    return result.data as TData;
  }

  /**
   * Provisions an isolated Vendure Channel + root Collection for a new seller.
   */
  async createSellerChannel(params: {
    storeName: string;
    slug: string;
  }): Promise<{
    channelId: string;
    channelToken: string;
    rootCollectionId: string;
  }> {
    const channelCode = `seller-${params.slug}`;
    const channelToken = `ch_${params.slug}_${Date.now().toString(36)}`;

    const CREATE_CHANNEL = `
      mutation CreateSellerChannel($input: CreateChannelInput!) {
        createChannel(input: $input) {
          ... on Channel { id code token }
          ... on ErrorResult { errorCode message }
        }
      }
    `;

    // Fetch default Zone & Seller IDs from default channel
    const DEFAULTS_QUERY = `
      query {
        activeChannel { defaultShippingZone { id } defaultTaxZone { id } }
        sellers { items { id } }
      }
    `;
    const defaults = await this.execute<{
      activeChannel: {
        defaultShippingZone?: { id: string };
        defaultTaxZone?: { id: string };
      };
      sellers: { items: Array<{ id: string }> };
    }>(DEFAULTS_QUERY);

    const channelData = await this.execute<{
      createChannel: { id?: string; token?: string; message?: string };
    }>(CREATE_CHANNEL, {
      input: {
        code: channelCode,
        token: channelToken,
        defaultLanguageCode: 'en',
        currencyCode: 'USD',
        pricesIncludeTax: false,
        defaultShippingZoneId: defaults.activeChannel?.defaultShippingZone?.id ?? '1',
        defaultTaxZoneId: defaults.activeChannel?.defaultTaxZone?.id ?? '1',
        sellerId: defaults.sellers?.items?.[0]?.id ?? '1',
      },
    });

    if (!channelData.createChannel?.id) {
      throw new BffException(
        'VENDURE_CHANNEL_CREATE_FAILED',
        channelData.createChannel?.message || 'Failed to create seller channel',
        502,
      );
    }

    const CREATE_COLLECTION = `
      mutation CreateRootCollection($input: CreateCollectionInput!) {
        createCollection(input: $input) {
          id
        }
      }
    `;

    const collectionData = await this.execute<{
      createCollection: { id: string };
    }>(
      CREATE_COLLECTION,
      {
        input: {
          translations: [
            {
              languageCode: 'en',
              name: params.storeName,
              slug: params.slug,
              description: `${params.storeName} storefront`,
            },
          ],
        },
      },
      channelToken,
    );

    return {
      channelId: channelData.createChannel.id,
      channelToken,
      rootCollectionId: collectionData.createCollection.id,
    };
  }
}
