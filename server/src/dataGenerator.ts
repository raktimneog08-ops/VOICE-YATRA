import { stations } from './mockData.js';

export type FlightAirport = { code: string; city: string; latitude: number; longitude: number; metro: boolean };
export const flightAirports: FlightAirport[] = [
  { code: 'DEL', city: 'Delhi', latitude: 28.5562, longitude: 77.1, metro: true },
  { code: 'BOM', city: 'Mumbai', latitude: 19.0896, longitude: 72.8656, metro: true },
  { code: 'CCU', city: 'Kolkata', latitude: 22.6547, longitude: 88.4467, metro: true },
  { code: 'MAA', city: 'Chennai', latitude: 12.9941, longitude: 80.1709, metro: true },
  { code: 'BLR', city: 'Bengaluru', latitude: 13.1986, longitude: 77.7066, metro: true },
  { code: 'HYD', city: 'Hyderabad', latitude: 17.2403, longitude: 78.4294, metro: true },
  { code: 'AMD', city: 'Ahmedabad', latitude: 23.0772, longitude: 72.6347, metro: false },
  { code: 'PNQ', city: 'Pune', latitude: 18.5822, longitude: 73.9197, metro: false },
  { code: 'PAT', city: 'Patna', latitude: 25.5913, longitude: 85.088, metro: false },
  { code: 'GAU', city: 'Guwahati', latitude: 26.1061, longitude: 91.5859, metro: false },
  { code: 'LKO', city: 'Lucknow', latitude: 26.7606, longitude: 80.8893, metro: false },
  { code: 'JAI', city: 'Jaipur', latitude: 26.8242, longitude: 75.8122, metro: false },
  { code: 'COK', city: 'Kochi', latitude: 10.152, longitude: 76.4019, metro: false },
  { code: 'GOI', city: 'Goa', latitude: 15.3808, longitude: 73.8314, metro: false },
  { code: 'IXB', city: 'Bagdogra', latitude: 26.6812, longitude: 88.3286, metro: false },
  { code: 'BBI', city: 'Bhubaneswar', latitude: 20.2444, longitude: 85.8178, metro: false }
];

const airlines = [
  { name: 'IndiGo', code: '6E', cabinBags: '7 kg', checkedBags: '15 kg' },
  { name: 'Air India', code: 'AI', cabinBags: '7 kg', checkedBags: '15 kg' },
  { name: 'Air India Express', code: 'IX', cabinBags: '7 kg', checkedBags: '15 kg' },
  { name: 'Akasa Air', code: 'QP', cabinBags: '7 kg', checkedBags: '15 kg' },
  { name: 'SpiceJet', code: 'SG', cabinBags: '7 kg', checkedBags: '15 kg' }
];

export type GeneratedFlight = {
  id: string;
  origin: FlightAirport;
  destination: FlightAirport;
  airline: string;
  flightNumber: string;
  departureAt: string;
  arrivalAt: string;
  departureTime: string;
  arrivalTime: string;
  arrivalDayOffset: number;
  durationMinutes: number;
  duration: string;
  stops: number;
  layoverMinutes?: number;
  cabinBaggage: string;
  checkedBaggage: string;
  refundRules: string;
  seatsLeft: number;
  availability: 'AVAILABLE' | 'LOW_STOCK' | 'SOLD_OUT';
  fare: number;
  fareBreakdown: { baseFare: number; taxes: number; convenienceFee: number; total: number };
  fareOptions: Record<'Economy' | 'Business', { fare: number; seats: number }>;
};

function hashSeed(value: string): number {
  let hash = 2166136261;
  for (const character of value) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return hash >>> 0;
}

