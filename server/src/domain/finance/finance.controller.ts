import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  CreateIntentInput,
  DepositStatus,
  FinanceContract,
  P2PInput,
  PaymentIntent,
  ResolvedIntent,
  StatementQuery,
  Transaction,
  Transfer,
  WalletSummary,
  Withdrawal,
  WithdrawalInput,
} from '@project/domain-finance';
import { Paged } from '@project/sdk-core';
import { AuthenticatedUser } from '@project/shared-types';
import { CurrentUser, Idempotent, RequestWithId } from '../../bff';
import { JwtAuthGuard } from '../identity/jwt-auth.guard';
import { FinanceService } from './finance.service';

@Controller('v1/finance')
@UseGuards(JwtAuthGuard)
export class FinanceController implements FinanceContract {
  constructor(private readonly financeService: FinanceService) {}

  @Get('wallet')
  getWallet(@CurrentUser() user?: AuthenticatedUser): Promise<WalletSummary> {
    return this.financeService.getWallet(user!.userId);
  }

  @Get('transactions')
  listTransactions(
    @Query() q?: StatementQuery,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<Paged<Transaction>> {
    return this.financeService.listTransactions(user!.userId, q);
  }

  @Post('intents')
  createIntent(
    @Body() input: CreateIntentInput,
    @CurrentUser() user?: AuthenticatedUser,
    @Req() req?: RequestWithId,
  ): Promise<PaymentIntent> {
    return this.financeService.createIntent(
      user!.userId,
      input,
      req?.requestId,
    );
  }

  @Get('intents/:ref')
  resolveIntent(@Param('ref') ref: string): Promise<ResolvedIntent> {
    return this.financeService.resolveIntent(ref);
  }

  @Post('intents/:id/capture')
  @HttpCode(HttpStatus.OK)
  @Idempotent()
  captureIntent(
    @Param('id') intentId: string,
    @Body() opts: { idempotencyKey: string; amount?: string },
    @Headers('idempotency-key') headerKey?: string,
    @CurrentUser() user?: AuthenticatedUser,
    @Req() req?: RequestWithId,
  ): Promise<Transfer> {
    const key = headerKey ?? opts.idempotencyKey;
    return this.financeService.captureIntent(
      user!,
      intentId,
      key,
      opts.amount,
      req?.requestId,
    );
  }

  @Post('intents/:id/cancel')
  @HttpCode(HttpStatus.OK)
  cancelIntent(
    @Param('id') intentId: string,
    @CurrentUser() user?: AuthenticatedUser,
    @Req() req?: RequestWithId,
  ): Promise<PaymentIntent> {
    return this.financeService.cancelIntent(
      user!.userId,
      intentId,
      req?.requestId,
    );
  }

  @Post('transfers')
  @HttpCode(HttpStatus.OK)
  @Idempotent()
  transferP2P(
    @Body() input: P2PInput & { idempotencyKey: string },
    @Headers('idempotency-key') headerKey?: string,
    @CurrentUser() user?: AuthenticatedUser,
    @Req() req?: RequestWithId,
  ): Promise<Transfer> {
    const key = headerKey ?? input.idempotencyKey;
    return this.financeService.transferP2P(
      user!,
      input,
      key,
      req?.requestId,
    );
  }

  @Post('withdrawals')
  @HttpCode(HttpStatus.OK)
  @Idempotent()
  requestWithdrawal(
    @Body() input: WithdrawalInput & { idempotencyKey: string },
    @Headers('idempotency-key') headerKey?: string,
    @CurrentUser() user?: AuthenticatedUser,
    @Req() req?: RequestWithId,
  ): Promise<Withdrawal> {
    const key = headerKey ?? input.idempotencyKey;
    return this.financeService.requestWithdrawal(
      user!,
      input,
      key,
      req?.requestId,
    );
  }

  @Get('deposits/:address/status')
  depositStatus(
    @Param('address') address: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<DepositStatus> {
    return this.financeService.depositStatus(user!.userId, address);
  }
}