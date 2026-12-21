import type {SolarName} from '@/components/ui/solar-icon';
import {can,type StaffRole} from '@amc/shared';
import type {BlogAction,BlogStatus,BlogRow} from '@amc/shared/blog';
import {BookingError} from '@/features/booking/helpers';

export const statusLabels = (ar:boolean): Record<BlogStatus,string> => ({
  PUBLISHED:ar?'منشورة':'Published', DRAFT:ar?'مسودات':'Drafts', REVIEW:ar?'قيد المراجعة':'In review',
  CHANGES:ar?'بحاجة لتعديل':'Changes requested', READY:ar?'جاهزة للنشر':'Ready to publish',
  ARCHIVED:ar?'المحذوفات':'Trash'
});

export const actionLabels = (ar:boolean): Record<BlogAction,string> => ({
  SUBMIT:ar?'إرسال للمراجعة':'Submit for review', REQUEST_CHANGES:ar?'طلب تعديلات':'Request changes',
  APPROVE:ar?'اعتماد للنشر':'Approve', PUBLISH:ar?'نشر المقال':'Publish article',
  UNPUBLISH:ar?'إلغاء النشر':'Unpublish', ARCHIVE:ar?'نقل للمحذوفات':'Move to trash',
  RESTORE:ar?'استعادة كمسودة':'Restore as draft', PIN:ar?'تثبيت في الرئيسية':'Feature on homepage',
  UNPIN:ar?'إلغاء التثبيت':'Remove from featured'
});

export function errorMessage(ar:boolean, error:unknown) {
  if (error instanceof BookingError) {
    if (error.code==='SLUG_TAKEN') return ar?'رابط المقال مستخدم بالفعل. اختر رابطًا آخر.':'This article URL is taken. Choose another.';
    if (error.status===409) return ar?'تغيّرت هذه النسخة. انسخ تعديلاتك قبل تحميل أحدث نسخة.':'This version changed. Copy any unsaved edits before loading the latest version.';
    if (error.status===401) return ar?'انتهت الجلسة. انسخ تعديلاتك ثم سجّل الدخول.':'Session expired. Copy your changes and sign in again.';
    if (error.status===403) return ar?'لا تملك صلاحية تنفيذ هذا الإجراء.':'You do not have permission for this action.';
    if (error.status===413) return ar?'حجم المحتوى يتجاوز الحد المسموح.':'The content exceeds the upload limit.';
    if (error.status===400) return ar?'راجع العنوان والرابط والملخص والتصنيف ونص المقال ووصف الصور.':'Check title, URL, summary, category, body and image descriptions.';
  }
  return ar?'تعذر إكمال الطلب. حاول مرة أخرى.':'Could not complete the request. Please try again.';
}

export const staffImage = (id:string) => '/api/staff/insights/image?id='+encodeURIComponent(id);

export function articleActions(row:BlogRow,role:StaffRole){
  const actions:BlogAction[]=[];
  if(row.status==='DRAFT'||row.status==='CHANGES')actions.push('SUBMIT');
  if(can(role,'blog:review')&&row.status==='REVIEW')actions.push('APPROVE','REQUEST_CHANGES');
  if(can(role,'blog:publish')){
    if(row.status==='READY')actions.push('PUBLISH');
    if(row.live)actions.push(row.featured?'UNPIN':'PIN','UNPUBLISH');
  }
  if(can(role,'blog:delete'))actions.push(row.status==='ARCHIVED'?'RESTORE':'ARCHIVE');
  return actions;
}

export const statusIcons:Record<BlogStatus|'',SolarName>={
  '':'layers-linear',DRAFT:'file-pen-linear',REVIEW:'file-search-linear',CHANGES:'chat-round-line-linear',
  READY:'file-check-linear',PUBLISHED:'global-linear',ARCHIVED:'trash-bin-trash-linear'
};

export const actionIcons:Record<BlogAction,SolarName>={
  SUBMIT:'plain-linear',APPROVE:'clipboard-check-linear',REQUEST_CHANGES:'chat-round-line-linear',
  PUBLISH:'cloud-upload-linear',UNPUBLISH:'eye-off-linear',PIN:'pin-linear',UNPIN:'pin-off-linear',
  ARCHIVE:'trash-bin-trash-linear',RESTORE:'undo-left-linear'
};

export function needsConfirmation(action:BlogAction){
  return ['ARCHIVE','PUBLISH','UNPUBLISH','REQUEST_CHANGES'].includes(action);
}
