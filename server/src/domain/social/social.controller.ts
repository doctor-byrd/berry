import {
  Body,
  Controller,
  Delete,
  Get,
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
  CreatePostInput,
  FeedQuery,
  FollowResult,
  Post as SocialPost,
  PostThread,
  SocialContract,
  SocialProfile,
  TrendingTagsResponse,
  UpdateSocialProfileInput,
} from '@project/domain-social';
import { Paged, PageOpts } from '@project/sdk-core';
import { MiniAppScopeSchema } from '@project/miniapp-sdk';
import { MiniappScopesGuard, RequireScopes } from '../miniapps/miniapp-scopes.guard';
import { AuthenticatedUser } from '@project/shared-types';
import { CurrentUser, RequestWithId } from '../../bff';
import { JwtAuthGuard } from '../identity/jwt-auth.guard';
import { SocialService } from './social.service';

@Controller('v1/social')
@UseGuards(MiniappScopesGuard)
export class SocialController implements SocialContract {
  constructor(private readonly socialService: SocialService) {}

  // ==========================================================================
  // PROFILES & GRAPH RELATIONSHIPS
  // ==========================================================================

  @Get('me')
  @RequireScopes(MiniAppScopeSchema.enum['profile:read'])
  getMyProfile(@CurrentUser() user?: AuthenticatedUser): Promise<SocialProfile> {
    return this.socialService.getMyProfile(user!.userId);
  }

  @Patch('me')
  updateMyProfile(
    @Body() input: UpdateSocialProfileInput,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<SocialProfile> {
    return this.socialService.updateMyProfile(user!.userId, input);
  }

  @Get('profiles/:userIdOrHandle')
  getProfile(
    @Param('userIdOrHandle') userIdOrHandle: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<SocialProfile> {
    return this.socialService.getProfile(user!.userId, userIdOrHandle);
  }

  @Post('profiles/:targetUserId/follow')
  @HttpCode(HttpStatus.OK)
  followUser(
    @Param('targetUserId') targetUserId: string,
    @CurrentUser() user?: AuthenticatedUser,
    @Req() req?: RequestWithId,
  ): Promise<FollowResult> {
    return this.socialService.followUser(
      user!.userId,
      targetUserId,
      req?.requestId,
    );
  }

  @Delete('profiles/:targetUserId/follow')
  unfollowUser(
    @Param('targetUserId') targetUserId: string,
    @CurrentUser() user?: AuthenticatedUser,
    @Req() req?: RequestWithId,
  ): Promise<FollowResult> {
    return this.socialService.unfollowUser(
      user!.userId,
      targetUserId,
      req?.requestId,
    );
  }

  @Post('profiles/:targetUserId/block')
  @HttpCode(HttpStatus.NO_CONTENT)
  blockUser(
    @Param('targetUserId') targetUserId: string,
    @CurrentUser() user?: AuthenticatedUser,
    @Req() req?: RequestWithId,
  ): Promise<void> {
    return this.socialService.blockUser(
      user!.userId,
      targetUserId,
      req?.requestId,
    );
  }

  @Delete('profiles/:targetUserId/block')
  @HttpCode(HttpStatus.NO_CONTENT)
  unblockUser(
    @Param('targetUserId') targetUserId: string,
    @CurrentUser() user?: AuthenticatedUser,
    @Req() req?: RequestWithId,
  ): Promise<void> {
    return this.socialService.unblockUser(
      user!.userId,
      targetUserId,
      req?.requestId,
    );
  }

  @Get('profiles/:userId/followers')
  listFollowers(
    @Param('userId') userId: string,
    @Query() q?: PageOpts,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<Paged<SocialProfile>> {
    return this.socialService.listFollowers(user!.userId, userId, q);
  }

  @Get('profiles/:userId/following')
  listFollowing(
    @Param('userId') userId: string,
    @Query() q?: PageOpts,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<Paged<SocialProfile>> {
    return this.socialService.listFollowing(user!.userId, userId, q);
  }

  @Get('suggestions/users')
  getSuggestedUsers(
    @Query('limit') limit?: number,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<Paged<SocialProfile>> {
    return this.socialService.getSuggestedUsers(
      user!.userId,
      limit ? Number(limit) : undefined,
    );
  }

  // ==========================================================================
  // FEEDS & POSTS
  // ==========================================================================

  @Get('feed')
  getFeed(
    @Query() q?: FeedQuery,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<Paged<SocialPost>> {
    return this.socialService.getFeed(user!.userId, q);
  }

  @Post('posts')
  @RequireScopes(MiniAppScopeSchema.enum['social:share'])
  createPost(
    @Body() input: CreatePostInput,
    @CurrentUser() user?: AuthenticatedUser,
    @Req() req?: RequestWithId,
  ): Promise<SocialPost> {
    return this.socialService.createPost(user!.userId, input, req?.requestId);
  }

  @Get('posts/:postId')
  getPostThread(
    @Param('postId') postId: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<PostThread> {
    return this.socialService.getPostThread(user!.userId, postId);
  }

  @Delete('posts/:postId')
  @HttpCode(HttpStatus.NO_CONTENT)
  deletePost(
    @Param('postId') postId: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<void> {
    return this.socialService.deletePost(user!.userId, postId);
  }

  @Post('posts/:postId/like')
  @HttpCode(HttpStatus.OK)
  likePost(
    @Param('postId') postId: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<SocialPost> {
    return this.socialService.likePost(user!.userId, postId);
  }

  @Delete('posts/:postId/like')
  unlikePost(
    @Param('postId') postId: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<SocialPost> {
    return this.socialService.unlikePost(user!.userId, postId);
  }

  @Post('posts/:postId/repost')
  @HttpCode(HttpStatus.OK)
  repost(
    @Param('postId') postId: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<SocialPost> {
    return this.socialService.repost(user!.userId, postId);
  }

  @Delete('posts/:postId/repost')
  unrepost(
    @Param('postId') postId: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<SocialPost> {
    return this.socialService.unrepost(user!.userId, postId);
  }

  @Post('posts/:postId/bookmark')
  @HttpCode(HttpStatus.OK)
  bookmarkPost(
    @Param('postId') postId: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<SocialPost> {
    return this.socialService.bookmarkPost(user!.userId, postId);
  }

  @Delete('posts/:postId/bookmark')
  unbookmarkPost(
    @Param('postId') postId: string,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<SocialPost> {
    return this.socialService.unbookmarkPost(user!.userId, postId);
  }

  @Get('bookmarks')
  listBookmarks(
    @Query() q?: PageOpts,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<Paged<SocialPost>> {
    return this.socialService.listBookmarks(user!.userId, q);
  }

  // ==========================================================================
  // DISCOVERY & SEARCH
  // ==========================================================================

  @Get('trending/tags')
  getTrendingTags(
    @Query('limit') limit?: number,
  ): Promise<TrendingTagsResponse> {
    return this.socialService.getTrendingTags(
      limit ? Number(limit) : undefined,
    );
  }

  @Get('search/profiles')
  searchProfiles(
    @Query('q') query: string,
    @Query() q?: PageOpts,
    @CurrentUser() user?: AuthenticatedUser,
  ): Promise<Paged<SocialProfile>> {
    return this.socialService.searchProfiles(user!.userId, query ?? '', q);
  }
}
