import {BadRequestException, ConflictException, NotFoundException, Query, Body, Controller, Get, Header, HttpCode, Inject, Post, Req, UseGuards} from '@nestjs/common';
import {z} from 'zod';
import {randomUUID} from 'node:crypto';
import {uploadImage,readImage,removeImage} from '../cloud-images.js';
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

  @Get('header-image')
  @Header('Cache-Control','private, no-store')
  async header(@Query('id') id:string){
    const current=await this.chat.status();
    if(!id||!current.enabled||id!==current.headerImage)throw new NotFoundException();
    return readImage('mora/'+id);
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

const upload=z.strictObject({previous:z.uuid().nullable(),image:z.string().max(2800000).nullable()});
const select={enabled:true,headerImage:true} as const;
function settings(row:{enabled:boolean;headerImage:string|null}){
  return row.headerImage?row:{enabled:row.enabled};
}

@Controller('staff/chatbot-settings')
@UseGuards(SessionGuard, CsrfGuard, PermissionGuard)
@RequirePermission('settings:write')
export class ChatbotSettingsController {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  async get() {
    return settings(await this.db.chatbotSettings.findUniqueOrThrow({where:{id:1},select}));
  }

  @Get('header-image')
  @Header('Cache-Control','private, no-store')
  async header(@Query('id') id:string){
    const current=await this.db.chatbotSettings.findUniqueOrThrow({where:{id:1},select});
    if(!id||id!==current.headerImage)throw new NotFoundException();
    return readImage('mora/'+id);
  }

  @Post('header-image')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async image(@Req() request:StaffRequest,@Body() input:unknown){
    const parsed=upload.safeParse(input);
    if(!parsed.success)throw new BadRequestException('Invalid image');
    const {image,previous}=parsed.data;
    const headerImage=image===null?null:randomUUID();
    if(headerImage&&image!==null)await uploadImage('mora',headerImage,image);
    try{
      const updated=await this.db.$transaction(async tx=>{
        const result=await tx.chatbotSettings.updateMany({where:{id:1,headerImage:previous},data:{headerImage}});
        if(!result.count)throw new ConflictException('Chat image changed');
        await tx.staffAuditEvent.create({data:{actorId:request.staff!.id,action:'CHATBOT_SETTINGS_UPDATED',
          details:{headerImage:headerImage?'updated':'removed'}}});
        return settings(await tx.chatbotSettings.findUniqueOrThrow({where:{id:1},select}));
      });
      if(previous)await removeImage('mora/'+previous);
      return updated;
    }catch(error){
      if(headerImage)await removeImage('mora/'+headerImage);
      throw error;
    }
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
      return settings(await tx.chatbotSettings.findUniqueOrThrow({where:{id:1},select}));
    });
  }
}
