export const DEPT_OPTIONS = [
  { value: 'BoD', label: 'BoD' },
  { value: 'IT', label: 'IT' },
  { value: 'Sale', label: 'Sale' },
  { value: 'Finance', label: 'Finance' },
];

export const ROLE_OPTIONS = [
  { value: 'BoD', label: 'BoD' },
  { value: 'Manager', label: 'Manager' },
  { value: 'Dev', label: 'Dev' },
  { value: 'Sale', label: 'Sale' },
  { value: 'IT_Support', label: 'IT Support' },
  { value: 'Staff', label: 'Staff' },
  { value: 'Finance', label: 'Finance' },
  { value: 'Marketing', label: 'Marketing' },
];

export const STATUS_OPTIONS = [
  { value: 'Active', label: 'Active' },
  { value: 'Locked', label: 'Locked' },
];

const ROLE_LABEL_MAP = ROLE_OPTIONS.reduce((acc, option) => {
  acc[option.value] = option.label;
  return acc;
}, {});

const DEPT_LABEL_MAP = DEPT_OPTIONS.reduce((acc, option) => {
  acc[option.value] = option.label;
  return acc;
}, {});

export function getRoleLabel(role) {
  if (!role) return '';
  return ROLE_LABEL_MAP[role] || role;
}

export function getDeptLabel(dept) {
  if (!dept) return '';
  return DEPT_LABEL_MAP[dept] || dept;
}

export function getStatusBadgeClass(status) {
  if (status === 'Locked') {
    return 'bg-amber-50 text-amber-700 border border-amber-200';
  }
  return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
}
