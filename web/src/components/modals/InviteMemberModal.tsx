import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { Alert } from '../ui/Alert';
import { useTranslation } from 'react-i18next';

interface InviteMemberModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

export const InviteMemberModal: React.FC<InviteMemberModalProps> = ({ isOpen, onClose, onSuccess }) => {
    const { t } = useTranslation();
    const [email, setEmail] = useState('');
    const [role, setRole] = useState('MEMBER');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [emailValidation, setEmailValidation] = useState<{ isValid: boolean; message?: string } | null>(null);

    // Validate email in real-time
    const validateEmailInput = (emailValue: string) => {
        if (!emailValue) {
            setEmailValidation(null);
            return;
        }

        // Basic format check
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(emailValue)) {
            setEmailValidation({ isValid: false, message: 'Invalid email format' });
            return;
        }

        // Check for disposable email domains
        const disposableDomains = [
            'tempmail.com', 'guerrillamail.com', '10minutemail.com', 'mailinator.com',
            'throwaway.email', 'temp-mail.org', 'getnada.com', 'maildrop.cc',
            'yopmail.com', 'fakeinbox.com', 'trashmail.com', 'sharklasers.com'
        ];

        const domain = emailValue.toLowerCase().split('@')[1];
        if (disposableDomains.includes(domain)) {
            setEmailValidation({ isValid: false, message: 'Disposable email addresses are not allowed' });
            return;
        }

        setEmailValidation({ isValid: true });
    };

    const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value;
        setEmail(value);
        validateEmailInput(value);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        // Final validation check
        if (emailValidation && !emailValidation.isValid) {
            setError(emailValidation.message || 'Invalid email address');
            setLoading(false);
            return;
        }

        try {
            const token = localStorage.getItem('token');
            console.log(role);
            const response = await fetch('/api/invites', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ email, role })
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || t('errors.inviteFailed'));
            }

            onSuccess();
            onClose();
            setEmail('');
            setRole('MEMBER');
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={t('dashboard.inviteMember')}>
            <form onSubmit={handleSubmit} className="space-y-4">
                {error && <Alert variant="error">{error}</Alert>}

                <div className="space-y-1">
                    <Input
                        label={t('auth.emailAddress')}
                        type="email"
                        value={email}
                        onChange={handleEmailChange}
                        required
                        placeholder="colleague@example.com"
                    />
                    {emailValidation && (
                        <p className={`text-xs ${emailValidation.isValid ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                            {emailValidation.isValid ? '✓ Valid email' : `✗ ${emailValidation.message}`}
                        </p>
                    )}
                </div>

                <div className="space-y-1">
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        {t('dashboard.role')}
                    </label>
                    <select
                        value={role}
                        onChange={(e) => setRole(e.target.value)}
                        className="w-full h-10 px-3 rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                    >
                        <option value="MEMBER">{t('roles.member')}</option>
                        <option value="ADMIN">{t('roles.admin')}</option>
                        <option value="OWNER">{t('roles.owner')}</option>
                    </select>
                </div>

                <div className="flex justify-end gap-3 mt-6">
                    <Button type="button" variant="ghost" onClick={onClose}>
                        {t('common.cancel')}
                    </Button>
                    <Button type="submit" variant="primary" isLoading={loading}>
                        {t('dashboard.sendInvite')}
                    </Button>
                </div>
            </form>
        </Modal>
    );
};
