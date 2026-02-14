import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { Alert } from '../components/ui/Alert';
import { CheckCircle, XCircle, Mail } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ThemeToggle } from '../components/ThemeToggle';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { authService } from '../services/auth';
import { useAuthStore } from '../stores/authStore';

export const VerifyEmail: React.FC = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const { t } = useTranslation();
    const { user } = useAuthStore();

    // URL params for "Magic Link" / Auto-verify flow
    const urlEmail = searchParams.get('email');
    const token = searchParams.get('token');

    // Determine the email to use: URL param (priority for magic links) or logged-in user
    const email = urlEmail || user?.email;

    // States
    const [status, setStatus] = useState<'initial' | 'loading' | 'success' | 'error'>('initial');
    const [message, setMessage] = useState('');
    const [verificationCode, setVerificationCode] = useState('');
    const [timeLeft, setTimeLeft] = useState(60);
    const [canResend, setCanResend] = useState(false);
    const [resendSuccess, setResendSuccess] = useState(false);

    // Initial Logic & Auto-Send
    useEffect(() => {
        // Case 1: Magic Link (Auto Verify) - preserved for legacy/external links
        if (urlEmail && token) {
            handleAutoVerify();
            return;
        }

        // Case 2: Manual Entry (User logged in)
        if (user) {
            // Fetch fresh user data to check verification status
            const checkVerificationStatus = async () => {
                try {
                    const freshUser = await authService.me();

                    // Check if email is verified (using fresh data)
                    if (freshUser.emailVerified) {
                        // Already verified? Go to dashboard
                        navigate('/dashboard');
                        return;
                    }

                    // User needs verification. Trigger auto-send on mount (once)
                    try {
                        await authService.resendVerification(user.email);
                        setTimeLeft(60);
                        setCanResend(false);
                    } catch (error: any) {
                        // If resend fails (e.g., already verified), just show the form
                        console.error("Failed to send initial code", error);
                        // Don't block the user, they can manually resend
                        setCanResend(true);
                    }
                } catch (error) {
                    console.error("Failed to fetch user data", error);
                    // If we can't fetch user data, redirect to login
                    navigate('/login');
                }
            };

            checkVerificationStatus();
            return;
        }

        // Case 3: No auth, no magic link -> Login
        navigate('/login');
    }, [urlEmail, token, user?.id, navigate]); // Only depend on user.id to avoid re-running on every user change

    // Timer Effect
    useEffect(() => {
        if (canResend) return;

        if (timeLeft <= 0) {
            setCanResend(true);
            return;
        }

        const timer = setInterval(() => {
            setTimeLeft((prev) => prev - 1);
        }, 1000);

        return () => clearInterval(timer);
    }, [timeLeft, canResend]);

    const handleAutoVerify = async () => {
        if (!urlEmail || !token) return;
        setStatus('loading');
        setMessage(t('auth.verifying'));

        try {
            await authService.verify({ email: urlEmail, token });
            setStatus('success');
            setMessage(t('auth.verifiedSuccess'));
        } catch (err: any) {
            setStatus('error');
            setMessage(err.message || t('auth.verificationFailed'));
        }
    };

    const handleManualVerify = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email || !verificationCode) return;

        setStatus('loading');
        try {
            await authService.verify({ email, token: verificationCode });
            setStatus('success');
            setMessage(t('auth.verifiedSuccess'));
            // Optionally update user store here if needed, but a refresh/re-login usually handles it
            // For better UX, we could fetch 'me' to update store
            try {
                const updatedUser = await authService.me();
                useAuthStore.getState().setAuth(updatedUser, localStorage.getItem('token') || '');
            } catch (e) { console.error('Failed to refresh user', e) }

        } catch (err: any) {
            setStatus('error');
            setMessage(err.message || t('auth.verificationFailed'));
        }
    };

    const handleResend = async () => {
        if (!email) return;

        try {
            await authService.resendVerification(email);
            setCanResend(false);
            setTimeLeft(60);
            setResendSuccess(true);
            setTimeout(() => setResendSuccess(false), 5000); // Hide success message after 5s
        } catch (err: any) {
            console.error(err);
            setStatus('error');
            setMessage(t('errors.generic'));
        }
    };

    // Render Logic
    const isAutoVerifying = !!(urlEmail && token);

    if (!email && !isAutoVerifying) return null; // Should redirect in useEffect

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4 relative">
            <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
                <LanguageSwitcher />
                <ThemeToggle />
            </div>

            <Card className="w-full max-w-md shadow-xl dark:bg-gray-800 dark:border-gray-700">
                <CardHeader className="text-center">
                    <div className="mx-auto w-12 h-12 rounded-full flex items-center justify-center mb-4 bg-gray-100 dark:bg-gray-700">
                        {status === 'loading' && <Mail className="w-6 h-6 text-gray-600 dark:text-gray-400 animate-pulse" />}
                        {status === 'success' && <CheckCircle className="w-6 h-6 text-green-600 dark:text-green-400" />}
                        {status === 'error' && <XCircle className="w-6 h-6 text-red-600 dark:text-red-400" />}
                        {status === 'initial' && <Mail className="w-6 h-6 text-primary-600 dark:text-primary-400" />}
                    </div>
                    <CardTitle className="text-2xl dark:text-white">
                        {isAutoVerifying ? t('auth.verifyEmail') : 'Enter Verification Code'}
                    </CardTitle>
                    <CardDescription className="dark:text-gray-400">
                        {isAutoVerifying
                            ? (status === 'loading' ? t('auth.verifying') : status === 'success' ? t('auth.verifiedSuccess') : t('auth.verificationFailed'))
                            : `${t('auth.verificationSent')} ${email}`
                        }
                    </CardDescription>
                </CardHeader>

                <CardContent className="space-y-6">
                    {/* Status Messages */}
                    {message && (status === 'error' || status === 'success') && (
                        <Alert variant={status === 'success' ? 'success' : 'error'}>
                            {message}
                        </Alert>
                    )}

                    {/* Resend Success Message (Tailwind Alert) */}
                    {resendSuccess && (
                        <Alert variant="success">
                            {t('auth.emailSent')}
                        </Alert>
                    )}

                    {/* Auto-Verify Success/Error Actions */}
                    {isAutoVerifying && status !== 'loading' && (
                        <div className="text-center">
                            <Button
                                variant={status === 'success' ? 'primary' : 'outline'}
                                className="w-full"
                                onClick={() => navigate('/login')}
                            >
                                {t('auth.signIn')}
                            </Button>
                        </div>
                    )}

                    {/* Manual Entry Form */}
                    {!isAutoVerifying && status !== 'success' && (
                        <div className="space-y-4">
                            <form onSubmit={handleManualVerify} className="space-y-4">
                                <Input
                                    label="Verified Code"
                                    value={verificationCode}
                                    onChange={(e) => setVerificationCode(e.target.value)}
                                    placeholder="123456"
                                    required
                                    className="text-center text-2xl tracking-widest font-mono"
                                    maxLength={6}
                                />
                                <Button
                                    type="submit"
                                    variant="primary"
                                    className="w-full"
                                    isLoading={status === 'loading'}
                                >
                                    Verify Account
                                </Button>
                            </form>

                            {/* Resend Section */}
                            <div className="text-center mt-6 pt-4 border-t border-gray-100 dark:border-gray-700">
                                <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                                    Didn't receive the email?
                                </p>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleResend}
                                    disabled={!canResend}
                                >
                                    {canResend
                                        ? t('auth.resendEmail')
                                        : `Resend in ${timeLeft}s`
                                    }
                                </Button>
                            </div>
                        </div>
                    )}

                    {/* Success Action for Manual Entry */}
                    {!isAutoVerifying && status === 'success' && (
                        <Button
                            variant="primary"
                            className="w-full"
                            onClick={() => navigate('/dashboard')}
                        >
                            Go to Dashboard
                        </Button>
                    )}
                </CardContent>
            </Card>
        </div>
    );
};
