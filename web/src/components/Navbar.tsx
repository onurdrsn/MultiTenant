import React from 'react';
import { Link } from 'react-router-dom';
import { Layout, ArrowRight } from 'lucide-react';
// import { ThemeToggle } from './ThemeToggle';
import { useAuthStore } from '../stores/authStore';
import { useTranslation } from 'react-i18next';
// import { LanguageSwitcher } from './LanguageSwitcher';

export const Navbar: React.FC = () => {
    const { isAuthenticated, user } = useAuthStore();
    const { t } = useTranslation();

    return (
        <nav className="fixed w-full bg-white/80 dark:bg-gray-900/80 backdrop-blur-md border-b border-gray-100 dark:border-gray-800 z-50">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex justify-between items-center h-16">
                    {/* Logo */}
                    <Link to="/" className="flex items-center space-x-2">
                        <div className="bg-primary-600 p-1.5 rounded-lg">
                            <Layout className="w-6 h-6 text-white" />
                        </div>
                        <span className="text-xl font-bold bg-gradient-to-r from-gray-900 to-gray-700 dark:from-white dark:to-gray-300 bg-clip-text text-transparent">
                            <span className="text-primary-600">{t('common.logo_dev')}</span>{t('common.logo_flow')}
                        </span>
                    </Link>

                    {/* Desktop Navigation */}
                    <div className="hidden md:flex items-center space-x-8">
                        <Link to="/#features" className="text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-primary-600 dark:hover:text-primary-400 transition-colors">
                            {t('nav.features')}
                        </Link>
                        <Link to="/#pricing" className="text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-primary-600 dark:hover:text-primary-400 transition-colors">
                            {t('nav.pricing')}
                        </Link>
                        <Link to="/#about" className="text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-primary-600 dark:hover:text-primary-400 transition-colors">
                            {t('nav.about')}
                        </Link>

                        <div className="h-4 w-px bg-gray-200 dark:bg-gray-700 mx-2" />

                        {/* <ThemeToggle /> */}
                        {/* <LanguageSwitcher /> */}

                        {isAuthenticated ? (
                            <div className="flex items-center space-x-4">
                                <Link to="/dashboard" className="text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-primary-600 dark:hover:text-primary-400">
                                    {t('nav.dashboard')}
                                </Link>
                                {(user?.role === 'OWNER' || user?.role === 'ADMIN') && (
                                    <Link to="/admin" className="text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-primary-600 dark:hover:text-primary-400">
                                        {t('nav.adminConsole')}
                                    </Link>
                                )}

                                <div className="h-6 w-px bg-gray-200 dark:bg-gray-700 mx-2" />

                                <Link to="/profile" className="flex items-center justify-center w-8 h-8 rounded-full bg-primary-100 dark:bg-primary-900/50 text-primary-600 dark:text-primary-400 font-medium text-sm border-2 border-transparent hover:border-primary-200 transition-all">
                                    {user?.firstName?.[0] || 'U'}
                                </Link>
                            </div>
                        ) : (
                            <div className="flex items-center space-x-4">
                                <Link to="/login" className="text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-primary-600 dark:hover:text-primary-400 transition-colors">
                                    {t('auth.signIn')}
                                </Link>
                                <Link
                                    to="/register"
                                    className="group flex items-center space-x-2 px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium transition-all shadow-lg shadow-primary-500/20 hover:shadow-primary-500/30"
                                >
                                    <span>{t('nav.getStarted')}</span>
                                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                                </Link>
                            </div>
                        )}
                    </div>

                </div>
            </div>
        </nav >
    );
};
