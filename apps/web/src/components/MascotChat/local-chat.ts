import {officeAddress, pillars, services, type Locale} from '@amc/shared';
import {briefFor} from '../../features/services/briefs';
import {serviceDetailFor} from '../../features/services/service-detail-content';
import {imageLink, learningLinks, serviceLink, videoLinks, type ChatLink, type ChatReply, type ServiceSlug} from './chat-resources';
import {chooseBanter, lastReplyWasJoke} from './chat-banter';
import type {ChatHistoryItem} from './MascotChat';

const aliases: Record<ServiceSlug, string> = {
  'social-media-management': 'social media|socials|instagram|facebook|tiktok|content calendar|سوشيال ميديا|السوشيال|سوشيال|إدارة المحتوى|تواصل اجتماعي|وسائل التواصل|انستجرام|فيسبوك|تيك توك',
  'personal-branding': 'personal brand|professional profile|linkedin|علامة شخصية|هوية شخصية|البراند الشخصي|براند شخصي|لينكد ان',
  'market-research-analysis': 'market research|competitor analysis|customer interviews|market analysis|أبحاث السوق|دراسة السوق|تحليل السوق|تحليل المنافسين|مقابلات العملاء|استبيان',
  branding: 'brand identity|visual identity|brand strategy|logo|rebrand|هوية بصرية|الهوية البصرية|هوية تجارية|الهوية التجارية|تصميم هوية|هوية|لوجو|شعار|براندنج|براندينج',
  'media-buying': 'paid ads|paid media|google ads|meta ads|ad budget|حملات ممولة|إعلانات ممولة|إعلان ممول|شراء مساحات|ميديا باينج|ميديا باينغ|إعلانات جوجل|ميزانية الإعلان',
  'outdoor-advertising': 'outdoor advertising|outdoor ads|billboards|billboard|ooh|إعلانات طرق|إعلانات الطرق|إعلان طرق|إعلانات خارجية|الإعلانات الخارجية|لوحات|لوحة إعلانية|بيلبورد',
  'corporate-events': 'corporate event|event|events|conference|فعالية|فعاليات|ايفنت|ايفنتات|مؤتمر|تنظيم حدث',
  'ecommerce-consulting': 'ecommerce audit|ecommerce consultancy|online store audit|store sales|increase sales|متجري|تحسين متجر|تحسين المتجر|مبيعات المتجر|زيادة مبيعات|استشارة متجر|استشارة تجارة إلكترونية',
  'management-consulting': 'management consultancy|business processes|operations consulting|kpi|استشارة إدارية|إدارة الشركات|تحسين العمليات|توزيع الأدوار|مؤشرات الأداء',
  'ecommerce-website-development': 'ecommerce website|ecommerce store|online store|shopify|checkout|متجر إلكتروني|متاجر إلكترونية|إنشاء متجر|بناء متجر|تصميم متجر|تطوير متجر|متجر اونلاين|شوبيفاي|سلة الشراء',
  'company-websites-landing-pages': 'company website|business website|landing page|website|web design|web development|موقع شركة|موقع للشركة|موقع إلكتروني|تصميم موقع|تطوير موقع|مواقع|ويب سايت|صفحة هبوط|صفحات هبوط|لاندنج بيدج|سيو',
};

function normalize(value: string) {
  return value.toLowerCase().normalize('NFKD').replace(/\p{M}|ـ/gu, '')
    .replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/e[ -]?commerce/g, 'ecommerce')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

const searchable = services.map(service => ({
  service, terms: [service.en, service.ar, ...aliases[service.slug].split('|')].map(normalize),
}));

function includesTerm(question: string, term: string) {
  const padded = ` ${question} `;
  return padded.includes(` ${term} `) || (/^\p{Script=Arabic}/u.test(term) && padded.includes(` و${term} `));
}

function has(question: string, terms: string) {
  return terms.split('|').some(term => includesTerm(question, normalize(term)));
}

function pageLink(locale: Locale, route: string, ar: string, en: string): ChatLink {
  return {kind: 'page', href: `/${locale}/${route}`, label: locale === 'ar' ? ar : en};
}

