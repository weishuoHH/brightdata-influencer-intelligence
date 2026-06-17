import { useState, useEffect } from "react";
import { Key, Save, CheckCircle2, XCircle, Loader2, Shield, Database, Clock, RefreshCw, Eye, EyeOff, Trash2 } from "lucide-react";
import { getSettings, updateSetting, validateApiKey, clearAllData } from "../api";
import ModalConfirm from "./ModalConfirm";

export default function Settings() {
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [validating, setValidating] = useState(false);
  const [keyStatus, setKeyStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [showClearModal, setShowClearModal] = useState(false);

  useEffect(() => {
    (async () => {
      try { const res = await getSettings(); setApiKey(res.data.brightdata_api_key || ""); }
      catch (e) { console.error(e); }
      finally { setLoading(false); }
    })();
  }, []);

  async function handleSave() {
    setSaving(true);
    try { await updateSetting("brightdata_api_key", apiKey); setSaved(true); setTimeout(() => setSaved(false), 3000); }
    catch (e) { alert("保存失败"); }
    finally { setSaving(false); }
  }

  async function handleValidate() {
    setValidating(true); setKeyStatus(null);
    try { await updateSetting("brightdata_api_key", apiKey); const res = await validateApiKey(); setKeyStatus(res.data.valid ? "valid" : "invalid"); }
    catch (e) { setKeyStatus("invalid"); }
    finally { setValidating(false); }
  }

  async function handleClearAll() {
    setClearing(true);
    try { await clearAllData(); setShowClearModal(false); }
    catch (e) { alert("清空失败"); }
    finally { setClearing(false); }
  }

  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-brand-500" /></div>;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">系统设置</h1>
        <p className="text-sm text-slate-500 mt-1">配置 Bright Data API 密钥与系统参数</p>
      </div>

      <div className="card">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center">
            <Key className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-800">Bright Data API Key</h2>
            <p className="text-xs text-slate-500">用于调用 Bright Data 数据集 API 采集 Instagram / TikTok 数据</p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium text-slate-600 mb-2 block">API Key (Bearer Token)</label>
            <div className="relative">
              <input
                type={showKey ? "text" : "password"}
                className="input-field font-mono pr-10"
                placeholder="输入您的 Bright Data API Key..."
                value={apiKey}
                onChange={(e) => { setApiKey(e.target.value); setKeyStatus(null); }}
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
                title={showKey ? "隐藏" : "显示"}
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {keyStatus === "valid" && (
              <p className="text-xs text-emerald-600 mt-1.5 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> API Key 验证通过
              </p>
            )}
            {keyStatus === "invalid" && (
              <p className="text-xs text-red-600 mt-1.5 flex items-center gap-1">
                <XCircle className="w-3.5 h-3.5" /> API Key 无效，请检查后重试
              </p>
            )}
          </div>

          <div className="flex gap-3">
            <button onClick={handleSave} disabled={saving} className="btn-primary flex items-center gap-2">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {saved ? "已保存" : "保存"}
            </button>
            <button onClick={handleValidate} disabled={validating || !apiKey} className="btn-secondary flex items-center gap-2">
              {validating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
              验证 API Key
            </button>
          </div>
        </div>
      </div>

      <div className="card">
        <h3 className="text-lg font-semibold text-slate-800 mb-4">API 配置信息</h3>
        <div className="space-y-3">
          {[
            { label: "Instagram 数据集 ID", value: "gd_l1vikfch901nx3by4" },
            { label: "TikTok 数据集 ID", value: "gd_l1villgoiiidt09ci" },
            { label: "API 基础地址", value: "https://api.brightdata.com/datasets/v3" },
            { label: "请求模式", value: "同步采集 + 异步轮询" },
          ].map((item) => (
            <div key={item.label} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
              <span className="text-sm text-slate-500">{item.label}</span>
              <code className="text-sm font-mono bg-slate-50 px-3 py-1 rounded-lg text-slate-700 border border-slate-100">{item.value}</code>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h3 className="text-lg font-semibold text-slate-800 mb-4">系统信息</h3>
        <div className="grid grid-cols-2 gap-4">
          {[
            { icon: Database, color: "text-brand-500", title: "数据库", desc: "SQLite 本地存储" },
            { icon: Clock, color: "text-purple-500", title: "定时任务", desc: "APScheduler 后台调度" },
            { icon: RefreshCw, color: "text-emerald-500", title: "增量更新", desc: "支持定时自动采集" },
            { icon: Shield, color: "text-amber-500", title: "数据安全", desc: "API Key 本地加密存储" },
          ].map((item) => (
            <div key={item.title} className="bg-slate-50 rounded-xl p-4 border border-slate-100">
              <item.icon className={`w-6 h-6 ${item.color} mb-2`} />
              <div className="text-sm font-medium text-slate-800">{item.title}</div>
              <div className="text-xs text-slate-500">{item.desc}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="card border-red-100">
        <h3 className="text-lg font-semibold text-red-700 mb-2">危险操作</h3>
        <p className="text-sm text-slate-500 mb-4">清空所有采集数据、任务和告警记录（API Key 设置会保留）</p>
        <button onClick={() => setShowClearModal(true)} className="btn-danger flex items-center gap-2">
          <Trash2 className="w-4 h-4" /> 清空所有数据
        </button>
      </div>

      <ModalConfirm
        open={showClearModal}
        title="清空所有数据"
        message="此操作将删除所有采集任务、KOL 数据、竞品记录和告警信息，且不可恢复。API Key 设置会保留。"
        confirmText={clearing ? "清空中..." : "确认清空"}
        danger
        onConfirm={handleClearAll}
        onCancel={() => setShowClearModal(false)}
      />
    </div>
  );
}
