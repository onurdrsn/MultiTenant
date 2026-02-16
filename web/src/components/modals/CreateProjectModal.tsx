import React, { useState } from 'react';
import { api } from '../../services/api';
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
            const response = await api.post<{ project: { id: string; name: string } }>('/projects', { name, description });

            // The api client returns the data property directly if successful
            const newProject = response.project;

            onSuccess(newProject);
            onClose();
            setName('');
            setDescription('');
        } catch (err: any) {
            setError(err.message || t('errors.createProjectFailed'));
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