export function buildLocalBotReply(input: string, locale: Locale, previousTopic?: ServiceSlug, history: readonly ChatHistoryItem[] = []): ChatReply {
  const question = normalize(input);
  const ar = locale === 'ar';
  const another = /^(?:كمان|(?:هات )?واحده كمان|واحده تانيه|واحد تاني|قول تاني|one more|another|another one|again)$/u.test(question);
  const joke = /^(?:نكته|joke)$/u.test(question)
    || has(question, 'قول نكتة|احكي نكتة|قولي نكتة|قوللي نكتة|نكتة تانية|ضحكني|tell me a joke|got a joke|another joke|make me laugh')
    || (another && lastReplyWasJoke(locale, history));
  const teasing = has(question, 'ولا يا بوب|ولا يا شات بوت|يا عم بوب|يا باشا بوب|يا بوب يا شات بوت|يا شات بوت|oh bob you bot|hey you bot|hey chatbot|look at you bob');
  const laughter = /^(?:ه{3,}|ha(?:\s?ha)+|lol|lmao|rofl)$/u.test(question) || (!question && /[😂🤣]/u.test(input));
  const greeting = /^(?:يا بوب|بوب يا بوب|ازيك يا بوب|عامل ايه يا بوب|يا بوب عامل ايه|hey bob|yo bob|how are you bob)$/u.test(question);
  const compliment = /^(?:انت جامد يا بوب|بوب انت جامد|انت عسل يا بوب|بوب انت عسل|عاش يا بوب|جدع يا بوب|تسلم يا بوب|حلوه يا بوب|nice one bob|good one bob|you re funny bob|thanks bob|you nailed it bob)$/u.test(question);
  const needsSupport = has(question, 'مشكلة|المشكلة|شكوى|الشكوى|مش شغال|مش شغالة|مش قادر|مش قادرة|الحجز فشل|bug|broken|complaint|error|not working|failed');
  const answer = compliment ? undefined : answerStudioQuestion(question, locale, previousTopic);

  if (!needsSupport && (joke || teasing || laughter || greeting || compliment)) {
    if (answer) {
      return {...answer, text: `${chooseBanter(locale, 'lead', history)}\n\n${answer.text}`};
    }
    const kind = joke ? 'joke' : teasing ? 'tease' : greeting ? 'greeting' : compliment ? 'compliment' : 'laugh';
    return {text: chooseBanter(locale, kind, history), topic: previousTopic};
  }

  return answer ?? {
    text: ar ? 'قولي اسم الخدمة أو هدفك، زي «تصميم متجر» أو «تحليل المنافسين». ولو عندك سؤال خاص بمشروعك، ابعته للفريق.' : 'Tell me the service or goal, such as “build an online store” or “analyse competitors.” For a project-specific question, you can reach the team directly.',
    links: [
      pageLink(locale, 'services', 'استكشف الخدمات', 'Explore services'),
      pageLink(locale, 'contact', 'اتصل بنا', 'Contact us'),
    ],
    topic: previousTopic,
  };
}

