import {removeBatch} from '../bulk-removal.js';
import {Body,Controller,Get,Header,HttpCode,Inject,Post,Query,Req,UseGuards} from '@nestjs/common';
import {SessionGuard,type StaffRequest} from '../auth/session.guard.js';
import {CsrfGuard} from '../auth/csrf.js';
import {PermissionGuard,RequirePermission} from '../auth/permission.guard.js';
import {BlogMediaService} from './blog-media.service.js';
import {StaffBlogService} from './staff-blog.service.js';
import {PublicBlogService} from './public-blog.service.js';

@Controller('staff/insights')
@UseGuards(SessionGuard,CsrfGuard,PermissionGuard)
@RequirePermission('blog:write')
export class StaffBlogController {
  constructor(@Inject(StaffBlogService) private readonly blog:StaffBlogService,@Inject(BlogMediaService) private readonly media:BlogMediaService){}
  @Get() @Header('Cache-Control','private, no-store')
  list(@Req() req:StaffRequest,@Query() input:unknown){return this.blog.list(req.staff!,input);}
  @Get('detail') @Header('Cache-Control','private, no-store')
  detail(@Req() req:StaffRequest,@Query() input:unknown){return this.blog.detail(req.staff!,input);}
  @Post('create') @HttpCode(200)
  create(@Req() req:StaffRequest,@Body() input:unknown){return this.blog.create(req.staff!,input);}
  @Post('save') @HttpCode(200)
  save(@Req() req:StaffRequest,@Body() input:unknown){return this.blog.change(req.staff!,input,true);}
  @Post('action') @HttpCode(200)
  action(@Req() req:StaffRequest,@Body() input:unknown){return this.blog.change(req.staff!,input,false);}
  @Post('selection') @HttpCode(200) @RequirePermission('blog:delete')
  selection(@Req() req:StaffRequest,@Body() input:unknown){return this.blog.selection(req.staff!,input);}
  @Post('bulk-delete') @HttpCode(200) @RequirePermission('blog:delete')
  bulkDelete(@Req() req:StaffRequest,@Body() input:unknown){
    return removeBatch(input,'insights',({id,version},reason)=>
      this.blog.change(req.staff!,{id,version,action:'ARCHIVE',reason},false));
  }
  @Post('upload') @HttpCode(200)
  upload(@Req() req:StaffRequest,@Body() input:unknown){return this.media.upload(req.staff!,input);}
  @Get('image') @Header('Cache-Control','private, no-store')
  image(@Req() req:StaffRequest,@Query() input:unknown){return this.media.image(input,req.staff!);}
}

@Controller('insights')
export class PublicBlogController {
  constructor(@Inject(PublicBlogService) private readonly blog:PublicBlogService,@Inject(BlogMediaService) private readonly media:BlogMediaService){}
  @Get('list') list(@Query() input:unknown){return this.blog.list(input);}
  @Get('resolve') resolve(@Query() input:unknown){return this.blog.resolve(input);}
  @Get('article') article(@Query() input:unknown){return this.blog.article(input);}
  @Get('sitemap') sitemap(){return this.blog.sitemap();}
  @Get('image') @Header('Cache-Control','no-store')
  image(@Query() input:unknown){return this.media.image(input);}
}
