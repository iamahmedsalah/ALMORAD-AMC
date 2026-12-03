import { officeLocation } from '@amc/shared';
import { publicLocale } from '@/lib/public-page';
import { publicContact } from '@/lib/public-contact';
import { pageMetadata } from '@/lib/seo/metadata';
import { routeSeo } from '@/lib/seo/keywords';
import { BookingWizard } from '@/features/booking/wizard';
import { bookingCopy } from '@/features/booking/copy';
import { OfficeMap } from '@/components/ui/office-map';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await publicLocale(params);
  const seo = routeSeo('booking', locale);
  return pageMetadata(locale, '/booking', seo.title, seo.description, {
    keywords: seo.keywords,
  });
}

export default async function Book({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ service?: string | string[] }>;
}) {
  const locale = await publicLocale(params);
  const query = await searchParams;
  const c = bookingCopy(locale);
  const contact = publicContact(locale);
  const address = contact.address || undefined;
  const mapsUrl = contact.maps || officeLocation.directionsUrl;

  return (
    <section className="container booking-page">
      <p className="eyebrow">ALMORAD AMC</p>
      <h1>{c.title}</h1>
      <p>{c.intro}</p>
      <BookingWizard
        locale={locale}
        initialService={typeof query.service === 'string' ? query.service : undefined}
      />
      <OfficeMap
        locale={locale}
        address={address}
        directionsUrl={mapsUrl}
        defaultExpanded
        context="booking"
      />
    </section>
  );
}
