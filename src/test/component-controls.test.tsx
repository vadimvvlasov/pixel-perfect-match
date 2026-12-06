import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import { DatesInput } from '@/components/fields/DatesInput';
import { SidePanel } from '@/components/fields/SidePanel';
import { MapChrome } from '@/components/fields/MapChrome';
import { MapPalette } from '@/components/fields/MapPalette';
import { RequestDatePicker } from '@/components/fields/RequestDatePicker';
import { SubmitArea } from '@/components/fields/SubmitArea';
import { ru } from '@/i18n/ru';

vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
HTMLElement.prototype.scrollIntoView = vi.fn();

afterEach(cleanup);
it('DatesInput disables intervals when the flag is off', () => {
  const onInterval = vi.fn();
  render(<TooltipProvider><DatesInput interval={false} intervalsEnabled={false} date='2021-07-15' start='2021-03-01' end='2021-09-30' error={null} onInterval={onInterval} onDate={() => {}} onRange={() => {}} /></TooltipProvider>);
  const choice = screen.getByRole('radio', { name: ru.interval });
  expect(choice).toBeDisabled();
  fireEvent.click(choice);
  expect(onInterval).not.toHaveBeenCalled();
});
it('DatesInput presets use March 1 through September 30', () => {
  const onRange = vi.fn();
  render(<TooltipProvider><DatesInput interval intervalsEnabled date='2021-07-15' start='2021-01-01' end='2021-12-31' error={null} onInterval={() => {}} onDate={() => {}} onRange={onRange} /></TooltipProvider>);
  fireEvent.click(screen.getByRole('button', { name: ru.season(2021) }));
  expect(onRange).toHaveBeenCalledWith('2021-03-01', '2021-09-30');
});
it('SidePanel toggles collapse and mobile snap', () => {
  const onCollapse = vi.fn(), onSnap = vi.fn();
  render(<SidePanel collapsed={false} snap='half' email='member@example.com' onCollapse={onCollapse} onSnap={onSnap} onNew={() => {}}><span /></SidePanel>);
  fireEvent.click(screen.getByRole('button', { name: ru.collapse }));
  expect(onCollapse).toHaveBeenCalledWith(true);
  fireEvent.click(screen.getByRole('button', { name: ru.expand }));
  expect(onSnap).toHaveBeenCalledWith('full');
});
it('MapChrome delegates relative zoom and toggles the fields layer', () => {
  const onZoom = vi.fn(), onToggleLayer = vi.fn();
  render(<MapChrome scenario={null} layers={{ fields: true, cells: true, labels: true }} layersOpen legend={{ fields: false, cells: false, selected: false }} lat={42} zoom={6} onZoom={onZoom} onSearch={() => {}} onHelp={() => {}} onLocate={() => {}} onLayersOpen={() => {}} onToggleLayer={onToggleLayer} />);
  fireEvent.click(screen.getByRole('button', { name: ru.zoomIn }));
  fireEvent.click(screen.getByRole('button', { name: ru.zoomOut }));
  expect(onZoom.mock.calls).toEqual([[1], [-1]]);
  fireEvent.click(screen.getByRole('checkbox', { name: ru.fieldLayer }));
  expect(onToggleLayer).toHaveBeenCalledWith('fields');
});
it('MapPalette delegates the coordinate command', () => {
  const onGo = vi.fn();
  render(<MapPalette open search='44.9, -90.7' onSearch={() => {}} onClose={() => {}} onGo={onGo} jobs={[]} onJob={() => {}} />);
  fireEvent.click(screen.getByRole('option', { name: ru.go }));
  expect(onGo).toHaveBeenCalledOnce();
});
it('RequestDatePicker changes the selected date', () => {
  const onStart = vi.fn();
  render(<RequestDatePicker start='2021-07-15' onStart={onStart} />);
  fireEvent.click(screen.getByRole('button', { name: ru.date }));
  const day = new Date('2021-07-16T12:00:00').toLocaleDateString();
  const calendarDay = document.querySelector<HTMLButtonElement>(`button[data-day="${day}"]`);
  if (!calendarDay) throw new Error('Calendar day missing');
  fireEvent.click(calendarDay);
  expect(onStart).toHaveBeenCalledWith('2021-07-16');
});
it('SubmitArea cannot submit while a job is running', () => {
  const onSubmit = vi.fn();
  render(<TooltipProvider><SubmitArea disabledReason={ru.calculating} running busy={false} error={null} dateError={null} onSubmit={onSubmit} /></TooltipProvider>);
  fireEvent.click(screen.getByTestId('submit'));
  expect(onSubmit).not.toHaveBeenCalled();
  expect(screen.getByTestId('submit')).toBeDisabled();
});
