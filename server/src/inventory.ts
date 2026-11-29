import {getDb} from './db/index.js';
import {trains,flights,stationName} from './mockData.js';
import { flightAirportCode, flightAirports, generateDailyFlights, generateDailyTrains } from './dataGenerator.js';
import type {Session} from './stateMachine.js';

export function searchInventory(trip: Session['trip']){
  const db=getDb();
  const seed=db.prepare(`INSERT OR IGNORE INTO travel_schedules(id,booking_type,operator_name,service_number,origin_name,origin_code,destination_name,destination_code,departure_time,arrival_time,duration_text,duration_minutes,default_class,base_fare,classes_json,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  for(const kind of ['flight','train'] as const){
    for(const service of kind==='train'?trains:flights){
      const duration=service.duration.match(/(\d+)h\s*(\d+)m/);
      seed.run(service.number,kind,service.name,service.number,'Kolkata','KOAA',kind==='train'?'New Delhi':'Mumbai',kind==='train'?'NDLS':'CSMT',service.departure,service.arrival,service.duration,duration?Number(duration[1])*60+Number(duration[2]):0,service.class,service.fare,JSON.stringify(service.classes),new Date().toISOString());
      if(kind==='flight')seed.run(service.number+'R',kind,service.name,service.number+'R','Mumbai','BOM','Kolkata','CCU',service.departure,service.arrival,service.duration,duration?Number(duration[1])*60+Number(duration[2]):0,service.class,service.fare,JSON.stringify(service.classes),new Date().toISOString());
      if (kind === 'train') {
        const minutes = duration ? Number(duration[1]) * 60 + Number(duration[2]) : 0;
        for (const [suffix, origin, from, destination, to] of [
          ['H', 'Howrah', 'HWH', 'New Delhi', 'NDLS'],
          ['R', 'New Delhi', 'NDLS', 'Kolkata', 'KOAA']
        ]) {
          seed.run(service.number + suffix, kind, service.name, service.number + suffix, origin, from, destination, to, service.departure, service.arrival, service.duration, minutes, service.class, service.fare, JSON.stringify(service.classes), new Date().toISOString());
        }
      }
    }
  }
  const today=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
  const date=trip.date||'';
  if(!/^\d{4}-\d\d-\d\d$/.test(date)||date<today||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)return [];
  if(trip.kind==='train' && Date.parse(date)-Date.parse(today)>60*86400000)return [];
  if(trip.returnDate && (trip.returnDate<date || !/^\d{4}-\d\d-\d\d$/.test(trip.returnDate)))return [];
  let sourceCode=trip.source||'';
  let destinationCode=trip.destination||'';
  let sourceName=stationName(sourceCode);
  let destinationName=stationName(destinationCode);
  if (trip.kind === 'flight') {
    const originAirport = flightAirports.find(item => item.code === flightAirportCode(sourceCode));
    const destinationAirport = flightAirports.find(item => item.code === flightAirportCode(destinationCode));
    if (!originAirport || !destinationAirport) return [];
    sourceCode=originAirport.code; sourceName=originAirport.city;
    destinationCode=destinationAirport.code; destinationName=destinationAirport.city;
  }
  const generatedIdPattern=`GEN-${date}-%`;
  let rows=db.prepare("SELECT * FROM travel_schedules WHERE booking_type=? AND (origin_code=? OR origin_name=?) AND (destination_code=? OR destination_name=?) AND (id NOT LIKE 'GEN-%' OR id LIKE ?) ORDER BY base_fare")
    .all(trip.kind,sourceCode,sourceName,destinationCode,destinationName,generatedIdPattern);
  if (trip.kind === 'flight' && rows.length === 0) {
    const insertGenerated=db.prepare(`INSERT OR IGNORE INTO travel_schedules(id,booking_type,operator_name,service_number,origin_name,origin_code,destination_name,destination_code,departure_time,arrival_time,duration_text,duration_minutes,default_class,base_fare,classes_json,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    const seedGeneratedForDay=(day: string, from: string, to: string) => {
      for (const service of generateDailyFlights(from,to,day)) {
      const classMap={
        Economy:{fare:service.fareOptions.Economy.fare,seats:service.fareOptions.Economy.seats},
        Business:{fare:service.fareOptions.Business.fare,seats:service.fareOptions.Business.seats},
        _details:{
          stops:service.stops, layoverMinutes:service.layoverMinutes,
          cabinBaggage:service.cabinBaggage, checkedBaggage:service.checkedBaggage,
          refundRules:service.refundRules,
          fareBreakdown:{
            Economy:service.fareBreakdown,
            Business:{baseFare:Math.round((service.fareOptions.Business.fare-service.fareBreakdown.convenienceFee)/1.12),taxes:(service.fareOptions.Business.fare-service.fareBreakdown.convenienceFee)-Math.round((service.fareOptions.Business.fare-service.fareBreakdown.convenienceFee)/1.12),convenienceFee:service.fareBreakdown.convenienceFee,total:service.fareOptions.Business.fare}
          }
        }
      };
      insertGenerated.run(`GEN-${service.id}`,'flight',service.airline,service.flightNumber,service.origin.city,service.origin.code,service.destination.city,service.destination.code,
        service.departureTime,service.arrivalTime,service.duration,service.durationMinutes,'Economy',service.fare,JSON.stringify(classMap),new Date().toISOString());
      }
    };
    seedGeneratedForDay(date,sourceCode,destinationCode);
    if(trip.tripType==='round_trip'&&trip.returnDate) seedGeneratedForDay(trip.returnDate,destinationCode,sourceCode);
    rows=db.prepare("SELECT * FROM travel_schedules WHERE booking_type='flight' AND origin_code=? AND destination_code=? AND id LIKE ? ORDER BY departure_time")
      .all(sourceCode,destinationCode,`GEN-${date}-%`);
  }
  if (trip.kind === 'train' && rows.length === 0) {
    const generated = generateDailyTrains(sourceCode,destinationCode,date);
    const insertGenerated=db.prepare(`INSERT OR IGNORE INTO travel_schedules(id,booking_type,operator_name,service_number,origin_name,origin_code,destination_name,destination_code,departure_time,arrival_time,duration_text,duration_minutes,default_class,base_fare,classes_json,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    for (const service of generated) insertGenerated.run(`GEN-${service.id}`,'train',service.name,service.trainNumber,stationName(sourceCode),sourceCode,stationName(destinationCode),destinationCode,
      service.departureTime,service.arrivalTime,service.duration,service.durationMinutes,'3AC',service.classes['3AC'].fare,JSON.stringify(service.classes),new Date().toISOString());
    rows=db.prepare("SELECT * FROM travel_schedules WHERE booking_type='train' AND origin_code=? AND destination_code=? AND id LIKE ? ORDER BY departure_time")
      .all(sourceCode,destinationCode,`GEN-${date}-%`);
  }
  const reserved=db.prepare("SELECT COALESCE(SUM(passenger_count),0) AS seats FROM bookings WHERE ((outbound_option_id=? AND travel_date=?) OR (return_option_id=? AND return_date=?)) AND travel_class=? AND booking_status='PROTOTYPE_CONFIRMED'");
  return rows.flatMap(row=>{
    const classes=JSON.parse(String(row.classes_json)) as Record<string,{fare:number;seats:number;waitlist?:number}> & { _details?: { stops?:number; layoverMinutes?:number; cabinBaggage?:string; checkedBaggage?:string; refundRules?:string; fareBreakdown?:Record<string,{baseFare:number;taxes:number;convenienceFee:number;total:number}> } };
    const details=classes._details;
    const cabin=trip.class && trip.class!=='Flight'?trip.class:String(row.default_class);
    const price=classes[cabin]; if(!price)return [];
    let seats=price.seats-Number(reserved.get(row.id,date,row.id,date,cabin)?.seats||0);
    let returnId:string|null=null;
    if(trip.tripType==='round_trip'){
      if(!trip.returnDate)return [];
      const back=db.prepare("SELECT * FROM travel_schedules WHERE operator_name=? AND (origin_code=? OR origin_name=?) AND (destination_code=? OR destination_name=?) AND booking_type=? AND (id NOT LIKE 'GEN-%' OR id LIKE ?) ORDER BY departure_time LIMIT 1")
        .get(row.operator_name,destinationCode,destinationName,sourceCode,sourceName,trip.kind,`GEN-${trip.returnDate}-%`);
      if(!back)return [];
      returnId=String(back.id);
      seats=Math.min(seats,price.seats-Number(reserved.get(returnId,trip.returnDate,returnId,trip.returnDate,cabin)?.seats||0));
    }
    const waitlist=Math.max(0,Number(price.waitlist||0));
    if(seats<(trip.passengerCount||1) && !(trip.kind==='train'&&waitlist>0))return [];
    const multiplier=trip.tripType==='round_trip'?2:1;
    const fareBreakdown=details?.fareBreakdown?.[cabin];
    return [{returnId,id:String(row.id),name:String(row.operator_name),serviceNumber:String(row.service_number),departure:String(row.departure_time),arrival:String(row.arrival_time),duration:String(row.duration_text),seats,class:cabin,fare:price.fare*multiplier,arrivalDayOffset:String(row.arrival_time)<String(row.departure_time)?1:0,
      ...(trip.kind==='train'?{waitlist,availability:seats>0?'AVAILABLE':waitlist>0?'WL':'REGRET'}:{}),
      ...(trip.kind==='flight'?{
        baggage:`${details?.checkedBaggage ?? '15 kg'} checked · ${details?.cabinBaggage ?? '7 kg'} cabin`,
        stops:details?.stops ?? 0,
        layoverMinutes:details?.layoverMinutes,
        refundRules:details?.refundRules ?? 'Refundable with airline fee; fare rules apply.',
        ...(fareBreakdown?{fareBreakdown:{baseFare:fareBreakdown.baseFare*multiplier,taxes:fareBreakdown.taxes*multiplier,convenienceFee:fareBreakdown.convenienceFee*multiplier,total:fareBreakdown.total*multiplier}}:{})
      }: {})}];
  });
}

export function explainInventoryMiss(trip: Session['trip']): 'no_route' | 'class_unavailable' | 'booking_window' | 'sold_out' {
  if (trip.kind === 'train' && trip.date) {
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    if (Date.parse(trip.date) - Date.parse(today) > 60 * 86400000) return 'booking_window';
  }
  const db = getDb();
  const rows = db.prepare('SELECT classes_json FROM travel_schedules WHERE booking_type=? AND origin_code=? AND destination_code=?')
    .all(trip.kind, trip.source ?? '', trip.destination ?? '') as Array<{ classes_json: string }>;
  if (!rows.length) return 'no_route';
  if (trip.class && !rows.some(row => Object.hasOwn(JSON.parse(row.classes_json) as object, trip.class!))) return 'class_unavailable';
  return 'sold_out';
}

export type DateAvailability = {
  date: string;
  available: boolean;
  optionCount: number;
  cheapestFare?: number;
  earliestDeparture?: string;
  seats?: number;
  seatStatus: 'AVAILABLE' | 'LOW_STOCK' | 'NO_SERVICE';
  class?: string;
};
export function buildDateAvailability(
  trip: Session['trip'], start: string, end: string,
  search: (candidate: Session['trip']) => Array<{ fare: number; seats?: number; class?: string; departure?: string }> = searchInventory
): DateAvailability[] {
  const first = new Date(`${start}T12:00:00.000Z`);
  const last = new Date(`${end}T12:00:00.000Z`);
  const count = Math.max(0, Math.min(14, Math.floor((last.getTime() - first.getTime()) / 86400000) + 1));
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(first); date.setUTCDate(first.getUTCDate() + index);
    const iso = date.toISOString().slice(0, 10);
    const matches = search({ ...trip, date: iso });
    const cheapest = matches.reduce<typeof matches[number] | undefined>((best, item) => !best || item.fare < best.fare ? item : best, undefined);
    const departures = matches.map(item => item.departure).filter((value): value is string => Boolean(value)).sort();
    const seats = matches.reduce((minimum, item) => Math.min(minimum, item.seats ?? Number.MAX_SAFE_INTEGER), Number.MAX_SAFE_INTEGER);
    const seatCount = seats === Number.MAX_SAFE_INTEGER ? undefined : seats;
    return {
      date: iso,
      available: matches.length > 0,
      optionCount: matches.length,
      ...(cheapest ? { cheapestFare: cheapest.fare, seats: cheapest.seats, class: cheapest.class } : {}),
      ...(departures[0] ? { earliestDeparture: departures[0] } : {}),
      seatStatus: matches.length === 0 ? 'NO_SERVICE' : seatCount !== undefined && seatCount <= 3 ? 'LOW_STOCK' : 'AVAILABLE'
    };
  });
}