function minutesText(minutes: number): string {
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function addMinutes(isoDate: string, minutesAfterMidnight: number): { stamp: string; time: string; dayOffset: number } {
  const dayOffset = Math.floor(minutesAfterMidnight / 1440);
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCMinutes(minutesAfterMidnight);
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  return { stamp: `${date.toISOString().slice(0, 10)}T${hh}:${mm}:00+05:30`, time: `${hh}:${mm}`, dayOffset };
}

function haversineKm(a: FlightAirport, b: FlightAirport): number {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const dLat = radians(b.latitude - a.latitude), dLon = radians(b.longitude - a.longitude);
  const value = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

export function generateDailyFlights(originCode: string, destinationCode: string, date: string): GeneratedFlight[] {
  const origin = flightAirports.find(item => item.code === originCode);
  const destination = flightAirports.find(item => item.code === destinationCode);
  if (!origin || !destination || origin.code === destination.code || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date))) return [];
  const km = haversineKm(origin, destination);
  const seed = hashSeed(`${originCode}|${destinationCode}|${date}`);
  const count = origin.metro && destination.metro ? 8 + seed % 7 : 3 + seed % 5;
  const distanceMinutes = Math.round(km / 640 * 60 + (km > 1100 ? 42 : 28));
  const daysToDeparture = Math.max(0, Math.round((Date.parse(`${date}T12:00:00Z`) - Date.now()) / 86400000));
  const dateObject = new Date(`${date}T12:00:00Z`);
  const weekdayFactor = [0, 1, 2, 3, 4, 5, 6][dateObject.getUTCDay()];
  const peak = date.endsWith('-12-24') || date.endsWith('-12-25') || date.endsWith('-12-31') || date.endsWith('-01-01');
  const routeBase = 1050 + Math.round(km * 1.05);
  const leadFactor = daysToDeparture <= 3 ? 1.24 : daysToDeparture <= 14 ? 1.13 : daysToDeparture <= 45 ? 1.04 : 1;
  const dayFactor = 1 + (weekdayFactor === 5 || weekdayFactor === 6 ? 0.08 : weekdayFactor === 1 ? -0.03 : 0);
  const peakFactor = peak ? 1.18 : 1;

  return Array.from({ length: count }, (_, index) => {
    const itemSeed = hashSeed(`${seed}|${index}`);
    const airline = airlines[(seed + index * 7) % airlines.length];
    const departureMinutes = 5 * 60 + ((index * 103 + itemSeed % 47) % (18 * 60));
    const durationMinutes = distanceMinutes + (index % 4 === 0 && km > 900 ? 55 : 0);
    const departure = addMinutes(date, departureMinutes);
    const arrival = addMinutes(date, departureMinutes + durationMinutes);
    const isSoldOut = index >= 3 && itemSeed % 10 === 0;
    const seatsLeft = isSoldOut ? 0 : index === 0 ? 16 : index === 1 ? 10 : index === 2 ? 7 : 2 + itemSeed % 24;
    const baseFare = Math.round(routeBase * leadFactor * dayFactor * peakFactor * (0.91 + (itemSeed % 23) / 100));
    const taxes = Math.round(baseFare * 0.12);
    const convenienceFee = 149;
    const total = baseFare + taxes + convenienceFee;
    const businessBase = Math.round(baseFare * 2.15);
    const businessTaxes = Math.round(businessBase * 0.12);
    const businessTotal = businessBase + businessTaxes + convenienceFee;
    const flightNumber = `${airline.code} ${1000 + (itemSeed % 8000)}${index}`;
    const stops = km > 1100 && index % 4 === 0 ? 1 : 0;
    return {
      id: `${date}-${originCode}-${destinationCode}-${index}`,
      origin, destination, airline: airline.name, flightNumber,
      departureAt: departure.stamp, arrivalAt: arrival.stamp,
      departureTime: departure.time, arrivalTime: arrival.time, arrivalDayOffset: arrival.dayOffset,
      durationMinutes, duration: minutesText(durationMinutes), stops, ...(stops ? { layoverMinutes: 55 + itemSeed % 45 } : {}),
      cabinBaggage: airline.cabinBags, checkedBaggage: airline.checkedBags,
      refundRules: 'Refundable with airline fee; fare rules apply.',
      seatsLeft, availability: seatsLeft === 0 ? 'SOLD_OUT' : seatsLeft <= 3 ? 'LOW_STOCK' : 'AVAILABLE',
      fare: total,
      fareBreakdown: { baseFare, taxes, convenienceFee, total },
      fareOptions: {
        Economy: { fare: total, seats: seatsLeft },
        Business: { fare: businessTotal, seats: Math.max(0, Math.floor(seatsLeft / 3)) }
      }
    };
  });
}

export function flightAirportCode(travelCode?: string): string | undefined {
  if (!travelCode) return undefined;
  const map: Record<string, string> = {
    NDLS: 'DEL', CSMT: 'BOM', KOAA: 'CCU', HWH: 'CCU', MAS: 'MAA', SBC: 'BLR',
    PNBE: 'PAT', GHY: 'GAU', NJP: 'IXB', SC: 'HYD',
    JP: 'JAI', GOA: 'GOI', PUNE: 'PNQ', ADI: 'AMD', ERS: 'COK', LKO: 'LKO'
  };
  return flightAirports.some(airport => airport.code === travelCode) ? travelCode : map[travelCode];
}

