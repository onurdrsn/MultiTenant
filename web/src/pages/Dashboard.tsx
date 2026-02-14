import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { CreateProjectModal } from '../components/modals/CreateProjectModal';
import { CreateTaskModal } from '../components/modals/CreateTaskModal';
import { InviteMemberModal } from '../components/modals/InviteMemberModal';
import { KanbanColumn } from '../components/kanban/KanbanColumn';
import { useTranslation } from 'react-i18next';
import {
    FolderKanban,
    CheckSquare,
    Users,
    Plus,
    TrendingUp,
    ChevronDown,
} from 'lucide-react';
import type { Task } from '../types';
import {
    DndContext,
    type DragEndEvent,
    DragOverlay,
    type DragStartEvent,
    PointerSensor,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import { TaskCard } from '../components/kanban/TaskCard';

export const Dashboard: React.FC = () => {
    const { t } = useTranslation();

    // State for modals
    const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
    const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
    const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);

    // State for data
    const [projects, setProjects] = useState<any[]>([]);
    const [selectedProjectId, setSelectedProjectId] = useState<string>('');
    const [tasks, setTasks] = useState<Task[]>([]);
    const [loading, setLoading] = useState(false);

    // Drag and drop state
    const [activeTask, setActiveTask] = useState<Task | null>(null);

    // Ref to prevent duplicate API calls in StrictMode
    const hasFetchedProjects = useRef(false);

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 8,
            },
        })
    );

    const fetchProjects = async () => {
        console.log('🔍 fetchProjects called at:', new Date().toISOString());
        console.trace('fetchProjects call stack');
        try {
            const token = localStorage.getItem('token');
            const response = await fetch('/api/projects', {
                headers: {
                    'Authorization': `Bearer ${token} `
                }
            });
            if (response.ok) {
                const data = await response.json();
                const projectList = data.data.projects || [];
                console.log('✅ Fetched projects:', projectList.length);
                setProjects(projectList);

                // Auto-select first project if none selected
                if (projectList.length > 0 && !selectedProjectId) {
                    setSelectedProjectId(projectList[0].id);
                }
            }
        } catch (error) {
            console.error('Failed to fetch projects', error);
        }
    };

    const fetchTasks = async (projectId: string) => {
        if (!projectId) return;

        try {
            setLoading(true);
            const token = localStorage.getItem('token');
            const response = await fetch(`/api/tasks?projectId=${projectId}`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            if (response.ok) {
                const data = await response.json();
                setTasks(data.data.tasks || []);
            }
        } catch (error) {
            console.error('Failed to fetch tasks', error);
        } finally {
            setLoading(false);
        }
    };

    const updateTaskStatus = async (taskId: string, newStatus: string) => {
        console.log('Updating task:', taskId, 'to status:', newStatus);

        if (!newStatus || !['TODO', 'IN_PROGRESS', 'DONE', 'BLOCKED'].includes(newStatus)) {
            console.error('Invalid status value:', newStatus);
            return;
        }

        try {
            const token = localStorage.getItem('token');
            const response = await fetch('/api/tasks', {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token} `
                },
                body: JSON.stringify({
                    taskId,
                    status: newStatus
                })
            });

            if (!response.ok) {
                const errorData = await response.json();
                console.error('Server error:', errorData);
                throw new Error('Failed to update task status');
            }

            // Refresh tasks after update
            fetchTasks(selectedProjectId);
        } catch (error) {
            console.error('Failed to update task status', error);
            // Revert optimistic update on error
            fetchTasks(selectedProjectId);
        }
    };

    useEffect(() => {
        // Only fetch once, even in StrictMode
        if (!hasFetchedProjects.current) {
            hasFetchedProjects.current = true;
            fetchProjects();
        }
    }, []);

    useEffect(() => {
        if (selectedProjectId) {
            fetchTasks(selectedProjectId);
        }
    }, [selectedProjectId]);

    const handleProjectCreated = (newProject?: { id: string; name: string }) => {
        if (newProject) {
            setProjects(prev => [...prev, newProject]);
            setSelectedProjectId(newProject.id);
        }
    };

    const handleTaskCreated = () => {
        if (selectedProjectId) {
            fetchTasks(selectedProjectId);
        }
    };

    const handleInviteSent = () => {
        console.log('Invite sent');
    };

    const handleDragStart = (event: DragStartEvent) => {
        const { active } = event;
        const task = tasks.find(t => t.id === active.id);
        setActiveTask(task || null);
    };

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;

        setActiveTask(null);

        if (!over) return;

        const taskId = active.id as string;
        const newStatus = over.id as string;

        const task = tasks.find(t => t.id === taskId);
        if (!task || task.status === newStatus) return;

        // Optimistic update
        setTasks(prev =>
            prev.map(t =>
                t.id === taskId ? { ...t, status: newStatus as any } : t
            )
        );

        // Update on server
        updateTaskStatus(taskId, newStatus);
    };

    // Group tasks by status
    const tasksByStatus = {
        TODO: tasks.filter(t => t.status === 'TODO'),
        IN_PROGRESS: tasks.filter(t => t.status === 'IN_PROGRESS'),
        DONE: tasks.filter(t => t.status === 'DONE'),
        BLOCKED: tasks.filter(t => t.status === 'BLOCKED'),
    };

    const stats = [
        {
            title: t('dashboard.projects'),
            value: projects.length.toString(),
            icon: FolderKanban,
            color: 'text-blue-600 dark:text-blue-400',
        },
        {
            title: t('dashboard.tasks'),
            value: tasks.length.toString(),
            icon: CheckSquare,
            color: 'text-green-600 dark:text-green-400',
        },
        {
            title: t('dashboard.completionRate'),
            value: tasks.length > 0
                ? `${Math.round((tasksByStatus.DONE.length / tasks.length) * 100)}% `
                : '0%',
            icon: TrendingUp,
            color: 'text-orange-600 dark:text-orange-400',
        },
    ];

    return (
        <DashboardLayout>
            <CreateProjectModal
                isOpen={isProjectModalOpen}
                onClose={() => setIsProjectModalOpen(false)}
                onSuccess={handleProjectCreated}
            />
            <CreateTaskModal
                isOpen={isTaskModalOpen}
                onClose={() => setIsTaskModalOpen(false)}
                onSuccess={handleTaskCreated}
                projects={projects}
                defaultProjectId={selectedProjectId}
            />
            <InviteMemberModal
                isOpen={isInviteModalOpen}
                onClose={() => setIsInviteModalOpen(false)}
                onSuccess={handleInviteSent}
            />

            <div className="space-y-6">
                {/* Header with Stats */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        {stats.map((stat) => {
                            const Icon = stat.icon;
                            return (
                                <div key={stat.title} className="flex items-center gap-2">
                                    <Icon className={`w-5 h-5 ${stat.color}`} />
                                    <div>
                                        <p className="text-2xl font-bold text-gray-900 dark:text-white">{stat.value}</p>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">{stat.title}</p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    <div className="flex items-center gap-3">
                        <Button variant="outline" onClick={() => setIsProjectModalOpen(true)}>
                            <FolderKanban className="w-4 h-4" />
                            {t('dashboard.createProject')}
                        </Button>
                        <Button variant="outline" onClick={() => setIsInviteModalOpen(true)}>
                            <Users className="w-4 h-4" />
                            {t('dashboard.inviteMember')}
                        </Button>
                        <Button
                            variant="primary"
                            onClick={() => setIsTaskModalOpen(true)}
                            disabled={projects.length === 0}
                        >
                            <Plus className="w-4 h-4" />
                            {t('dashboard.addTask')}
                        </Button>
                    </div>
                </div>

                {/* Project Selector */}
                {projects.length > 0 ? (
                    <Card className="dark:bg-gray-800 dark:border-gray-700">
                        <CardContent className="p-4">
                            <div className="flex items-center gap-4">
                                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                                    {t('dashboard.project')}:
                                </label>
                                <div className="relative flex-1 max-w-xs">
                                    <select
                                        value={selectedProjectId}
                                        onChange={(e) => setSelectedProjectId(e.target.value)}
                                        className="w-full px-4 py-2 pr-10 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent appearance-none cursor-pointer"
                                    >
                                        {projects.map((project) => (
                                            <option key={project.id} value={project.id}>
                                                {project.name}
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ) : (
                    <Card className="dark:bg-gray-800 dark:border-gray-700">
                        <CardContent className="p-8 text-center">
                            <FolderKanban className="w-12 h-12 mx-auto text-gray-400 dark:text-gray-600 mb-4" />
                            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                                {t('dashboard.noProjectsTitle')}
                            </h3>
                            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                                {t('dashboard.noProjectsDesc')}
                            </p>
                            <Button variant="primary" onClick={() => setIsProjectModalOpen(true)}>
                                <Plus className="w-4 h-4" />
                                {t('dashboard.createProject')}
                            </Button>
                        </CardContent>
                    </Card>
                )}

                {/* Kanban Board with Drag and Drop */}
                {selectedProjectId && (
                    <DndContext
                        sensors={sensors}
                        onDragStart={handleDragStart}
                        onDragEnd={handleDragEnd}
                    >
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            {loading ? (
                                <div className="col-span-full flex justify-center py-12">
                                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
                                </div>
                            ) : (
                                <>
                                    <KanbanColumn status="TODO" tasks={tasksByStatus.TODO} />
                                    <KanbanColumn status="IN_PROGRESS" tasks={tasksByStatus.IN_PROGRESS} />
                                    <KanbanColumn status="DONE" tasks={tasksByStatus.DONE} />
                                    <KanbanColumn status="BLOCKED" tasks={tasksByStatus.BLOCKED} />
                                </>
                            )}
                        </div>

                        <DragOverlay>
                            {activeTask ? (
                                <div className="rotate-3 opacity-80">
                                    <TaskCard task={activeTask} />
                                </div>
                            ) : null}
                        </DragOverlay>
                    </DndContext>
                )}
            </div>
        </DashboardLayout>
    );
};
