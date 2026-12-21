'use client';
import {useState} from 'react';
import {SolarIcon} from './solar-icon';

export function TimeField({label,name,initial,disabled}:{label:string;name:string;initial?:string;disabled:boolean}){
  const [value,setValue]=useState(initial??'');
  return <label>{label}
    <span className="staff-clock" dir="ltr">
      <SolarIcon name="clock-circle-linear"/>
      <input name={name} disabled={disabled} inputMode="numeric" autoComplete="off" placeholder="HH:MM"
        value={value} required pattern="([01][0-9]|2[0-3]):[0-5][0-9]" onChange={event=>{
          const digits=event.target.value.replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/\D/g,'').slice(0,4);
          setValue(digits.length<=2?digits:digits.slice(0,2)+':'+digits.slice(2));
        }}/>
    </span>
  </label>;
}
