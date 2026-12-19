import { Injectable, Logger } from '@nestjs/common';
import { createClient, fetchExchange } from '@urql/core';
import { BffException } from '../../bff';
import { environment } from '../../common/environment';


export interface ShopGraphqlResponse<TData> {
  data: TData;
  nextShopToken: string | null;
}

@Injectable()
export class VendureShopClient {
  private readonly logger = new Logger(VendureShopClient.name);

  async execute<TData = Record<string, unknown>>(params: {
    query: string;
    variables?: Record<string, unknown>;
    channelToken: string;
    shopToken?: string | null;
  }): Promise<ShopGraphqlResponse<TData>> {
    let capturedToken: string | null = params.shopToken ?? null;

    const customFetch: typeof fetch = async (input, init) => {
      const response = await fetch(input, init);
      const rotatedToken = response.headers.get('vendure-auth-token');
      if (rotatedToken) {
        capturedToken = rotatedToken;
      }
      return response;
    };

    const client = createClient({
      url: environment.VENDURE_SHOP_API_URL,
      exchanges: [fetchExchange],
      requestPolicy: 'network-only',
      fetch: customFetch,
      fetchOptions: () => {
        const headers: Record<string, string> = {
          'vendure-token': params.channelToken,
        };
        if (params.shopToken) {
          headers['Authorization'] = `Bearer ${params.shopToken}`;
        }
        return { headers };
      },
    });

    const isMutation = /^\s*mutation\b/i.test(params.query);
    const result = isMutation
      ? await client
          .mutation<TData>(params.query, params.variables ?? {})
          .toPromise()
      : await client
          .query<TData>(params.query, params.variables ?? {})
          .toPromise();

    if (result.error) {
      this.logger.warn(
        `Vendure Shop GraphQL error [channel=${params.channelToken}]: ${result.error.message}`,
      );
      throw new BffException(
        'VENDURE_SHOP_ERROR',
        result.error.message,
        502,
      );
    }

    return {
      data: result.data as TData,
      nextShopToken: capturedToken,
    };
  }
}
