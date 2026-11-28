import {flights} from '../mockData.js';
export interface FlightAdapter { search(source:string,destination:string,date:string):Promise<typeof flights> }
export class MockFlightAdapter implements FlightAdapter { async search(_source:string,_destination:string,_date:string){return flights;} }
