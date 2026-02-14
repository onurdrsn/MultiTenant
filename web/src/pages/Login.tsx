import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { Alert } from '../components/ui/Alert';
import { ThemeToggle } from '../components/ThemeToggle';
import { authService } from '../services/auth';
import { useAuthStore } from '../stores/authStore';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '../components/LanguageSwitcher';

export const Login: React.FC = () => {
    const navigate = useNavigate();
    const setAuth = useAuthStore((state) => state.setAuth);
    const { t } = useTranslation();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const response = await authService.login({ email, password });

            // Set auth state immediately, even if unverified effectively "logging them in" 
            // but the verify page (and other protected routes) will handle the restriction
            setAuth(response.user, response.token);

            // If user is not verified, redirect to verification page
            if (!response.user.emailVerified) {
                // Redirect without params - VerifyEmail will handle sending the code on mount
                navigate('/verify-email');
                return;
            }

            navigate('/dashboard');
        } catch (err: any) {
            setError(err.message || t('errors.generic'));
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-blue-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 flex items-center justify-center p-4 relative">
            <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
                <LanguageSwitcher />
                <ThemeToggle />
            </div>

            <Card className="w-full max-w-md shadow-xl dark:bg-gray-800 dark:border-gray-700">
                <CardHeader className="text-center space-y-2 pb-6">
                    <div className="mx-auto w-12 h-12 bg-primary-100 dark:bg-primary-900/30 rounded-full flex items-center justify-center mb-2">
                        <LogIn className="w-6 h-6 text-primary-600 dark:text-primary-400" />
                    </div>
                    <CardTitle className="text-2xl dark:text-white">{t('auth.welcomeBack')}</CardTitle>
                    <CardDescription className="dark:text-gray-400">{t('auth.signIn')} {t('landing.heroTitleHighlight')}</CardDescription>
                </CardHeader>

                <CardContent className="space-y-6">
                    <form onSubmit={handleSubmit} className="space-y-4">
                        {error && (
                            <Alert variant="error" onClose={() => setError('')}>
                                {error}
                            </Alert>
                        )}

                        <Input
                            label={t('auth.email')}
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="john@example.com"
                            required
                            autoComplete="email"
                        />

                        <Input
                            label={t('auth.password')}
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            required
                            autoComplete="current-password"
                        />

                        <div className="flex items-center justify-between text-sm">
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="w-4 h-4 rounded border-gray-300 dark:border-gray-600 text-primary-600 focus:ring-primary-500 dark:bg-gray-700"
                                />
                                <span className="text-gray-700 dark:text-gray-300">Remember me</span>
                            </label>
                            <Link
                                to="/forgot-password"
                                className="text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 font-medium"
                            >
                                Forgot password?
                            </Link>
                        </div>

                        <Button
                            type="submit"
                            variant="primary"
                            size="lg"
                            className="w-full"
                            isLoading={loading}
                        >
                            {loading ? t('common.loading') : t('auth.login')}
                        </Button>
                    </form>

                    <div className="relative">
                        <div className="absolute inset-0 flex items-center">
                            <div className="w-full border-t border-gray-200 dark:border-gray-700" />
                        </div>
                        <div className="relative flex justify-center text-sm">
                            <span className="px-4 bg-white dark:bg-gray-800 text-gray-500 dark:text-gray-400">
                                {t('auth.noAccount')}
                            </span>
                        </div>
                    </div>

                    <div className="text-center">
                        <Link to="/register">
                            <Button variant="ghost" size="lg" className="w-full">
                                {t('auth.createAccount')}
                            </Button>
                        </Link>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
};

