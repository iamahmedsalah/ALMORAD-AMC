import {randomUUID} from 'node:crypto';
import {describe,expect,it,vi} from 'vitest';
import {staffActionInput} from '@amc/shared';
import {removeBatch,selectionPage,selectionSize,selectionWindow} from './bulk-removal.js';

const item=()=>({id:randomUUID(),version:1,idempotencyKey:randomUUID()});
describe('staff selection and removal',()=>{
  it('requires a reason for non-delete appointment commands only',()=>{
    const row=item();
    for(const action of ['CANCEL','CONFIRM','EDIT','DECLINE','APPROVE','RESCHEDULE']){
      expect(staffActionInput.safeParse({...row,action}).success).toBe(false);
    }
    expect(staffActionInput.parse({...row,action:'DELETE',reason:'   '}).reason).toBeUndefined();
    expect(staffActionInput.safeParse({...row,action:'DELETE',reason:' x '}).success).toBe(false);
    expect(staffActionInput.parse({...row,action:'DELETE',reason:'  test  '}).reason).toBe('test');
  });
  it('uses a stable cutoff and the last ID for subsequent pages',()=>{
    const first=selectionWindow({filters:{search:'sample'}});
    const items=Array.from({length:selectionSize},item);
    const {asOf,after}=selectionPage(items,first.asOf);
    expect(after).toBe(items.at(-1)?.id);
    expect(selectionWindow({filters:{},asOf,after}).where).toEqual({updatedAt:{lte:new Date(asOf)},id:{gt:after}});
    expect(selectionPage(items.slice(1),asOf).after).toBeUndefined();
  });
  it('rejects malformed, duplicate and oversized batches before executing any operation',async()=>{
    const remove=vi.fn(),row=item();
    for(const items of [[],[row,row],Array.from({length:21},item),[{...row,version:0}]]){
      await expect(removeBatch({items},'appointments',remove)).rejects.toMatchObject({status:400});
    }
    await expect(removeBatch({items:[row],reason:'x'.repeat(501)},'insights',remove)).rejects.toMatchObject({status:400});
    await expect(removeBatch({items:[row]},'inquiries',remove)).rejects.toMatchObject({status:400});
    expect(remove).not.toHaveBeenCalled();
  });
  it('reports failures separately from committed items',async()=>{
    const a=item(),b=item(),c=item();
    const remove=vi.fn().mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('conflict')).mockResolvedValueOnce({});
    expect(await removeBatch({items:[a,b,c]},'insights',remove)).toEqual({removed:[a.id,c.id],failed:[b.id]});
    expect(remove).toHaveBeenCalledWith(a,undefined);
  });
});
