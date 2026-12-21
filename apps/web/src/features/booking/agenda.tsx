import {toast} from 'sonner';
import {services, activeChanges, type BookingList, type Locale} from '@amc/shared';
import {SolarIcon} from '@/components/ui/solar-icon';
import {bookingCopy,bookingLabel} from './copy';
import {businessDate} from './helpers';

export type AgendaViewMode='day'|'week'|'month';

function formatTime(iso:string,locale:Locale,timezone:string){
 return new Intl.DateTimeFormat(locale,{timeZone:timezone,hour:'2-digit',minute:'2-digit'}).format(new Date(iso));
}

function formatDateShort(iso:string,locale:Locale,timezone:string){
 return new Intl.DateTimeFormat(locale,{timeZone:timezone,month:'short',day:'numeric'}).format(new Date(iso));
}


export function AppointmentAgenda({list,locale,busy,selectedId,onSelect,checkedIds,onCheck}: {
  list:BookingList;locale:Locale;busy:boolean;selectedId?:string;onSelect:(id:string)=>void;checkedIds?:string[];onCheck?:(id:string,checked:boolean)=>void;
}) {
 const b=bookingCopy(locale);
 const ar=locale==='ar';
 const rows=[...list.items].sort((a,z)=>a.startsAt.localeCompare(z.startsAt)||a.id.localeCompare(z.id));

 return (
  <div className="agenda-list" role="list">
   {rows.map(row=>{
    const hasRequest=row.changes.some(change=>activeChanges.some(status=>status===change.status));
    const serviceTitle=services.find(service=>service.slug===row.serviceSlug)?.[locale]||row.serviceSlug;
    const assigneeLabel=row.assignees?.length
     ?row.assignees.map(({staff})=>[staff.firstName,staff.lastName].filter(Boolean).join(' ')||staff.email).join(', ')
     :row.assignedToId
      ?([row.assignedTo?.firstName,row.assignedTo?.lastName].filter(Boolean).join(' ')||(ar?'مدير معيّن':'Assigned manager'))
      :(ar?'بانتظار التعيين':'Awaiting assignment');

    return (
     <article key={row.id} role="listitem" className="agenda-entry" data-status={row.status} data-selected={selectedId===row.id||checkedIds?.includes(row.id)||undefined}>
      {onCheck&&<label className="staff-tick agenda-select-record">
       <input type="checkbox" checked={checkedIds?.includes(row.id)||false} disabled={busy}
         aria-label={(ar?'تحديد ':'Select ')+row.reference} onChange={event=>onCheck(row.id,event.target.checked)}/>
      </label>}
      <button type="button" className="agenda-entry-main" disabled={busy} onClick={()=>onSelect(row.id)}>
       <span className="agenda-start">
        <time dateTime={row.startsAt}>{formatTime(row.startsAt,locale,row.timezone)}</time>
        <small>{formatDateShort(row.startsAt,locale,row.timezone)} · {formatTime(row.endsAt,locale,row.timezone)}</small>
       </span>
       <span className="agenda-person">
        <strong><bdi>{row.clientName}</bdi></strong>
        <small>{serviceTitle} · <bdi>{row.reference}</bdi></small>
       </span>
       <span className="agenda-assignment">{assigneeLabel}</span>
       <span className="agenda-state">
        <span className="appointment-status" data-status={row.status}>{bookingLabel(locale,row.status)}</span>
        {hasRequest&&<strong>{ar?'طلب تغيير':'Change requested'}</strong>}
       </span>
      </button>
      <div className="dash-booking-quick-actions">
        {row.meetingUrl&&(
         <a href={row.meetingUrl} target="_blank" rel="noopener noreferrer" className="button button-secondary dash-icon-btn" aria-label={ar?'الانضمام للاجتماع':'Join meeting'} title={ar?'الانضمام للاجتماع':'Join meeting'}>
          <SolarIcon name="videocamera-record-linear"/>
         </a>
        )}
        {row.meetingUrl&&(
         <button
          type="button"
          className="button button-secondary dash-icon-btn"
          aria-label={ar?'نسخ رابط الاجتماع':'Copy meeting link'}
          title={ar?'نسخ رابط الاجتماع':'Copy meeting link'}
          onClick={()=>void navigator.clipboard.writeText(row.meetingUrl!).then(()=>toast.success(ar?'تم نسخ الرابط':'Link copied')).catch(()=>toast.error(b.error))}
         >
          <SolarIcon name="link-round-linear"/>
         </button>
        )}
        <button type="button" className="button button-secondary dash-icon-btn" disabled={busy} aria-label={ar?'فتح التفاصيل':'Open details'} title={ar?'فتح التفاصيل':'Open details'} onClick={()=>onSelect(row.id)}>
         <SolarIcon name="arrow-right-linear" className="directional-icon"/>
        </button>
      </div>
     </article>
    );
   })}
  </div>
 );
}

export {businessDate};
