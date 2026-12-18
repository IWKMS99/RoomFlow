import {useAuth} from '../../context/useAuth';
import {useMyBookingsQuery} from './useMyBookingsQuery';
import {useHolidaysQuery} from './useHolidaysQuery';
import {useQuery} from '@tanstack/react-query';
import {fetchSchedule} from '../api';
import {queryKeys} from '../queryKeys';
import {createScheduleViewModel} from '../../features/schedule/lib/scheduleViewModel';
import {formatDateForApi} from '../../lib/datetime/dateKey';

export const SCHEDULE_STALE_TIME = 30_000;
export const SCHEDULE_GC_TIME = 10 * 60_000;
export const SCHEDULE_REFETCH_INTERVAL = 10_000;

export const useScheduleQuery = (selectedDate: Date) => {
  const {isAuthenticated} = useAuth();
  const personal = useMyBookingsQuery(isAuthenticated);
  const holidays = useHolidaysQuery(selectedDate.getFullYear());
  const dateKey = formatDateForApi(selectedDate);

  const query = useQuery({
    queryKey: queryKeys.schedule(dateKey),
    queryFn: () => fetchSchedule(dateKey),
    staleTime: SCHEDULE_STALE_TIME,
    gcTime: SCHEDULE_GC_TIME,
    refetchInterval: SCHEDULE_REFETCH_INTERVAL,
    refetchIntervalInBackground: true,
  });

  const holiday = holidays.data?.some(item => item.date === dateKey) ?? false;
  const pending = query.isLoading || holidays.isLoading || (isAuthenticated && personal.isLoading);
  const model = createScheduleViewModel(pending ? null : query.data ?? null, selectedDate,
    isAuthenticated ? personal.data : undefined, holiday);

  return {
    ...query,
    isLoading: pending,
    holiday,
    personalError: isAuthenticated && personal.isError,
    dateKey,
    model,
  };
};
