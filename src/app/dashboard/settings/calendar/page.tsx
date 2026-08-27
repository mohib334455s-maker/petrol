'use client';

import { useState } from 'react';
import { PageHeader } from '@/components/shared/page-header';
import {
  SettingsCard,
  SettingsField,
  SettingsSaveBar,
  SettingsSection,
} from '@/components/settings/settings-kit';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { useI18n, useUiStore } from '@/lib/i18n/store';
import { pushUndo } from '@/lib/admin/undo-stack';

export default function CalendarSettingsPage() {
  const { tx } = useI18n();
  const calendarType = useUiStore((s) => s.calendarType);
  const setCalendarType = useUiStore((s) => s.setCalendarType);
  const [calendar, setCalendar] = useState(calendarType);
  const [dateFormat, setDateFormat] = useState('yyyy/MM/dd');
  const [showAlternate, setShowAlternate] = useState(true);
  const [firstDay, setFirstDay] = useState('6'); // Saturday
  const [timeFormat, setTimeFormat] = useState('24');
  const [timezone, setTimezone] = useState('Asia/Kabul');
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const mark = () => setDirty(true);

  const save = () => {
    const prev = calendarType;
    setCalendarType(calendar);
    pushUndo({
      label: tx('تقویم', 'Calendar'),
      module: 'settings.calendar',
      undo: () => setCalendarType(prev),
      redo: () => setCalendarType(calendar),
    });
    setDirty(false);
    setMsg(
      tx(
        `تقویم پیش‌فرض: ${prev} → ${calendar}`,
        `Default calendar: ${prev} → ${calendar}`
      )
    );
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: tx('تنظیمات', 'Settings'), href: '/dashboard/settings' }]}
        title={tx('تاریخ و تقویم', 'Date & calendar')}
        description={tx(
          'پیش‌فرض شمسی — جستجو هر دو فرمت را می‌فهمد',
          'Default Jalali — search understands both formats'
        )}
      />

      <SettingsSection title={tx('تنظیمات تاریخ', 'Date settings')}>
        <div className="grid gap-3 md:grid-cols-2">
          <SettingsCard
            title={tx('تقویم پیش‌فرض', 'Default calendar')}
            description={tx('برای کل UI و اسناد', 'For UI and documents')}
            scope="USER"
          >
            <SettingsField label={tx('تقویم', 'Calendar')}>
              <Select
                value={calendar}
                onChange={(e) => {
                  setCalendar(e.target.value as 'jalali' | 'gregorian');
                  mark();
                }}
              >
                <option value="jalali">{tx('شمسی (پیش‌فرض)', 'Jalali (default)')}</option>
                <option value="gregorian">{tx('میلادی', 'Gregorian')}</option>
              </Select>
            </SettingsField>
          </SettingsCard>

          <SettingsCard
            title={tx('فرمت تاریخ', 'Date format')}
            description={tx('فرمت نمایش تاریخ اسناد', 'Document date display format')}
            scope="USER"
          >
            <SettingsField label="Format" hint={tx('تاریخ اسناد و راپور', 'Documents & reports')}>
              <Input
                value={dateFormat}
                onChange={(e) => {
                  setDateFormat(e.target.value);
                  mark();
                }}
              />
            </SettingsField>
          </SettingsCard>

          <SettingsCard
            title={tx('نمایش تاریخ میلادی', 'Show Gregorian alternate')}
            description={tx('نمایش معادل تاریخ در جزئیات مهم', 'Show alternate date on key details')}
            scope="USER"
          >
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={showAlternate}
                onChange={(e) => {
                  setShowAlternate(e.target.checked);
                  mark();
                }}
              />
              {tx('نمایش تاریخ معادل', 'Show alternate date')}
            </label>
          </SettingsCard>

          <SettingsCard title={tx('هفته و زمان', 'Week & time')} scope="USER">
            <div className="grid gap-3">
              <SettingsField label={tx('اولین روز هفته', 'First day of week')}>
                <Select
                  value={firstDay}
                  onChange={(e) => {
                    setFirstDay(e.target.value);
                    mark();
                  }}
                >
                  <option value="6">{tx('شنبه', 'Saturday')}</option>
                  <option value="0">{tx('یکشنبه', 'Sunday')}</option>
                  <option value="1">{tx('دوشنبه', 'Monday')}</option>
                </Select>
              </SettingsField>
              <SettingsField label={tx('فرمت ساعت', 'Time format')}>
                <Select
                  value={timeFormat}
                  onChange={(e) => {
                    setTimeFormat(e.target.value);
                    mark();
                  }}
                >
                  <option value="24">24h</option>
                  <option value="12">12h</option>
                </Select>
              </SettingsField>
              <SettingsField label={tx('منطقه زمانی', 'Timezone')}>
                <Input
                  value={timezone}
                  onChange={(e) => {
                    setTimezone(e.target.value);
                    mark();
                  }}
                />
              </SettingsField>
            </div>
          </SettingsCard>
        </div>
      </SettingsSection>

      <SettingsSaveBar dirty={dirty} onSave={save} message={msg} onReset={() => {
        setCalendar('jalali');
        setDateFormat('yyyy/MM/dd');
        setShowAlternate(true);
        setDirty(true);
      }} />
    </div>
  );
}
