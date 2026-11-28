import {trains} from '../mockData.js';
export interface TrainAdapter { search(source:string,destination:string,date:string):Promise<typeof trains>; delay(trainName:string):Promise<(typeof trains)[number]> }
export class MockTrainAdapter implements TrainAdapter { async search(_source:string,_destination:string,_date:string){return trains;} async delay(name:string){return trains.find(t=>name.toLowerCase().includes(t.name.split(' ')[0].toLowerCase()))??trains[0];} }
