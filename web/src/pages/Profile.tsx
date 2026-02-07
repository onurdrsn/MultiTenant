import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { Navbar } from '../components/Navbar';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { User, Mail, Building2, Shield } from 'lucide-react';

export const Profile: React.FC = () => {
    const navigate = useNavigate();
    const { user, isAuthenticated } = useAuthStore();

    // Redirect if not authenticated
    React.useEffect(() => {
        if (!isAuthenticated) {
            navigate('/login');
        }
    }, [isAuthenticated, navigate]);

    if (!user) return null;

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800">
            <Navbar />

            <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-8">Profile Settings</h1>

                <div className="space-y-6">
                    {/* Personal Information */}
                    <Card className="dark:bg-gray-800 dark:border-gray-700">
                        <CardHeader>
                            <CardTitle className="dark:text-white flex items-center gap-2">
                                <User className="w-5 h-5" />
                                Personal Information
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <Input
                                    label="First Name"
                                    value={user.firstName}
                                    disabled
                                />
                                <Input
                                    label="Last Name"
                                    value={user.lastName}
                                    disabled
                                />
                            </div>
                            <Input
                                label="Email"
                                type="email"
                                value={user.email}
                                disabled
                                helperText="Email cannot be changed"
                            />
                        </CardContent>
                    </Card>

                    {/* Organization */}
                    <Card className="dark:bg-gray-800 dark:border-gray-700">
                        <CardHeader>
                            <CardTitle className="dark:text-white flex items-center gap-2">
                                <Building2 className="w-5 h-5" />
                                Organization
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
                                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                                    Organization ID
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
                                Role & Permissions
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="p-4 bg-primary-50 dark:bg-primary-900/20 rounded-lg border border-primary-200 dark:border-primary-800">
                                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                                    Your Role
                                </p>
                                <p className="text-2xl font-bold text-primary-600 dark:text-primary-400 mt-1">
                                    {user.role || 'MEMBER'}
                                </p>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Actions */}
                    <div className="flex justify-end gap-4">
                        <Button variant="outline" onClick={() => navigate('/dashboard')}>
                            Back to Dashboard
                        </Button>
                        <Button variant="primary" disabled>
                            Save Changes (Coming Soon)
                        </Button>
                    </div>
                </div>
            </main>
        </div>
    );
};
