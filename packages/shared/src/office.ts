/** Office address supplied and approved by the owner on 12 November 2026. */
const defaultAddress = {
  en: '18 Zaki Ragab Street, High Class 1 Tower, Floor 7',
  ar: '١٨ شارع زكي رجب، برج هاي كلاس ١، الدور السابع'
} as const;

/** Verified Google Maps office location supplied by the owner on 15 November 2026. */
const verifiedOffice = {
  name: 'ALMORAD AMC',
  locality: {
    en: 'Smouha, Alexandria Governorate, Egypt',
    ar: 'سموحة، محافظة الإسكندرية، مصر',
  },
  addressLocality: {
    en: 'Smouha',
    ar: 'سموحة',
  },
  addressRegion: {
    en: 'Alexandria Governorate',
    ar: 'محافظة الإسكندرية',
  },
  addressCountry: 'EG',
  coords: {
    lat: 31.2075855,
    lng: 29.9365845,
  },
  placeId: 'ChIJPSldNk_Y7kkRBxgjOErbf5E',
  directionsUrl:
    'https://www.google.com/maps/search/?api=1&query=31.2075855,29.9365845&query_place_id=ChIJPSldNk_Y7kkRBxgjOErbf5E',
} as const;

// Use literal public keys so Next can inline them in the browser bundle.
export function officeContact() {
  const phone = (process.env.NEXT_PUBLIC_CONTACT_PHONE?.trim() || '01132857306')
    .replace(/[ ()-]/g, '');
  if (!/^(?:0[1-9]\d{7,9}|\+[1-9]\d{7,14})$/.test(phone)) {
    throw new Error('NEXT_PUBLIC_CONTACT_PHONE must be an Egyptian local or international + number');
  }
  const en = process.env.NEXT_PUBLIC_OFFICE_ADDRESS_EN?.trim();
  const ar = process.env.NEXT_PUBLIC_OFFICE_ADDRESS_AR?.trim();
  for (const value of [en, ar]) {
    if (value && (value.length > 500 || /[\r\n]/.test(value))) {
      throw new Error('Office addresses must be single lines of at most 500 characters');
    }
  }
  const address = { en: en || ar || defaultAddress.en, ar: ar || en || defaultAddress.ar };
  const customAddress = address.en !== defaultAddress.en || address.ar !== defaultAddress.ar;
  const maps = process.env.NEXT_PUBLIC_MAPS_URL?.trim();
  let directionsUrl: string = customAddress
    ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(address.en)
    : verifiedOffice.directionsUrl;
  if (maps) {
    const url = new URL(maps);
    if (url.protocol !== 'https:' || url.username || url.password ||
        !['www.google.com','maps.google.com','maps.app.goo.gl','goo.gl'].includes(url.hostname)) {
      throw new Error('Maps URL must be an approved HTTPS Google Maps link');
    }
    directionsUrl = url.href;
  }
  return {phone, dialPhone:phone.replace(/^0/,'+20'), address, customAddress, directionsUrl,
    addressConfigured:Boolean(en || ar)};
}

const contact = officeContact();
export const officePhone = contact.phone;
export const officeAddress = contact.address;
export const officeLocation = {...verifiedOffice, ...contact};
// Apply deployment overrides only when reading a location. Keep saved calendar settings intact.
export const officeOverrides = contact.addressConfigured ? {
  officeAddressEn:officeAddress.en, officeAddressAr:officeAddress.ar, directionsUrl:contact.directionsUrl
} : {};
