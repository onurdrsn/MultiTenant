import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { Building2 } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { Alert } from '../components/ui/Alert';
import { ThemeToggle } from '../components/ThemeToggle';
import { authService } from '../services/auth';
import { useAuthStore } from '../stores/authStore';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '../components/LanguageSwitcher';

export const Register: React.FC = () => {
    const navigate = useNavigate();
    const setAuth = useAuthStore((state) => state.setAuth);
    const { t } = useTranslation();

    const [formData, setFormData] = useState({
        email: '',
        password: '',
        firstName: '',
        lastName: '',
        organizationName: '',
        organizationSlug: '',
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [searchParams] = useSearchParams();
    const [inviteData, setInviteData] = useState<{ tenantId: string; email: string; token: string } | null>(null);
    const [loadingInvite, setLoadingInvite] = useState(false);

    // Check for invitation token on mount
    useEffect(() => {
        const token = searchParams.get('token');
        if (token) {
            fetchInvitationDetails(token);
        }
    }, [searchParams]);

    const fetchInvitationDetails = async (token: string) => {
        try {
            setLoadingInvite(true);
            const response = await fetch(`/api/accept-invite?token=${token}`);
            const data = await response.json();

            if (data.success) {
                setInviteData({
                    tenantId: '', // Not needed for display
                    email: data.data.email,
                    token
                });
                setFormData(prev => ({
                    ...prev,
                    email: data.data.email,
                    organizationName: data.data.organizationName || 'Organization',
                    organizationSlug: '' // Will be filled by backend
                }));
            } else {
                setError(data.error || 'Invalid invitation link');
            }
        } catch (err) {
            setError('Failed to load invitation details');
        } finally {
            setLoadingInvite(false);
        }
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));

        // Auto-generate slug from organization name (only if not from invitation)
        if (name === 'organizationName' && !inviteData) {
            const slug = value
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '');
            setFormData((prev) => ({ ...prev, organizationSlug: slug }));
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            // If registering via invitation, use special endpoint
            if (inviteData) {
                const response = await fetch('/api/auth/register-with-invite', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        ...formData,
                        invitationToken: inviteData.token
                    })
                });
                const data = await response.json();
                if (data.success) {
                    setAuth(data.data.user, data.data.token);
                    navigate('/dashboard');
                } else {
                    throw new Error(data.error || 'Registration failed');
                }
            } else {
                const response = await authService.register(formData);
                setAuth(response.user, response.token);
                navigate('/dashboard');
            }
        } catch (err: unknown) {
            if (err instanceof Error) {
                setError(err.message);
            } else {
                setError(t('errors.generic'));
            }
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

            <Card className="w-full max-w-2xl shadow-xl dark:bg-gray-800 dark:border-gray-700">
                <CardHeader className="text-center space-y-2 pb-6">
                    <div className="mx-auto w-12 h-12 bg-primary-100 dark:bg-primary-900/30 rounded-full flex items-center justify-center mb-2">
                        <Building2 className="w-6 h-6 text-primary-600 dark:text-primary-400" />
                    </div>
                    <CardTitle className="text-2xl dark:text-white">
                        {inviteData ? 'Accept Invitation' : t('auth.createAccount')}
                    </CardTitle>
                    <CardDescription className="dark:text-gray-400">
                        {inviteData
                            ? `You've been invited to join an organization`
                            : `${t('auth.signUp')} ${t('landing.heroTitleHighlight')}`
                        }
                    </CardDescription>
                </CardHeader>

                <CardContent className="space-y-6">
                    <form onSubmit={handleSubmit} className="space-y-6">
                        {loadingInvite && (
                            <Alert variant="info">
                                Loading invitation details...
                            </Alert>
                        )}

                        {inviteData && (
                            <Alert variant="info">
                                You're joining an existing organization. Complete your profile to get started.
                            </Alert>
                        )}

                        {error && (
                            <Alert variant="error" onClose={() => setError('')}>
                                {error}
                            </Alert>
                        )}

                        {/* Personal Information */}
                        <div className="space-y-4">
                            <h3 className="text-sm font-semibold text-gray-900 dark:text-white uppercase tracking-wide">
                                {t('auth.firstName')} & {t('auth.lastName')}
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <Input
                                    label={t('auth.firstName')}
                                    name="firstName"
                                    value={formData.firstName}
                                    onChange={handleChange}
                                    placeholder="John"
                                    required
                                    autoComplete="given-name"
                                />
                                <Input
                                    label={t('auth.lastName')}
                                    name="lastName"
                                    value={formData.lastName}
                                    onChange={handleChange}
                                    placeholder="Doe"
                                    required
                                    autoComplete="family-name"
                                />
                            </div>
                            <Input
                                label={t('auth.email')}
                                type="email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                placeholder="john@example.com"
                                required
                                autoComplete="email"
                                disabled={!!inviteData}
                                helperText={inviteData ? 'Email from invitation' : undefined}
                            />
                            <Input
                                label={t('auth.password')}
                                type="password"
                                name="password"
                                value={formData.password}
                                onChange={handleChange}
                                placeholder="••••••••"
                                required
                                autoComplete="new-password"
                                helperText={t('errors.passwordShort')}
                            />
                        </div>

                        {/* Organization Information - Hidden if from invitation */}
                        {!inviteData && (
                            <div className="space-y-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                                <h3 className="text-sm font-semibold text-gray-900 dark:text-white uppercase tracking-wide">
                                    Organization Information
                                </h3>
                                <Input
                                    label="Organization Name"
                                    name="organizationName"
                                    value={formData.organizationName}
                                    onChange={handleChange}
                                    placeholder="Acme Inc"
                                    required
                                    helperText="Your company or team name"
                                />
                                <Input
                                    label="Organization Slug"
                                    name="organizationSlug"
                                    value={formData.organizationSlug}
                                    onChange={handleChange}
                                    placeholder="acme-inc"
                                    required
                                    helperText="Used in your organization's URL (auto-generated)"
                                />
                            </div>
                        )}

                        <div className="flex items-start gap-2 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                            <input
                                type="checkbox"
                                required
                                className="mt-0.5 w-4 h-4 rounded border-gray-300 dark:border-gray-600 text-primary-600 focus:ring-primary-500 dark:bg-gray-700"
                            />
                            <label className="text-sm text-gray-700 dark:text-gray-300">
                                I agree to the{' '}
                                <a href="#" className="text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 font-medium">
                                    Terms of Service
                                </a>{' '}
                                and{' '}
                                <a href="#" className="text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 font-medium">
                                    Privacy Policy
                                </a>
                            </label>
                        </div>

                        <Button
                            type="submit"
                            variant="primary"
                            size="lg"
                            className="w-full"
                            isLoading={loading}
                        >
                            {loading ? t('common.loading') : t('auth.signUp')}
                        </Button>
                    </form>

                    <div className="relative">
                        <div className="absolute inset-0 flex items-center">
                            <div className="w-full border-t border-gray-200 dark:border-gray-700" />
                        </div>
                        <div className="relative flex justify-center text-sm">
                            <span className="px-4 bg-white dark:bg-gray-800 text-gray-500 dark:text-gray-400">
                                {t('auth.hasAccount')}
                            </span>
                        </div>
                    </div>

                    <div className="text-center">
                        <Link to="/login">
                            <Button variant="ghost" size="lg" className="w-full">
                                {t('auth.signIn')}
                            </Button>
                        </Link>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
};


