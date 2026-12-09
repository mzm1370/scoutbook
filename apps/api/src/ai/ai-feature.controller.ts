import { Body, Controller, Param, ParseIntPipe, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type {
  AiApplyScoutingResult,
  AiSuggestScoutingResult,
  AuthUser,
} from '@scoutbook/types';
import { AiService } from '@api/ai/ai.service.js';
import {
  AiApplyScoutingDto,
  AiApplyScoutingResultDto,
  AiSuggestScoutingResultDto,
} from '@api/ai/dto/ai-scouting.dto.js';
import { CurrentUser } from '@api/auth/decorators/current-user.decorator.js';
import { ApiFailureEnvelopeDto } from '@api/common/dto/error-response.dto.js';

@ApiTags('ai')
@ApiBearerAuth('access-token')
@Controller('features/:id/ai')
export class AiFeatureController {
  constructor(private readonly aiService: AiService) {}

  @Post('suggest-scouting')
  @ApiOperation({
    summary: 'Suggest scouting rows via SpaceXSI (drafts only, no DB write)',
  })
  @ApiOkResponse({ type: AiSuggestScoutingResultDto })
  @ApiBadRequestResponse({ type: ApiFailureEnvelopeDto })
  @ApiNotFoundResponse({ type: ApiFailureEnvelopeDto })
  @ApiUnauthorizedResponse({ type: ApiFailureEnvelopeDto })
  suggest(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ): Promise<AiSuggestScoutingResult> {
    return this.aiService.suggestScouting(id, user.id);
  }

  @Post('apply-scouting')
  @ApiOperation({
    summary: 'Apply selected AI scouting drafts as INVESTIGATING entries',
  })
  @ApiOkResponse({ type: AiApplyScoutingResultDto })
  @ApiBadRequestResponse({ type: ApiFailureEnvelopeDto })
  @ApiNotFoundResponse({ type: ApiFailureEnvelopeDto })
  @ApiUnauthorizedResponse({ type: ApiFailureEnvelopeDto })
  apply(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AiApplyScoutingDto,
    @CurrentUser() user: AuthUser,
  ): Promise<AiApplyScoutingResult> {
    return this.aiService.applyScouting(id, user, dto.suggestions);
  }
}
