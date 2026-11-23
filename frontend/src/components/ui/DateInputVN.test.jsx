import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React, { useState } from 'react';
import { DateInputVN } from './DateInputVN.jsx';

function ControlledDateInput(props) {
  const [value, setValue] = useState(props.initialValue ?? '');
  return (
    <DateInputVN
      {...props}
      value={value}
      onChange={(nextVal) => {
        setValue(nextVal);
        props.onChange?.(nextVal);
      }}
    />
  );
}

describe('DateInputVN', () => {
  it('renders YYYY-MM-DD value in dd/mm/yyyy format', () => {
    render(
      <DateInputVN
        id="test-date"
        value="2026-11-23"
        onChange={vi.fn()}
        ariaLabel="Ngày kiểm thử"
      />
    );

    const textInput = screen.getByLabelText('Ngày kiểm thử');
    expect(textInput).toHaveValue('23/11/2026');
  });

  it('parses valid typed dd/mm/yyyy and calls onChange with YYYY-MM-DD', () => {
    const handleChange = vi.fn();
    render(
      <ControlledDateInput
        id="deadline"
        initialValue="2026-11-23"
        onChange={handleChange}
        ariaLabel="Hạn hoàn thành"
      />
    );

    const textInput = screen.getByLabelText('Hạn hoàn thành');
    fireEvent.change(textInput, { target: { value: '25/11/2026' } });

    expect(handleChange).toHaveBeenCalledWith('2026-11-25');
    expect(textInput).toHaveValue('25/11/2026');
  });

  it('normalizes single-digit day/month to 2-digit dd/mm/yyyy on blur', () => {
    const handleChange = vi.fn();
    render(
      <ControlledDateInput
        id="start-date"
        initialValue=""
        onChange={handleChange}
        ariaLabel="Ngày bắt đầu"
      />
    );

    const textInput = screen.getByLabelText('Ngày bắt đầu');
    fireEvent.change(textInput, { target: { value: '5/11/2026' } });
    expect(handleChange).toHaveBeenCalledWith('2026-11-05');

    fireEvent.blur(textInput);
    expect(textInput).toHaveValue('05/11/2026');
  });

  it('propagates invalid calendar dates as raw text (never rolling over) and keeps invalid text visible on blur without corrupting native picker', () => {
    const handleChange = vi.fn();
    render(
      <ControlledDateInput
        id="deadline"
        initialValue="2026-11-23"
        onChange={handleChange}
        ariaLabel="Hạn hoàn thành"
      />
    );

    const textInput = screen.getByLabelText('Hạn hoàn thành');
    const picker = screen.getByTestId('deadline-picker');

    for (const badDate of ['31/02/2026', '29/02/2026', '31/04/2026', '15/13/2026', '00/11/2026', '25/11/20']) {
      handleChange.mockClear();
      fireEvent.change(textInput, { target: { value: badDate } });
      expect(handleChange).toHaveBeenCalledWith(badDate);
      expect(picker).toHaveValue('');
      fireEvent.blur(textInput);
      expect(textInput).toHaveValue(badDate);
    }
  });

  it('calls onChange with empty string when input is cleared', () => {
    const handleChange = vi.fn();
    render(
      <ControlledDateInput
        id="start-date"
        initialValue="2026-11-23"
        onChange={handleChange}
        ariaLabel="Ngày bắt đầu"
      />
    );

    const textInput = screen.getByLabelText('Ngày bắt đầu');
    fireEvent.change(textInput, { target: { value: '' } });

    expect(handleChange).toHaveBeenCalledWith('');
    expect(textInput).toHaveValue('');
  });

  it('syncs display to dd/mm/yyyy when native date picker changes and forwards min/max attributes', () => {
    const handleChange = vi.fn();
    render(
      <ControlledDateInput
        id="task-deadline"
        initialValue="2026-11-24"
        min="2026-11-24"
        max="2026-12-31"
        onChange={handleChange}
        ariaLabel="Hạn hoàn thành"
      />
    );

    const picker = screen.getByTestId('task-deadline-picker');
    expect(picker).toHaveAttribute('type', 'date');
    expect(picker).toHaveAttribute('min', '2026-11-24');
    expect(picker).toHaveAttribute('max', '2026-12-31');

    fireEvent.change(picker, { target: { value: '2026-11-28' } });

    expect(handleChange).toHaveBeenCalledWith('2026-11-28');
    expect(screen.getByLabelText('Hạn hoàn thành')).toHaveValue('28/11/2026');
  });

  it('triggers picker showPicker when calendar icon button is clicked', () => {
    render(
      <DateInputVN
        id="task-deadline"
        value="2026-11-24"
        onChange={vi.fn()}
        ariaLabel="Hạn hoàn thành"
      />
    );

    const picker = screen.getByTestId('task-deadline-picker');
    const showPickerSpy = vi.fn();
    picker.showPicker = showPickerSpy;

    const calendarButton = screen.getByRole('button', { name: /Chọn ngày từ lịch/i });
    fireEvent.click(calendarButton);

    expect(showPickerSpy).toHaveBeenCalledTimes(1);
  });
});
