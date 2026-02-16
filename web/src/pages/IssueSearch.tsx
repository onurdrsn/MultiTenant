import React, { useState, useEffect } from 'react';
import { Search, Filter, Star, Save, X, ChevronDown } from 'lucide-react';
import { useAuthStore } from '../stores/authStore';

interface SearchResult {
    issue_key: string;
    summary: string;
    status_name: string;
    status_color: string;
    issue_type_name: string;
    issue_type_icon: string;
    assignee_first_name?: string;
    assignee_last_name?: string;
    priority: string;
    created_at: string;
}

interface SavedFilter {
    id: string;
    name: string;
    description?: string;
    jql: string;
    is_favorite: boolean;
    is_shared: boolean;
}

export const IssueSearch: React.FC = () => {
    const token = useAuthStore((state) => state.token);
    const [jqlQuery, setJqlQuery] = useState('');
    const [results, setResults] = useState<SearchResult[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [savedFilters, setSavedFilters] = useState<SavedFilter[]>([]);
    const [showSaveDialog, setShowSaveDialog] = useState(false);
    const [showFilters, setShowFilters] = useState(false);
    const [executionTime, setExecutionTime] = useState(0);

    // Quick filters
    const quickFilters = [
        { label: 'Assigned to me', jql: 'assignee = currentUser()' },
        { label: 'Created by me', jql: 'reporter = currentUser()' },
        { label: 'Recently updated', jql: 'updated >= -7d' },
        { label: 'High priority', jql: 'priority = "HIGH"' },
        { label: 'In progress', jql: 'status = "In Progress"' },
        { label: 'To do', jql: 'status = "To Do"' },
    ];

    useEffect(() => {
        loadSavedFilters();
    }, []);

    const loadSavedFilters = async () => {
        try {
            const response = await fetch('/api/v2/filters', {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });
            const data = await response.json();
            if (data.success) {
                setSavedFilters(data.data.filters);
            }
        } catch (err) {
            console.error('Failed to load filters:', err);
        }
    };

    const executeSearch = async (query: string = jqlQuery) => {
        if (!query.trim()) {
            setError('Please enter a JQL query');
            return;
        }

        setLoading(true);
        setError('');

        try {
            const response = await fetch('/api/v2/search', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ jql: query })
            });

            const data = await response.json();

            if (data.success) {
                setResults(data.data.issues);
                setExecutionTime(data.data.executionTime);
            } else {
                setError(data.error || 'Search failed');
            }
        } catch (err: any) {
            setError(err.message || 'Failed to execute search');
        } finally {
            setLoading(false);
        }
    };

    const saveFilter = async (name: string, description: string, isFavorite: boolean) => {
        try {
            const response = await fetch('/api/v2/filters', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    name,
                    description,
                    jql: jqlQuery,
                    isFavorite,
                    isShared: false
                })
            });

            const data = await response.json();

            if (data.success) {
                setSavedFilters([...savedFilters, data.data.filter]);
                setShowSaveDialog(false);
            } else {
                setError(data.error || 'Failed to save filter');
            }
        } catch (err: any) {
            setError(err.message || 'Failed to save filter');
        }
    };

    const toggleFavorite = async (filterId: string, currentFavorite: boolean) => {
        try {
            await fetch(`/api/v2/filters/${filterId}`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ isFavorite: !currentFavorite })
            });
            loadSavedFilters();
        } catch (err) {
            console.error('Failed to toggle favorite:', err);
        }
    };

    const deleteFilter = async (filterId: string) => {
        if (!confirm('Are you sure you want to delete this filter?')) return;

        try {
            await fetch(`/api/v2/filters/${filterId}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });
            loadSavedFilters();
        } catch (err) {
            console.error('Failed to delete filter:', err);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900 p-6">
            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <div className="mb-6">
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Issue Search</h1>
                    <p className="text-gray-600 dark:text-gray-400">Search issues using JQL (Jira Query Language)</p>
                </div>

                {/* Search Bar */}
                <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 mb-6">
                    <div className="flex gap-4 mb-4">
                        <div className="flex-1">
                            <input
                                type="text"
                                value={jqlQuery}
                                onChange={(e) => setJqlQuery(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && executeSearch()}
                                placeholder='e.g., project = "ABC" AND status = "IN_PROGRESS"'
                                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 dark:bg-gray-700 dark:text-white"
                            />
                        </div>
                        <button
                            onClick={() => executeSearch()}
                            disabled={loading}
                            className="px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 flex items-center gap-2"
                        >
                            <Search className="w-5 h-5" />
                            {loading ? 'Searching...' : 'Search'}
                        </button>
                        <button
                            onClick={() => setShowSaveDialog(true)}
                            disabled={!jqlQuery.trim()}
                            className="px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50"
                        >
                            <Save className="w-5 h-5" />
                        </button>
                        <button
                            onClick={() => setShowFilters(!showFilters)}
                            className="px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center gap-2"
                        >
                            <Filter className="w-5 h-5" />
                            <ChevronDown className={`w-4 h-4 transition-transform ${showFilters ? 'rotate-180' : ''}`} />
                        </button>
                    </div>

                    {/* Quick Filters */}
                    <div className="flex flex-wrap gap-2">
                        {quickFilters.map((filter) => (
                            <button
                                key={filter.label}
                                onClick={() => {
                                    setJqlQuery(filter.jql);
                                    executeSearch(filter.jql);
                                }}
                                className="px-3 py-1.5 text-sm bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-md hover:bg-gray-200 dark:hover:bg-gray-600"
                            >
                                {filter.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Saved Filters Sidebar */}
                {showFilters && (
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 mb-6">
                        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Saved Filters</h3>
                        <div className="space-y-2">
                            {savedFilters.length === 0 ? (
                                <p className="text-gray-500 dark:text-gray-400 text-sm">No saved filters yet</p>
                            ) : (
                                savedFilters.map((filter) => (
                                    <div
                                        key={filter.id}
                                        className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 group"
                                    >
                                        <button
                                            onClick={() => {
                                                setJqlQuery(filter.jql);
                                                executeSearch(filter.jql);
                                            }}
                                            className="flex-1 text-left"
                                        >
                                            <div className="flex items-center gap-2">
                                                <span className="font-medium text-gray-900 dark:text-white">{filter.name}</span>
                                                {filter.is_shared && (
                                                    <span className="text-xs bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-2 py-0.5 rounded">Shared</span>
                                                )}
                                            </div>
                                            {filter.description && (
                                                <p className="text-sm text-gray-500 dark:text-gray-400">{filter.description}</p>
                                            )}
                                            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1 font-mono">{filter.jql}</p>
                                        </button>
                                        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button
                                                onClick={() => toggleFavorite(filter.id, filter.is_favorite)}
                                                className="p-1 hover:bg-gray-200 dark:hover:bg-gray-600 rounded"
                                            >
                                                <Star className={`w-4 h-4 ${filter.is_favorite ? 'fill-yellow-400 text-yellow-400' : 'text-gray-400'}`} />
                                            </button>
                                            <button
                                                onClick={() => deleteFilter(filter.id)}
                                                className="p-1 hover:bg-gray-200 dark:hover:bg-gray-600 rounded"
                                            >
                                                <X className="w-4 h-4 text-red-500" />
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                )}

                {/* Error Message */}
                {error && (
                    <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 mb-6">
                        <p className="text-red-800 dark:text-red-200">{error}</p>
                    </div>
                )}

                {/* Results */}
                {!loading && !error && results.length === 0 && jqlQuery && (
                    <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-6 text-center">
                        <p className="text-blue-800 dark:text-blue-200 mb-2">No issues found</p>
                        <p className="text-sm text-blue-600 dark:text-blue-300">
                            Try adjusting your search query or create some issues first
                        </p>
                    </div>
                )}

                {results.length > 0 && (
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm">
                        <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
                            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                                {results.length} issue{results.length !== 1 ? 's' : ''} found
                            </h3>
                            <span className="text-sm text-gray-500 dark:text-gray-400">
                                {executionTime}ms
                            </span>
                        </div>
                        <div className="divide-y divide-gray-200 dark:divide-gray-700">
                            {results.map((issue) => (
                                <div key={issue.issue_key} className="p-4 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer">
                                    <div className="flex items-start gap-4">
                                        <span className="text-2xl">{issue.issue_type_icon}</span>
                                        <div className="flex-1">
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="font-mono text-sm text-primary-600 dark:text-primary-400 font-medium">
                                                    {issue.issue_key}
                                                </span>
                                                <span
                                                    className="px-2 py-0.5 text-xs rounded-full"
                                                    style={{ backgroundColor: issue.status_color + '20', color: issue.status_color }}
                                                >
                                                    {issue.status_name}
                                                </span>
                                                <span className="text-xs text-gray-500 dark:text-gray-400">
                                                    {issue.priority}
                                                </span>
                                            </div>
                                            <h4 className="text-gray-900 dark:text-white font-medium mb-1">{issue.summary}</h4>
                                            <div className="flex items-center gap-4 text-sm text-gray-500 dark:text-gray-400">
                                                {issue.assignee_first_name && (
                                                    <span>Assignee: {issue.assignee_first_name} {issue.assignee_last_name}</span>
                                                )}
                                                <span>{new Date(issue.created_at).toLocaleDateString()}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Save Filter Dialog */}
                {showSaveDialog && (
                    <SaveFilterDialog
                        jql={jqlQuery}
                        onSave={saveFilter}
                        onClose={() => setShowSaveDialog(false)}
                    />
                )}
            </div>
        </div>
    );
};

interface SaveFilterDialogProps {
    jql: string;
    onSave: (name: string, description: string, isFavorite: boolean) => void;
    onClose: () => void;
}

const SaveFilterDialog: React.FC<SaveFilterDialogProps> = ({ jql, onSave, onClose }) => {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [isFavorite, setIsFavorite] = useState(false);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (name.trim()) {
            onSave(name, description, isFavorite);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 w-full max-w-md">
                <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">Save Filter</h3>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Filter Name *
                        </label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Description
                        </label>
                        <textarea
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg dark:bg-gray-700 dark:text-white"
                            rows={3}
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            JQL Query
                        </label>
                        <div className="px-3 py-2 bg-gray-100 dark:bg-gray-700 rounded-lg font-mono text-sm text-gray-600 dark:text-gray-400">
                            {jql}
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            id="favorite"
                            checked={isFavorite}
                            onChange={(e) => setIsFavorite(e.target.checked)}
                            className="rounded"
                        />
                        <label htmlFor="favorite" className="text-sm text-gray-700 dark:text-gray-300">
                            Add to favorites
                        </label>
                    </div>
                    <div className="flex gap-3 pt-4">
                        <button
                            type="submit"
                            className="flex-1 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                        >
                            Save Filter
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700"
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
