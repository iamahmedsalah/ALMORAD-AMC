import {officeContact, type Locale} from '@amc/shared';
export function publicContact(locale:Locale) {
 const email=process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim();
 if(email&&!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email))throw new Error('Invalid public contact email');
 const {phone,dialPhone,address,directionsUrl,customAddress}=officeContact();
 return {email,phone,dialPhone,address:address[locale],maps:directionsUrl,customAddress};
}
