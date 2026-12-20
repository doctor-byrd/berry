import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  AccountFreezeRequest,
  AccountFreezeResult,
  RampSettlementRequest,
  RampSettlementResult,
  TokenBurnRequest,
  TokenMintRequest,
  TokenPoolStatusResult,
  TokenSupplyOperationResult,
} from '@project/domain-finance';
import { Idempotent, RequestWithId } from '../../bff';
import { InternalServiceGuard } from '../../bff/internal-service.guard';
import { FinanceService } from './finance.service';
import { FinanceTokenService } from './finance-token.service';

@Controller('v1/finance/internal')
@UseGuards(InternalServiceGuard)
export class FinanceInternalController {
  constructor(
    private readonly financeService: FinanceService,
    private readonly financeTokenService: FinanceTokenService,
  ) {}

  @Post('ramp-settlement')
  @HttpCode(HttpStatus.OK)
  @Idempotent()
  settleRampOrder(
    @Body() input: RampSettlementRequest,
    @Headers('idempotency-key') idempotencyKey: string,
    @Req() req?: RequestWithId,
  ): Promise<RampSettlementResult> {
    return this.financeService.settleRampOrder(
      input,
      idempotencyKey,
      req?.requestId,
    );
  }

  // ==========================================================================
  // PLATFORM STABLECOIN LIFECYCLE ENDPOINTS
  // ==========================================================================

  @Post('tokens/pool/ensure')
  @HttpCode(HttpStatus.OK)
  ensureTokenPool(): Promise<TokenPoolStatusResult> {
    return this.financeTokenService.ensureTokenPool();
  }

  @Post('tokens/mint')
  @HttpCode(HttpStatus.OK)
  @Idempotent()
  mintTokens(
    @Body() input: TokenMintRequest,
    @Headers('idempotency-key') idempotencyKey: string,
    @Req() req?: RequestWithId,
  ): Promise<TokenSupplyOperationResult> {
    return this.financeTokenService.mintTokens(
      input,
      idempotencyKey,
      req?.requestId,
    );
  }

  @Post('tokens/burn')
  @HttpCode(HttpStatus.OK)
  @Idempotent()
  burnTokens(
    @Body() input: TokenBurnRequest,
    @Headers('idempotency-key') idempotencyKey: string,
    @Req() req?: RequestWithId,
  ): Promise<TokenSupplyOperationResult> {
    return this.financeTokenService.burnTokens(
      input,
      idempotencyKey,
      req?.requestId,
    );
  }

  @Post('tokens/freeze')
  @HttpCode(HttpStatus.OK)
  @Idempotent()
  freezeAccount(
    @Body() input: AccountFreezeRequest,
    @Headers('idempotency-key') idempotencyKey: string,
    @Req() req?: RequestWithId,
  ): Promise<AccountFreezeResult> {
    return this.financeTokenService.freezeAccount(
      input,
      idempotencyKey,
      req?.requestId,
    );
  }

  @Post('tokens/unfreeze')
  @HttpCode(HttpStatus.OK)
  @Idempotent()
  unfreezeAccount(
    @Body() input: AccountFreezeRequest,
    @Headers('idempotency-key') idempotencyKey: string,
    @Req() req?: RequestWithId,
  ): Promise<AccountFreezeResult> {
    return this.financeTokenService.unfreezeAccount(
      input,
      idempotencyKey,
      req?.requestId,
    );
  }

  @Get('tokens/freeze-status')
  getOnChainFreezeStatus(
    @Query('userId') userId?: string,
    @Query('address') address?: string,
  ): Promise<{ userId: string | null; address: string | null; isFrozen: boolean }> {
    return this.financeTokenService.getOnChainFreezeStatus({ userId, address });
  }
}
