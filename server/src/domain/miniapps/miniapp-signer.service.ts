import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { existsSync, readFileSync } from 'fs';
import {
  createHash,
  createPrivateKey,
  createPublicKey,
  KeyObject,
  sign,
  randomUUID,
} from 'crypto';
import { MiniAppScope } from '@project/miniapp-sdk';
import { UserRoles } from '@project/shared-types';
import { environment } from '../../common/environment';


@Injectable()
export class MiniappSignerService {
  private readonly logger = new Logger(MiniappSignerService.name);
  private readonly privateKey: KeyObject;
  private readonly publicKeyPem: string;

  constructor(private readonly jwtService: JwtService) {
    const keyPath = environment.MINIAPP_SIGNING_PRIVATE_KEY_PATH;

    if (keyPath && existsSync(keyPath)) {
      const pem = readFileSync(keyPath, 'utf8');
      this.privateKey = createPrivateKey(pem);
      this.logger.log(`Loaded Ed25519 signing key from ${keyPath}`);
    } else {
      const seed = createHash('sha256')
        .update(`superapp:miniapp:ed25519:${environment.JWT_SECRET}`)
        .digest();
      const pkcs8Header = Buffer.from(
        '302e020100300506032b657004220420',
        'hex',
      );
      this.privateKey = createPrivateKey({
        key: Buffer.concat([pkcs8Header, seed]),
        format: 'der',
        type: 'pkcs8',
      });
      this.logger.warn(
        'MINIAPP_SIGNING_PRIVATE_KEY_PATH not found; using deterministic dev Ed25519 key.',
      );
    }

    const pubKey = createPublicKey(this.privateKey);
    this.publicKeyPem = pubKey
      .export({ format: 'pem', type: 'spki' })
      .toString();
  }

  getPublicKeyPem(): string {
    return this.publicKeyPem;
  }

  signManifest(params: {
    appId: string;
    version: string;
    bundleSha256: string;
  }): string {
    const message = Buffer.from(
      `${params.appId}:${params.version}:${params.bundleSha256}`,
      'utf8',
    );
    return sign(null, message, this.privateKey).toString('base64');
  }

  mintScopedToken(params: {
    userId: string;
    appId: string;
    scopes: MiniAppScope[];
    role?: UserRoles;
    kycTier?: number;
  }): { token: string; expiresAt: string } {
    const ttlSeconds = 15 * 60; // 15-minute short-lived sandbox token
    const token = this.jwtService.sign(
      {
        sub: params.userId,
        sid: `miniapp:${params.appId}:${randomUUID()}`,
        aud: 'miniapp',
        app_id: params.appId,
        role: params.role ?? UserRoles.USER,
        kycTier: params.kycTier ?? 0,
        scopes: params.scopes,
      },
      {
        secret: environment.JWT_SECRET,
        expiresIn: ttlSeconds,
      },
    );

    return {
      token,
      expiresAt: new Date(Date.now() + ttlSeconds * 1000).toISOString(),
    };
  }
}
