import { z } from 'zod';
import { HttpClient, Paged } from '@project/sdk-core';
import { MiniAppsContract } from '../contracts/miniapp.contract';
import {
  GrantConsentInput,
  MiniAppGrant,
  MiniAppGrantSchema,
  MiniAppLaunchBundle,
  MiniAppLaunchBundleSchema,
  MiniAppQuery,
  MiniAppSummary,
  MiniAppSummarySchema,
  MiniAppVersionDto,
  MiniAppVersionDtoSchema,
  PagedMiniAppsSchema,
  RegisterMiniAppInput,
  SubmitMiniAppVersionInput,
} from '../types/miniapp.dto';

export class MiniAppsClient implements MiniAppsContract {
  constructor(private readonly http: HttpClient) {}

  listMiniApps(q?: MiniAppQuery): Promise<Paged<MiniAppSummary>> {
    return this.http.get('/v1/miniapps', {
      query: {
        cursor: q?.cursor,
        limit: q?.limit,
        category: q?.category,
        search: q?.search,
      },
      schema: PagedMiniAppsSchema,
    });
  }

  getMiniApp(appIdOrSlug: string): Promise<MiniAppSummary> {
    return this.http.get(
      `/v1/miniapps/${encodeURIComponent(appIdOrSlug)}`,
      { schema: MiniAppSummarySchema },
    );
  }

  getUserGrant(appId: string): Promise<MiniAppGrant | null> {
    return this.http.get(
      `/v1/miniapps/${encodeURIComponent(appId)}/grant`,
      { schema: MiniAppGrantSchema.nullable() },
    );
  }

  grantConsent(
    appId: string,
    input: GrantConsentInput,
  ): Promise<MiniAppGrant> {
    return this.http.post(
      `/v1/miniapps/${encodeURIComponent(appId)}/grant`,
      input,
      { schema: MiniAppGrantSchema },
    );
  }

  async revokeConsent(appId: string): Promise<void> {
    await this.http.delete(
      `/v1/miniapps/${encodeURIComponent(appId)}/grant`,
    );
  }

  launchMiniApp(appId: string): Promise<MiniAppLaunchBundle> {
    return this.http.post(
      `/v1/miniapps/${encodeURIComponent(appId)}/launch`,
      {},
      { schema: MiniAppLaunchBundleSchema },
    );
  }

  listMyDeveloperApps(): Promise<MiniAppSummary[]> {
    return this.http.get('/v1/miniapps/developer/apps', {
      schema: z.array(MiniAppSummarySchema),
    });
  }

  registerMiniApp(input: RegisterMiniAppInput): Promise<MiniAppSummary> {
    return this.http.post('/v1/miniapps/developer/apps', input, {
      schema: MiniAppSummarySchema,
    });
  }

  submitVersion(
    appId: string,
    input: SubmitMiniAppVersionInput,
  ): Promise<MiniAppVersionDto> {
    return this.http.post(
      `/v1/miniapps/developer/apps/${encodeURIComponent(appId)}/versions`,
      input,
      { schema: MiniAppVersionDtoSchema },
    );
  }

  listAppVersions(appId: string): Promise<MiniAppVersionDto[]> {
    return this.http.get(
      `/v1/miniapps/developer/apps/${encodeURIComponent(appId)}/versions`,
      { schema: z.array(MiniAppVersionDtoSchema) },
    );
  }
}
