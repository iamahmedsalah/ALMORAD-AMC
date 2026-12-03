import {BadRequestException, Body, Controller, Get, Header, HttpCode, Inject, Post, Req, UseGuards} from '@nestjs/common';
import {chatbotSettingsInput} from '@amc/shared';
import {CHAT_BODY_LIMIT, chatRequestSchema} from '@amc/shared/chat';
import {CsrfGuard} from '../auth/csrf.js';
import {PermissionGuard, RequirePermission} from '../auth/permission.guard.js';
import {SessionGuard, type StaffRequest} from '../auth/session.guard.js';
import {PrismaService} from '../../prisma/prisma.service.js';
import type {ProxyRequest} from '../auth/proxy.guard.js';
import {ChatReplyService} from './chat-reply.service.js';

@Controller('chatbot')
export class PublicChatbotController {
  constructor(@Inject(ChatReplyService) private readonly chat: ChatReplyService) {}

  @Get('status')
  @Header('Cache-Control', 'no-store')
  status() {
    return this.chat.status();
  }

  @Post('reply')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  reply(@Req() request: ProxyRequest, @Body() input: unknown) {
    const parsed = chatRequestSchema.safeParse(input);
    if (!parsed.success || (request.rawBody?.byteLength ?? 0) > CHAT_BODY_LIMIT) {
      throw new BadRequestException({code: 'INVALID_CHAT_REQUEST'});
    }
    return this.chat.reply(parsed.data, request.trustedClient);
  }
}

@Controller('staff/chatbot-settings')
@UseGuards(SessionGuard, CsrfGuard, PermissionGuard)
@RequirePermission('settings:write')
export class ChatbotSettingsController {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  get() {
    return this.db.chatbotSettings.findUniqueOrThrow({where: {id: 1}, select: {enabled: true}});
  }

  @Post()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  save(@Req() request: StaffRequest, @Body() input: unknown) {
    const parsed = chatbotSettingsInput.safeParse(input);
    if (!parsed.success) throw new BadRequestException('Expected an enabled boolean');
    const {enabled} = parsed.data;

    return this.db.$transaction(async tx => {
      const changed = await tx.chatbotSettings.updateMany({where: {id: 1, enabled: !enabled}, data: {enabled}});
      if (changed.count) {
        await tx.staffAuditEvent.create({data: {actorId: request.staff!.id, action: 'CHATBOT_SETTINGS_UPDATED', details: {enabled}}});
      }
      return tx.chatbotSettings.findUniqueOrThrow({where: {id: 1}, select: {enabled: true}});
    });
  }
}
