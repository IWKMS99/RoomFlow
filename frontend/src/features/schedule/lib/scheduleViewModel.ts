import {SLOT_INTERVAL_MINUTES} from '../../booking/lib/bookingConstants';
import {timeToMinutes, minutesToTime} from '../../booking/lib/timeSlots';
import {formatDateForApi} from '../../../lib/datetime/dateKey';
import type {BookingResponse, RoomInSchedule, ScheduleView} from '../../../types/booking';

export interface ScheduleRoomVm {
  roomId: string;
  roomName: string;
  capacity: number;
  floor: number;
  isAvailable: boolean;
  isPast: boolean;
  coverImageUrl?: string | null;
}

export interface ScheduleSlotVm {
  time: string;
  label: string;
  rooms: ScheduleRoomVm[];
  availableCount: number;
  totalRooms: number;
  isPast: boolean;
}

export interface ScheduleViewModel {
  slots: ScheduleSlotVm[];
}

const normalizeTime = (value: string) => value.slice(0, 5);

const buildLabel = (time: string) =>
  normalizeTime(time) + ' - ' + minutesToTime(timeToMinutes(time) + SLOT_INTERVAL_MINUTES);

const mapRoom = (room: RoomInSchedule): ScheduleRoomVm => ({
  roomId: room.roomId,
  roomName: room.roomName,
  capacity: room.capacity,
  floor: room.floor,
  isAvailable: room.isAvailable,
  isPast: false,
  coverImageUrl: room.coverImageUrl ?? null,
});

const isSameDay = (left: Date, right: Date) =>
  left.getFullYear() === right.getFullYear() &&
  left.getMonth() === right.getMonth() &&
  left.getDate() === right.getDate();

export const createScheduleViewModel = (
  schedule: ScheduleView | null,
  selectedDate: Date,
  personal: BookingResponse[] = [],
  holiday = false
): ScheduleViewModel => {
  if (!schedule) {
    return {slots: []};
  }

  const now = new Date();
  const day = formatDateForApi(selectedDate);
  const pastDay = day < formatDateForApi(now);
  const busy = personal.filter(b => b.status === 'CONFIRMED' || b.status === 'REQUESTED');
  const isToday = isSameDay(selectedDate, now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const slots = schedule.timeSlots
    .map((slot) => {
      const normalizedTime = normalizeTime(slot.time);
      const [hours, minutes] = normalizedTime.split(':').map(Number);
      const slotStartMinutes = hours * 60 + minutes;
      const isPast = pastDay || (isToday && slotStartMinutes <= nowMinutes);
      const start = day + 'T' + normalizedTime + ':00';
      const end = day + 'T' + minutesToTime(slotStartMinutes + SLOT_INTERVAL_MINUTES) + ':00';
      const blocked = holiday || busy.some(b => b.startTime.slice(0, 19) < end && b.endTime.slice(0, 19) > start);

      const rooms = slot.rooms.map((room) => {
        const mapped = mapRoom(room);
        if (isPast || blocked) {
          return {
            ...mapped,
            isAvailable: false,
            isPast,
          };
        }

        return mapped;
      });
      const availableCount = rooms.filter((room) => room.isAvailable).length;
      return {
        time: normalizedTime,
        label: buildLabel(slot.time),
        rooms,
        availableCount,
        totalRooms: rooms.length,
        isPast,
      };
    })
    .sort((a, b) => a.time.localeCompare(b.time));

  return {slots};
};
