import {
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  RampSettlementRequest,
  RampSettlementResult,
} from '@project/domain-finance';
import { Idempotent, RequestWithId } from '../../bff';
import { FinanceService } from './finance.service';
import { InternalServiceGuard } from '../../bff/internal-service.guard';

@Controller('v1/finance/internal')
@UseGuards(InternalServiceGuard)
export class FinanceInternalController {
  constructor(private readonly financeService: FinanceService) {}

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
}
