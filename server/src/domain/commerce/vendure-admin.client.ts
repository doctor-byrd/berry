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
    const isMutation = /^\s*mutation\b/i.test(query);
    const runOp = (client: Client) =>
      isMutation
        ? client.mutation<TData>(query, variables ?? {}).toPromise()
        : client.query<TData>(query, variables ?? {}).toPromise();

    const client = this.buildClient(channelToken);
    const result = await runOp(client);

    if (result.error) {
      // Retry once if admin session expired
      if (
        result.error.message.includes('FORBIDDEN') ||
        result.error.message.includes('401')
      ) {
        this.adminToken = null;
        await this.ensureAuthenticated();
        const retryClient = this.buildClient(channelToken);
        const retryRes = await runOp(retryClient);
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
   * Provisions an isolated Vendure Channel + root Collection for a new seller (idempotent on retry).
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
    let channelToken = `ch_${params.slug}_${Date.now().toString(36)}`;

    const DEFAULTS_QUERY = `
      query {
        activeChannel { defaultShippingZone { id } defaultTaxZone { id } }
        channels { items { id code token } }
        zones { items { id } }
        sellers { items { id } }
      }
    `;
    const defaults = await this.execute<{
      activeChannel: {
        defaultShippingZone?: { id: string } | null;
        defaultTaxZone?: { id: string } | null;
      };
      channels: { items: Array<{ id: string; code: string; token: string }> };
      zones: { items: Array<{ id: string }> };
      sellers: { items: Array<{ id: string }> };
    }>(DEFAULTS_QUERY);

    const existingChannel = defaults.channels?.items?.find(
      (c) => c.code === channelCode,
    );

    let channelId: string;

    if (existingChannel) {
      channelId = existingChannel.id;
      channelToken = existingChannel.token;
    } else {
      let fallbackZoneId =
        defaults.activeChannel?.defaultShippingZone?.id ??
        defaults.activeChannel?.defaultTaxZone?.id ??
        defaults.zones?.items?.[0]?.id;

      if (!fallbackZoneId) {
        const CREATE_ZONE = `
          mutation CreateDefaultZone($input: CreateZoneInput!) {
            createZone(input: $input) { id }
          }
        `;
        const createdZone = await this.execute<{
          createZone: { id: string };
        }>(CREATE_ZONE, {
          input: { name: 'Default Zone' },
        });
        fallbackZoneId = createdZone.createZone.id;
      }

      const shippingZoneId =
        defaults.activeChannel?.defaultShippingZone?.id ?? fallbackZoneId;
      const taxZoneId =
        defaults.activeChannel?.defaultTaxZone?.id ?? fallbackZoneId;

      // Ensure country 'US' exists and belongs to the fallback Zone so checkout addresses & taxes resolve
      const COUNTRIES_QUERY = `
        query {
          countries(options: { filter: { code: { eq: "US" } } }) {
            items { id code }
          }
        }
      `;
      const countriesRes = await this.execute<{
        countries: { items: Array<{ id: string; code: string }> };
      }>(COUNTRIES_QUERY);

      let usCountryId = countriesRes.countries?.items?.[0]?.id;
      if (!usCountryId) {
        const createdCountry = await this.execute<{
          createCountry: { id: string };
        }>(
          `mutation CreateUsCountry($input: CreateCountryInput!) {
            createCountry(input: $input) { id }
          }`,
          {
            input: {
              code: 'US',
              enabled: true,
              translations: [{ languageCode: 'en', name: 'United States' }],
            },
          },
        );
        usCountryId = createdCountry.createCountry.id;
      }

      await this.execute(
        `mutation AddCountryToZone($zoneId: ID!, $memberIds: [ID!]!) {
          addMembersToZone(zoneId: $zoneId, memberIds: $memberIds) { id }
        }`,
        { zoneId: shippingZoneId, memberIds: [usCountryId] },
      );

      // Ensure a default TaxRate exists for taxZoneId so Vendure calculates order prices without error
      const TAX_RATES_QUERY = `
        query {
          taxRates(options: { take: 1 }) { items { id } }
        }
      `;
      const taxRatesRes = await this.execute<{
        taxRates: { items: Array<{ id: string }> };
      }>(TAX_RATES_QUERY);

      if ((taxRatesRes.taxRates?.items?.length ?? 0) === 0) {
        const createdTaxCat = await this.execute<{
          createTaxCategory: { id: string };
        }>(
          `mutation CreateTaxCat($input: CreateTaxCategoryInput!) {
            createTaxCategory(input: $input) { id }
          }`,
          { input: { name: 'Standard Tax', isDefault: true } },
        );

        await this.execute(
          `mutation CreateTaxRate($input: CreateTaxRateInput!) {
            createTaxRate(input: $input) { id }
          }`,
          {
            input: {
              name: 'Standard Rate',
              enabled: true,
              value: 0,
              categoryId: createdTaxCat.createTaxCategory.id,
              zoneId: taxZoneId,
            },
          },
        );
      }


      const CREATE_CHANNEL = `
        mutation CreateSellerChannel($input: CreateChannelInput!) {
          createChannel(input: $input) {
            ... on Channel { id code token }
            ... on ErrorResult { errorCode message }
          }
        }
      `;

      const channelData = await this.execute<{
        createChannel: { id?: string; token?: string; message?: string };
      }>(CREATE_CHANNEL, {
        input: {
          code: channelCode,
          token: channelToken,
          defaultLanguageCode: 'en',
          currencyCode: 'USD',
          pricesIncludeTax: false,
          defaultShippingZoneId: shippingZoneId,
          defaultTaxZoneId: taxZoneId,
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

      channelId = channelData.createChannel.id;
    }

    // Idempotently ensure StockLocation, superapp-finance-escrow PaymentMethod, and ShippingMethods are assigned to channelId
    const RESOURCES_QUERY = `
      query {
        stockLocations { items { id } }
        shippingMethods { items { id } }
        paymentMethods { items { id code } }
      }
    `;
    const resources = await this.execute<{
      stockLocations: { items: Array<{ id: string }> };
      shippingMethods: { items: Array<{ id: string }> };
      paymentMethods: { items: Array<{ id: string; code: string }> };
    }>(RESOURCES_QUERY);

    let stockLocationId = resources.stockLocations?.items?.[0]?.id;
    if (!stockLocationId) {
      const createdLoc = await this.execute<{
        createStockLocation: { id: string };
      }>(
        `mutation CreateLoc($input: CreateStockLocationInput!) {
          createStockLocation(input: $input) { id }
        }`,
        { input: { name: 'Default Warehouse' } },
      );
      stockLocationId = createdLoc.createStockLocation.id;
    }

    await this.execute(
      `mutation AssignStockLoc($input: AssignStockLocationsToChannelInput!) {
        assignStockLocationsToChannel(input: $input) { id }
      }`,
      { input: { channelId, stockLocationIds: [stockLocationId] } },
    );

    let paymentMethodId = resources.paymentMethods?.items?.find(
      (p) => p.code === 'superapp-finance-escrow',
    )?.id;

    if (!paymentMethodId) {
      const createdPm = await this.execute<{
        createPaymentMethod: { id: string };
      }>(
        `mutation CreatePm($input: CreatePaymentMethodInput!) {
          createPaymentMethod(input: $input) { id }
        }`,
        {
          input: {
            code: 'superapp-finance-escrow',
            enabled: true,
            handler: {
              code: 'dummy-payment-handler',
              arguments: [{ name: 'automaticSettle', value: 'true' }],
            },
            translations: [
              {
                languageCode: 'en',
                name: 'SuperApp Finance Escrow',
                description: 'Settled via SuperApp double-entry escrow',
              },
            ],
          },
        },
      );
      paymentMethodId = createdPm.createPaymentMethod.id;
    }

    await this.execute(
      `mutation AssignPm($input: AssignPaymentMethodsToChannelInput!) {
        assignPaymentMethodsToChannel(input: $input) { id }
      }`,
      { input: { channelId, paymentMethodIds: [paymentMethodId] } },
    );

    let shippingMethodIds = (resources.shippingMethods?.items ?? []).map(
      (s) => s.id,
    );
    if (shippingMethodIds.length === 0) {
      const createdSm = await this.execute<{
        createShippingMethod: { id: string };
      }>(
        `mutation CreateSm($input: CreateShippingMethodInput!) {
          createShippingMethod(input: $input) { id }
        }`,
        {
          input: {
            code: 'standard-shipping',
            fulfillmentHandler: 'manual-fulfillment',
            checker: {
              code: 'default-shipping-eligibility-checker',
              arguments: [{ name: 'orderMinimum', value: '0' }],
            },
            calculator: {
              code: 'default-shipping-calculator',
              arguments: [
                { name: 'rate', value: '0' },
                { name: 'includesTax', value: 'auto' },
                { name: 'taxRate', value: '0' },
              ],
            },
            translations: [
              {
                languageCode: 'en',
                name: 'Standard Shipping',
                description: 'Standard delivery',
              },
            ],
          },
        },
      );
      shippingMethodIds = [createdSm.createShippingMethod.id];
    }

    await this.execute(
      `mutation AssignSm($input: AssignShippingMethodsToChannelInput!) {
        assignShippingMethodsToChannel(input: $input) { id }
      }`,
      { input: { channelId, shippingMethodIds } },
    );

    // Idempotently find or create the seller's root Collection inside their channel
    const EXISTING_COLLECTIONS = `
      query {
        collections(options: { take: 1 }) {
          items { id }
        }
      }
    `;
    const existingCols = await this.execute<{
      collections: { items: Array<{ id: string }> };
    }>(EXISTING_COLLECTIONS, undefined, channelToken);

    if (existingCols.collections?.items?.[0]?.id) {
      return {
        channelId,
        channelToken,
        rootCollectionId: existingCols.collections.items[0].id,
      };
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
          filters: [],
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
      channelId,
      channelToken,
      rootCollectionId: collectionData.createCollection.id,
    };
  }
}
