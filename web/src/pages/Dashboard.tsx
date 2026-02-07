import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Alert } from '../components/ui/Alert';
import { ThemeToggle } from '../components/ThemeToggle';
import {
    FolderKanban,
    CheckSquare,
    Users,
    Plus,
    TrendingUp,
    Clock,
    LogOut,
} from 'lucide-react';

export const Dashboard: React.FC = () => {
    const navigate = useNavigate();
    const { user, clearAuth } = useAuthStore();

    const handleLogout = () => {
        clearAuth();
        navigate('/login');
    };

    const handleCreateProject = () => {
        // TODO: Open modal or navigate to project creation page
        alert('Create Project feature coming soon!');
        console.log('Create Project clicked');
    };

    const handleAddTask = () => {
        // TODO: Open modal or navigate to task creation page
        alert('Add Task feature coming soon!');
        console.log('Add Task clicked');
    };

    const handleInviteMember = () => {
        // TODO: Open modal or navigate to invite member page
        alert('Invite Member feature coming soon!');
        console.log('Invite Member clicked');
    };

    const stats = [
        {
            title: 'Projects',
            value: '0',
            description: 'Active projects',
            icon: FolderKanban,
            color: 'text-blue-600 dark:text-blue-400',
            bgColor: 'bg-blue-100 dark:bg-blue-900/30',
        },
        {
            title: 'Tasks',
            value: '0',
            description: 'Open tasks',
            icon: CheckSquare,
            color: 'text-green-600 dark:text-green-400',
            bgColor: 'bg-green-100 dark:bg-green-900/30',
        },
        {
            title: 'Team Members',
            value: '1',
            description: 'Active members',
            icon: Users,
            color: 'text-purple-600 dark:text-purple-400',
            bgColor: 'bg-purple-100 dark:bg-purple-900/30',
        },
        {
            title: 'Completion Rate',
            value: '0%',
            description: 'This month',
            icon: TrendingUp,
            color: 'text-orange-600 dark:text-orange-400',
            bgColor: 'bg-orange-100 dark:bg-orange-900/30',
        },
    ];

    const quickActions = [
        {
            label: 'Create Project',
            icon: FolderKanban,
            variant: 'primary' as const,
            onClick: handleCreateProject,
        },
        {
            label: 'Add Task',
            icon: Plus,
            variant: 'outline' as const,
            onClick: handleAddTask,
        },
        {
            label: 'Invite Member',
            icon: Users,
            variant: 'outline' as const,
            onClick: handleInviteMember,
        },
    ];

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800">
            {/* Header */}
            <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 shadow-sm">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
                            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                                Welcome back, {user?.firstName} {user?.lastName}!
                            </p>
                        </div>
                        <div className="flex items-center gap-3">
                            <ThemeToggle />
                            <Button variant="ghost" size="sm" onClick={handleLogout}>
                                <LogOut className="w-4 h-4" />
                                Logout
                            </Button>
                        </div>
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
                {/* Welcome Alert */}
                <Alert variant="info">
                    <strong>Welcome to your workspace!</strong> Get started by creating your first project
                    or exploring the features below.
                </Alert>

                {/* Stats Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    {stats.map((stat) => {
                        const Icon = stat.icon;
                        return (
                            <Card key={stat.title} hover className="overflow-hidden dark:bg-gray-800 dark:border-gray-700">
                                <CardContent className="p-6">
                                    <div className="flex items-center justify-between">
                                        <div className="flex-1">
                                            <p className="text-sm font-medium text-gray-600 dark:text-gray-400">{stat.title}</p>
                                            <p className="text-3xl font-bold text-gray-900 dark:text-white mt-2">{stat.value}</p>
                                            <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">{stat.description}</p>
                                        </div>
                                        <div className={`p-3 rounded-lg ${stat.bgColor}`}>
                                            <Icon className={`w-6 h-6 ${stat.color}`} />
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        );
                    })}
                </div>

                {/* Quick Actions */}
                <Card className="dark:bg-gray-800 dark:border-gray-700">
                    <CardHeader>
                        <CardTitle className="dark:text-white">Quick Actions</CardTitle>
                        <CardDescription className="dark:text-gray-400">Common tasks to get you started</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            {quickActions.map((action) => {
                                const Icon = action.icon;
                                return (
                                    <Button
                                        key={action.label}
                                        variant={action.variant}
                                        size="lg"
                                        className="w-full justify-start"
                                        onClick={action.onClick}
                                    >
                                        <Icon className="w-5 h-5" />
                                        {action.label}
                                    </Button>
                                );
                            })}
                        </div>
                    </CardContent>
                </Card>

                {/* Getting Started Guide */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Card className="dark:bg-gray-800 dark:border-gray-700">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 dark:text-white">
                                <Clock className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                                Getting Started
                            </CardTitle>
                            <CardDescription className="dark:text-gray-400">Follow these steps to set up your workspace</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-4">
                                {[
                                    {
                                        title: 'Create your first project',
                                        description: 'Organize your work into projects',
                                        completed: false,
                                    },
                                    {
                                        title: 'Add tasks to your project',
                                        description: 'Break down work into manageable tasks',
                                        completed: false,
                                    },
                                    {
                                        title: 'Invite team members',
                                        description: 'Collaborate with your team',
                                        completed: false,
                                    },
                                    {
                                        title: 'Use the Kanban board',
                                        description: 'Visualize your workflow',
                                        completed: false,
                                    },
                                ].map((step, index) => (
                                    <div
                                        key={index}
                                        className="flex items-start gap-3 p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                                    >
                                        <div
                                            className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 ${step.completed
                                                ? 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400'
                                                : 'bg-gray-100 dark:bg-gray-700 text-gray-400 dark:text-gray-500'
                                                }`}
                                        >
                                            {step.completed ? (
                                                <CheckSquare className="w-4 h-4" />
                                            ) : (
                                                <span className="text-xs font-semibold">{index + 1}</span>
                                            )}
                                        </div>
                                        <div className="flex-1">
                                            <h4 className="text-sm font-medium text-gray-900 dark:text-white">{step.title}</h4>
                                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{step.description}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>

                    {/* Recent Activity */}
                    <Card className="dark:bg-gray-800 dark:border-gray-700">
                        <CardHeader>
                            <CardTitle className="dark:text-white">Recent Activity</CardTitle>
                            <CardDescription className="dark:text-gray-400">Your latest updates and changes</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="flex flex-col items-center justify-center py-12 text-center">
                                <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mb-4">
                                    <Clock className="w-8 h-8 text-gray-400 dark:text-gray-500" />
                                </div>
                                <p className="text-sm font-medium text-gray-900 dark:text-white">No activity yet</p>
                                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                    Your recent activity will appear here
                                </p>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </main>
        </div>
    );
};
