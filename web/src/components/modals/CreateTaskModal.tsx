import React, { useState, useEffect } from 'react';
import { Button } from '../ui/Button';
import { Alert } from '../ui/Alert';
import { useTranslation } from 'react-i18next';
import { Calendar, Flag, List, X } from 'lucide-react';

interface Project {
    id: string;
    name: string;
}

interface CreateTaskModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
    projects: Project[];
    defaultProjectId?: string;
}

const priorityConfig = {
    LOW: { label: 'Low', color: 'text-gray-600', bg: 'bg-gray-100 hover:bg-gray-200', icon: '🔵' },
    MEDIUM: { label: 'Medium', color: 'text-blue-600', bg: 'bg-blue-100 hover:bg-blue-200', icon: '🟡' },
    HIGH: { label: 'High', color: 'text-orange-600', bg: 'bg-orange-100 hover:bg-orange-200', icon: '🟠' },
    URGENT: { label: 'Urgent', color: 'text-red-600', bg: 'bg-red-100 hover:bg-red-200', icon: '🔴' },
};

export const CreateTaskModal: React.FC<CreateTaskModalProps> = ({
    isOpen,
    onClose,
    onSuccess,
    projects,
    defaultProjectId
}) => {
    const { t } = useTranslation();
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [projectId, setProjectId] = useState(defaultProjectId || '');
    const [priority, setPriority] = useState<keyof typeof priorityConfig>('MEDIUM');
    const [status, setStatus] = useState('TODO');
    const [dueDate, setDueDate] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // Reset form when modal opens
    useEffect(() => {
        if (isOpen) {
            setTitle('');
            setDescription('');
            setPriority('MEDIUM');
            setStatus('TODO');
            setDueDate('');
            setError('');

            // Set project ID
            if (defaultProjectId) {
                setProjectId(defaultProjectId);
            } else if (projects.length > 0) {
                setProjectId(projects[0].id);
            }
        }
    }, [isOpen, defaultProjectId, projects]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        if (!projectId) {
            setError(t('errors.selectProject'));
            setLoading(false);
            return;
        }

        try {
            const token = localStorage.getItem('token');
            const response = await fetch('/api/tasks', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    projectId,
                    title,
                    description,
                    priority,
                    status,
                    dueDate: dueDate || undefined
                })
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || t('errors.createTaskFailed'));
            }

            onSuccess();
            onClose();
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 overflow-y-auto">
            <div className="flex min-h-screen items-center justify-center p-4">
                {/* Backdrop */}
                <div
                    className="fixed inset-0 bg-black/50 transition-opacity"
                    onClick={onClose}
                />

                {/* Modal */}
                <div className="relative w-full max-w-2xl bg-white dark:bg-gray-800 rounded-lg shadow-xl">
                    {/* Header */}
                    <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
                        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                            {t('dashboard.createTask')}
                        </h2>
                        <button
                            onClick={onClose}
                            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    {projects.length === 0 ? (
                        <div className="px-6 py-8 text-center space-y-4">
                            <p className="text-gray-600 dark:text-gray-400">
                                {t('dashboard.noProjectsForTask')}
                            </p>
                            <Button variant="secondary" onClick={onClose}>
                                {t('common.close')}
                            </Button>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit}>
                            {/* Content */}
                            <div className="px-6 py-4 space-y-5 max-h-[calc(100vh-200px)] overflow-y-auto">
                                {error && <Alert variant="error">{error}</Alert>}

                                {/* Project Selector */}
                                <div>
                                    <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5 uppercase tracking-wide">
                                        {t('dashboard.project')} *
                                    </label>
                                    <select
                                        value={projectId}
                                        onChange={(e) => setProjectId(e.target.value)}
                                        className="w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                                        required
                                    >
                                        {projects.map((project) => (
                                            <option key={project.id} value={project.id}>
                                                {project.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {/* Task Title */}
                                <div>
                                    <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5 uppercase tracking-wide">
                                        {t('dashboard.taskTitle')} *
                                    </label>
                                    <input
                                        type="text"
                                        value={title}
                                        onChange={(e) => setTitle(e.target.value)}
                                        required
                                        placeholder={t('dashboard.taskTitlePlaceholder')}
                                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                                    />
                                </div>

                                {/* Description */}
                                <div>
                                    <label className="flex items-center gap-2 text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5 uppercase tracking-wide">
                                        <List className="w-3.5 h-3.5" />
                                        {t('dashboard.taskDescription')}
                                    </label>
                                    <textarea
                                        value={description}
                                        onChange={(e) => setDescription(e.target.value)}
                                        placeholder={t('dashboard.taskDescriptionPlaceholder')}
                                        rows={3}
                                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none"
                                    />
                                </div>

                                {/* Priority */}
                                <div>
                                    <label className="flex items-center gap-2 text-xs font-medium text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-wide">
                                        <Flag className="w-3.5 h-3.5" />
                                        {t('dashboard.priority')}
                                    </label>
                                    <div className="grid grid-cols-4 gap-2">
                                        {(Object.keys(priorityConfig) as Array<keyof typeof priorityConfig>).map((p) => (
                                            <button
                                                key={p}
                                                type="button"
                                                onClick={() => setPriority(p)}
                                                className={`px-3 py-2 rounded-md text-xs font-medium transition-all ${priority === p
                                                    ? `${priorityConfig[p].bg} ${priorityConfig[p].color} ring-2 ring-offset-1 ring-current`
                                                    : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600'
                                                    }`}
                                            >
                                                <span className="mr-1">{priorityConfig[p].icon}</span>
                                                {t(`common.${p.toLowerCase()}`)}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Status and Due Date */}
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5 uppercase tracking-wide">
                                            {t('dashboard.status')}
                                        </label>
                                        <select
                                            value={status}
                                            onChange={(e) => setStatus(e.target.value)}
                                            className="w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                                        >
                                            <option value="TODO">{t('common.todo')}</option>
                                            <option value="IN_PROGRESS">{t('common.inProgress')}</option>
                                            <option value="DONE">{t('common.done')}</option>
                                            <option value="BLOCKED">{t('common.blocked')}</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="flex items-center gap-2 text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5 uppercase tracking-wide">
                                            <Calendar className="w-3.5 h-3.5" />
                                            {t('dashboard.dueDate')}
                                        </label>
                                        <input
                                            type="date"
                                            value={dueDate}
                                            onChange={(e) => setDueDate(e.target.value)}
                                            className="w-full px-3 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md text-sm text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Footer */}
                            <div className="flex justify-end gap-3 px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50">
                                <Button type="button" variant="ghost" onClick={onClose}>
                                    {t('common.cancel')}
                                </Button>
                                <Button type="submit" variant="primary" isLoading={loading}>
                                    {t('dashboard.createTask')}
                                </Button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
};
