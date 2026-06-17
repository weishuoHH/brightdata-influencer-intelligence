import { useState, useEffect } from "react";
import { Bell, CheckCircle2, AlertTriangle, XCircle, Info, Check, Loader2 } from "lucide-react";
import { getAlerts, markAlertRead, markAllAlertsRead } from "../api";

const LEVEL_CONFIG = {
  info: { icon: Info, color: "text-blue-600", bg: "bg-blue-50", border: "border-blue-200" },
  success: { icon: CheckCircle2, color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-200" },
  warning: { icon: AlertTriangle, color: "text-amber-600", bg: "bg-amber-50", border: "border-amber-200" },
  error: { icon: XCircle, color: "text-red-600", bg: "bg-red-50", border: "border-red-200" },
};

export default function AlertPanel() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterLevel, setFilterLevel] = useState("");
  const [filterRead, setFilterRead] = useState("");

  useEffect(() => { load(); }, [filterLevel, filterRead]);

  async function load() {
    setLoading(true);
    try {
      const params = {};
      if (filterLevel) params.level = filterLevel;
      if (filterRead !== "") params.is_read = filterRead === "true";
      const res = await getAlerts(params);
      setAlerts(res.data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }

  async function handleMarkRead(id) { await markAlertRead(id); load(); }
  async function handleMarkAllRead() { await markAllAlertsRead(); load(); }

  const unreadCount = alerts.filter((a) => !a.is_read).length;

  function formatTime(dateStr) {
    if (!dateStr) return "";
    const d = new Date(dateStr); const now = new Date(); const diff = now - d;
    if (diff < 60000) return "刚刚";
    if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`;
    return d.toLocaleDateString("zh-CN");
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">告警中心</h1>
          <p className="text-sm text-slate-500 mt-1">
            系统告警与任务状态通知
            {unreadCount > 0 && <span className="ml-2 badge bg-red-50 text-red-600 border-red-200">{unreadCount} 条未读</span>}
          </p>
        </div>
        <button onClick={handleMarkAllRead} className="btn-secondary text-sm flex items-center gap-1.5">
          <Check className="w-4 h-4" /> 全部已读
        </button>
      </div>

      <div className="flex gap-3 flex-wrap">
        <select value={filterLevel} onChange={(e) => setFilterLevel(e.target.value)} className="input-field w-auto">
          <option value="">全部级别</option><option value="info">信息</option><option value="success">成功</option><option value="warning">警告</option><option value="error">错误</option>
        </select>
        <select value={filterRead} onChange={(e) => setFilterRead(e.target.value)} className="input-field w-auto">
          <option value="">全部状态</option><option value="false">未读</option><option value="true">已读</option>
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-brand-500" /></div>
      ) : alerts.length === 0 ? (
        <div className="card text-center py-20 text-slate-400"><Bell className="w-12 h-12 mx-auto mb-3 opacity-40" /><p>暂无告警信息</p></div>
      ) : (
        <div className="space-y-2">
          {alerts.map((alert) => {
            const config = LEVEL_CONFIG[alert.level] || LEVEL_CONFIG.info;
            const Icon = config.icon;
            return (
              <div key={alert.id} className={`card-hover flex items-start gap-4 ${!alert.is_read ? "border-l-4 border-l-brand-500" : "opacity-60"}`}>
                <div className={`w-10 h-10 rounded-xl ${config.bg} flex items-center justify-center shrink-0`}>
                  <Icon className={`w-5 h-5 ${config.color}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium text-slate-800 truncate">{alert.title}</h3>
                    <span className={`badge ${config.bg} ${config.color} ${config.border} shrink-0`}>
                      {alert.level === "info" && "信息"}{alert.level === "success" && "成功"}{alert.level === "warning" && "警告"}{alert.level === "error" && "错误"}
                    </span>
                  </div>
                  {alert.message && <p className="text-sm text-slate-500 mt-1 line-clamp-2">{alert.message}</p>}
                  <div className="flex items-center gap-3 mt-2 text-xs text-slate-400">
                    <span>{formatTime(alert.created_at)}</span>
                    {alert.source && <span>来源: {alert.source}</span>}
                  </div>
                </div>
                {!alert.is_read && (
                  <button onClick={() => handleMarkRead(alert.id)} className="shrink-0 p-2 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors" title="标记已读">
                    <Check className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
