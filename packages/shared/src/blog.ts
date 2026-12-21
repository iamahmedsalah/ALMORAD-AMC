import type {Locale} from './index.js';

export const blogStatuses = ['DRAFT','REVIEW','CHANGES','READY','PUBLISHED','ARCHIVED'] as const;
export type BlogStatus = typeof blogStatuses[number];
export const blogActions = ['SUBMIT','REQUEST_CHANGES','APPROVE','PUBLISH','UNPUBLISH','ARCHIVE','RESTORE','PIN','UNPIN'] as const;
export type BlogAction = typeof blogActions[number];
export const blogSaveLimit = 256 * 1024;
export const blogUploadLimit = 3 * 1024 * 1024;

export interface BlogNode {
  type: string;
  text?: string;
  content?: BlogNode[];
  attrs?: Record<string, unknown>;
  marks?: {type: string; attrs?: Record<string, unknown>}[];
}
export interface BlogDocument {type:'doc'; content:BlogNode[]}

export interface BlogDraft {
  title: string;
  summary: string;
  slug: string;
  pillar: string;
  coverId: string;
  coverAlt: string;
  byline: string;
  seoTitle: string;
  seoDescription: string;
  serviceSlugs: string[];
  content: BlogDocument;
}
export interface BlogRow {
  id:string;
  postId:string;
  locale:Locale;
  title:string;
  slug:string;
  coverId:string;
  authorName:string;
  status:BlogStatus;
  version:number;
  featured:boolean;
  live:boolean;
  updatedAt:string;
  otherId:string|null;
}
export interface BlogList {
  items:BlogRow[];
  total:number;
  counts:Record<BlogStatus,number>;
}
export interface BlogDetail extends BlogRow {
  draft:BlogDraft;
  note:string;
  history:{action:string;actor:string;createdAt:string}[];
}
export interface BlogCard extends Pick<BlogDraft,'title'|'slug'|'summary'|'pillar'|'coverId'|'coverAlt'> {
  id:string;
  locale:Locale;
  author:string;
  minutes:number;
  inlineImage?:{id:string;alt:string};
  publishedAt:string;
  updatedAt:string;
  featured:boolean;
}
export interface BlogArticle extends BlogCard, Pick<BlogDraft,'content'|'seoTitle'|'seoDescription'|'serviceSlugs'> {
  alternateSlug:string|null;
}
export interface BlogSiteEntry {locale:Locale; slug:string; alternateSlug:string|null; updatedAt:string}
