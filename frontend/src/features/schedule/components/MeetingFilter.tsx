import {useState} from 'react';
import {useTranslation} from 'react-i18next';
import {SlidersHorizontal, X} from 'lucide-react';
import {BOOKING_BOUNDARY_POINTS, SLOT_INTERVAL_MINUTES} from '../../booking/lib/bookingConstants';
import {maxSlots, type Meeting} from '../lib/meeting';

type Props = {value: Meeting | null; onChange: (value: Meeting | null) => void};
const defaults = {seats: 2, duration: 60, after: '09:00'};
const inputClass = 'w-full min-w-0 rounded-xl border border-white/10 bg-background/60 px-2 py-2.5 text-sm text-foreground outline-none focus:border-primary/70';

export default function MeetingFilter({value, onChange}: Props) {
  const {t} = useTranslation();
  const [open, setOpen] = useState(false);
  const [meeting, setMeeting] = useState(defaults);

  return (
    <div className="mt-3">
      <div className="inline-flex max-w-full items-center gap-1 rounded-2xl border border-white/10 bg-card/40 p-1 text-sm shadow-soft backdrop-blur-2xl">
        <button type="button" aria-expanded={open} aria-controls="meeting-form" onClick={() => {
          if (!open) setMeeting(value ?? defaults);
          setOpen(!open);
        }} className="flex items-center gap-2 rounded-xl px-3 py-2 font-medium text-foreground hover:bg-white/10">
          <SlidersHorizontal size={16} className="text-primary" />
          {value ? t('meeting.summary', {...value}) : t('meeting.filter')}
        </button>
        {value && <button type="button" aria-label={t('common.reset')} className="rounded-xl p-2 text-muted-foreground hover:bg-white/10" onClick={() => {
          onChange(null);
          setOpen(false);
        }}><X size={16} /></button>}
      </div>
      {open && <form id="meeting-form" className="mt-3 grid grid-cols-2 items-end gap-3 rounded-3xl border border-white/10 bg-card/60 p-4 text-xs text-muted-foreground shadow-soft backdrop-blur-3xl sm:grid-cols-4 lg:max-w-lg"
        onSubmit={e => {e.preventDefault(); onChange(meeting); setOpen(false);}}>
        <label className="grid gap-1.5">{t('meeting.seats')}
          <input className={inputClass} type="number" min="1" max="999" required value={meeting.seats || ''}
            onChange={e => setMeeting({...meeting, seats: Number(e.target.value)})} />
        </label>
        <label className="grid gap-1.5">{t('meeting.after')}
          <select className={inputClass} value={meeting.after} onChange={e => setMeeting({...meeting, after: e.target.value})}>
            {BOOKING_BOUNDARY_POINTS.slice(0,-1).map(time => <option key={time} className="bg-background">{time}</option>)}
          </select>
        </label>
        <label className="grid gap-1.5">{t('meeting.duration')}
          <select className={inputClass} value={meeting.duration} onChange={e => setMeeting({...meeting, duration: Number(e.target.value)})}>
            {Array.from({length: maxSlots}, (_, i) => (i+1)*SLOT_INTERVAL_MINUTES).map(n =>
              <option key={n} value={n} className="bg-background">{t('meeting.minutes',{n})}</option>)}
          </select>
        </label>
        <button type="submit" className="min-h-10 rounded-xl border border-primary/40 bg-primary/85 px-2 font-bold text-primary-foreground hover:bg-primary">{t('meeting.apply')}</button>
      </form>}
    </div>
  );
}
