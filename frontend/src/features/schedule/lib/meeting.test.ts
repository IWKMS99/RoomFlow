import {describe, expect, it} from 'vitest';
import {firstWindow, includesRange, lastAvailableIndex} from './meeting';
import {createScheduleViewModel} from './scheduleViewModel';
import {BOOKING_BOUNDARY_POINTS as times} from '../../booking/lib/bookingConstants';
import {buildSlotsFromRange} from '../../booking/lib/bookingRange';
import type {BookingResponse} from '../../../types/booking';

const request = {after: '10:00', duration: 90, seats: 6};
const room = {roomId: 'a', roomName: 'A', capacity: 6, floor: 3, isAvailable: true};
const slot = (time: string) => ({time: time + ':00', rooms: [room]});
const data = {timeSlots: ['10:00', '10:30', '11:00', '11:30'].map(slot)};
const date = new Date(2099, 11, 21, 12);
const booking: BookingResponse = {...room, id: 'test', userId: 'u', roomId: 'b',
  startTime: '2099-12-21T10:00:00', endTime: '2099-12-21T11:30:00', status: 'CONFIRMED'};

describe('Meeting windows on the original room schedule', () => {
  it('suggests the first continuous interval after the selected time', () => {
    expect(firstWindow('a', ['11:00','09:30','10:00','10:30'], request))
      .toEqual({roomId:'a', start:'10:00', end:'11:30', slotCount:3});
  });
  it('rejects isolated free slots', () => {
    expect(firstWindow('a', ['10:00','11:00','12:00'], request)).toBeNull();
  });
  it('rejects a selection if a slot disappears on refresh', () => {
    const chosen = firstWindow('a', times, request)!;
    expect(includesRange(times, chosen)).toBe(true);
    expect(includesRange(times.filter(t => t !== '10:30'), chosen)).toBe(false);
  });
  it('stops a drag or tap selection at a missing half-hour in both directions', () => {
    const grid = ['10:00', '10:30', '11:30'];
    expect(lastAvailableIndex(grid, 0, 2, () => true)).toBe(1);
    expect(lastAvailableIndex(grid, 2, 0, () => true)).toBe(2);
  });
  it('stops before an occupied slot, including when dragging backwards', () => {
    expect(lastAvailableIndex(times, 6, 1, i => i !== 3)).toBe(4);
    expect(lastAvailableIndex(times, 1, 6, i => i !== 3)).toBe(2);
  });
  it('limits drag selections to four hours', () => {
    expect(lastAvailableIndex(times,0,15,() => true)).toBe(7);
    expect(lastAvailableIndex(times,15,0,() => true)).toBe(8);
    for (const duration of [0,45,270]) expect(firstWindow('a',times,{...request,duration})).toBeNull();
  });
  it('allows a final half-hour ending at 18:00', () => {
    expect(firstWindow('a',times,{...request,after:'17:30',duration:30})?.end).toBe('18:00');
    expect(firstWindow('a',times,{...request,after:'17:30',duration:60})).toBeNull();
  });
  it.each(['REQUESTED','CONFIRMED'] as const)('excludes a personal %s meeting and allows an adjacent one', status => {
    const model = createScheduleViewModel(data,date,[{...booking,status}]);
    expect(model.slots.map(x => x.availableCount)).toEqual([0,0,0,1]);
  });
  it('ignores cancellations, handles holidays and past days', () => {
    expect(createScheduleViewModel(data,date,[{...booking,status:'CANCELLED'}]).slots[0].availableCount).toBe(1);
    expect(createScheduleViewModel(data,date,[],true).slots[0].availableCount).toBe(0);
    expect(createScheduleViewModel(data,new Date(2000,0,1)).slots[0].isPast).toBe(true);
    expect(room.isAvailable).toBe(true);
  });
  it('labels and builds ranges in half-hour increments', () => {
    expect(createScheduleViewModel(data,date).slots[0].label).toBe('10:00 - 10:30');
    expect(buildSlotsFromRange('10:00','11:30')).toEqual(['10:00','10:30','11:00']);
  });
});
