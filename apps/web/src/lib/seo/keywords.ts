import type { Locale } from '@amc/shared';

export type CoreRouteKey = 'home' | 'services' | 'about' | 'contact' | 'booking' | 'faq';

export interface SeoEntry {
  title: string;
  description: string;
  keywords: readonly string[];
  absoluteTitle?: boolean;
}

const coreRoutes: Record<CoreRouteKey, Record<Locale, SeoEntry>> = {
  home: {
    en: {
      title: 'ALMORAD AMC | Advertising, Marketing & Consulting Agency',
      description:
        'ALMORAD AMC — advertising, marketing & consulting agency in Alexandria, Egypt: branding, digital marketing, media buying, consulting & web development.',
      keywords: [
        'ALMORAD AMC',
        'advertising agency Alexandria',
        'marketing agency Egypt',
        'branding agency Alexandria',
        'digital marketing Egypt',
        'media buying agency Egypt',
        'management consulting Alexandria',
        'web development agency Egypt',
      ],
      absoluteTitle: true,
    },
    ar: {
      title: 'المراد AMC | وكالة دعاية وإعلان وتسويق واستشارات',
      description:
        'المراد AMC — وكالة دعاية وإعلان وتسويق واستشارات في الإسكندرية، مصر: التسويق الرقمي، الهوية التجارية، الإعلان، الاستشارات، وتطوير المواقع الإلكترونية.',
      keywords: [
        'المراد AMC',
        'وكالة دعاية وإعلان في الإسكندرية',
        'شركة تسويق إلكتروني في مصر',
        'شركة تسويق في الإسكندرية',
        'تصميم هوية تجارية',
        'استشارات تسويقية وإدارية',
        'شراء مساحات إعلانية',
        'تصميم مواقع ومتاجر إلكترونية',
      ],
      absoluteTitle: true,
    },
  },
  services: {
    en: {
      title: 'Marketing, Advertising, Consulting & Web Services',
      description:
        'Compare 11 services from ALMORAD AMC in Alexandria, Egypt, from market research and advertising campaigns to business consulting, websites and online stores.',
      keywords: [
        'ALMORAD AMC services',
        'marketing services Egypt',
        'advertising agency services Alexandria',
        'branding and media buying Egypt',
        'e-commerce consulting Egypt',
        'website development services Alexandria',
      ],
    },
    ar: {
      title: 'خدمات التسويق والإعلان والاستشارات وتطوير المواقع',
      description:
        'قارن بين 11 خدمة تقدمها المراد AMC في مصر، من أبحاث السوق وبناء الهوية وإدارة الحملات الإعلانية إلى الاستشارات الإدارية وتطوير مواقع الشركات والمتاجر.',
      keywords: [
        'خدمات المراد AMC',
        'خدمات التسويق الرقمي في مصر',
        'خدمات الدعاية والإعلان الإسكندرية',
        'استشارات التجارة الإلكترونية',
        'تطوير مواقع الشركات والمتاجر',
        'إدارة حملات إعلانية في مصر',
      ],
    },
  },
  about: {
    en: {
      title: 'About Our Agency in Alexandria, Egypt',
      description:
        'ALMORAD AMC is an advertising, marketing & consulting agency in Smouha, Alexandria bringing branding, campaigns, consulting, and web development together.',
      keywords: [
        'about ALMORAD AMC',
        'Alexandria advertising agency',
        'Smouha marketing studio',
        'brand consulting agency Egypt',
        'growth and brand studio Alexandria',
      ],
    },
    ar: {
      title: 'عن وكالة المراد في سموحة بالإسكندرية',
      description:
        'تعرّف على وكالة المراد AMC في سموحة بالإسكندرية، وكيف يجمع فريقها بين أبحاث السوق وتصميم الهوية وتخطيط الحملات الإعلانية وتطوير المواقع لخدمة أهداف مشروعك.',
      keywords: [
        'عن المراد AMC',
        'وكالة تسويق في سموحة الإسكندرية',
        'شركة دعاية وإعلان الإسكندرية',
        'استوديو بناء العلامات التجارية مصر',
        'استشارات أعمال وتسويق',
      ],
    },
  },
  contact: {
    en: {
      title: 'Contact Our Alexandria Advertising & Marketing Agency',
      description:
        'Contact ALMORAD AMC in Smouha, Alexandria, Egypt to discuss marketing, branding, advertising, consulting, or web development, or get office directions.',
      keywords: [
        'contact ALMORAD AMC',
        'marketing agency Smouha Alexandria',
        'advertising agency Alexandria contact',
        'book marketing consultation Egypt',
        'ALMORAD AMC Alexandria address',
      ],
    },
    ar: {
      title: 'تواصل معنا في سموحة بالإسكندرية',
      description:
        'أرسل استفسارك إلى فريق المراد AMC عن خدمات التسويق والإعلان والاستشارات وتطوير المواقع، أو تواصل معنا بالهاتف أو البريد واعرف طريقك إلى مكتب سموحة بالإسكندرية.',
      keywords: [
        'تواصل مع المراد AMC',
        'عنوان المراد AMC سموحة الإسكندرية',
        'شركة دعاية وإعلان سموحة',
        'حجز استشارة تسويقية الإسكندرية',
        'شركة تسويق رقمي الإسكندرية',
      ],
    },
  },
  booking: {
    en: {
      title: 'Book a Consultation Online or in Alexandria',
      description:
        'Schedule an online or in-office consultation with ALMORAD AMC in Smouha, Alexandria to discuss marketing, branding, advertising, consulting, or web development.',
      keywords: [
        'book consultation ALMORAD AMC',
        'marketing consultation Alexandria',
        'advertising agency meeting Egypt',
        'branding and web consultation Smouha',
        'schedule agency meeting Egypt',
      ],
    },
    ar: {
      title: 'احجز استشارة عبر الإنترنت أو في الإسكندرية',
      description:
        'اختر الخدمة والموعد المناسبين لطلب استشارة عبر الإنترنت أو في مكتب المراد AMC بسموحة في الإسكندرية، وشارك تفاصيل مشروعك مع فريقنا لمناقشة أهدافك واحتياجاتك.',
      keywords: [
        'حجز استشارة المراد AMC',
        'حجز موعد وكالة تسويق الإسكندرية',
        'استشارة تسويق وإعلان في مصر',
        'حجز اجتماع سموحة الإسكندرية',
        'استشارة تطوير مواقع وهوية تجارية',
      ],
    },
  },
  faq: {
    en: {
      title: 'Frequently Asked Questions — Services, Scope & Booking',
      description:
        'Find answers to common questions about ALMORAD AMC services, how we define the scope of a project and what to expect when you book a consultation with our team.',
      keywords: [
        'ALMORAD AMC FAQ',
        'marketing agency FAQ Egypt',
        'website development scope Egypt',
        'book consultation ALMORAD AMC',
        'advertising agency Alexandria questions',
      ],
    },
    ar: {
      title: 'الأسئلة الشائعة — الخدمات ونطاق العمل وحجز الاجتماعات',
      description:
        'اعرف كيف تختار الخدمة المناسبة لمشروعك، وكيف يحدد فريق المراد AMC نطاق العمل في التسويق والإعلان والاستشارات وتطوير المواقع، وما خطوات حجز استشارة مع الفريق.',
      keywords: [
        'الأسئلة الشائعة المراد AMC',
        'خدمات التسويق والإعلان مصر',
        'تطوير متاجر ومواقع إلكترونية',
        'حجز اجتماع مع المراد AMC',
        'نطاق مشاريع التسويق الإسكندرية',
      ],
    },
  },
};

