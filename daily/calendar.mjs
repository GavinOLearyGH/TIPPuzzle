// Calendar dates are Gregorian YYYY-MM-DD in America/New_York, not UTC dates or device-local dates.
export const TIME_ZONE='America/New_York';
const formatter=new Intl.DateTimeFormat('en-US',{timeZone:TIME_ZONE,year:'numeric',month:'2-digit',day:'2-digit'});
const display=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'long',month:'long',day:'numeric',year:'numeric'});
export function dayKey(instant=new Date()){
 const date=instant instanceof Date?instant:new Date(instant);
 if(!Number.isFinite(date.getTime()))throw new Error('Invalid instant');
 const parts=Object.fromEntries(formatter.formatToParts(date).map(p=>[p.type,p.value]));
 return parts.year+'-'+parts.month+'-'+parts.day;
}
export function parseDay(key){
 if(typeof key!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(key))throw new Error('Invalid calendar date');
 const date=new Date(key+'T00:00:00.000Z');
 if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==key)throw new Error('Invalid calendar date');
 return date;
}
export function addDays(key,offset){
 if(!Number.isInteger(offset))throw new Error('Invalid day offset');
 const date=parseDay(key);date.setUTCDate(date.getUTCDate()+offset);
 return date.toISOString().slice(0,10);
}
export function weekday(key){return parseDay(key).getUTCDay();}
export function levelsForDay(key){
 return [0,6].includes(weekday(key))?['Medium','Hard','Championship']:['Easy','Medium','Hard'];
}
export function formatDay(key){return display.format(parseDay(key));}
export function dateRange(start,days){
 parseDay(start);if(!Number.isInteger(days)||days<1||days>3660)throw new Error('Invalid day count');
 return Array.from({length:days},(_,i)=>addDays(start,i));
}
export function newDay(previous,instant=new Date()){return dayKey(instant)!==previous;}
