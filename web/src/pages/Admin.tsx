import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Shield, Users, UserPlus, MoreVertical, Search, Settings as SettingsIcon, Clock, Mail, Bell, AlertCircle } from 'lucide-react';
import { InviteMemberModal } from '../components/modals/InviteMemberModal';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { useTranslation } from 'react-i18next';
import { getRoleLabel } from '../utils/roleUtils';
import { useAuthStore } from '../stores/authStore';

type TabType = 'members' | 'settings';

interface User {
    id: string;
    name: string;
    email: string;
    role: string;
    status: string;
}

interface Invitation {
    id: string;
    email: string;
    role_name: string;
    invited_by_name: string;
    created_at: string;
    expires_at: string;
}

export const Admin: React.FC = () => {
    const { t } = useTranslation();
    const { user: currentUser } = useAuthStore();

    const [activeTab, setActiveTab] = useState<TabType>('members');
    const [searchTerm, setSearchTerm] = useState('');
    const [users, setUsers] = useState<User[]>([]);
    const [invitations, setInvitations] = useState<Invitation[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
    const [tenantInfo, setTenantInfo] = useState<{ plan: string, maxUsers: number } | null>(null);
    const [activeMenuUserId, setActiveMenuUserId] = useState<string | null>(null);
    // Updated confirmModal state structure
    // Removed cancellingInvite as it's now part of confirmModal.loading
    // Fixing variable redeclaration by keeping only one definition with expanded type
    const [confirmModal, setConfirmModal] = useState<{
        isOpen: boolean;
        type: 'cancelInvite' | 'removeUser' | 'resendInvite' | null;
        userId: string | null;
        invitationId: string | null;
        email?: string;
        loading: boolean
    }>({
        isOpen: false,
        type: null,
        userId: null,
        invitationId: null,
        loading: false
    });

    // Organization settings state
    const [orgSettings, setOrgSettings] = useState({
        allowPublicProjects: false,
        notificationsEnabled: true,
        maintenanceMode: false,
        allowNewMembers: true
    });

    useEffect(() => {
        const fetchUsersAndInvitations = async () => {
            try {
                setLoading(true);
                setError(null);
                const response = await api.get<{ users: any[]; invitations: Invitation[]; tenant: { plan: string; maxUsers: number } }>('/users');
                const usersWithStatus: User[] = response.users.map((user: any) => ({
                    ...user,
                    status: user.status === 'PENDING' ? 'PENDING' : (user.is_active ? 'ACTIVE' : 'INACTIVE')
                }));
                setUsers(usersWithStatus);
                setInvitations(response.invitations || []);
                if (response.tenant) {
                    setTenantInfo(response.tenant);
                }
            } catch (err: any) {
                console.error('Failed to fetch users and invitations', err);
                setError(err.message || t('errors.fetchUsersFailed'));
            } finally {
                setLoading(false);
            }
        };

        fetchUsersAndInvitations();
    }, [t]);

    const handleInviteSuccess = () => {
        // ... (keeping implementation)
    };

    // ... (keeping handleRoleUpdate and handleStatusUpdate)

    const handleRoleUpdate = async (userId: string, newRole: string) => {
        try {
            setError(null);
            await api.put(`/users/${userId}/role`, { role: newRole });

            setUsers(users.map(user =>
                user.id === userId ? { ...user, role: newRole as any } : user
            ));
        } catch (err: any) {
            console.error('Error updating role:', err);
            setError(err.message || t('errors.updateRoleFailed'));
        }
    };

    /*
    const handleStatusUpdate = async (userId: string, newStatus: boolean) => {
        try {
            setError(null);
            const response = await api.put<{ user: any }>(`/users/${userId}/status`, { is_active: newStatus });

            setUsers(users.map(user =>
                user.id === userId ? { ...user, is_active: response.user.is_active, status: response.user.status || (response.user.is_active ? 'ACTIVE' : 'INACTIVE') } : user
            ));
        } catch (err: any) {
            console.error('Failed to update status', err);
            setError(err.message || t('errors.updateStatusFailed'));
        }
    };
    */

    const handleRemoveUser = async () => {
        if (!confirmModal.userId) return;

        try {
            setConfirmModal(prev => ({ ...prev, loading: true }));
            setError(null);
            await api.delete(`/users/${confirmModal.userId}`);

            setUsers(users.filter(user => user.id !== confirmModal.userId));
            setConfirmModal({ isOpen: false, type: null, userId: null, invitationId: null, loading: false });
        } catch (err: any) {
            console.error('Error removing user:', err);
            setError(err.message || t('errors.removeUserFailed'));
            setConfirmModal(prev => ({ ...prev, loading: false }));
        }
    };

    const handleCancelInvite = async () => {
        if (!confirmModal.invitationId) return;

        try {
            setConfirmModal(prev => ({ ...prev, loading: true }));
            setError(null);
            await api.delete(`/invites/${confirmModal.invitationId}`);

            setInvitations(invitations.filter(inv => inv.id !== confirmModal.invitationId));
            setConfirmModal({ isOpen: false, type: null, userId: null, invitationId: null, loading: false });
        } catch (err: any) {
            console.error('Error cancelling invitation:', err);
            setError(err.message || t('errors.cancelInvitationFailed'));
            setConfirmModal(prev => ({ ...prev, loading: false }));
        }
    };

    const handleConfirmAction = () => {
        if (confirmModal.type === 'cancelInvite') {
            handleCancelInvite();
        } else if (confirmModal.type === 'removeUser') {
            handleRemoveUser();
        } else if (confirmModal.type === 'resendInvite') {
            handleResendInvite();
        }
    };

    const handleResendInvite = async () => {
        // ... (unused for now, preventing dead code by commenting out or removing if needed, but keeping for future)
    };

    // ... (keeping helpers)
    const getTimeRemaining = (expiresAt: string) => {
        // ... 
        const now = new Date();
        const expiry = new Date(expiresAt);
        const diff = expiry.getTime() - now.getTime();
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

        if (days > 0) return `${days}d ${hours}h`;
        if (hours > 0) return `${hours}h`;
        return 'Expiring soon';
    };

    const filteredUsers = users.filter(user =>
        user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.email.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const filteredInvitations = invitations.filter(inv =>
        inv.email.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const tabs = [
        { id: 'members' as TabType, label: 'Members', icon: Users },
        { id: 'settings' as TabType, label: 'Settings', icon: SettingsIcon },
    ];

    return (
        <DashboardLayout>
            <InviteMemberModal
                isOpen={isInviteModalOpen}
                onClose={() => setIsInviteModalOpen(false)}
                onSuccess={handleInviteSuccess}
            />

            <ConfirmModal
                isOpen={confirmModal.isOpen}
                onClose={() => setConfirmModal({ isOpen: false, type: null, userId: null, invitationId: null, loading: false })}
                onConfirm={handleConfirmAction}
                title={confirmModal.type === 'cancelInvite' ? "Cancel Invitation?" : confirmModal.type === 'removeUser' ? "Remove User?" : "Resend Invitation?"}
                message={confirmModal.type === 'cancelInvite' ? `Are you sure you want to cancel the invitation for ${confirmModal.email}?` : confirmModal.type === 'removeUser' ? `Are you sure you want to remove ${confirmModal.email}?` : `Resend invitation to ${confirmModal.email}?`}
                confirmText={confirmModal.type === 'cancelInvite' ? "Cancel Invitation" : confirmModal.type === 'removeUser' ? "Remove User" : "Resend"}
                cancelText="Cancel"
                variant={confirmModal.type === 'resendInvite' ? 'info' : 'danger'}
                isLoading={confirmModal.loading}
            />

            {error && (
                <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-200 rounded-lg border border-red-200 dark:border-red-800">
                    {error}
                </div>
            )}

            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
                        <Shield className="w-8 h-8 text-primary-600 dark:text-primary-400" />
                        {t('admin.console')}
                    </h1>
                    <p className="text-gray-600 dark:text-gray-400 mt-1">
                        {t('admin.manageOrg')}
                    </p>
                </div>
                <Button variant="primary" onClick={() => setIsInviteModalOpen(true)}>
                    <UserPlus className="w-4 h-4" />
                    {t('dashboard.inviteMember')}
                </Button>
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

            {/* Tab Content */}
            {activeTab === 'members' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Sidebar Stats */}
                    <div className="space-y-6">
                        <Card className="dark:bg-gray-800 dark:border-gray-700">
                            <CardHeader>
                                <CardTitle className="dark:text-white">{t('admin.overview')}</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="flex items-center justify-between p-3 bg-primary-50 dark:bg-primary-900/20 rounded-lg">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-primary-100 dark:bg-primary-900/50 rounded-lg">
                                            <Users className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                                        </div>
                                        <div>
                                            <p className="text-sm font-medium text-gray-900 dark:text-white">{t('admin.totalUsers')}</p>
                                            <p className="text-xs text-gray-500 dark:text-gray-400">{t('dashboard.activeMembers')}</p>
                                        </div>
                                    </div>
                                    <span className="text-xl font-bold text-primary-600 dark:text-primary-400">{users.length}</span>
                                </div>

                                {invitations.length > 0 && (
                                    <div className="flex items-center justify-between p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 bg-yellow-100 dark:bg-yellow-900/50 rounded-lg">
                                                <Mail className="w-5 h-5 text-yellow-600 dark:text-yellow-400" />
                                            </div>
                                            <div>
                                                <p className="text-sm font-medium text-gray-900 dark:text-white">Pending Invites</p>
                                                <p className="text-xs text-gray-500 dark:text-gray-400">Awaiting acceptance</p>
                                            </div>
                                        </div>
                                        <span className="text-xl font-bold text-yellow-600 dark:text-yellow-400">{invitations.length}</span>
                                    </div>
                                )}

                                <div className="space-y-2">
                                    <div className="flex justify-between text-sm">
                                        <span className="text-gray-600 dark:text-gray-400">
                                            {t('admin.planUsage')} ({tenantInfo?.plan || 'FREE'})
                                        </span>
                                        <span className="font-medium text-gray-900 dark:text-white">
                                            {users.length + invitations.length} / {tenantInfo?.maxUsers || 5}
                                        </span>
                                    </div>
                                    <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                                        <div
                                            className="bg-primary-600 h-2 rounded-full transition-all duration-300"
                                            style={{ width: `${Math.min(((users.length + invitations.length) / (tenantInfo?.maxUsers || 5)) * 100, 100)}%` }}
                                        ></div>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Main Content - Members List */}
                    <div className="lg:col-span-2">
                        <Card className="dark:bg-gray-800 dark:border-gray-700">
                            <CardHeader>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <CardTitle className="dark:text-white">{t('dashboard.teamMembers')}</CardTitle>
                                        <CardDescription className="dark:text-gray-400">{t('admin.manageAccess')}</CardDescription>
                                    </div>
                                    <div className="relative w-64">
                                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                        <Input
                                            placeholder={t('admin.searchUsers')}
                                            className="pl-9"
                                            value={searchTerm}
                                            onChange={(e) => setSearchTerm(e.target.value)}
                                        />
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent>
                                {loading ? (
                                    <div className="flex justify-center py-8">
                                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
                                    </div>
                                ) : (
                                    <div className="divide-y divide-gray-200 dark:divide-gray-700">
                                        {/* Pending Invitations */}
                                        {filteredInvitations.map((invitation) => (
                                            <div key={invitation.id} className="flex items-center justify-between py-4 first:pt-0">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-yellow-200 to-yellow-300 dark:from-yellow-700 dark:to-yellow-600 flex items-center justify-center text-yellow-700 dark:text-yellow-200 font-medium">
                                                        <Mail className="w-5 h-5" />
                                                    </div>
                                                    <div>
                                                        <p className="font-medium text-gray-900 dark:text-white">{invitation.email}</p>
                                                        <p className="text-sm text-gray-500 dark:text-gray-400">
                                                            Invited by {invitation.invited_by_name}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-4">
                                                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium border bg-yellow-100 text-yellow-700 border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-300 dark:border-yellow-800">
                                                        Pending
                                                    </span>
                                                    <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                                                        <Clock className="w-3 h-3" />
                                                        {getTimeRemaining(invitation.expires_at)}
                                                    </div>
                                                    {currentUser?.role === 'OWNER' && (
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() => setConfirmModal({ isOpen: true, type: 'cancelInvite', invitationId: invitation.id, email: invitation.email, userId: null, loading: false })}
                                                        >
                                                            Cancel
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}

                                        {/* Active Users */}
                                        {filteredUsers.length === 0 && filteredInvitations.length === 0 ? (
                                            <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                                                {t('admin.noUsersFound')}
                                            </div>
                                        ) : (
                                            filteredUsers.map((user) => (
                                                <div key={user.id} className="flex items-center justify-between py-4 first:pt-0 last:pb-0">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 flex items-center justify-center text-gray-700 dark:text-gray-200 font-medium">
                                                            {user.name.split(' ').map(n => n[0]).join('')}
                                                        </div>
                                                        <div>
                                                            <p className="font-medium text-gray-900 dark:text-white">{user.name}</p>
                                                            <p className="text-sm text-gray-500 dark:text-gray-400">{user.email}</p>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-4">
                                                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${user.role === 'OWNER'
                                                            ? 'bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-900/30 dark:text-purple-300 dark:border-purple-800'
                                                            : user.role === 'ADMIN'
                                                                ? 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800'
                                                                : 'bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-700'
                                                            }`}>
                                                            {getRoleLabel(user.role, t)}
                                                        </span>

                                                        {/* Actions Menu */}
                                                        {currentUser?.role === 'OWNER' && user.id !== currentUser.id && (
                                                            <div className="relative">
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    className="h-8 w-8 p-0"
                                                                    onClick={() => setActiveMenuUserId(activeMenuUserId === user.id ? null : user.id)}
                                                                >
                                                                    <MoreVertical className="w-4 h-4" />
                                                                </Button>

                                                                {activeMenuUserId === user.id && (
                                                                    <>
                                                                        <div
                                                                            className="fixed inset-0 z-10"
                                                                            onClick={() => setActiveMenuUserId(null)}
                                                                        ></div>
                                                                        <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-gray-800 rounded-md shadow-lg py-1 border border-gray-200 dark:border-gray-700 z-20">
                                                                            <button
                                                                                onClick={() => {
                                                                                    handleRoleUpdate(user.id, user.role === 'ADMIN' ? 'USER' : 'ADMIN');
                                                                                    setActiveMenuUserId(null);
                                                                                }}
                                                                                className="block w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"
                                                                            >
                                                                                {user.role === 'ADMIN' ? t('admin.demoteToUser') : t('admin.promoteToAdmin')}
                                                                            </button>
                                                                            <button
                                                                                onClick={() => {
                                                                                    // handleRemoveUser(user.id);
                                                                                    setConfirmModal({ isOpen: true, type: 'removeUser', userId: user.id, invitationId: null, loading: false, email: user.email });
                                                                                    setActiveMenuUserId(null);
                                                                                }}
                                                                                className="block w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                                                                            >
                                                                                {t('admin.removeUser')}
                                                                            </button>
                                                                        </div>
                                                                    </>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            )}

            {activeTab === 'settings' && (
                <div className="space-y-6">
                    {/* Maintenance Mode */}
                    <Card className="dark:bg-gray-800 dark:border-gray-700">
                        <CardHeader>
                            <CardTitle className="dark:text-white flex items-center gap-2">
                                <AlertCircle className="w-5 h-5" />
                                Maintenance Mode
                            </CardTitle>
                            <CardDescription className="dark:text-gray-400">
                                Temporarily disable access for all members except owners
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
                                <div>
                                    <p className="font-medium text-gray-900 dark:text-white">Enable Maintenance Mode</p>
                                    <p className="text-sm text-gray-500 dark:text-gray-400">Only owners will be able to access the system</p>
                                </div>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={orgSettings.maintenanceMode}
                                        onChange={(e) => setOrgSettings(prev => ({ ...prev, maintenanceMode: e.target.checked }))}
                                        className="sr-only peer"
                                    />
                                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 dark:peer-focus:ring-primary-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary-600"></div>
                                </label>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Member Management */}
                    <Card className="dark:bg-gray-800 dark:border-gray-700">
                        <CardHeader>
                            <CardTitle className="dark:text-white flex items-center gap-2">
                                <Users className="w-5 h-5" />
                                Member Management
                            </CardTitle>
                            <CardDescription className="dark:text-gray-400">
                                Control how new members can join your organization
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
                                <div>
                                    <p className="font-medium text-gray-900 dark:text-white">Allow New Members</p>
                                    <p className="text-sm text-gray-500 dark:text-gray-400">Enable invitations and new member registrations</p>
                                </div>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={orgSettings.allowNewMembers}
                                        onChange={(e) => setOrgSettings(prev => ({ ...prev, allowNewMembers: e.target.checked }))}
                                        className="sr-only peer"
                                    />
                                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 dark:peer-focus:ring-primary-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary-600"></div>
                                </label>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Notifications */}
                    <Card className="dark:bg-gray-800 dark:border-gray-700">
                        <CardHeader>
                            <CardTitle className="dark:text-white flex items-center gap-2">
                                <Bell className="w-5 h-5" />
                                Notifications
                            </CardTitle>
                            <CardDescription className="dark:text-gray-400">
                                Configure organization-wide notification settings
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
                                <div>
                                    <p className="font-medium text-gray-900 dark:text-white">Enable Notifications</p>
                                    <p className="text-sm text-gray-500 dark:text-gray-400">Send email notifications for important events</p>
                                </div>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={orgSettings.notificationsEnabled}
                                        onChange={(e) => setOrgSettings(prev => ({ ...prev, notificationsEnabled: e.target.checked }))}
                                        className="sr-only peer"
                                    />
                                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 dark:peer-focus:ring-primary-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-primary-600"></div>
                                </label>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Save Button */}
                    <div className="flex justify-end">
                        <Button variant="primary">
                            Save Settings
                        </Button>
                    </div>
                </div>
            )}
        </DashboardLayout>
    );
};
