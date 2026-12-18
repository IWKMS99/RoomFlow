import {SLOT_INTERVAL_MINUTES as STEP, MAX_BOOKING_HOURS, WORKING_DAY_END, WORKING_DAY_START} from '../../booking/lib/bookingConstants';
import {minutesToTime, timeToMinutes} from '../../booking/lib/timeSlots';
import type {DirectSelectionRange} from '../hooks/useDirectBookingSelection';

export interface Meeting {
  seats: number;
  duration: number;
  after: string;
}

const open = timeToMinutes(WORKING_DAY_START);
const close = timeToMinutes(WORKING_DAY_END);
export const maxSlots = MAX_BOOKING_HOURS * 60 / STEP;

// Each item is the start of an available half-hour. A missing time breaks the run.
export const firstWindow = (roomId: string, times: string[], {after, duration}: Meeting): DirectSelectionRange | null => {
  const count = duration / STEP;
  if (!Number.isInteger(count) || count < 1 || count > maxSlots) return null;
  const free = new Set(times);
  let run = 0;
  const from = Math.max(open, timeToMinutes(after));
  for (let minute = open; minute < close; minute += STEP) {
    run = minute >= from && free.has(minutesToTime(minute)) ? run + 1 : 0;
    if (run === count) {
      return {roomId, start: minutesToTime(minute + STEP - duration), end: minutesToTime(minute + STEP), slotCount: count};
    }
  }
  return null;
};

export function includesRange(times: string[], range: DirectSelectionRange) {
  const match = firstWindow(range.roomId, times, {seats: 1, after: range.start, duration: range.slotCount * STEP});
  return match?.start === range.start && match.end === range.end;
}

// The desktop drag gesture and mobile two-tap selection use the same boundaries.
export function lastAvailableIndex(times: string[], anchor: number, target: number, available: (index: number) => boolean) {
  const direction = target >= anchor ? 1 : -1;
  let last = anchor;
  while (last !== target && Math.abs(last - anchor) + 1 < maxSlots) {
    const next = last + direction;
    if (!available(next) || timeToMinutes(times[next]) - timeToMinutes(times[last]) !== direction * STEP) break;
    last = next;
  }
  return last;
}
