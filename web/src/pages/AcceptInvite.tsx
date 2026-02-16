import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export const AcceptInvite: React.FC = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const { t } = useTranslation(); // Added useTranslation hook
    const [status, setStatus] = useState<'loading' | 'success' | 'error' | 'expired'>('loading');
    const [message, setMessage] = useState('');
    const [inviteData, setInviteData] = useState<any>(null);

    useEffect(() => {
        const token = searchParams.get('token');

        const acceptInvite = async () => {
            if (!token) {
                setStatus('error');
                setMessage(t('errors.invalidInviteToken'));
                return;
            }

            try {
                // Determine if we need to call accept-invite (if user exists) or just validate it
                // Assuming this endpoint validates and/or accepts
                const data = await api.get<{ message: string; email: string; requiresRegistration?: boolean; organizationName?: string; role?: string }>(`/accept-invite?token=${token}`);

                if (data.requiresRegistration) {
                    navigate(`/register?token=${token}&email=${encodeURIComponent(data.email)}`);
                } else {
                    // If registration is not required, it means the user already exists and the invite is accepted.
                    // We can display a success message and redirect to login.
                    setInviteData(data); // Still set inviteData if we want to display it before redirect
                    setStatus('success');
                    setMessage(t('auth.inviteAccepted'));
                    setTimeout(() => navigate('/login'), 2000);
                }
            } catch (err: any) {
                setStatus('error');
                setMessage(err.message || t('errors.inviteAcceptFailed'));
            }
        };

        acceptInvite();
    }, [searchParams, navigate, t]); // Updated dependency array

    const handleAccept = () => {
        const token = searchParams.get('token');
        // Redirect to register page with token
        navigate(`/register?token=${token}`);
    };

    if (status === 'loading') {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
                    <p className="text-gray-600 dark:text-gray-400">Verifying invitation...</p>
                </div>
            </div>
        );
    }

    if (status === 'error') {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
                <div className="max-w-md w-full bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8 text-center">
                    <div className="w-16 h-16 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mx-auto mb-4">
                        <svg className="w-8 h-8 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </div>
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Invalid Invitation</h2>
                    <p className="text-gray-600 dark:text-gray-400 mb-6">{message}</p>
                    <button
                        onClick={() => navigate('/login')}
                        className="px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                    >
                        Go to Login
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
            <div className="max-w-md w-full bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8">
                <div className="text-center mb-6">
                    <div className="w-16 h-16 bg-green-100 dark:bg-green-900/20 rounded-full flex items-center justify-center mx-auto mb-4">
                        <svg className="w-8 h-8 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                    </div>
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">You're Invited! 🎉</h2>
                    <p className="text-gray-600 dark:text-gray-400">
                        You've been invited to join <strong>{inviteData?.organizationName || 'an organization'}</strong>
                    </p>
                </div>

                <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-4 mb-6">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-sm text-gray-600 dark:text-gray-400">Email:</span>
                        <span className="text-sm font-medium text-gray-900 dark:text-white">{inviteData?.email}</span>
                    </div>
                    <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600 dark:text-gray-400">Role:</span>
                        <span className="text-sm font-medium text-gray-900 dark:text-white">{inviteData?.role}</span>
                    </div>
                </div>

                <button
                    onClick={handleAccept}
                    className="w-full px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors font-medium"
                >
                    Accept Invitation & Create Account
                </button>

                <p className="text-center text-sm text-gray-500 dark:text-gray-400 mt-4">
                    Already have an account?{' '}
                    <button
                        onClick={() => navigate('/login')}
                        className="text-primary-600 hover:text-primary-700 font-medium"
                    >
                        Sign in
                    </button>
                </p>
            </div>
        </div>
    );
};
