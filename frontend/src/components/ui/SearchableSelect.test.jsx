import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React, { useState } from 'react';
import { SearchableSelect } from './SearchableSelect.jsx';
import { MultiSearchableSelect } from './MultiSearchableSelect.jsx';

const TASK_TYPE_OPTIONS = [
  { value: '1', label: 'Hoá đơn', sublabel: 'Xuất hoá đơn VAT' },
  { value: '2', label: 'Hợp đồng', sublabel: 'Soạn thảo hợp đồng' },
  { value: '3', label: 'Hỗ trợ kỹ thuật', sublabel: 'Fix bug hệ thống' },
];

const EMPLOYEE_OPTIONS = [
  { value: 'BLC-001', label: 'Hiệp Nguyễn', sublabel: 'IT - Dev' },
  { value: 'BLC-002', label: 'Đào Trường', sublabel: 'Sale - Manager' },
  { value: 'BLC-003', label: 'Duy Anh', sublabel: 'Finance - Staff' },
];

describe('SearchableSelect', () => {
  it('filters Vietnamese options accent-insensitively ("hoa don" -> "Hoá đơn", "hiep" -> "Hiệp Nguyễn") and selects an option', () => {
    const handleChange = vi.fn();

    render(
      <SearchableSelect
        id="task-type-select"
        ariaLabel="Loại công việc"
        options={TASK_TYPE_OPTIONS}
        value=""
        onChange={handleChange}
        placeholder="Chọn loại công việc"
        searchPlaceholder="Tìm nhanh loại công việc..."
      />
    );

    const trigger = screen.getByRole('button', { name: /Loại công việc/i });
    expect(trigger).toHaveTextContent('Chọn loại công việc');

    fireEvent.click(trigger);

    const searchInput = screen.getByPlaceholderText('Tìm nhanh loại công việc...');
    expect(searchInput).toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: 'hoa don' } });

    expect(screen.getByRole('option', { name: /Hoá đơn/i })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Hợp đồng/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('option', { name: /Hoá đơn/i }));

    expect(handleChange).toHaveBeenCalledWith('1');
    expect(screen.queryByPlaceholderText('Tìm nhanh loại công việc...')).not.toBeInTheDocument();
  });

  it('matches Vietnamese đ/Đ without accents ("dao truong" -> "Đào Trường", "hiep" -> "Hiệp Nguyễn")', () => {
    render(
      <SearchableSelect
        id="assignee-select"
        ariaLabel="Người thực hiện"
        options={EMPLOYEE_OPTIONS}
        value="BLC-001"
        onChange={vi.fn()}
        searchPlaceholder="Tìm nhân viên..."
      />
    );

    const trigger = screen.getByRole('button', { name: /Người thực hiện/i });
    expect(trigger).toHaveTextContent('Hiệp Nguyễn');

    fireEvent.click(trigger);

    const searchInput = screen.getByPlaceholderText('Tìm nhân viên...');
    fireEvent.change(searchInput, { target: { value: 'dao truong' } });

    expect(screen.getByRole('option', { name: /Đào Trường/i })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Hiệp Nguyễn/i })).not.toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: 'hiep' } });
    expect(screen.getByRole('option', { name: /Hiệp Nguyễn/i })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Đào Trường/i })).not.toBeInTheDocument();
  });

  it('supports allowClear with clearLabel and closes on Escape or outside click', () => {
    const handleChange = vi.fn();

    render(
      <div>
        <SearchableSelect
          id="supervisor-select"
          ariaLabel="Người giám sát"
          options={EMPLOYEE_OPTIONS}
          value="BLC-002"
          onChange={handleChange}
          allowClear
          clearLabel="Không có"
          searchPlaceholder="Tìm người giám sát..."
        />
        <button type="button">Outside Element</button>
      </div>
    );

    const trigger = screen.getByRole('button', { name: /Người giám sát/i });
    fireEvent.click(trigger);

    // Close on Escape
    expect(screen.getByPlaceholderText('Tìm người giám sát...')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByPlaceholderText('Tìm người giám sát...')).not.toBeInTheDocument();

    // Open and close on outside click
    fireEvent.click(trigger);
    expect(screen.getByPlaceholderText('Tìm người giám sát...')).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole('button', { name: 'Outside Element' }));
    expect(screen.queryByPlaceholderText('Tìm người giám sát...')).not.toBeInTheDocument();

    // Open and select clearLabel
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('option', { name: /Không có/i }));
    expect(handleChange).toHaveBeenCalledWith('');
  });
});

describe('MultiSearchableSelect', () => {
  function ControlledMultiSelect({ initialValue = [], onChangeSpy }) {
    const [selected, setSelected] = useState(initialValue);
    return (
      <div>
        <MultiSearchableSelect
          id="collaborators-select"
          ariaLabel="Người phối hợp"
          options={EMPLOYEE_OPTIONS}
          value={selected}
          onChange={(next) => {
            setSelected(next);
            onChangeSpy?.(next);
          }}
          placeholder="Chọn người phối hợp"
          searchPlaceholder="Tìm người phối hợp..."
        />
        <button type="button">Outside Button</button>
      </div>
    );
  }

  it('filters accent-insensitively, toggles multiple selections, removes tags, and closes on Escape or outside click', () => {
    const onChangeSpy = vi.fn();
    render(<ControlledMultiSelect onChangeSpy={onChangeSpy} />);

    const trigger = screen.getByRole('button', { name: /Người phối hợp/i });
    fireEvent.click(trigger);

    const searchInput = screen.getByPlaceholderText('Tìm người phối hợp...');
    fireEvent.change(searchInput, { target: { value: 'hiep' } });

    expect(screen.getByRole('option', { name: /Hiệp Nguyễn/i })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Duy Anh/i })).not.toBeInTheDocument();

    // Select Hiệp Nguyễn
    fireEvent.click(screen.getByRole('option', { name: /Hiệp Nguyễn/i }));
    expect(onChangeSpy).toHaveBeenLastCalledWith(['BLC-001']);

    // Filter and select Duy Anh
    fireEvent.change(searchInput, { target: { value: 'duy anh' } });
    fireEvent.click(screen.getByRole('option', { name: /Duy Anh/i }));
    expect(onChangeSpy).toHaveBeenLastCalledWith(['BLC-001', 'BLC-003']);

    // Close on Escape
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByPlaceholderText('Tìm người phối hợp...')).not.toBeInTheDocument();

    // Both selected chips rendered, remove Hiệp Nguyễn via chip remove button
    expect(screen.getByText('Hiệp Nguyễn')).toBeInTheDocument();
    expect(screen.getByText('Duy Anh')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Xóa Hiệp Nguyễn/i }));
    expect(onChangeSpy).toHaveBeenLastCalledWith(['BLC-003']);
    expect(screen.queryByText('Hiệp Nguyễn')).not.toBeInTheDocument();

    // Open and close via outside click
    fireEvent.click(trigger);
    expect(screen.getByPlaceholderText('Tìm người phối hợp...')).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole('button', { name: 'Outside Button' }));
    expect(screen.queryByPlaceholderText('Tìm người phối hợp...')).not.toBeInTheDocument();
  });
});
