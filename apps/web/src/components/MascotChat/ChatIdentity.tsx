import Image from 'next/image';

export function moraGreeting(ar:boolean){
  const bookingEnabled=process.env.NEXT_PUBLIC_BOB_IN_CHAT_BOOKING==='true';
  return ar
        ? bookingEnabled ? 'أهلًا، أنا مورا! اسألني عن خدمات المراد أو احجز اجتماع معايا هنا.' : 'أهلًا، أنا مورا! اسألني عن خدمات المراد أو خطوات الشغل، أو افتح صفحة الحجز.'
        : bookingEnabled ? 'Hi, I’m Mora! Ask about ALMORAD’s services or book a meeting here.' : 'Hi, I’m Mora! Ask about ALMORAD’s services, how they work, or how to book a meeting.';
}

export function ChatIdentity({name,status,image}:{name:string;status:string;image?:string}){
  return <>
    {image&&<Image unoptimized width={44} height={44} className="mc-header-image" src={image} alt="" onError={event=>{event.currentTarget.hidden=true;}} onLoad={event=>{event.currentTarget.hidden=false;}}/>}
    <div>
      <div className="mc-title">{name}</div>
      <div className="mc-status"><i aria-hidden="true"/><span>{status}</span></div>
    </div>
  </>;
}
