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
      title: 'Marketing, Advertising, Consulting & Web Services in Egypt',
      description:
        'Explore ALMORAD AMC’s 11 services across Marketing, Advertising, Business Consulting, and Web Development in Alexandria and across Egypt.',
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
      title: 'خدمات التسويق والإعلان والاستشارات وتطوير المواقع في مصر',
      description:
        'اكتشف خدمات المراد AMC الـ 11 في التسويق الرقمي، الدعاية والإعلان، الاستشارات الإدارية والتجارة الإلكترونية، وتطوير المواقع في الإسكندرية ومصر.',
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
      title: 'About Us — Advertising, Marketing & Consulting Agency',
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
      title: 'من نحن — وكالة دعاية وإعلان وتسويق واستشارات في الإسكندرية',
      description:
        'تعرّف على المراد AMC: وكالة دعاية وإعلان وتسويق واستشارات في سموحة بالإسكندرية تجمع بناء الهوية والحملات الإعلانية وتطوير المواقع.',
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
      title: 'تواصل مع وكالة المراد AMC في سموحة، الإسكندرية',
      description:
        'تواصل مع المراد AMC في سموحة بالإسكندرية لمناقشة التسويق والإعلان وبناء الهوية والاستشارات وتطوير المواقع، واعرف عنوان المكتب واتجاهات الوصول.',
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
      title: 'Book a Consultation — Advertising, Marketing & Consulting',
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
      title: 'احجز استشارة — وكالة دعاية وإعلان وتسويق واستشارات',
      description:
        'احجز استشارة أونلاين أو في مقر المراد AMC بسموحة، الإسكندرية لمناقشة التسويق الرقمي، الهوية التجارية، الإعلان، الاستشارات، أو تطوير المواقع والمتاجر.',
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
        'Clear answers about ALMORAD AMC’s marketing, advertising, consulting, and web development services, project scope, and how to book a consultation.',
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
        'إجابات واضحة حول خدمات المراد AMC في التسويق والإعلان والاستشارات وتطوير المواقع والمتاجر الإلكترونية، وطريقة تحديد نطاق العمل وحجز موعد.',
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
        'Strategic marketing services by ALMORAD AMC: social media management, personal branding, market research, and brand identity systems in Egypt.',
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
        'خدمات التسويق من المراد AMC في الإسكندرية ومصر: إدارة السوشيال ميديا، العلامة الشخصية، أبحاث السوق، وبناء الهوية التجارية المتكاملة.',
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
      title: 'Advertising Agency Services — Media Buying, Billboards & Events',
      description:
        'Full-service advertising by ALMORAD AMC in Alexandria and Egypt: paid media buying, outdoor billboards, and corporate events production.',
      keywords: [
        'advertising agency Alexandria',
        'advertising agency Egypt',
        'media buying Egypt',
        'outdoor billboards Alexandria',
        'corporate events Egypt',
      ],
    },
    ar: {
      title: 'خدمات الدعاية والإعلان في الإسكندرية ومصر — الحملات واللوحات والفعاليات',
      description:
        'خدمات الإعلان المتكاملة من المراد AMC: شراء المساحات الإعلانية، اللوحات والإعلانات الخارجية، وتنظيم فعاليات الشركات في الإسكندرية ومصر.',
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
      title: 'الاستشارات الإدارية واستشارات التجارة الإلكترونية في مصر',
      description:
        'استشارات إدارية وتجارة إلكترونية عملية من المراد AMC في الإسكندرية ومصر لتحسين العمليات ورفع كفاءة الأداء ونمو المبيعات.',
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
      title: 'Web Development Agency — Company Websites & E-commerce in Egypt',
      description:
        'Bilingual web development by ALMORAD AMC: fast company websites, high-converting landing pages, and scalable e-commerce stores built for SEO.',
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
        'خدمات تطوير المواقع من المراد AMC: تصميم مواقع شركات احترافية، صفحات هبوط عالية التحويل، ومتاجر إلكترونية سريعة ومهيأة لمحركات البحث.',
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
        'Strategic social media management in Egypt: platform strategy, content calendars, creative design, publishing workflows, and community management.',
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
        'إدارة منصات التواصل الاجتماعي مع المراد AMC: خطط محتوى مدروسة، تصميمات إبداعية، جدولة النشر، إدارة المجتمع، وتقارير أداء دورية.',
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
      title: 'Personal Branding Services for Founders & Executives in Egypt',
      description:
        'Executive and founder personal branding by ALMORAD AMC: positioning, narrative, visual direction, LinkedIn strategy, and thought-leadership content.',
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
        'خدمات بناء العلامة الشخصية من المراد AMC: صياغة التموضع والرسالة المهنية، الاتجاه البصري، ومحتوى القيادة الفكرية على لينكدإن والمنصات الرقمية.',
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
        'Actionable market research by ALMORAD AMC in Alexandria and Egypt: audience insights, competitor audits, demand analysis, and opportunity mapping.',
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
        'أبحاث سوق وتحليل منافسين عملية من المراد AMC: دراسة الجمهور المستهدف، تحليل الفئة والطلب، واستخلاص فرص وتوصيات قابلة للتنفيذ.',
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
      title: 'Branding & Visual Identity Design Agency in Alexandria, Egypt',
      description:
        'Complete branding and visual identity systems by ALMORAD AMC: positioning, naming, logo design, typography, verbal identity, and brand guidelines.',
      keywords: [
        'branding agency Alexandria',
        'visual identity design Egypt',
        'logo design agency Alexandria',
        'brand guidelines and positioning',
        'brand identity studio Egypt',
      ],
    },
    ar: {
      title: 'تصميم الهوية البصرية وبناء العلامة التجارية في الإسكندرية ومصر',
      description:
        'بناء هوية تجارية متكاملة مع المراد AMC: استراتيجية العلامة، التسمية، تصميم الشعار ونظام الهوية البصرية، ودليل الاستخدام الكامل.',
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
        'Data-driven media buying by ALMORAD AMC in Alexandria and Egypt: Meta, Google, and multi-channel campaign planning, tracking, and optimization.',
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
        'خدمات الميديا باينج وإدارة الإعلانات المدفوعة من المراد AMC: تخطيط القنوات، استهداف الجمهور، تتبع التحويلات، وتحسين عائد الحملات.',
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
      title: 'Billboards & Outdoor Advertising Agency in Alexandria & Egypt',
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
      title: 'اللوحات والإعلانات الخارجية وإعلانات الطرق في الإسكندرية ومصر',
      description:
        'حملات اللوحات والإعلانات الخارجية من المراد AMC: التصميم الإعلاني للطرق، تخطيط المواقع والمساحات، وتنسيق الطباعة والتركيب والمتابعة.',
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
      title: 'Corporate Events & Brand Activations Agency in Alexandria, Egypt',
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
      title: 'تنظيم فعاليات الشركات وإطلاق المنتجات في الإسكندرية ومصر',
      description:
        'تنظيم فعاليات الشركات والمؤتمرات مع المراد AMC: ابتكار الفكرة، هوية الفعالية، تجهيز المسرح، تنسيق الموردين، وإدارة تجربة الحضور.',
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
        'استشارات التجارة الإلكترونية من المراد AMC: مراجعة نموذج العمل والمنصة، تحسين رحلة الدفع والشحن، رفع معدل التحويل، وزيادة تكرار الشراء.',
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
      title: 'Management Consulting & Operational Strategy in Alexandria, Egypt',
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
      title: 'الاستشارات الإدارية وتطوير العمليات للشركات في الإسكندرية ومصر',
      description:
        'استشارات إدارية عملية من المراد AMC: توضيح الأدوار والمسؤوليات، رسم وتحسين العمليات التشغيلية، بناء مؤشرات الأداء، وترتيب أولويات التنفيذ.',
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
      title: 'E-commerce Website Development Agency in Alexandria & Egypt',
      description:
        'Custom e-commerce websites by ALMORAD AMC: mobile-first online stores, product catalog architecture, payment & shipping flows, and technical SEO.',
      keywords: [
        'e-commerce website development Egypt',
        'online store design Alexandria',
        'custom e-commerce agency Egypt',
        'mobile-first online store Egypt',
        'SEO e-commerce development',
      ],
    },
    ar: {
      title: 'تصميم وتطوير متاجر إلكترونية احترافية في الإسكندرية ومصر',
      description:
        'إنشاء وتطوير مواقع التجارة الإلكترونية مع المراد AMC: متاجر سريعة ومتجاوبة، تجربة سلة ودفع سلسة، ربط الشحن، وتهيئة تقنية لمحركات البحث.',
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
        'Bilingual corporate websites & high-conversion landing pages by ALMORAD AMC in Alexandria, Egypt — built for speed, accessibility, and technical SEO.',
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
        'تطوير مواقع الشركات وصفحات الهبوط من المراد AMC: تصميم عصري ثنائي اللغة، سرعة تحميل عالية، تجربة مستخدم واضحة، وتهيئة كاملة لـ SEO.',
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
