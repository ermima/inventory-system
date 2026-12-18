// src/components/ConfirmModal.tsx
'use client'

import { AlertTriangle, CheckCircle, Info, X } from 'lucide-react'

export type ConfirmModalType = 'danger' | 'success' | 'warning' | 'info'

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: ConfirmModalType;
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmModal({
  isOpen,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  type = 'warning',
  isLoading = false,
  onConfirm,
  onCancel
}: ConfirmModalProps) {
  if (!isOpen) return null;

  // Dynamic styling based on the type of prompt
  const styles = {
    danger: { icon: AlertTriangle, color: 'text-red-500', bg: 'bg-red-100', btn: 'bg-red-600 hover:bg-red-700' },
    success: { icon: CheckCircle, color: 'text-green-500', bg: 'bg-green-100', btn: 'bg-green-600 hover:bg-green-700' },
    warning: { icon: AlertTriangle, color: 'text-brand', bg: 'bg-brand-light', btn: 'bg-brand hover:bg-brand-hover' },
    info: { icon: Info, color: 'text-blue-500', bg: 'bg-blue-100', btn: 'bg-blue-600 hover:bg-blue-700' },
  }

  const CurrentStyle = styles[type]
  const Icon = CurrentStyle.icon

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90dvh] overflow-y-auto animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="flex justify-end p-4 pb-0">
          <button onClick={onCancel} disabled={isLoading} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 pb-6 pt-2 text-center">
          <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${CurrentStyle.bg} mb-4`}>
            <Icon className={`h-8 w-8 ${CurrentStyle.color}`} />
          </div>
          <h3 className="text-xl font-bold text-gray-900 mb-2">{title}</h3>
          <p className="text-sm text-gray-500">{message}</p>
        </div>

        {/* Footer Actions */}
        <div className="bg-gray-50 px-6 py-4 flex gap-3 justify-end border-t border-gray-100">
          <button
            onClick={onCancel}
            disabled={isLoading}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:outline-none transition-colors disabled:opacity-50"
          >
            {cancelText}
          </button>
          <button
            onClick={onConfirm}
            disabled={isLoading}
            className={`px-4 py-2 text-sm font-medium text-white rounded-lg focus:outline-none transition-colors disabled:opacity-70 flex items-center ${CurrentStyle.btn}`}
          >
            {isLoading ? (
              <span className="flex items-center">
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                Processing...
              </span>
            ) : confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}