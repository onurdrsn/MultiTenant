import React from 'react';
import type { Task } from '../../types';
import { useTranslation } from 'react-i18next';
import { useDroppable } from '@dnd-kit/core';
import { SortableTaskCard } from './SortableTaskCard';

interface KanbanColumnProps {
    status: string;
    tasks: Task[];
    onTaskClick?: (task: Task) => void;
}

const statusColors = {
    TODO: 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300',
    IN_PROGRESS: 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300',
    DONE: 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300',
    BLOCKED: 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300',
};

export const KanbanColumn: React.FC<KanbanColumnProps> = ({ status, tasks, onTaskClick }) => {
    const { t } = useTranslation();
    const { setNodeRef, isOver } = useDroppable({
        id: status,
    });

    const getStatusLabel = (status: string) => {
        const labels: Record<string, string> = {
            TODO: t('common.todo'),
            IN_PROGRESS: t('common.inProgress'),
            DONE: t('common.done'),
            BLOCKED: t('common.blocked'),
        };
        return labels[status] || status;
    };

    return (
        <div className="flex flex-col h-full">
            <div className={`px-4 py-3 rounded-t-lg ${statusColors[status as keyof typeof statusColors] || statusColors.TODO}`}>
                <h3 className="font-semibold flex items-center justify-between">
                    <span>{getStatusLabel(status)}</span>
                    <span className="text-sm font-normal opacity-75">{tasks.length}</span>
                </h3>
            </div>

            <div
                ref={setNodeRef}
                className={`scrollbar-thin flex-1 bg-gray-50 dark:bg-gray-900/50 rounded-b-lg p-4 space-y-3 min-h-[500px] max-h-[calc(100vh-300px)] overflow-y-auto transition-colors ${isOver ? 'ring-2 ring-primary-500 bg-primary-50 dark:bg-primary-900/20' : ''
                    }`}
            >
                {tasks.length === 0 ? (
                    <div className="flex items-center justify-center h-32 text-sm text-gray-400 dark:text-gray-600">
                        {t('dashboard.noTasks')}
                    </div>
                ) : (
                    tasks.map((task) => (
                        <SortableTaskCard
                            key={task.id}
                            task={task}
                            onClick={() => onTaskClick?.(task)}
                        />
                    ))
                )}
            </div>
        </div>
    );
};
