import {BadRequestException,ForbiddenException,UnauthorizedException} from '@nestjs/common';
import {batchSize,optionalRemovalReason,type RemovalResult,type RemovalRow} from '@amc/shared';
import {z} from 'zod';

export const selectionSize=250;
export function selectionWindow(input:unknown) {
  const parsed=z.strictObject({
    filters:z.record(z.string(),z.string()),after:z.uuid().optional(),asOf:z.iso.datetime().optional()
  }).safeParse(input);
  if(!parsed.success)throw new BadRequestException('Invalid selection');
  const {filters,after,asOf}=parsed.data;
  const cutoff=new Date(Math.min(Date.now(),asOf?Date.parse(asOf):Date.now()));
  return {filters,asOf:cutoff.toISOString(),where:{updatedAt:{lte:cutoff},...(after?{id:{gt:after}}:{})}};
}
export function selectionPage(items:RemovalRow[],asOf:string) {
  return {items,asOf,after:items.length===selectionSize?items.at(-1)?.id:undefined};
}
export async function removeBatch(
  input:unknown,kind:'appointments'|'inquiries'|'insights',
  remove:(row:{id:string;version:number|string;idempotencyKey:string},reason?:string)=>Promise<unknown>
):Promise<RemovalResult>{
  const parsed=z.strictObject({
    items:z.array(z.strictObject({
      id:z.uuid(),version:kind==='inquiries'?z.iso.datetime():z.int().positive(),idempotencyKey:z.uuid()
    })).min(1).max(batchSize).refine(items=>new Set(items.map(item=>item.id)).size===items.length),
    reason:optionalRemovalReason(kind==='insights'?500:1000)
  }).safeParse(input);
  if(!parsed.success)throw new BadRequestException('Invalid removal batch');
  const result:RemovalResult={removed:[],failed:[]};
  for(const row of parsed.data.items){
    try{
      await remove(row,parsed.data.reason);
      result.removed.push(row.id);
    }catch(error){
      if(error instanceof ForbiddenException||error instanceof UnauthorizedException)throw error;
      result.failed.push(row.id);
    }
  }
  return result;
}
