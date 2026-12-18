import {expect, it} from 'vitest';
import {toCalendar} from './calendar';
import type {BookingResponse} from '../../../types/booking';

const meeting: BookingResponse = {
  id: '123',
  userId: 'user',
  roomId: 'xyz',
  roomName: 'Бухта',
  floor: 3,
  capacity: 8,
  startTime: '2026-12-21T10:00:00',
  endTime: '2026-12-21T11:30:00',
  status: 'CONFIRMED',
};
it('retains wall time and a stable event identifier', () => {
  const ics = toCalendar(meeting, new Date('2026-12-18T07:00:00Z'));
  expect(ics).toContain('DTSTAMP:20261218T070000Z\r\nDTSTART:20261221T100000\r\nDTEND:20261221T113000\r\n');
  expect(ics).toContain('UID:123@roomflow.local\r\n');
  expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
});
it('folds by UTF-8 byte count and escapes line breaks, delimiters and slashes', () => {
  const ics = toCalendar({...meeting, roomName: 'Я'.repeat(80) + '\r\nА,Б;В\\Г'});
  for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  expect(ics.replace(/\r\n /g, '')).toContain('LOCATION:' + 'Я'.repeat(80) + '\\nА\\,Б\\;В\\\\Г\r\n');
});
