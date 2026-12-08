import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  AddCartItemInput,
  CheckoutInput,
  CheckoutResult,
  CommerceContract,
  CreateSellerProductInput,
  FulfilOrderInput,
  OnboardSellerInput,
  Order,
  OrderDispute,
  Product,
  ProductQuery,
  RequestReturnInput,
  SellerPayout,
  SellerProfile,
  UnifiedCart,
  UpdateCartItemInput,
  UpdateSellerProductInput,
} from '@project/domain-commerce';
import { MiniAppScopeSchema } from '@project/miniapp-sdk';
import { Paged, PageOpts } from '@project/sdk-core';
import { AuthenticatedUser, UserRoles } from '@project/shared-types';
import {
  CurrentUser,
  Idempotent,
  RequestWithId,
  Roles,
  RolesGuard,
} from '../../bff';
import { MiniappScopesGuard, RequireScopes } from '../miniapps/miniapp-scopes.guard';
import { CommerceCartService } from './commerce-cart.service';
import { CommerceService } from './commerce.service';

@Controller('v1/commerce')
@UseGuards(MiniappScopesGuard, RolesGuard)
export class CommerceController implements CommerceContract {
  constructor(
    private readonly commerceService: CommerceService,
    private readonly cartService: CommerceCartService,
  ) {}

  // ==========================================================================
  // PUBLIC / BUYER DISCOVERY & MULTI-VENDOR CART
  // ==========================================================================

  @Get('sellers')
  @RequireScopes(MiniAppScopeSchema.enum['commerce:read'])
  listSellers(@Query() q?: PageOpts): Promise<Paged<SellerProfile>> {
    return this.commerceService.listSellers(q);
  }

  @Get('sellers/:sellerId')
  @RequireScopes(MiniAppScopeSchema.enum['commerce:read'])
  getSeller(@Param('sellerId') sellerId: string): Promise<SellerProfile> {
    return this.commerceService.getSeller(sellerId);
  }

  @Get('products')
  @RequireScopes(MiniAppScopeSchema.enum['commerce:read'])
  listProducts(@Query() q?: ProductQuery): Promise<Paged<Product>> {
    return this.commerceService.listProducts(q);
  }

  @Get('sellers/:sellerId/products/:productId')
  @RequireScopes(MiniAppScopeSchema.enum['commerce:read'])
  getProduct(
    @Param('sellerId') sellerId: string,
    @Param('productId') productId: string,
  ): Promise<Product> {
    return this.commerceService.getProduct(sellerId, productId);
  }

  @Get('cart')
  getCart(@CurrentUser() user?: AuthenticatedUser): Promise<UnifiedCart> {
    return this.cartService.getCart(user!.userId);
  }

  @Post('cart/items')
  addCartItem(
    @Body() input: AddCartItemInput,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<UnifiedCart> {
    return this.cartService.addCartItem(user!.userId, input);
  }

  @Patch('cart/items/:lineId')
  updateCartItem(
    @Body() input: UpdateCartItemInput,
    @Param('lineId') lineId?: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<UnifiedCart> {
    return this.cartService.updateCartItem(user!.userId, {
      ...input,
      lineId: lineId ?? input.lineId,
    });
  }

  @Delete('cart/items/:lineId')
  removeCartItem(
    @Query('sellerId') sellerId: string,
    @Param('lineId') lineId: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<UnifiedCart> {
    return this.cartService.removeCartItem(user!.userId, sellerId, lineId);
  }

  @Post('checkout')
  @HttpCode(HttpStatus.OK)
  @Idempotent()
  checkout(
    @Body() input: CheckoutInput & { idempotencyKey: string },
    @Headers('idempotency-key') headerKey?: string,
    @CurrentUser() user?: AuthenticatedUser,
    @Req() req?: RequestWithId,
  ): Promise<CheckoutResult> {
    const key = headerKey ?? input.idempotencyKey;
    return this.commerceService.checkout(user!, input, key, req?.requestId);
  }

  @Get('orders')
  @RequireScopes(MiniAppScopeSchema.enum['commerce:read'])
  listBuyerOrders(
    @Query() q?: PageOpts,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<Paged<Order>> {
    return this.commerceService.listBuyerOrders(user!.userId, q);
  }

  @Get('orders/:orderId')
  @RequireScopes(MiniAppScopeSchema.enum['commerce:read'])
  getBuyerOrder(
    @Param('orderId') orderId: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<Order> {
    return this.commerceService.getBuyerOrder(user!.userId, orderId);
  }

  @Post('orders/:orderId/return')
  requestReturn(
    @Param('orderId') orderId: string,
    @Body() input: RequestReturnInput,
    @CurrentUser() user?: AuthenticatedUser,
    @Req() req?: RequestWithId,
  ): Promise<OrderDispute> {
    return this.commerceService.requestReturn(
      user!.userId,
      orderId,
      input,
      req?.requestId,
    );
  }

  // ==========================================================================
  // SELLER ONBOARDING & STOREFRONT OPERATIONS
  // ==========================================================================

  @Post('sellers/onboard')
  onboardSeller(
    @Body() input: OnboardSellerInput,
    @CurrentUser() user?: AuthenticatedUser,
    @Req() req?: RequestWithId,
  ): Promise<SellerProfile> {
    return this.commerceService.onboardSeller(
      user!.userId,
      input,
      req?.requestId,
    );
  }

  @Get('seller/me')
  @Roles(UserRoles.SELLER, UserRoles.ADMIN)
  getMySellerProfile(
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<SellerProfile> {
    return this.commerceService.getMySellerProfile(user!.userId);
  }

  @Post('seller/products')
  @Roles(UserRoles.SELLER, UserRoles.ADMIN)
  createProduct(
    @Body() input: CreateSellerProductInput,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<Product> {
    return this.commerceService.createProduct(user!.userId, input);
  }

  @Patch('seller/products/:productId')
  @Roles(UserRoles.SELLER, UserRoles.ADMIN)
  updateProduct(
    @Param('productId') productId: string,
    @Body() input: UpdateSellerProductInput,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<Product> {
    return this.commerceService.updateProduct(user!.userId, productId, input);
  }

  @Get('seller/orders')
  @Roles(UserRoles.SELLER, UserRoles.ADMIN)
  listSellerOrders(
    @Query() q?: PageOpts,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<Paged<Order>> {
    return this.commerceService.listSellerOrders(user!.userId, q);
  }

  @Post('seller/orders/:orderId/fulfil')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRoles.SELLER, UserRoles.ADMIN)
  fulfilOrder(
    @Param('orderId') orderId: string,
    @Body() input: FulfilOrderInput,
    @CurrentUser() user?: AuthenticatedUser,
    @Req() req?: RequestWithId,
  ): Promise<Order> {
    return this.commerceService.fulfilOrder(
      user!.userId,
      orderId,
      input,
      req?.requestId,
    );
  }

  @Get('seller/payouts')
  @Roles(UserRoles.SELLER, UserRoles.ADMIN)
  listSellerPayouts(
    @Query() q?: PageOpts,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<Paged<SellerPayout>> {
    return this.commerceService.listSellerPayouts(user!.userId, q);
  }
}