const offerings: Record<string, Record<Locale, SeoEntry>> = {
  // Four Pillar Hubs
  marketing: {
    en: {
      title: 'Marketing Agency Services in Alexandria & Egypt',
      description:
        'Explore marketing services from ALMORAD AMC in Alexandria, Egypt. See how market research informs brand identity, personal branding and social media planning.',
      keywords: [
        'marketing agency Alexandria',
        'digital marketing agency Egypt',
        'brand strategy Egypt',
        'social media and branding agency',
        'ALMORAD AMC marketing',
      ],
    },
    ar: {
      title: 'خدمات التسويق الرقمي وبناء العلامات في الإسكندرية ومصر',
      description:
        'تعرّف على خدمات التسويق من المراد AMC في الإسكندرية ومصر، وكيف تساعد دراسة السوق والمنافسين في بناء هوية شركتك وعلامتك الشخصية وتخطيط محتوى التواصل الاجتماعي.',
      keywords: [
        'شركة تسويق إلكتروني الإسكندرية',
        'خدمات التسويق الرقمي في مصر',
        'استراتيجية التسويق وبناء العلامة',
        'وكالة تسويق في مصر',
        'المراد AMC للتسويق',
      ],
    },
  },
  advertising: {
    en: {
      title: 'Advertising in Egypt – Media, Billboards & Events',
      description:
        'Plan an ad campaign in Egypt with ALMORAD AMC. Compare paid media buying, outdoor billboards and corporate events to find the right fit for your audience.',
      keywords: [
        'advertising agency Alexandria',
        'advertising agency Egypt',
        'media buying Egypt',
        'outdoor billboards Alexandria',
        'corporate events Egypt',
      ],
    },
    ar: {
      title: 'خدمات الإعلان في مصر من الحملات إلى الفعاليات',
      description:
        'اختر وسيلة الإعلان المناسبة لجمهورك مع المراد AMC في الإسكندرية ومصر، وقارن بين الحملات الممولة على المنصات ولوحات الطرق وفعاليات الشركات وإطلاق المنتجات.',
      keywords: [
        'وكالة دعاية وإعلان الإسكندرية',
        'شركة دعاية وإعلان في مصر',
        'حملات إعلانية مدفوعة مصر',
        'إعلانات طرق ولوحات خارجية',
        'تنظيم فعاليات ومؤتمرات شركات',
      ],
    },
  },
  consulting: {
    en: {
      title: 'Business & E-commerce Consulting Services in Egypt',
      description:
        'Practical management and e-commerce consulting by ALMORAD AMC in Alexandria, Egypt — clear operational priorities, conversion audits, and growth systems.',
      keywords: [
        'management consulting Alexandria',
        'e-commerce consulting Egypt',
        'business consulting agency Egypt',
        'conversion optimization consulting',
        'ALMORAD AMC consulting',
      ],
    },
    ar: {
      title: 'استشارات الإدارة والتجارة الإلكترونية في مصر',
      description:
        'استكشف خدمات الاستشارات الإدارية والتجارة الإلكترونية من المراد AMC في مصر لتحديد أولويات تطوير العمليات، ومراجعة تجربة الشراء في متجرك وقياس أداء فريق العمل.',
      keywords: [
        'استشارات إدارية في مصر',
        'استشارات تجارة إلكترونية الإسكندرية',
        'مكتب استشارات أعمال الإسكندرية',
        'تطوير العمليات ونمو المتاجر',
        'المراد AMC للاستشارات',
      ],
    },
  },
  'web-development': {
    en: {
      title: 'Web Development for Companies & Online Stores in Egypt',
      description:
        'Explore bilingual web development by ALMORAD AMC in Egypt, from company websites and campaign landing pages to online stores with payment and shipping options.',
      keywords: [
        'web development agency Alexandria',
        'website design Egypt',
        'e-commerce website development Egypt',
        'bilingual Next.js websites Egypt',
        'landing page design agency',
      ],
    },
    ar: {
      title: 'تطوير المواقع والمتاجر الإلكترونية في الإسكندرية ومصر',
      description:
        'قارن بين تطوير موقع لشركتك وصفحة هبوط لحملتك الإعلانية ومتجر إلكتروني لبيع منتجاتك مع المراد AMC في مصر، وتعرّف على خيارات التصميم بالعربية والإنجليزية.',
      keywords: [
        'شركة تصميم مواقع في الإسكندرية',
        'تطوير مواقع إلكترونية في مصر',
        'تصميم متجر إلكتروني احترافي',
        'تصميم صفحات هبوط للشركات',
        'برمجة مواقع متوافقة مع SEO',
      ],
    },
  },

  // Eleven Service Detail Pages
  'social-media-management': {
    en: {
      title: 'Social Media Management Agency in Alexandria & Egypt',
      description:
        'Plan your social media presence with ALMORAD AMC in Egypt. Explore platform selection, content calendars, creative design, publishing and community management.',
      keywords: [
        'social media management Alexandria',
        'social media agency Egypt',
        'content planning and design Egypt',
        'Instagram and Facebook management Egypt',
        'community management agency',
      ],
    },
    ar: {
      title: 'إدارة حسابات السوشيال ميديا في الإسكندرية ومصر',
      description:
        'نظّم حضور شركتك على منصات التواصل الاجتماعي مع المراد AMC، من اختيار المنصات لجمهورك وإعداد خطة المحتوى والتصميمات إلى جدولة النشر ومتابعة التفاعل والأداء.',
      keywords: [
        'إدارة صفحات السوشيال ميديا الإسكندرية',
        'شركة إدارة سوشيال ميديا في مصر',
        'كتابة وتصميم محتوى تسويقي',
        'إدارة حسابات إنستجرام وفيسبوك',
        'تسويق عبر منصات التواصل الاجتماعي',
      ],
    },
  },
  'personal-branding': {
    en: {
      title: 'Personal Branding for Founders & Executives in Egypt',
      description:
        'Build a personal brand as a founder or executive in Egypt with ALMORAD AMC. Define your message, visual style and LinkedIn content around your career goals.',
      keywords: [
        'personal branding agency Egypt',
        'founder personal branding Alexandria',
        'executive LinkedIn strategy Egypt',
        'thought leadership content agency',
        'personal brand positioning',
      ],
    },
    ar: {
      title: 'بناء العلامة الشخصية للقادة ورواد الأعمال في مصر',
      description:
        'ابنِ علامتك الشخصية كرائد أعمال أو مدير تنفيذي مع المراد AMC في مصر، وحدد رسالتك المهنية وأسلوبك البصري وطريقة عرض خبرتك على لينكدإن ومنصات التواصل الاجتماعي.',
      keywords: [
        'بناء العلامة الشخصية في مصر',
        'البراند الشخصي لرواد الأعمال',
        'استراتيجية محتوى لينكدإن',
        'تطوير الهوية المهنية الإسكندرية',
        'تسويق شخصي للمتخصصين والتنفيذيين',
      ],
    },
  },
  'market-research-analysis': {
    en: {
      title: 'Market Research & Competitor Analysis Services in Egypt',
      description:
        'Understand your market in Egypt with research from ALMORAD AMC. Explore customer needs, compare competitors and assess demand before choosing your next move.',
      keywords: [
        'market research agency Egypt',
        'competitor analysis Alexandria',
        'audience research Egypt',
        'market opportunity mapping',
        'marketing research consulting Egypt',
      ],
    },
    ar: {
      title: 'أبحاث السوق وتحليل المنافسين في الإسكندرية ومصر',
      description:
        'ادرس السوق المصري مع فريق المراد AMC لفهم احتياجات جمهورك ومقارنة عروض المنافسين وتقدير حجم الطلب على منتجاتك وتحديد فرص التوسع قبل وضع خطتك التسويقية.',
      keywords: [
        'أبحاث السوق في مصر',
        'تحليل المنافسين ودراسة السوق',
        'دراسة سلوك المستهلك الإسكندرية',
        'استشارات أبحاث تسويقية',
        'تحديد فرص النمو في السوق',
      ],
    },
  },
  branding: {
    en: {
      title: 'Branding & Visual Identity Design in Alexandria',
      description:
        'Develop a brand identity for a business in Egypt with ALMORAD AMC, from naming and logo design to typography, tone of voice and guidelines for consistent use.',
      keywords: [
        'branding agency Alexandria',
        'visual identity design Egypt',
        'logo design agency Alexandria',
        'brand guidelines and positioning',
        'brand identity studio Egypt',
      ],
    },
    ar: {
      title: 'تصميم الهوية البصرية وبناء العلامة التجارية في مصر',
      description:
        'صمّم هوية علامتك التجارية مع المراد AMC في مصر، بدءًا من تحديد موقعها في السوق واختيار الاسم والشعار إلى تنسيق الألوان والخطوط وإعداد دليل استخدام الهوية.',
      keywords: [
        'تصميم هوية بصرية في الإسكندرية',
        'شركة بناء علامة تجارية في مصر',
        'تصميم لوجو وهوية شركات',
        'دليل الهوية البصرية للشركات',
        'استراتيجية العلامة التجارية',
      ],
    },
  },
  'media-buying': {
    en: {
      title: 'Media Buying & Paid Advertising Agency in Egypt',
      description:
        'Plan paid advertising on Meta and Google with ALMORAD AMC in Egypt. Choose channels, set audience targets and track conversions to guide your campaign budget.',
      keywords: [
        'media buying agency Egypt',
        'paid ads management Alexandria',
        'Google Ads and Meta Ads agency Egypt',
        'performance marketing Egypt',
        'campaign media planning',
      ],
    },
    ar: {
      title: 'شراء المساحات الإعلانية وإدارة الحملات الممولة في مصر',
      description:
        'خطط لحملاتك الممولة على جوجل وميتا مع المراد AMC في مصر، من اختيار القنوات وتحديد الجمهور وتوزيع الميزانية إلى تتبع التحويلات ومراجعة أداء الإعلانات لتحسينها.',
      keywords: [
        'شركة ميديا باينج في مصر',
        'إدارة الحملات الإعلانية الممولة الإسكندرية',
        'إعلانات جوجل وميتا في مصر',
        'شراء مساحات إعلانية رقمية',
        'تحسين أداء الحملات الإعلانية',
      ],
    },
  },
  'outdoor-advertising': {
    en: {
      title: 'Billboards & Outdoor Advertising in Alexandria',
      description:
        'Outdoor advertising & billboard campaigns by ALMORAD AMC: high-impact outdoor creative, location planning, print production, and installation coordination.',
      keywords: [
        'outdoor advertising Alexandria',
        'billboard advertising Egypt',
        'OOH advertising agency Alexandria',
        'outdoor campaign creative design',
        'billboard placement planning Egypt',
      ],
    },
    ar: {
      title: 'لوحات الطرق والإعلانات الخارجية في الإسكندرية',
      description:
        'خطط لحملة إعلانات خارجية مع المراد AMC في الإسكندرية ومصر، من اختيار مواقع اللوحات ومساحاتها وتصميم رسالة واضحة على الطريق إلى تنسيق الطباعة والتركيب والمتابعة.',
      keywords: [
        'إعلانات الطرق في الإسكندرية',
        'شركة لوحات إعلانية خارجية مصر',
        'تصميم لوحات أوت دور',
        'حملات إعلانية خارجية للشركات',
        'حجز وتنفيذ إعلانات الطرق',
      ],
    },
  },
  'corporate-events': {
    en: {
      title: 'Corporate Events & Brand Activations in Egypt',
      description:
        'End-to-end corporate event management by ALMORAD AMC: event concepts, visual branding, staging, supplier coordination, and on-site execution in Egypt.',
      keywords: [
        'corporate events agency Alexandria',
        'event management Egypt',
        'brand activation agency Egypt',
        'product launch events Alexandria',
        'conference branding and staging',
      ],
    },
    ar: {
      title: 'تنظيم فعاليات الشركات وإطلاق المنتجات في مصر',
      description:
        'نظّم مؤتمر شركتك أو فعالية إطلاق منتجك مع المراد AMC في مصر، من تطوير الفكرة وتصميم هوية الفعالية إلى تجهيز المسرح وتنسيق الموردين وإدارة تجربة الحضور.',
      keywords: [
        'تنظيم فعاليات شركات في الإسكندرية',
        'شركة تنظيم مؤتمرات وفعاليات مصر',
        'تنظيم حفلات إطلاق المنتجات',
        'تجهيز وتصميم هوية الفعاليات',
        'تفعيل العلامات التجارية في مصر',
      ],
    },
  },
  'ecommerce-consulting': {
    en: {
      title: 'E-commerce Consulting & Conversion Strategy in Egypt',
      description:
        'E-commerce consulting by ALMORAD AMC: storefront audits, checkout and payment journeys, pricing strategy, conversion priorities, and customer retention.',
      keywords: [
        'e-commerce consulting Egypt',
        'online store conversion audit Alexandria',
        'e-commerce growth strategy Egypt',
        'checkout optimization consulting',
        'customer retention e-commerce Egypt',
      ],
    },
    ar: {
      title: 'استشارات التجارة الإلكترونية ونمو المتاجر في مصر',
      description:
        'راجع تجربة الشراء في متجرك الإلكتروني مع مستشاري المراد AMC في مصر، من عرض المنتجات والتسعير إلى خطوات الدفع والشحن، وحدد أولويات تحسين التحويل وتكرار الشراء.',
      keywords: [
        'استشارات تجارة إلكترونية في مصر',
        'زيادة مبيعات المتاجر الإلكترونية',
        'تحسين معدل التحويل للمتاجر',
        'استشارات تطوير متجر إلكتروني الإسكندرية',
        'استراتيجية نمو التجارة الإلكترونية',
      ],
    },
  },
  'management-consulting': {
    en: {
      title: 'Management Consulting & Operations in Alexandria',
      description:
        'Management consulting by ALMORAD AMC: organizational roles, process mapping, KPI frameworks, and practical implementation priorities for growing companies.',
      keywords: [
        'management consulting Alexandria',
        'business process consulting Egypt',
        'organizational strategy agency Egypt',
        'KPI and operations consulting',
        'company workflow optimization',
      ],
    },
    ar: {
      title: 'الاستشارات الإدارية وتطوير العمليات في الإسكندرية',
      description:
        'راجع طريقة العمل في شركتك مع مستشاري الإدارة في المراد AMC، وحدد مسؤوليات الفرق ومراحل العمليات ومؤشرات قياس الأداء لترتيب أولويات التنفيذ ومتابعة التقدم.',
      keywords: [
        'استشارات إدارية في الإسكندرية',
        'شركة استشارات إدارية في مصر',
        'تطوير العمليات الإدارية للشركات',
        'بناء مؤشرات الأداء KPIs',
        'إعادة هيكلة وتنظيم الشركات',
      ],
    },
  },
  'ecommerce-website-development': {
    en: {
      title: 'E-commerce Website Development in Egypt',
      description:
        'Build an online store with ALMORAD AMC in Egypt. Organize your catalog, connect payment and shipping options and make checkout easier for mobile shoppers.',
      keywords: [
        'e-commerce website development Egypt',
        'online store design Alexandria',
        'custom e-commerce agency Egypt',
        'mobile-first online store Egypt',
        'SEO e-commerce development',
      ],
    },
    ar: {
      title: 'تصميم وتطوير المتاجر الإلكترونية في مصر',
      description:
        'طوّر متجرك الإلكتروني مع المراد AMC في مصر، من تنظيم أقسام المنتجات وتصميم صفحاتها لشاشات الهاتف إلى ربط وسائل الدفع والشحن وتهيئة صفحات المتجر لمحركات البحث.',
      keywords: [
        'تصميم متجر إلكتروني في مصر',
        'شركة تطوير متاجر إلكترونية الإسكندرية',
        'إنشاء موقع تجارة إلكترونية احترافي',
        'برمجة متجر إلكتروني متوافق مع SEO',
        'تطوير متاجر إلكترونية سريعة',
      ],
    },
  },
  'company-websites-landing-pages': {
    en: {
      title: 'Company Websites & Landing Pages Development in Egypt',
      description:
        'Create a bilingual company website or campaign landing page with ALMORAD AMC in Alexandria, Egypt, with a focus on speed, accessibility and technical SEO.',
      keywords: [
        'company website development Egypt',
        'corporate web design Alexandria',
        'landing page design agency Egypt',
        'bilingual business websites Egypt',
        'technical SEO web development',
      ],
    },
    ar: {
      title: 'تصميم مواقع الشركات وصفحات الهبوط في الإسكندرية ومصر',
      description:
        'اعرض خدمات شركتك بالعربية والإنجليزية على موقع متجاوب أو أنشئ صفحة هبوط لحملتك مع المراد AMC في مصر، مع مراعاة سرعة التحميل وسهولة التصفح وتهيئة محركات البحث.',
      keywords: [
        'تصميم موقع شركة في مصر',
        'شركة تصميم مواقع شركات الإسكندرية',
        'تصميم صفحات هبوط عالية التحويل',
        'إنشاء موقع تعريفي احترافي للشركات',
        'تطوير مواقع سريعة ومهيأة لمحركات البحث',
      ],
    },
  },
};

export function routeSeo(route: CoreRouteKey, locale: Locale): SeoEntry {
  return coreRoutes[route][locale];
}

export function offeringSeo(slug: string, locale: Locale): SeoEntry | null {
  return offerings[slug]?.[locale] ?? null;
}

export const allOfferingSeoSlugs = Object.keys(offerings);
