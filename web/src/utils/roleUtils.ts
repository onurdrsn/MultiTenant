import type { TFunction } from 'i18next';

export const getRoleLabel = (role: string | undefined | null, t: TFunction): string => {
    if (!role) return '';

    switch (role) {
        case 'OWNER':
            return t('roles.owner');
        case 'ADMIN':
            return t('roles.admin');
        case 'MEMBER':
            return t('roles.member');
        default:
            return role;
    }
};

export const hasPermission = (userRole: string | undefined | null, requiredRole: 'OWNER' | 'ADMIN' | 'MEMBER'): boolean => {
    if (!userRole) return false;

    const roles = ['MEMBER', 'ADMIN', 'OWNER'];
    const userRoleIndex = roles.indexOf(userRole);
    const requiredRoleIndex = roles.indexOf(requiredRole);

    return userRoleIndex >= requiredRoleIndex;
};