function answerStudioQuestion(question: string, locale: Locale, previousTopic?: ServiceSlug): ChatReply | undefined {
  const ar = locale === 'ar';
  const catalogue = pageLink(locale, 'services', 'استكشف الخدمات', 'Explore services');
  const booking = pageLink(locale, 'booking', 'افتح صفحة الحجز', 'Open booking');
  const contact = pageLink(locale, 'contact', 'اتصل بنا', 'Contact us');
  const matches = searchable.map(({service, terms}) => ({
    service, score: Math.max(0, ...terms.filter(term => includesTerm(question, term)).map(term => term.length)),
  })).filter(match => match.score > 0).sort((a, b) => b.score - a.score);
  const explicit = matches[0]?.service;

  const price = has(question, 'price|pricing|cost|quote|how much|سعر|السعر|أسعار|الأسعار|تكلفة|التكلفة|بكام|بتكلف|عرض سعر|باقات');
  if (price || has(question, 'book|booking|appointment|schedule|reschedule|حجز|الحجز|احجز|احجزلي|نحجز|تحجز|تحجزلي|موعد|معاد|اجتماع|مقابلة|ميعاد')) {
    const text = price
      ? (ar ? 'التكلفة بتتحدد حسب نطاق المشروع وأهدافك. تقدر تناقش عرض السعر مع الفريق عبر صفحة التواصل أو في استشارة.' : 'Pricing depends on your goals and project scope. Talk to the team through Contact or book a consultation to discuss a quote.')
      : (ar ? 'تقدر تفتح صفحة الحجز، تختار الخدمة وطريقة الاجتماع، وتراجع المواعيد المتاحة. تأكيد الموعد بيظهر بعد إتمام الحجز على الصفحة.' : 'Open booking to choose the service and meeting format and see available times. The page confirms your appointment when you complete the booking.');
    return {text, links: [booking, ...(explicit ? [serviceLink(explicit, locale)] : []), contact], topic: explicit?.slug ?? previousTopic};
  }

  if (!explicit && has(question, 'contact|address|where are you|office|directions|phone number|email address|تواصل|نتواصل|عنوان|العنوان|مقر|المقر|مقركم|فرع|مكانكم|تليفون|رقمكم|ايميل|سموحة|فين انتو')) {
    return {text: ar ? `مقرنا في ${officeAddress.ar}. ابعت استفسارك للفريق من صفحة التواصل.` : `Our studio is at ${officeAddress.en}. Send your inquiry to the team through our contact page.`, links: [contact, booking]};
  }

  if (has(question, 'our 11 services|your services|list services|all services|what services|studio services|خدماتكم|خدمات المراد|الخدمات ال 11|كل الخدمات|ايه الخدمات') || /^(services|الخدمات|خدمات)$/.test(question)) {
    return {text: pillars.map(pillar => `${pillar[locale]}\n${services.filter(service => service.pillar === pillar.id).map(service => `• ${service[locale]}`).join('\n')}`).join('\n\n'), links: [catalogue]};
  }

  if (matches.length > 1 && has(question, 'vs|versus|difference|compare|الفرق|فرق|مقارنة')) {
    const selected = matches.slice(0, 2).map(match => match.service);
    return {text: selected.map(service => `${service[locale]}\n${briefFor(service.slug, locale).summary}`).join('\n\n'), links: selected.map(service => serviceLink(service, locale))};
  }

  const video = has(question, 'video|videos|showreel|فيديو|الفيديو|فديو|فيديوهات|ريل');
  const image = has(question, 'image|images|picture|pictures|illustration|صورة|الصورة|صور|الصور');
  const diagram = has(question, 'mermaid|mermird|diagram|flowchart|workflow|process|steps|how does it work|ميرميد|مخطط|المخطط|رسم توضيحي|خطوات|الخطوات|ازاي بتشتغلوا|طريقة العمل');
  const sources = has(question, 'source|sources|resources|references|guide|مصدر|مصادر|المصادر|مرجع|مراجع|دليل');
  const scope = has(question, 'scope|deliverables|includes|included|involve|بتشمل|تشمل|بيشمل|يشمل|نطاق');
  const audience = has(question, 'who is it for|who is this for|suitable|مناسبة|مناسب|تناسب|مين يستفيد|لمين');
  const followUp = video || image || diagram || sources || scope || audience || has(question, 'it|this|that|more|details|timeline|start|need|support|take|ده|دي|عنه|عنها|تفاصيل|ابدأ|محتاجين|بتاخد|تحتاجوا|تحتاجون');
  const service = explicit ?? (followUp ? services.find(item => item.slug === previousTopic) : undefined);
  if (service) {
    const brief = briefFor(service.slug, locale);
    const detail = serviceDetailFor(service.slug, locale);
    const links = [serviceLink(service, locale)];
    const references = learningLinks(service, locale);
    const sections = [audience ? detail.audience : brief.summary];
    const areas = brief.areas.map(area => `• ${area}`).join('\n');
    const duration = has(question, 'timeline|how long|duration|time frame|مدة|هتاخد وقت|بتاخد وقت|بتاخد قد ايه|قد ايه وقت');
    if (duration) {
      sections.push(ar ? 'مدة التنفيذ بتتحدد بعد مراجعة نطاق المشروع والمواد المطلوبة ومواعيد الموافقات مع الفريق.' : 'The team can estimate timing after reviewing the scope, required materials and approval schedule.');
      links.push(contact);
    }
    if (scope) sections.push(areas);
    if (sources) links.push(...references);
    if (image) links.push(imageLink(service, locale));
    if (video) links.push(...videoLinks(locale, service));

    if (!diagram && !video && !image && !sources && !scope && !audience && !duration) {
      const faq = normalize(detail.question);
      const sharedWords = new Set(faq.split(' ').filter(word => word.length > 3 && ` ${question} `.includes(` ${word} `)));
      sections.push(question.includes(faq) || sharedWords.size >= 2 ? detail.answer : areas);
      links.push(...references.slice(0, 1));
    }
    if ((video || sources) && links.length === 1) sections.push(ar ? 'صفحة الخدمة فيها الشرح والخطوات والأسئلة الشائعة.' : 'The service page covers the scope, workflow and frequently asked questions.');

    return {text: sections.join('\n\n'), links, topic: service.slug, ...(diagram ? {diagram: {title: ar ? 'خطوات العمل' : 'How it works', steps: detail.steps}} : {})};
  }

  if (video) return {text: ar ? 'دي فيديوهات من استوديو المراد.' : 'Here are videos from the ALMORAD studio.', links: videoLinks(locale)};
  if (has(question, 'who are you|what is your name|what s your name|what can you do|what can you help with|مين انت|من انت|انت مين|اسمك|ممكن تعمل ايه|ممكن تعمل اي|تقدر تعمل ايه') || /^(hi|hey|hello|bob|اهلا|مرحبا|سلام|السلام عليكم|بوب)$/.test(question)) {
    return {text: ar ? 'أنا بوب، مساعد المراد AMC. اسألني عن خدماتنا الـ 11 أو خطوات الشغل، وأقدر أوصّلك لصفحات الحجز والتواصل.' : 'I’m Bob, the ALMORAD AMC assistant. Ask about our 11 services or how they work. I can also point you to booking or contact.', links: [catalogue]};
  }
}
