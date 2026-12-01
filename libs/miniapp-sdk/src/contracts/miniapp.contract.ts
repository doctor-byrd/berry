import { Paged } from '@project/sdk-core';
import {
  GrantConsentInput,
  MiniAppGrant,
  MiniAppLaunchBundle,
  MiniAppQuery,
  MiniAppSummary,
  MiniAppVersionDto,
  RegisterMiniAppInput,
  SubmitMiniAppVersionInput,
} from '../types/miniapp.dto';

export interface MiniAppsContract {
  // Consumer Discovery, Consent & Launch
  listMiniApps(q?: MiniAppQuery): Promise<Paged<MiniAppSummary>>;
  getMiniApp(appIdOrSlug: string): Promise<MiniAppSummary>;
  getUserGrant(appId: string): Promise<MiniAppGrant | null>;
  grantConsent(appId: string, input: GrantConsentInput): Promise<MiniAppGrant>;
  revokeConsent(appId: string): Promise<void>;
  launchMiniApp(appId: string): Promise<MiniAppLaunchBundle>;

  // Developer Submission & Lifecycle
  listMyDeveloperApps(): Promise<MiniAppSummary[]>;
  registerMiniApp(input: RegisterMiniAppInput): Promise<MiniAppSummary>;
  submitVersion(
    appId: string,
    input: SubmitMiniAppVersionInput,
  ): Promise<MiniAppVersionDto>;
  listAppVersions(appId: string): Promise<MiniAppVersionDto[]>;
}
