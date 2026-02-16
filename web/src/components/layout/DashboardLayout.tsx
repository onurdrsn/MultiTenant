import React, { type ReactNode } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { useTranslation } from 'react-i18next';
import { Button } from '../ui/Button';
// import { ThemeToggle } from '../ThemeToggle';
// import { LanguageSwitcher } from '../LanguageSwitcher';
import { LogOut, Home, User as UserIcon, Shield, Search } from 'lucide-react';
import { Link } from 'react-router-dom';

interface DashboardLayoutProps {
    children: ReactNode;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({ children }) => {
    const { user, clearAuth } = useAuthStore();
    const { t } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();

    const handleLogout = () => {
        clearAuth();
        navigate('/login');
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800">
            {/* Header */}
            <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 shadow-sm sticky top-0 z-50">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-8">
                            <div>
                                <Link to="/dashboard" className="text-2xl font-bold text-gray-900 dark:text-white">
                                    ProjectHub
                                </Link>
                                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1 hidden sm:block">
                                    {t('dashboard.welcome', { name: `${user?.firstName} ${user?.lastName}` })}
                                </p>
                            </div>

                            <nav className="hidden md:flex items-center gap-1">
                                <Link to="/dashboard">
                                    <Button variant={location.pathname === '/dashboard' ? 'primary' : 'ghost'} size="sm">
                                        <Home className="w-4 h-4 mr-2" />
                                        {t('nav.dashboard')}
                                    </Button>
                                </Link>

                                <Link to="/profile">
                                    <Button variant={location.pathname === '/profile' ? 'primary' : 'ghost'} size="sm">
                                        <UserIcon className="w-4 h-4 mr-2" />
                                        {t('nav.profile')}
                                    </Button>
                                </Link>

                                <Link to="/search">
                                    <Button variant={location.pathname === '/search' ? 'primary' : 'ghost'} size="sm">
                                        <Search className="w-4 h-4 mr-2" />
                                        Search
                                    </Button>
                                </Link>

                                {(user?.role === 'OWNER' || user?.role === 'ADMIN') && (
                                    <Link to="/admin">
                                        <Button variant={location.pathname === '/admin' ? 'primary' : 'ghost'} size="sm">
                                            <Shield className="w-4 h-4 mr-2" />
                                            {t('nav.adminConsole')}
                                        </Button>
                                    </Link>
                                )}
                            </nav>
                        </div>

                        <div className="flex items-center gap-3">
                            {/* <LanguageSwitcher /> */}
                            {/* <ThemeToggle /> */}
                            <Button variant="ghost" size="sm" onClick={handleLogout}>
                                <LogOut className="w-4 h-4" />
                                <span className="hidden sm:inline ml-2">{t('auth.logout')}</span>
                            </Button>
                        </div>
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {children}
            </main>
        </div>
    );
};