const generatedTrainNames = ['Rajdhani Express', 'Shatabdi Express', 'Duronto Express', 'Superfast Express', 'Intercity Express', 'Mail Express'];
export type GeneratedTrain = {
  id: string; name: string; trainNumber: string; originCode: string; destinationCode: string;
  departureAt: string; arrivalAt: string; departureTime: string; arrivalTime: string;
  durationMinutes: number; duration: string; arrivalDayOffset: number;
  availability: 'AVAILABLE' | 'RAC' | 'WL' | 'REGRET'; seats: number; waitlist: number;
  classes: Record<string, { fare: number; seats: number; waitlist: number }>;
};

export function generateDailyTrains(originCode: string, destinationCode: string, date: string): GeneratedTrain[] {
  const origin = stations.find(item => item.code === originCode);
  const destination = stations.find(item => item.code === destinationCode);
  if (!origin || !destination || originCode === destinationCode || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date))) return [];
  const seed = hashSeed(`${originCode}|${destinationCode}|${date}|train`);
  const count = 3 + seed % 6;
  const distance = 450 + (hashSeed(`${originCode}${destinationCode}`) % 2100);
  const durationBase = Math.round(distance / 52 * 60);
  return Array.from({ length: count }, (_, index) => {
    const itemSeed = hashSeed(`${seed}|${index}|train`);
    const departureMinutes = 4 * 60 + (index * 179 + itemSeed % 51) % (20 * 60);
    const durationMinutes = durationBase + (index % 3) * 32;
    const departure = addMinutes(date, departureMinutes);
    const arrival = addMinutes(date, departureMinutes + durationMinutes);
    const status: GeneratedTrain['availability'] = index === 0 || index >= 4 && itemSeed % 2 === 0
      ? 'AVAILABLE' : index === 1 ? 'RAC' : index === 2 ? 'WL' : 'REGRET';
    const seats = status === 'AVAILABLE' ? 4 + itemSeed % 40 : 0;
    const waitlist = status === 'WL' ? 5 + itemSeed % 65 : status === 'RAC' ? 1 + itemSeed % 8 : 0;
    const base = 300 + Math.round(distance * 0.78) + index * 65;
    const classes = {
      SL: { fare: Math.round(base * 0.55), seats: status === 'AVAILABLE' ? seats + 10 : 0, waitlist },
      '3AC': { fare: Math.round(base), seats: status === 'AVAILABLE' ? seats : 0, waitlist },
      '2AC': { fare: Math.round(base * 1.42), seats: status === 'AVAILABLE' ? Math.floor(seats / 2) : 0, waitlist },
      '1AC': { fare: Math.round(base * 2.25), seats: status === 'AVAILABLE' ? Math.floor(seats / 4) : 0, waitlist }
    };
    return {
      id: `${date}-${originCode}-${destinationCode}-T${index}`,
      name: `${generatedTrainNames[(seed + index) % generatedTrainNames.length]} ${index + 1}`,
      trainNumber: String(12000 + itemSeed % 87999), originCode, destinationCode,
      departureAt: departure.stamp, arrivalAt: arrival.stamp, departureTime: departure.time, arrivalTime: arrival.time,
      durationMinutes, duration: minutesText(durationMinutes), arrivalDayOffset: arrival.dayOffset,
      availability: status, seats, waitlist, classes
    };
  });
}

export function flightCoverageReport(startDate: string, days: number) {
  const pairs = flightAirports.length * (flightAirports.length - 1);
  let coveredPairs = 0, routeDays = 0, coveredRouteDays = 0;
  const start = new Date(`${startDate}T12:00:00.000Z`);
  for (let day = 0; day < days; day++) {
    const current = new Date(start); current.setUTCDate(start.getUTCDate() + day);
    const date = current.toISOString().slice(0, 10);
    for (const origin of flightAirports) for (const destination of flightAirports) {
      if (origin.code === destination.code) continue;
      routeDays++;
      if (generateDailyFlights(origin.code, destination.code, date).length) coveredRouteDays++;
    }
  }
  for (const origin of flightAirports) for (const destination of flightAirports) {
    if (origin.code !== destination.code && generateDailyFlights(origin.code, destination.code, startDate).length) coveredPairs++;
  }
  return {
    airportCount: flightAirports.length,
    routePairs: pairs,
    coveredPairs,
    days,
    routeDays,
    coveredRouteDays,
    coveragePercent: routeDays ? Math.round(coveredRouteDays / routeDays * 10000) / 100 : 0
  };
}

