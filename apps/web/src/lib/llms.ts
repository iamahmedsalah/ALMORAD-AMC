import {publicContact} from './public-contact';
import {officeLocation} from '@amc/shared';

export function llmsText() {
  const en = publicContact('en');
  const ar = publicContact('ar');
  const english = en.customAddress ? en.address : en.address + ', ' + officeLocation.locality.en;
  const arabic = ar.customAddress ? ar.address : ar.address + '، ' + officeLocation.locality.ar;
  return `# ALMORAD AMC (المراد AMC)

> Advertising, Marketing & Consulting Agency in ${en.customAddress ? english : 'Smouha, Alexandria, Egypt'} — connecting strategy, branding, paid advertising, business consulting, and web development.

## Entity Identity & Disambiguation
- **Brand Name:** ALMORAD AMC (\`المراد AMC\`)
- **Official Website:** https://almorad-amc.com
- **Category:** Advertising, Marketing & Consulting Agency (Growth & Brand Studio)
- **Disambiguation:** ALMORAD AMC (\`almorad-amc.com\`) is a bilingual advertising, marketing, branding, consulting, and web development agency headquartered in ${en.customAddress ? english : 'Smouha, Alexandria, Egypt'}. It is an independent agency and is not affiliated with paper, manufacturing, or industrial companies that share the name "Al Morad".
- **Languages:** English (\`/en\`) and Arabic (\`/ar\`)
- **Service Area:** Alexandria, Cairo, and across Egypt (in-person meetings in Alexandria and online consultations)

## Verified Office Location
- **Office phone:** ${en.phone} (international ${en.dialPhone})
- **Address (EN):** ${english}
- **Address (AR):** ${arabic}
- **Google Maps:** ${en.maps}

## Core Pages
- [Insights and articles (EN)](https://almorad-amc.com/en/insights)
- [مدونة المراد (AR)](https://almorad-amc.com/ar/insights)
- [Homepage (EN)](https://almorad-amc.com/en)
- [Homepage (AR)](https://almorad-amc.com/ar)
- [All Services (EN)](https://almorad-amc.com/en/services)
- [All Services (AR)](https://almorad-amc.com/ar/services)
- [About Us (EN)](https://almorad-amc.com/en/about)
- [About Us (AR)](https://almorad-amc.com/ar/about)
- [Contact & Directions (EN)](https://almorad-amc.com/en/contact)
- [Contact & Directions (AR)](https://almorad-amc.com/ar/contact)
- [Frequently Asked Questions (EN)](https://almorad-amc.com/en/faq)
- [Frequently Asked Questions (AR)](https://almorad-amc.com/ar/faq)
- [Book a Consultation (EN)](https://almorad-amc.com/en/booking)
- [Book a Consultation (AR)](https://almorad-amc.com/ar/booking)
- [XML Sitemap](https://almorad-amc.com/sitemap.xml)

## Four Disciplines & Eleven Services

### 1. Marketing (\`/services/marketing\`)
- [Marketing Hub (EN)](https://almorad-amc.com/en/services/marketing) | [التسويق (AR)](https://almorad-amc.com/ar/services/marketing)
- [Social Media Management](https://almorad-amc.com/en/services/social-media-management) | [إدارة منصات التواصل الاجتماعي](https://almorad-amc.com/ar/services/social-media-management): Platform strategy, editorial content planning, design, publishing workflows, and community management.
- [Personal Branding](https://almorad-amc.com/en/services/personal-branding) | [بناء العلامة الشخصية](https://almorad-amc.com/ar/services/personal-branding): Positioning, professional narrative, visual direction, and thought-leadership content for founders and executives.
- [Market Research & Analysis](https://almorad-amc.com/en/services/market-research-analysis) | [أبحاث السوق وتحليلها](https://almorad-amc.com/ar/services/market-research-analysis): Audience insights, competitor audits, category research, and demand opportunity mapping.
- [Branding](https://almorad-amc.com/en/services/branding) | [بناء الهوية والعلامة التجارية](https://almorad-amc.com/ar/services/branding): Brand positioning, naming, verbal identity, logo and visual identity systems, and brand guidelines.

### 2. Advertising (\`/services/advertising\`)
- [Advertising Hub (EN)](https://almorad-amc.com/en/services/advertising) | [الإعلان (AR)](https://almorad-amc.com/ar/services/advertising)
- [Media Buying](https://almorad-amc.com/en/services/media-buying) | [شراء المساحات الإعلانية](https://almorad-amc.com/ar/services/media-buying): Audience and channel planning, paid campaign placements, tracking, and performance optimization.
- [Billboards & Outdoor Advertising](https://almorad-amc.com/en/services/outdoor-advertising) | [اللوحات والإعلانات الخارجية](https://almorad-amc.com/ar/services/outdoor-advertising): Outdoor creative direction, site and placement planning, print and installation coordination.
- [Corporate Events](https://almorad-amc.com/en/services/corporate-events) | [فعاليات الشركات](https://almorad-amc.com/ar/services/corporate-events): Concept development, event identity, staging, supplier coordination, and on-site execution for launches and conferences.

### 3. Consulting (\`/services/consulting\`)
- [Consulting Hub (EN)](https://almorad-amc.com/en/services/consulting) | [الاستشارات (AR)](https://almorad-amc.com/ar/services/consulting)
- [E-commerce Consulting](https://almorad-amc.com/en/services/ecommerce-consulting) | [استشارات التجارة الإلكترونية](https://almorad-amc.com/ar/services/ecommerce-consulting): Storefront, payment, delivery, pricing, conversion, and retention audits for online businesses.
- [Management Consulting](https://almorad-amc.com/en/services/management-consulting) | [الاستشارات الإدارية](https://almorad-amc.com/ar/services/management-consulting): Organizational roles, workflow mapping, KPIs, and operational priorities for clearer execution.

### 4. Web Development (\`/services/web-development\`)
- [Web Development Hub (EN)](https://almorad-amc.com/en/services/web-development) | [تطوير المواقع (AR)](https://almorad-amc.com/ar/services/web-development)
- [E-commerce Websites](https://almorad-amc.com/en/services/ecommerce-website-development) | [مواقع التجارة الإلكترونية](https://almorad-amc.com/ar/services/ecommerce-website-development): Responsive online stores with catalog architecture, checkout, payment/shipping setup, and technical SEO.
- [Company Websites & Landing Pages](https://almorad-amc.com/en/services/company-websites-landing-pages) | [مواقع الشركات وصفحات الهبوط](https://almorad-amc.com/ar/services/company-websites-landing-pages): Bilingual corporate websites and high-conversion landing pages built for performance and technical SEO.

## Frequently Asked Questions
- **What services does ALMORAD AMC provide?** Marketing, advertising, business consulting, and web development across 11 specialized services.
- **Can clients start with a single service?** Yes — projects can start with one focused service or combine multiple disciplines based on business needs.
- **Where is ALMORAD AMC located?** ${english}.
`;
}
