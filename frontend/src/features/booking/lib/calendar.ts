import type {BookingResponse} from '../../../types/booking';

const escapeText = (text: string) =>
  text
    .replace(/\\/g, '\\\\')
    .replace(/\r\n?|\n/g, '\\n')
    .replace(/[;,]/g, '\\$&');
const stamp = (value: string) => value.slice(0, 19).replace(/[-:]/g, '');
const encoder = new TextEncoder();

function fold(line: string) {
  let size = 0;
  let result = '';
  for (const char of line) {
    const n = encoder.encode(char).length;
    if (size + n > 75) {
      result += '\r\n ';
      size = 1;
    }
    result += char;
    size += n;
  }
  return result;
}

// The API uses LocalDateTime. Preserve the wall-clock time as a floating calendar event.
export function toCalendar(booking: BookingResponse, now = new Date()) {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//RoomFlow//Meeting//EN',
    'BEGIN:VEVENT',
    'UID:' + escapeText(booking.id) + '@roomflow.local',
    'DTSTAMP:' + stamp(now.toISOString()) + 'Z',
    'DTSTART:' + stamp(booking.startTime),
    'DTEND:' + stamp(booking.endTime),
    'SUMMARY:RoomFlow · ' + escapeText(booking.roomName),
    'LOCATION:' + escapeText(booking.roomName),
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(fold)
    .join('\r\n');
}

export function downloadMeeting(booking: BookingResponse) {
  const link = document.createElement('a');
  link.download = 'RoomFlow-' + booking.startTime.slice(0, 10) + '.ics';
  link.href = URL.createObjectURL(new Blob([toCalendar(booking)], {type: 'text/calendar;charset=utf-8'}));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 3000);
}
