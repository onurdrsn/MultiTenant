import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { User, Building2, Shield, Lock, Settings as SettingsIcon, Check, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getRoleLabel } from '../utils/roleUtils';

type TabType = 'profile' | 'security' | 'preferences';

export const Profile: React.FC = () => {
    const navigate = useNavigate();
    const { user, isAuthenticated, setAuth } = useAuthStore();
    const { t } = useTranslation();

    const [activeTab, setActiveTab] = useState<TabType>('profile');
    const [isLoading, setIsLoading] = useState(false);

    // Profile form state
    const [formData, setFormData] = useState({
        firstName: '',
        lastName: ''
    });

    // Password form state
    const [passwordData, setPasswordData] = useState({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
    });

    const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
    const [passwordStrength, setPasswordStrength] = useState<'weak' | 'medium' | 'strong' | null>(null);

    // Preferences state
    const [preferences, setPreferences] = useState({
        language: 'en',
        theme: 'system',
        timezone: 'UTC+3',
        emailNotifications: true,
        taskNotifications: true,
        inviteNotifications: true
    });
    const [preferencesLoading, setPreferencesLoading] = useState(false);

    // Redirect if not authenticated
    useEffect(() => {
        if (!isAuthenticated) {
            navigate('/login');
        }
    }, [isAuthenticated, navigate]);

    // Initialize form data from user store
    useEffect(() => {
        if (user) {
            setFormData({
                firstName: user.firstName,
                lastName: user.lastName
            });
        }
    }, [user]);

    // Password strength checker
    useEffect(() => {
        if (passwordData.newPassword) {
            const password = passwordData.newPassword;
            let strength: 'weak' | 'medium' | 'strong' = 'weak';

            if (password.length >= 12 && /[A-Z]/.test(password) && /[a-z]/.test(password) && /[0-9]/.test(password) && /[^A-Za-z0-9]/.test(password)) {
                strength = 'strong';
            } else if (password.length >= 8 && /[A-Z]/.test(password) && /[a-z]/.test(password) && /[0-9]/.test(password)) {
                strength = 'medium';
            }

            setPasswordStrength(strength);
        } else {
            setPasswordStrength(null);
        }
    }, [passwordData.newPassword]);

    // Load preferences on mount
    useEffect(() => {
        const loadPreferences = async () => {
            try {
                const response = await fetch('/api/preferences', {
                    headers: {
                        'Authorization': `Bearer ${localStorage.getItem('token')}`
                    }
                });
                const data = await response.json();
                if (data.success && data.data.preferences) {
                    const prefs = data.data.preferences;
                    setPreferences({
                        language: prefs.language || 'en',
                        theme: prefs.theme || 'system',
                        timezone: prefs.timezone || 'UTC+3',
                        emailNotifications: prefs.email_notifications !== false,
                        taskNotifications: prefs.task_notifications !== false,
                        inviteNotifications: prefs.invite_notifications !== false
                    });
                }
            } catch (error) {
                console.error('Failed to load preferences:', error);
            }
        };
        if (user) {
            loadPreferences();
        }
    }, [user]);

    const handleProfileSave = async () => {
        setIsLoading(true);
        setMessage(null);
        try {
            const response = await fetch('/api/me', {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify(formData)
            });

            const data = await response.json();

            if (data.success) {
                const token = localStorage.getItem('token');
                if (token) {
                    setAuth(data.data.user, token);
                }
                setMessage({ type: 'success', text: t('profile.saveSuccess') });
            } else {
                setMessage({ type: 'error', text: data.error || t('profile.saveError') });
            }
        } catch (error) {
            setMessage({ type: 'error', text: t('profile.saveError') });
        } finally {
            setIsLoading(false);
        }
    };

    const handlePasswordChange = async (e: React.FormEvent) => {
        e.preventDefault();
        setMessage(null);

        // Validation
        if (passwordData.newPassword !== passwordData.confirmPassword) {
            setMessage({ type: 'error', text: 'Passwords do not match' });
            return;
        }

        if (passwordData.newPassword.length < 8) {
            setMessage({ type: 'error', text: 'Password must be at least 8 characters long' });
            return;
        }

        setIsLoading(true);
        try {
            const response = await fetch('/api/me/password', {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify({
                    currentPassword: passwordData.currentPassword,
                    newPassword: passwordData.newPassword
                })
            });

            const data = await response.json();

            if (data.success) {
                setMessage({ type: 'success', text: 'Password changed successfully' });
                setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
            } else {
                setMessage({ type: 'error', text: data.error || 'Failed to change password' });
            }
        } catch (error) {
            setMessage({ type: 'error', text: 'Failed to change password' });
        } finally {
            setIsLoading(false);
        }
    };

    const handlePreferencesSave = async () => {
        setPreferencesLoading(true);
        setMessage(null);
        try {
            const response = await fetch('/api/preferences', {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify({
                    language: preferences.language,
                    theme: preferences.theme,
                    timezone: preferences.timezone,
                    email_notifications: preferences.emailNotifications,
                    task_notifications: preferences.taskNotifications,
                    invite_notifications: preferences.inviteNotifications
                })
            });

            const data = await response.json();

            if (data.success) {
                setMessage({ type: 'success', text: 'Preferences saved successfully' });

                // Apply theme immediately if changed
                if (preferences.theme !== 'system') {
                    document.documentElement.classList.toggle('dark', preferences.theme === 'dark');
                } else {
                    // Follow system preference
                    const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                    document.documentElement.classList.toggle('dark', isDark);
                }
            } else {
                setMessage({ type: 'error', text: data.error || 'Failed to save preferences' });
            }
        } catch (error) {
            setMessage({ type: 'error', text: 'Failed to save preferences' });
        } finally {
            setPreferencesLoading(false);
        }
    };

    if (!user) return null;

    const tabs = [
        { id: 'profile' as TabType, label: 'Profile', icon: User },
        { id: 'security' as TabType, label: 'Security', icon: Lock },
        { id: 'preferences' as TabType, label: 'Preferences', icon: SettingsIcon },
    ];

    return (
        <DashboardLayout>
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Header */}
                <div className="mb-8">
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-white">{t('profile.settings')}</h1>
                    <p className="text-gray-600 dark:text-gray-400 mt-1">Manage your account settings and preferences</p>
                </div>

                {/* Tabs */}
                <div className="border-b border-gray-200 dark:border-gray-700 mb-6">
                    <nav className="-mb-px flex space-x-8">
                        {tabs.map((tab) => {
                            const Icon = tab.icon;
                            return (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`flex items-center gap-2 py-4 px-1 border-b-2 font-medium text-sm transition-colors ${activeTab === tab.id
                                        ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-300'
                                        }`}
                                >
                                    <Icon className="w-5 h-5" />
                                    {tab.label}
                                </button>
                            );
                        })}
                    </nav>
                </div>

                {/* Message */}
                {message && (
                    <div className={`mb-6 p-4 rounded-lg ${message.type === 'success'
                        ? 'bg-green-50 text-green-700 border border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-800'
                        : 'bg-red-50 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800'
                        }`}>
                        {message.text}
                    </div>
                )}

                {/* Tab Content */}
                <div className="space-y-6">
                    {activeTab === 'profile' && (
                        <>
                            {/* Personal Information */}
                            <Card className="dark:bg-gray-800 dark:border-gray-700">
                                <CardHeader>
                                    <CardTitle className="dark:text-white flex items-center gap-2">
                                        <User className="w-5 h-5" />
                                        {t('profile.personalInfo')}
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <Input
                                            label={t('auth.firstName')}
                                            value={formData.firstName}
                                            onChange={(e) => setFormData((prev: any) => ({ ...prev, firstName: e.target.value }))}
                                        />
                                        <Input
                                            label={t('auth.lastName')}
                                            value={formData.lastName}
                                            onChange={(e) => setFormData((prev: any) => ({ ...prev, lastName: e.target.value }))}
                                        />
                                    </div>
                                    <Input
                                        label={t('auth.emailAddress')}
                                        type="email"
                                        value={user.email}
                                        disabled
                                        helperText={t('profile.emailCannotBeChanged')}
                                    />
                                    <div className="flex justify-end pt-4">
                                        <Button
                                            variant="primary"
                                            onClick={handleProfileSave}
                                            disabled={isLoading || (formData.firstName === user.firstName && formData.lastName === user.lastName)}
                                        >
                                            {isLoading ? t('common.saving') : t('profile.saveChanges')}
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Organization */}
                            <Card className="dark:bg-gray-800 dark:border-gray-700">
                                <CardHeader>
                                    <CardTitle className="dark:text-white flex items-center gap-2">
                                        <Building2 className="w-5 h-5" />
                                        {t('profile.organization')}
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
                                        <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                                            {t('profile.organizationId')}
                                        </p>
                                        <p className="text-lg font-mono text-gray-900 dark:text-white mt-1">
                                            {user.tenantId}
                                        </p>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Role & Permissions */}
                            <Card className="dark:bg-gray-800 dark:border-gray-700">
                                <CardHeader>
                                    <CardTitle className="dark:text-white flex items-center gap-2">
                                        <Shield className="w-5 h-5" />
                                        {t('profile.roleAndPermissions')}
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="p-4 bg-primary-50 dark:bg-primary-900/20 rounded-lg border border-primary-200 dark:border-primary-800">
                                        <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                                            {t('profile.yourRole')}
                                        </p>
                                        <p className="text-2xl font-bold text-primary-600 dark:text-primary-400 mt-1">
                                            {getRoleLabel(user.role, t)}
                                        </p>
                                    </div>
                                </CardContent>
                            </Card>
                        </>
                    )}

                    {activeTab === 'security' && (
                        <Card className="dark:bg-gray-800 dark:border-gray-700">
                            <CardHeader>
                                <CardTitle className="dark:text-white flex items-center gap-2">
                                    <Lock className="w-5 h-5" />
                                    Change Password
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <form onSubmit={handlePasswordChange} className="space-y-4">
                                    <Input
                                        label="Current Password"
                                        type="password"
                                        value={passwordData.currentPassword}
                                        onChange={(e) => setPasswordData(prev => ({ ...prev, currentPassword: e.target.value }))}
                                        required
                                    />

                                    <div className="space-y-2">
                                        <Input
                                            label="New Password"
                                            type="password"
                                            value={passwordData.newPassword}
                                            onChange={(e) => setPasswordData(prev => ({ ...prev, newPassword: e.target.value }))}
                                            required
                                        />
                                        {passwordStrength && (
                                            <div className="flex items-center gap-2">
                                                <div className="flex-1 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                                                    <div
                                                        className={`h-full transition-all ${passwordStrength === 'weak' ? 'w-1/3 bg-red-500' :
                                                            passwordStrength === 'medium' ? 'w-2/3 bg-yellow-500' :
                                                                'w-full bg-green-500'
                                                            }`}
                                                    />
                                                </div>
                                                <span className={`text-xs font-medium ${passwordStrength === 'weak' ? 'text-red-600 dark:text-red-400' :
                                                    passwordStrength === 'medium' ? 'text-yellow-600 dark:text-yellow-400' :
                                                        'text-green-600 dark:text-green-400'
                                                    }`}>
                                                    {passwordStrength.charAt(0).toUpperCase() + passwordStrength.slice(1)}
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    <div className="space-y-2">
                                        <Input
                                            label="Confirm New Password"
                                            type="password"
                                            value={passwordData.confirmPassword}
                                            onChange={(e) => setPasswordData(prev => ({ ...prev, confirmPassword: e.target.value }))}
                                            required
                                        />
                                        {passwordData.confirmPassword && (
                                            <div className="flex items-center gap-2 text-xs">
                                                {passwordData.newPassword === passwordData.confirmPassword ? (
                                                    <>
                                                        <Check className="w-4 h-4 text-green-600" />
                                                        <span className="text-green-600 dark:text-green-400">Passwords match</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <X className="w-4 h-4 text-red-600" />
                                                        <span className="text-red-600 dark:text-red-400">Passwords do not match</span>
                                                    </>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                                        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                                            Password requirements:
                                        </p>
                                        <ul className="text-sm text-gray-600 dark:text-gray-400 space-y-1">
                                            <li className="flex items-center gap-2">
                                                {passwordData.newPassword.length >= 8 ? <Check className="w-4 h-4 text-green-600" /> : <X className="w-4 h-4 text-gray-400" />}
                                                At least 8 characters
                                            </li>
                                            <li className="flex items-center gap-2">
                                                {/[A-Z]/.test(passwordData.newPassword) ? <Check className="w-4 h-4 text-green-600" /> : <X className="w-4 h-4 text-gray-400" />}
                                                One uppercase letter
                                            </li>
                                            <li className="flex items-center gap-2">
                                                {/[a-z]/.test(passwordData.newPassword) ? <Check className="w-4 h-4 text-green-600" /> : <X className="w-4 h-4 text-gray-400" />}
                                                One lowercase letter
                                            </li>
                                            <li className="flex items-center gap-2">
                                                {/[0-9]/.test(passwordData.newPassword) ? <Check className="w-4 h-4 text-green-600" /> : <X className="w-4 h-4 text-gray-400" />}
                                                One number
                                            </li>
                                        </ul>
                                    </div>

                                    <div className="flex justify-end pt-4">
                                        <Button
                                            type="submit"
                                            variant="primary"
                                            disabled={isLoading || !passwordData.currentPassword || !passwordData.newPassword || passwordData.newPassword !== passwordData.confirmPassword}
                                        >
                                            {isLoading ? 'Changing...' : 'Change Password'}
                                        </Button>
                                    </div>
                                </form>
                            </CardContent>
                        </Card>
                    )}

                    {activeTab === 'preferences' && (
                        <div className="space-y-6">
                            {/* Language Preference */}
                            <Card className="dark:bg-gray-800 dark:border-gray-700">
                                <CardHeader>
                                    <CardTitle className="dark:text-white flex items-center gap-2">
                                        <SettingsIcon className="w-5 h-5" />
                                        Language
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                                            Preferred Language
                                        </label>
                                        <select
                                            className="w-full px-4 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                                            value={preferences.language}
                                            onChange={(e) => setPreferences({ ...preferences, language: e.target.value })}
                                        >
                                            <option value="en">English</option>
                                            <option value="tr">Türkçe</option>
                                            <option value="es">Español</option>
                                            <option value="fr">Français</option>
                                            <option value="de">Deutsch</option>
                                        </select>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Theme Preference */}
                            <Card className="dark:bg-gray-800 dark:border-gray-700">
                                <CardHeader>
                                    <CardTitle className="dark:text-white flex items-center gap-2">
                                        <SettingsIcon className="w-5 h-5" />
                                        Appearance
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="space-y-4">
                                        <div>
                                            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3 block">
                                                Theme Preference
                                            </label>
                                            <div className="grid grid-cols-3 gap-3">
                                                <button
                                                    type="button"
                                                    onClick={() => setPreferences({ ...preferences, theme: 'light' })}
                                                    className={`p-4 border-2 rounded-lg text-center transition-all ${preferences.theme === 'light' ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20' : 'border-gray-300 dark:border-gray-600 hover:border-primary-400'}`}
                                                >
                                                    <div className="text-2xl mb-2">☀️</div>
                                                    <div className="text-sm font-medium text-gray-900 dark:text-white">Light</div>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setPreferences({ ...preferences, theme: 'dark' })}
                                                    className={`p-4 border-2 rounded-lg text-center transition-all ${preferences.theme === 'dark' ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20' : 'border-gray-300 dark:border-gray-600 hover:border-primary-400'}`}
                                                >
                                                    <div className="text-2xl mb-2">🌙</div>
                                                    <div className="text-sm font-medium text-gray-900 dark:text-white">Dark</div>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setPreferences({ ...preferences, theme: 'system' })}
                                                    className={`p-4 border-2 rounded-lg text-center transition-all ${preferences.theme === 'system' ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20' : 'border-gray-300 dark:border-gray-600 hover:border-primary-400'}`}
                                                >
                                                    <div className="text-2xl mb-2">💻</div>
                                                    <div className="text-sm font-medium text-gray-900 dark:text-white">System</div>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Notification Preferences */}
                            <Card className="dark:bg-gray-800 dark:border-gray-700">
                                <CardHeader>
                                    <CardTitle className="dark:text-white flex items-center gap-2">
                                        <SettingsIcon className="w-5 h-5" />
                                        Notifications
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="space-y-4">
                                        <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
                                            <div>
                                                <p className="font-medium text-gray-900 dark:text-white">Email Notifications</p>
                                                <p className="text-sm text-gray-500 dark:text-gray-400">Receive updates via email</p>
                                            </div>
                                            <label className="relative inline-flex items-center cursor-pointer">
                                                <input type="checkbox" defaultChecked className="sr-only peer" />
                                                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 dark:peer-focus:ring-primary-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary-600"></div>
                                            </label>
                                        </div>
                                        <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
                                            <div>
                                                <p className="font-medium text-gray-900 dark:text-white">Task Updates</p>
                                                <p className="text-sm text-gray-500 dark:text-gray-400">Get notified about task changes</p>
                                            </div>
                                            <label className="relative inline-flex items-center cursor-pointer">
                                                <input type="checkbox" defaultChecked className="sr-only peer" />
                                                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 dark:peer-focus:ring-primary-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary-600"></div>
                                            </label>
                                        </div>
                                        <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
                                            <div>
                                                <p className="font-medium text-gray-900 dark:text-white">Team Invitations</p>
                                                <p className="text-sm text-gray-500 dark:text-gray-400">Alerts for new team members</p>
                                            </div>
                                            <label className="relative inline-flex items-center cursor-pointer">
                                                <input type="checkbox" defaultChecked className="sr-only peer" />
                                                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 dark:peer-focus:ring-primary-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary-600"></div>
                                            </label>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Timezone */}
                            <Card className="dark:bg-gray-800 dark:border-gray-700">
                                <CardHeader>
                                    <CardTitle className="dark:text-white flex items-center gap-2">
                                        <SettingsIcon className="w-5 h-5" />
                                        Timezone
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                                            Your Timezone
                                        </label>
                                        <select
                                            className="w-full px-4 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                                            value={preferences.timezone}
                                            onChange={(e) => setPreferences({ ...preferences, timezone: e.target.value })}
                                        >
                                            <option value="UTC-12">UTC-12:00 (Baker Island)</option>
                                            <option value="UTC-11">UTC-11:00 (American Samoa)</option>
                                            <option value="UTC-10">UTC-10:00 (Hawaii)</option>
                                            <option value="UTC-9">UTC-09:00 (Alaska)</option>
                                            <option value="UTC-8">UTC-08:00 (Pacific Time)</option>
                                            <option value="UTC-7">UTC-07:00 (Mountain Time)</option>
                                            <option value="UTC-6">UTC-06:00 (Central Time)</option>
                                            <option value="UTC-5">UTC-05:00 (Eastern Time)</option>
                                            <option value="UTC-4">UTC-04:00 (Atlantic Time)</option>
                                            <option value="UTC-3">UTC-03:00 (Buenos Aires)</option>
                                            <option value="UTC-2">UTC-02:00 (Mid-Atlantic)</option>
                                            <option value="UTC-1">UTC-01:00 (Azores)</option>
                                            <option value="UTC+0">UTC+00:00 (London)</option>
                                            <option value="UTC+1">UTC+01:00 (Paris)</option>
                                            <option value="UTC+2">UTC+02:00 (Cairo)</option>
                                            <option value="UTC+3">UTC+03:00 (Istanbul)</option>
                                            <option value="UTC+4">UTC+04:00 (Dubai)</option>
                                            <option value="UTC+5">UTC+05:00 (Karachi)</option>
                                            <option value="UTC+6">UTC+06:00 (Dhaka)</option>
                                            <option value="UTC+7">UTC+07:00 (Bangkok)</option>
                                            <option value="UTC+8">UTC+08:00 (Singapore)</option>
                                            <option value="UTC+9">UTC+09:00 (Tokyo)</option>
                                            <option value="UTC+10">UTC+10:00 (Sydney)</option>
                                            <option value="UTC+11">UTC+11:00 (Solomon Islands)</option>
                                            <option value="UTC+12">UTC+12:00 (Auckland)</option>
                                        </select>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Save Button */}
                            <div className="flex justify-end">
                                <Button
                                    variant="primary"
                                    onClick={handlePreferencesSave}
                                    disabled={preferencesLoading}
                                >
                                    {preferencesLoading ? 'Saving...' : 'Save Preferences'}
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </DashboardLayout>
    );
};
