import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { requireAuth } from './auth/index.js';
import { getDb, withTransaction, getBookingSessionById, upsertBookingSession } from './db/index.js';
import { ValidationError } from './utils/validate.js';
import { searchInventory } from './inventory.js';

const PAYMENT_WINDOW_MS = 5 * 60 * 1000;
const outcomes:Record<string,string>={approve:'SIMULATED_SUCCESS',decline:'SIMULATED_FAILURE',wait:'PENDING',cancel:'CANCELLED'};

/** Computes an itemized INR fare breakdown whose parts always sum exactly to total. */
function computeServerFareBreakdown(
  total: number,
  count: number,
  provided?: { baseFare: number; taxes: number; convenienceFee: number; total: number }
) {
  if (provided && provided.total === total) return provided;
  if (total <= 0) return { baseFare: 0, taxes: 0, convenienceFee: 0, total: 0 };
  const convenienceFee = total >= 200 ? Math.min(49 * count, Math.round(total * 0.03)) : 0;
  const taxes = Math.round((total - convenienceFee) * 0.05);
  const baseFare = Math.max(0, total - taxes - convenienceFee);
  return { baseFare, taxes, convenienceFee, total };
}

export const checkout=Router();
checkout.use(requireAuth);
checkout.get('/history',(req,res)=>{
  const rows=getDb().prepare(`SELECT b.id,b.session_id,b.prototype_ref,b.origin,b.destination,b.travel_date,b.return_date,b.travel_class,b.booking_type,b.total_fare,b.passenger_count,b.booking_status,b.payment_status,json_extract(b.outbound_snapshot_json,'$.name') AS service_name,r.receipt_json
    FROM bookings b LEFT JOIN receipts r ON r.booking_id=b.id WHERE b.user_id=? ORDER BY b.created_at DESC`).all(req.user!.id);
  res.json(rows);
});
checkout.post('/history/:id/cancel', (req, res, next) => {
  try {
    const db = getDb();
    const userId = req.user!.id;
    const cancelled = withTransaction(db, () => {
      const booking = db.prepare('SELECT id,session_id,booking_status FROM bookings WHERE id=? AND user_id=?').get(req.params.id, userId);
      if (!booking) return false;
      if (booking.booking_status === 'PROTOTYPE_CANCELLED') return true;
      if (booking.booking_status !== 'PROTOTYPE_CONFIRMED') return false;
      const now = new Date().toISOString();
      db.prepare("UPDATE bookings SET booking_status='PROTOTYPE_CANCELLED',cancelled_at=?,updated_at=? WHERE id=?").run(now, now, booking.id);
      if (typeof booking.session_id === 'string') {
        const stored = getBookingSessionById(booking.session_id);
        if (stored?.userId === userId) {
          const session = stored.session;
          session.bookingState.bookingStatus = 'cancelled';
          session.trip.pnr = undefined;
          session.state = 'S1';
          upsertBookingSession({ id: stored.id, userId, session, expectedVersion: stored.stateVersion });
        }
      }
      return true;
    });
    if (!cancelled) return res.status(404).json({ message: 'Cancellable reservation not found' });
    return res.json({ bookingStatus: 'PROTOTYPE_CANCELLED' });
  } catch (error) {
    return next(error);
  }
});
checkout.post('/:sessionId/restart', (req, res, next) => {
  try {
    const userId = req.user!.id;
    const stored = getBookingSessionById(req.params.sessionId);
    if (!stored || stored.userId !== userId) return res.status(404).json({ message: 'Checkout not found' });
    if (stored.session.state !== 'S6_PAYMENT') return res.status(409).json({ message: 'Checkout is no longer active' });
    const session = stored.session;
    session.timers ??= {};
    session.timers.paymentExpiresAt = Date.now() + PAYMENT_WINDOW_MS;
    session.bookingState.bookingStatus = 'payment';
    session.bookingState.paymentStatus = 'pending';
    withTransaction(getDb(), () => {
      getDb().prepare("UPDATE payments SET status='CANCELLED',updated_at=? WHERE user_id=? AND status='PENDING' AND booking_id IN (SELECT id FROM bookings WHERE session_id=?)")
        .run(new Date().toISOString(), userId, stored.id);
      upsertBookingSession({ id: stored.id, userId, session, expectedVersion: stored.stateVersion });
    });
    return res.json({ session, serverTime: Date.now(), expiresInSeconds: Math.ceil(PAYMENT_WINDOW_MS / 1000) });
  } catch (error) {
    return next(error);
  }
});
checkout.post('/:sessionId/review', (req, res, next) => {
  try {
    const userId = req.user!.id;
    const stored = getBookingSessionById(req.params.sessionId);
    if (!stored || stored.userId !== userId) return res.status(404).json({ message: 'Checkout not found' });
    if (stored.session.state !== 'S6_PAYMENT') return res.status(409).json({ message: 'Checkout is no longer active' });
    const session = stored.session;
    session.state = 'S6';
    session.activeTask = 'booking';
    if (session.timers) delete session.timers.paymentExpiresAt;
    withTransaction(getDb(), () => {
      getDb().prepare("UPDATE payments SET status='CANCELLED',updated_at=? WHERE user_id=? AND status='PENDING' AND booking_id IN (SELECT id FROM bookings WHERE session_id=?)")
        .run(new Date().toISOString(), userId, stored.id);
      upsertBookingSession({ id: stored.id, userId, session, expectedVersion: stored.stateVersion });
    });
    return res.json({ session });
  } catch (error) {
    return next(error);
  }
});
checkout.post('/:sessionId',(req,res,next)=>{
  try {
    const body = req.body ?? {};
    if (Object.keys(body).some(key => !['method', 'scenario', 'attempt'].includes(key))) {
      throw new ValidationError('Provide simulated payment choices only');
    }
    const {method,scenario,attempt}=body;
    if(!['upi','card','netbanking'].includes(method)||!Object.hasOwn(outcomes,scenario)||typeof attempt!=='string'||!/^[-\w]{8,80}$/.test(attempt)) throw new ValidationError('Invalid simulated payment selection');
    const db=getDb(), user=req.user!.id;
    const result=withTransaction(db,()=>{
      const stored=getBookingSessionById(req.params.sessionId);
      if(!stored||stored.userId!==user) throw new ValidationError('Unknown checkout');
      const deadline=stored.session.timers?.paymentExpiresAt;
      if(typeof deadline==='number'&&Date.now()>=deadline) throw new ValidationError('Checkout expired. Start payment again.');
      const prior=db.prepare('SELECT p.status,p.transaction_ref FROM payments p JOIN bookings b ON b.id=p.booking_id WHERE p.user_id=? AND b.session_id=? AND p.idempotency_key=?').get(user,stored.id,attempt);
      if(prior) return prior;
      const s=stored.session,t=s.trip;
      if(s.state!=='S6_PAYMENT') throw new ValidationError('Confirm the journey before checkout');
      const count=t.passengerCount||1;
      if (s.bookingState.passengers.length !== count || s.bookingState.passengers.some(passenger => !passenger.name || passenger.age == null)) {
        throw new ValidationError('Complete passenger details before payment');
      }
      if (t.kind === 'flight' && t.passengerCategories) {
        const categories = { adults: 0, children: 0, infants: 0 };
        for (const { age } of s.bookingState.passengers) {
          categories[age! < 2 ? 'infants' : age! < 12 ? 'children' : 'adults']++;
        }
        if (Object.keys(categories).some(key => categories[key as keyof typeof categories] !== t.passengerCategories![key as keyof typeof categories])) {
          throw new ValidationError('Passenger ages do not match the selected categories');
        }
      }
      const option=searchInventory(t).find(x=>x.name===t.train);
      if(!option)throw new ValidationError('This journey is unavailable');
      const amount=option.fare*count;
      if(t.fare!==amount) throw new ValidationError('Fare changed. Review the journey again.');
      const existing=db.prepare('SELECT id,prototype_ref,outbound_snapshot_json,origin,destination,travel_date,return_date,travel_class,passenger_count,total_fare,booking_status FROM bookings WHERE user_id=? AND session_id=?').get(user,stored.id);
      if (existing && existing.booking_status !== 'AWAITING_PAYMENT') throw new ValidationError('Start a new booking');
      if (existing && (
        existing.origin !== t.source || existing.destination !== t.destination ||
        existing.travel_date !== t.date || (existing.return_date || null) !== (t.returnDate || null) ||
        existing.travel_class !== option.class || Number(existing.passenger_count) !== count ||
        Number(existing.total_fare) !== amount ||
        JSON.parse(String(existing.outbound_snapshot_json)).id !== option.id
      )) throw new ValidationError('This checkout belongs to an earlier journey. Start a new booking.');
      if (existing) {
        const passengers = db.prepare('SELECT full_name,age,gender FROM passengers WHERE booking_id=? ORDER BY passenger_index').all(existing.id);
        const matches = passengers.length === count && passengers.every((saved, index) => {
          const current = s.bookingState.passengers[index];
          return saved.full_name === current.name && saved.age === current.age && saved.gender === (current.gender ?? null);
        });
        if (!matches) throw new ValidationError('Passenger details changed. Start a new booking.');
      }
      const id=String(existing?.id??randomUUID()), ref=String(existing?.prototype_ref??'VY-TEST-'+randomUUID()), now=new Date().toISOString();
      if(!existing){
        const breakdown = computeServerFareBreakdown(amount, count, t.fareBreakdown);
        db.prepare(`INSERT INTO bookings(id,user_id,session_id,prototype_ref,booking_type,trip_type,origin,destination,travel_date,return_date,outbound_snapshot_json,travel_class,passenger_count,total_fare,outbound_option_id,return_option_id,return_snapshot_json,fare_breakdown_json,created_at,updated_at)
         VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(id,user,stored.id,ref,t.kind,t.tripType||'one_way',t.source!,t.destination!,t.date!,t.returnDate||null,JSON.stringify(option),option.class,count,amount,option.id,option.returnId,option.returnId?JSON.stringify({id:option.returnId,date:t.returnDate,origin:t.destination,destination:t.source}):null,JSON.stringify({unit:option.fare,count,...breakdown}),now,now);
        for(const [index,p] of s.bookingState.passengers.entries()) db.prepare('INSERT INTO passengers(id,booking_id,passenger_index,full_name,age,gender,created_at) VALUES(?,?,?,?,?,?,?)').run(randomUUID(),id,index,p.name??'',p.age??null,p.gender??null,now);
      }
      const status=outcomes[scenario],transaction=randomUUID(),payment=randomUUID();
      db.prepare("UPDATE payments SET status='CANCELLED',updated_at=? WHERE booking_id=? AND status='PENDING'").run(now,id);
      db.prepare('INSERT INTO payments(id,booking_id,user_id,method,amount,status,test_scenario,idempotency_key,transaction_ref,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(payment,id,user,method,amount,status,scenario,attempt,transaction,now,now);
      const success=status==='SIMULATED_SUCCESS';
      db.prepare('UPDATE bookings SET payment_status=?,booking_status=?,updated_at=? WHERE id=?').run(status,success?'PROTOTYPE_CONFIRMED':'AWAITING_PAYMENT',now,id);
      if(success){
        const receipt={reference:ref,transaction,method,status,bookingStatus:'PROTOTYPE_CONFIRMED',journey:t.train,origin:t.source,destination:t.destination,date:t.date,returnDate:t.returnDate,count,categories:t.passengerCategories,amount,currency:'INR',issued:now};
        db.prepare('INSERT INTO receipts(id,booking_id,payment_id,user_id,receipt_number,prototype_ref,receipt_json,issued_at) VALUES(?,?,?,?,?,?,?,?)').run(randomUUID(),id,payment,user,transaction,ref,JSON.stringify(receipt),now);
        s.state='S7'; s.trip.pnr=ref;
        s.activeTask='ticket';
        if(s.timers) delete s.timers.paymentExpiresAt;
        s.bookingState.bookingStatus='booked'; s.bookingState.paymentStatus='success';
        upsertBookingSession({id:stored.id,userId:user,session:s,expectedVersion:stored.stateVersion});
      }
      return {status,transaction_ref:transaction};
    });
    res.json(result);
  }catch(e){next(e);}
});
