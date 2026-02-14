import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { Alert } from '../ui/Alert';
import { useTranslation } from 'react-i18next';

interface CreateProjectModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: (project?: { id: string; name: string }) => void;
}

export const CreateProjectModal: React.FC<CreateProjectModalProps> = ({ isOpen, onClose, onSuccess }) => {
    const { t } = useTranslation();
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            const token = localStorage.getItem('token');
            const response = await fetch('/api/projects', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ name, description })
            });

            if (!response.ok) {
                let errorMessage = t('errors.createProjectFailed');
                try {
                    const data = await response.json();
                    errorMessage = data.error || errorMessage;
                } catch (e) {
                    console.error('Failed to parse error response', e);
                    errorMessage = `${t('errors.serverError')}: ${response.status} ${response.statusText}`;
                }
                throw new Error(errorMessage);
            }

            const data = await response.json();
            const newProject = data.data?.project; // Assuming API returns { data: { project: { id, name, ... } } }

            onSuccess(newProject);
            onClose();
            setName('');
            setDescription('');
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={t('dashboard.createProject')}>
            <form onSubmit={handleSubmit} className="space-y-4">
                {error && <Alert variant="error">{error}</Alert>}

                <Input
                    label={t('dashboard.projectName')}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    placeholder={t('dashboard.projectNamePlaceholder')}
                />

                <Input
                    label={t('dashboard.projectDescription')}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={t('dashboard.projectDescriptionPlaceholder')}
                />

                <div className="flex justify-end gap-3 mt-6">
                    <Button type="button" variant="ghost" onClick={onClose}>
                        {t('common.cancel')}
                    </Button>
                    <Button type="submit" variant="primary" isLoading={loading}>
                        {t('dashboard.createProject')}
                    </Button>
                </div>
            </form>
        </Modal>
    );
};
