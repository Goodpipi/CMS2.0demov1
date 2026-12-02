import { Funnel } from 'lucide-react';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger,
} from './ui/dropdown-menu';
import {
  MODIFICATION_TASK_FILTERS, MODIFICATION_TASK_STATUS_LABEL, type ModificationTask, type ModificationTaskFilter,
} from '@/lib/modificationTasks';

interface TaskStatusFilterProps {
  tasks: readonly ModificationTask[];
  value: ModificationTaskFilter;
  onChange: (value: ModificationTaskFilter) => void;
}

export function TaskStatusFilter({ tasks, value, onChange }: TaskStatusFilterProps) {
  const selected = value === 'all' ? '' : MODIFICATION_TASK_STATUS_LABEL[value];
  const label = selected ? `任务状态筛选：${selected}` : '任务状态筛选';
  const counts = { all: tasks.length, running: 0, completed: 0, cancelled: 0 };
  for (const task of tasks) counts[task.status]++;

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button type="button" className="creator-task-filter-trigger" data-action="quiet"
          data-filtered={Boolean(selected)} data-icon-only={selected ? undefined : true}
          aria-label={label} title={label}>
          <Funnel size={15} aria-hidden />
          {selected && <span>{selected}</span>}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="creator-task-filter-menu" aria-label="任务状态筛选"
        align="end" sideOffset={4} collisionPadding={8}>
        <DropdownMenuRadioGroup value={value}>
          {MODIFICATION_TASK_FILTERS.map(({ key, label: optionLabel }) => (
            <DropdownMenuRadioItem key={key} value={key} textValue={optionLabel}
              onSelect={() => onChange(key)}>
              {optionLabel}
              <span className="creator-task-filter-count">{counts[key]}</span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
