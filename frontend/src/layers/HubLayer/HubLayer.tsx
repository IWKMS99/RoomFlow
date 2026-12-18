import React from 'react';
import {motion, useReducedMotion} from 'framer-motion';
import {useNavigate} from '@tanstack/react-router';
import {useTranslation} from 'react-i18next';
import {Users, Layers, ImageIcon} from 'lucide-react';
import {formatDateForApi, normalizeDate, parseDateKey} from '../../lib/datetime/dateKey';
import {useHubStore} from '../../store/useHubStore';
import {useScheduleQuery} from '../../services/hooks/useScheduleQuery';
import type {ScheduleRoomVm} from '../../features/schedule/lib/scheduleViewModel';
import {motionTokens} from '../../lib/motionTokens';
import MeetingFilter from '../../features/schedule/components/MeetingFilter';
import {firstWindow, type Meeting} from '../../features/schedule/lib/meeting';
import DateNavigator from '../../features/schedule/components/DateNavigator';
import SeoMeta from '../../components/seo/SeoMeta';
import {absoluteUrl} from '../../lib/seo';

interface RoomSummary extends Omit<ScheduleRoomVm, 'isPast' | 'isAvailable'> {
  times: string[];
  suggestion: ReturnType<typeof firstWindow>;
}

const HubLayer = () => {
  const {t} = useTranslation();
  const navigate = useNavigate();
  const reducedMotion = useReducedMotion();
  const selectedDateKey = useHubStore((state) => state.selectedDateKey) || formatDateForApi(normalizeDate(new Date()));
  const setSelectedDateKey = useHubStore((state) => state.setSelectedDateKey);
  const selectedDate = parseDateKey(selectedDateKey);

  React.useEffect(() => {
    if (!useHubStore.getState().selectedDateKey) {
      setSelectedDateKey(selectedDateKey);
    }
  }, [selectedDateKey, setSelectedDateKey]);

  const {model, isLoading, isError, refetch, holiday, personalError} = useScheduleQuery(selectedDate);
  const [meeting, setMeeting] = React.useState<Meeting | null>(null);

  const roomMap = new Map<string, RoomSummary>();
  for (const slot of model.slots) {
    for (const {roomId, roomName, floor, capacity, coverImageUrl, isAvailable, isPast} of slot.rooms) {
      if (meeting && capacity < meeting.seats) continue;
      const row: RoomSummary = roomMap.get(roomId) ?? {roomId, roomName, floor, capacity, coverImageUrl, times: [], suggestion: null};
      if (isAvailable && !isPast) row.times.push(slot.time);
      roomMap.set(roomId, row);
    }
  }
  let visibleRooms = Array.from(roomMap.values());
  if (meeting) {
    for (const room of visibleRooms) room.suggestion = firstWindow(room.roomId, room.times, meeting);
    visibleRooms = visibleRooms.filter(room => room.suggestion).sort((a, b) =>
      a.suggestion!.start.localeCompare(b.suggestion!.start) || a.capacity - b.capacity);
  }
  const openRoom = (room: RoomSummary) => {
    useHubStore.getState().enterRoom(room.roomId, room.suggestion);
    void navigate({to: '/schedule/room/$roomId', params: {roomId: room.roomId}});
  };
  const [brokenImageRooms, setBrokenImageRooms] = React.useState<Record<string, boolean>>({});

  return (
    <div className="h-full w-full overflow-y-auto p-6 pb-32 md:p-12 md:pb-32">
      <SeoMeta
        title="Бронирование переговорных комнат | RoomFlow"
        description="Актуальное расписание переговорных комнат и быстрый выбор свободных слотов."
        url={absoluteUrl('/schedule')}
      />
      <div className="mx-auto mb-8 flex max-w-7xl flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-foreground md:text-5xl">{t('hub.title')}</h1>
          <p className="mt-2 text-lg text-muted-foreground">{t('hub.subtitle')}</p>
          <MeetingFilter value={meeting} onChange={setMeeting} />
        </div>

        <DateNavigator selectedDate={selectedDate} onSelect={(date) => setSelectedDateKey(formatDateForApi(date))} />
      </div>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {personalError && <p className="col-span-full text-sm text-warning">{t('meeting.check')}</p>}
        {isLoading ? <div role="status" className="text-foreground">{t('hub.loading')}</div>
          : isError ? <div role="alert" className="col-span-full text-foreground">
            {t('roomDetail.errorSchedule')} <button className="ml-2 text-primary" onClick={() => void refetch()}>{t('common.retry')}</button>
          </div>
          : holiday || !visibleRooms.length ? <p role="status" className="col-span-full text-muted-foreground">
            {t(holiday ? 'booking.disable.holiday' : meeting ? 'meeting.noMatch' : 'meeting.none')}
          </p>
          : visibleRooms.map((room) => (
          <motion.div
            key={room.roomId}
            layoutId={`room-card-${room.roomId}`}
            layout="position"
            transition={{type: 'spring', stiffness: 280, damping: 24}}
            style={{borderRadius: 32}}
            data-room-id={room.roomId}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openRoom(room);
              }
            }}
            onClick={() => openRoom(room)}
            whileHover={{y: -4}}
            whileTap={{scale: 0.985}}
            className="group relative flex cursor-pointer flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-card/40 p-2 shadow-soft backdrop-blur-3xl transition-colors hover:border-primary/30 hover:bg-card/60"
          >
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[1.5rem] bg-white/5">
              {room.coverImageUrl && !brokenImageRooms[room.roomId] ? (
                <motion.img
                  src={room.coverImageUrl}
                  alt={`${room.roomName} ${t('room.imageAlt')}`}
                  loading="lazy"
                  decoding="async"
                  initial={reducedMotion ? false : {opacity: 0}}
                  animate={{opacity: 1}}
                  transition={{duration: 0.22, ease: 'easeOut'}}
                  onError={() => setBrokenImageRooms((state) => ({...state, [room.roomId]: true}))}
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center text-muted-foreground opacity-50">
                  <ImageIcon size={32} className="mb-2" />
                  <span className="text-xs">{t('room.imageUnavailable')}</span>
                </div>
              )}
              
              <div className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full border border-white/20 bg-background/70 px-2.5 py-1 text-[11px] font-semibold text-foreground backdrop-blur-md shadow-lg">
                {room.times.length > 0 ? (
                  <>
                    <span className="flex h-2 w-2 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                    {t('schedule.status.free')}
                  </>
                ) : (
                  <>
                    <span className="flex h-2 w-2 rounded-full bg-red-400 shadow-[0_0_8px_rgba(248,113,113,0.8)]" />
                    {t('schedule.status.busy')}
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-1 flex-col justify-between px-3 pb-3 pt-4">
              <div>
                <motion.h3
                  layoutId={`room-title-${room.roomId}`}
                  transition={motionTokens.card}
                  className="text-xl font-bold text-foreground transition-colors group-hover:text-primary"
                >
                  {room.roomName}
                </motion.h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {room.times.length > 0 ? (
                    <span className="font-medium text-emerald-400/90 [.light_&]:text-emerald-700">{room.suggestion
                      ? room.suggestion.start + ' – ' + room.suggestion.end
                      : t('meeting.free', {n: room.times.length})}</span>
                  ) : (
                    <span className="font-medium text-red-400/90">{t('meeting.busy')}</span>
                  )}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors group-hover:bg-white/10">
                  <Users size={14} className="text-primary/70" /> {room.capacity}
                </span>
                <span className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors group-hover:bg-white/10">
                  <Layers size={14} className="text-primary/70" /> {t('meeting.floor', {n: room.floor})}
                </span>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default HubLayer;
