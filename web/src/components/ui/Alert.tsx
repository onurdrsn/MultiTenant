import React from 'react';
import { cn } from '../../utils/cn';
import { AlertCircle, CheckCircle, Info, XCircle, X } from 'lucide-react';

interface AlertProps {
    variant?: 'info' | 'success' | 'warning' | 'error';
    title?: string;
    children: React.ReactNode;
    onClose?: () => void;
    className?: string;
}

const variantStyles = {
    info: 'bg-blue-50 border-blue-200 text-blue-900',
    success: 'bg-green-50 border-green-200 text-green-900',
    warning: 'bg-yellow-50 border-yellow-200 text-yellow-900',
    error: 'bg-red-50 border-red-200 text-red-900',
};

const variantIcons = {
    info: Info,
    success: CheckCircle,
    warning: AlertCircle,
    error: XCircle,
};

const iconColors = {
    info: 'text-blue-500',
    success: 'text-green-500',
    warning: 'text-yellow-500',
    error: 'text-red-500',
};

export const Alert: React.FC<AlertProps> = ({
    variant = 'info',
    title,
    children,
    onClose,
    className,
}) => {
    const Icon = variantIcons[variant];

    return (
        <div
            className={cn(
                'relative rounded-lg border p-4 flex gap-3',
                variantStyles[variant],
                className
            )}
            role="alert"
        >
            <Icon className={cn('h-5 w-5 flex-shrink-0 mt-0.5', iconColors[variant])} />

            <div className="flex-1">
                {title && (
                    <h5 className="font-semibold mb-1">{title}</h5>
                )}
                <div className="text-sm">{children}</div>
            </div>

            {onClose && (
                <button
                    onClick={onClose}
                    className="absolute top-3 right-3 p-1 rounded-md hover:bg-black/5 transition-colors"
                    aria-label="Close alert"
                >
                    <X className="h-4 w-4" />
                </button>
            )}
        </div>
    );
};
