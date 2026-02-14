import React from 'react';
import { Card } from '../ui/Card';
import { Clock, User } from 'lucide-react';
import type { Task } from '../../types';

interface TaskCardProps {
    task: Task;
    onClick?: () => void;
}

const priorityColors = {
    LOW: 'border-l-gray-400 bg-gray-50 dark:bg-gray-800',
    MEDIUM: 'border-l-blue-500 bg-blue-50 dark:bg-blue-900/20',
    HIGH: 'border-l-orange-500 bg-orange-50 dark:bg-orange-900/20',
    URGENT: 'border-l-red-500 bg-red-50 dark:bg-red-900/20',
};

const priorityTextColors = {
    LOW: 'text-gray-600 dark:text-gray-400',
    MEDIUM: 'text-blue-600 dark:text-blue-400',
    HIGH: 'text-orange-600 dark:text-orange-400',
    URGENT: 'text-red-600 dark:text-red-400',
};

export const TaskCard: React.FC<TaskCardProps> = ({ task, onClick }) => {
    return (
        <div onClick={onClick} className="cursor-pointer">
            <Card
                className={`p-4 border-l-4 hover:shadow-md transition-shadow ${priorityColors[task.priority as keyof typeof priorityColors] || priorityColors.MEDIUM
                    }`}
            >
                <div className="space-y-2">
                    <h4 className="font-medium text-gray-900 dark:text-white line-clamp-2">
                        {task.title}
                    </h4>

                    {task.description && (
                        <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2">
                            {task.description}
                        </p>
                    )}

                    <div className="flex items-center justify-between pt-2">
                        <span
                            className={`text-xs font-medium px-2 py-1 rounded ${priorityTextColors[task.priority as keyof typeof priorityTextColors] || priorityTextColors.MEDIUM
                                }`}
                        >
                            {task.priority}
                        </span>

                        <div className="flex items-center gap-2">
                            {task.dueDate && (
                                <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                                    <Clock className="w-3 h-3" />
                                    {new Date(task.dueDate).toLocaleDateString()}
                                </div>
                            )}

                            {task.assigneeId && (
                                <div className="w-6 h-6 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-white text-xs font-medium">
                                    <User className="w-3 h-3" />
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </Card>
        </div>
    );
};
