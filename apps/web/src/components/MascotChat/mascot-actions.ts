export const mascotActionDurations = {
  blink: 420, wave: 1500, wave2: 2600, jump: 850, walk: 4200,
  cheer: 2400, dance: 5000, stretch: 3200, shrug: 2400, peek: 4200,
  look: 1700,
} as const;

export type MascotAction = keyof typeof mascotActionDurations;

const commands = {
  wave2: [/^wave (?:with )?(?:both|two) hands$/, /^(?:ت?لوح|سلم)(?: ب?الايدين(?: الاتنين)?| بايدك الاتنين| بايديك (?:الاتنين|الاثنين))$/],
  wave: [/^(?:wave(?: at me| to me| your hand)?|say (?:hi|hello|bye)(?: to me)?|give me a wave)$/, /^(?:ت?لوح(?:لي| لي| ليا| بايدك)?|سلم(?: علي| عليا| علينا)?|قول (?:هاي|مرحبا|باي))$/],
  blink: [/^(?:blink(?: your eyes)?|bat your eyes)$/, /^(?:[ات]?رمش(?: بعينك| بعنيك)?|غمض عينك وافتحها)$/],
  jump: [/^(?:jump(?: up| for me)?|hop(?: up| for me)?|bounce)$/, /^(?:[ات]?نط|[ات]?قفز|تنطط|اتنطط)(?: شويه| لي)?$/],
  dance: [/^(?:dance(?: for me| a little)?|do a dance|show me (?:a|your) dance)$/, /^(?:[ات]?رقص(?:لي| لي)?|وريني رقصه|(?:ت?عمل|اعمل) رقصه)(?: شويه)?$/],
  walk: [/^(?:walk(?: around| a little| for me)?|take a walk|go for a walk)$/, /^(?:[ات]?مشي|اتمشي|اتمش|خد لفه|لف لفه)(?: شويه)?$/],
  cheer: [/^(?:cheer(?: for me)?|celebrate(?: with me)?)$/, /^(?:[ات]حتفل(?: معايا)?|شجعني|هيص|زغرد|اعمل احتفال)$/],
  stretch: [/^(?:stretch(?: your arms)?|yawn)$/, /^(?:اتمطي|تمطي|تمدد|اتمدد|اتثاوب|تثاوب|افرد دراعك)$/],
  shrug: [/^(?:shrug(?: your shoulders)?|raise your shoulders)$/, /^(?:هز كتفك|هز كتافك|ارفع كتفك|ارفع كتافك)$/],
  peek: [/^(?:peek(?:aboo| out)?|hide(?: and (?:peek|come back))?|play peekaboo)$/, /^(?:استخبي(?: واطلع| وطل)?|اختبي|اختفي|طل علينا)$/],
  look: [/^(?:look(?: at me| around| left and right)|follow (?:me|my mouse|the mouse))$/, /^(?:بص(?:لي| علي| عليا| حواليك| يمين وشمال)?|لف عينيك|تابع الماوس)$/],
} as const;

const descriptions: Record<MascotAction, {ar: string; en: string}> = {
  blink: {ar: 'رمشة صغيرة من مورا.', en: 'A quick blink from Mora.'},
  wave: {ar: 'أهو بسلّم عليك!', en: 'A little wave for you!'},
  wave2: {ar: 'سلام بالإيدين الاتنين!', en: 'A two-handed hello!'},
  jump: {ar: 'دي نطّة مخصوص ليك!', en: 'A little hop, just for you!'},
  walk: {ar: 'هاخد لفة صغيرة وأرجع.', en: 'A quick stroll and I’ll be back.'},
  cheer: {ar: 'يلا نحتفل!', en: 'Let’s celebrate!'},
  dance: {ar: 'دي رقصة مورا!', en: 'Here’s Mora’s dance!'},
  stretch: {ar: 'تمطيطة صغيرة ونرجع للشغل.', en: 'A quick stretch and I’m ready.'},
  shrug: {ar: 'هزّة كتف من مورا.', en: 'A little shrug from Mora.'},
  peek: {ar: 'هستخبّى ثانية… أهو أنا رجعت!', en: 'I’ll hide for a second… peekaboo!'},
  look: {ar: 'ببص يمين وشمال!', en: 'Looking left and right!'},
};

export function requestedMascotAction(message: string) {
  const command = message.toLowerCase().normalize('NFKD').replace(/\p{M}|ـ/gu, '')
    .replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    .replace(/^(?:(?:mora|bob|can you|could you|would you|please|show me how you|(?:يا )?(?:مورا|بوب)|ممكن|ينفع|لو سمحت|من فضلك|وريني ازاي) )+/u, '')
    .replace(/(?: (?:mora|bob|please|(?:يا )?(?:مورا|بوب)|لو سمحت|من فضلك))+$/u, '');

  if (/^(?:show me a move|do (?:a move|something fun)|اعمل (?:اي )?حركه|اعمل حركه من حركاتك|وريني حركه)$/u.test(command)) return 'dance';
  return (Object.keys(commands) as (keyof typeof commands)[]).find(action => commands[action].some(pattern => pattern.test(command)));
}

export function mascotActionReply(action: MascotAction, locale: 'ar' | 'en', reducedMotion: boolean) {
  if (!reducedMotion) return descriptions[action][locale];
  return locale === 'ar' ? `${descriptions[action].ar} بعرض وصف الحركة حسب إعداد تقليل الحركة.`
    : `${descriptions[action].en} Showing the gesture in text with reduced motion enabled.`;
}
