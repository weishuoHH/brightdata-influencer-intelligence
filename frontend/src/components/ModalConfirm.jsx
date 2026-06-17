import { createPortal } from "react-dom";
import { X, AlertTriangle } from "lucide-react";

export default function ModalConfirm({ open, title, message, confirmText = "确定", cancelText = "取消", danger = false, onConfirm, onCancel }) {
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-sm p-6 space-y-4">
        <div className="flex items-start gap-3">
          {danger && (
            <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-red-500" />
            </div>
          )}
          <div className="flex-1">
            <h3 className="text-base font-semibold text-slate-800">{title}</h3>
            {message && <p className="text-sm text-slate-500 mt-1 leading-relaxed">{message}</p>}
          </div>
          <button onClick={onCancel} className="text-slate-400 hover:text-slate-600 shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button onClick={onCancel} className="btn-secondary text-sm">{cancelText}</button>
          <button onClick={onConfirm} className={`${danger ? "bg-red-600 hover:bg-red-700 text-white" : "btn-primary"} text-sm font-medium px-4 py-2 rounded-lg transition-colors`}>
            {confirmText}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
