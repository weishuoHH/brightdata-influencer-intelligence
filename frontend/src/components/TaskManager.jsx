import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  Plus,
  Trash2,
  RotateCcw,
  Clock,
  CheckCircle2,
  XCircle,
  Loader2,
  X,
  Globe,
} from "lucide-react";
import { getTasks, createTask, updateTask, deleteTask, rerunTask } from "../api";
import ModalConfirm from "./ModalConfirm";

const DEFAULT_IG_URLS = `https://www.instagram.com/cristiano/
https://www.instagram.com/kyliejenner/
https://www.instagram.com/kimkardashian/
https://www.instagram.com/arianagrande/
https://www.instagram.com/beyonce/
https://www.instagram.com/therock/
https://www.instagram.com/natgeo/
https://www.instagram.com/nike/
https://www.instagram.com/zendaya/
https://www.instagram.com/mrbeast/
https://www.instagram.com/virat.kohli/
https://www.instagram.com/kingjames/
https://www.instagram.com/leomessi/
https://www.instagram.com/selenagomez/
https://www.instagram.com/justinbieber/
https://www.instagram.com/lewishamilton/
https://www.instagram.com/instagram/
https://www.instagram.com/kyrieirving/
https://www.instagram.com/oprah/
https://www.instagram.com/elonmusk/
https://www.instagram.com/netflix/
https://www.instagram.com/zara/
https://www.instagram.com/hm/
https://www.instagram.com/adidas/
https://www.instagram.com/spotify/
https://www.instagram.com/airbnb/
https://www.instagram.com/puma/
https://www.instagram.com/foodnetwork/
https://www.instagram.com/cats_of_world_/
https://www.instagram.com/australiazoo/`;

const DEFAULT_TT_URLS = `https://www.tiktok.com/@charlidamelio
https://www.tiktok.com/@khaby.lame
https://www.tiktok.com/@mrbeast
https://www.tiktok.com/@bellapoarch
https://www.tiktok.com/@addisonre
https://www.tiktok.com/@zachking
https://www.tiktok.com/@domelipa
https://www.tiktok.com/@willsmith
https://www.tiktok.com/@spencerx
https://www.tiktok.com/@lorengray
https://www.tiktok.com/@brentrivera
https://www.tiktok.com/@dobretwins
https://www.tiktok.com/@jasonderulo
https://www.tiktok.com/@selenagomez
https://www.tiktok.com/@shakira
https://www.tiktok.com/@snoopdogg
https://www.tiktok.com/@jimmyfallon
https://www.tiktok.com/@jlo
https://www.tiktok.com/@taylorswift
https://www.tiktok.com/@eminem`;

const STATUS_MAP = {
  pending: { label: "等待中", icon: Clock, color: "text-slate-500", bg: "bg-slate-100" },
  running: { label: "运行中", icon: Loader2, color: "text-blue-600", bg: "bg-blue-50", animate: true },
  completed: { label: "已完成", icon: CheckCircle2, color: "text-emerald-600", bg: "bg-emerald-50" },
  failed: { label: "失败", icon: XCircle, color: "text-red-600", bg: "bg-red-50" },
};

export default function TaskManager() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [filter, setFilter] = useState({ status: "", platform: "" });
  const [form, setForm] = useState({
    name: "",
    platform: "instagram",
    urlsText: DEFAULT_IG_URLS,
    is_recurring: false,
    interval_minutes: 60,
  });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [createError, setCreateError] = useState("");

  useEffect(() => {
    loadTasks();
    const timer = setInterval(loadTasks, 5000);
    return () => clearInterval(timer);
  }, [filter]);

  function openCreate(platform) {
    setForm({
      name: "",
      platform: platform || "instagram",
      urlsText: platform === "tiktok" ? DEFAULT_TT_URLS : DEFAULT_IG_URLS,
      is_recurring: false,
      interval_minutes: 60,
    });
    setShowCreate(true);
  }

  async function loadTasks() {
    try {
      const params = {};
      if (filter.status) params.status = filter.status;
      if (filter.platform) params.platform = filter.platform;
      const res = await getTasks(params);
      setTasks(res.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate() {
    const urls = form.urlsText.split("\n").map((u) => u.trim()).filter(Boolean);
    if (!form.name || urls.length === 0) return;
    setCreateError("");
    try {
      await createTask({
        name: form.name,
        platform: form.platform,
        urls,
        is_recurring: form.is_recurring,
        interval_minutes: form.interval_minutes,
      });
      setShowCreate(false);
      loadTasks();
    } catch (e) {
      setCreateError(e.response?.data?.detail || "创建失败");
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    await deleteTask(deleteTarget);
    setDeleteTarget(null);
    loadTasks();
  }

  async function handleRerun(id) {
    await rerunTask(id);
    loadTasks();
  }

  async function handleToggleRecurring(task) {
    await updateTask(task.id, { is_recurring: !task.is_recurring });
    loadTasks();
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">采集任务管理</h1>
          <p className="text-sm text-slate-500 mt-1">创建和管理 Instagram / TikTok 数据采集任务</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => openCreate("instagram")} className="btn-secondary flex items-center gap-2 text-sm">
            <Globe className="w-4 h-4 text-pink-500" /> Instagram
          </button>
          <button onClick={() => openCreate("tiktok")} className="btn-secondary flex items-center gap-2 text-sm">
            <Globe className="w-4 h-4 text-cyan-500" /> TikTok
          </button>
          <button onClick={() => openCreate("instagram")} className="btn-primary flex items-center gap-2">
            <Plus className="w-4 h-4" /> 新建任务
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <select value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })} className="input-field w-auto">
          <option value="">全部状态</option>
          <option value="pending">等待中</option>
          <option value="running">运行中</option>
          <option value="completed">已完成</option>
          <option value="failed">失败</option>
        </select>
        <select value={filter.platform} onChange={(e) => setFilter({ ...filter, platform: e.target.value })} className="input-field w-auto">
          <option value="">全部平台</option>
          <option value="instagram">Instagram</option>
          <option value="tiktok">TikTok</option>
        </select>
      </div>

      {/* Task list */}
      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-brand-500" />
        </div>
      ) : tasks.length === 0 ? (
        <div className="card text-center py-20 text-slate-400">
          <Clock className="w-12 h-12 mx-auto mb-3 opacity-40" />
          <p className="text-slate-500">暂无任务，点击上方按钮创建</p>
        </div>
      ) : (
        <div className="space-y-3">
          {tasks.map((task) => {
            const st = STATUS_MAP[task.status] || STATUS_MAP.pending;
            const Icon = st.icon;
            return (
              <div key={task.id} className="card-hover">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl ${st.bg} flex items-center justify-center`}>
                      <Icon className={`w-5 h-5 ${st.color} ${st.animate ? "animate-spin" : ""}`} />
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-800">{task.name}</h3>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className={`badge ${task.platform === "instagram" ? "bg-pink-50 text-pink-600 border-pink-200" : "bg-cyan-50 text-cyan-600 border-cyan-200"}`}>
                          {task.platform === "instagram" ? "Instagram" : "TikTok"}
                        </span>
                        <span className={`text-xs font-medium ${st.color}`}>{st.label}</span>
                        {task.is_recurring && (
                          <span className="badge bg-purple-50 text-purple-600 border-purple-200">
                            <Clock className="w-3 h-3 mr-1" /> 每 {task.interval_minutes} 分钟
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button onClick={() => handleToggleRecurring(task)} className="p-2 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-purple-600 transition-colors" title={task.is_recurring ? "取消定时" : "设为定时"}>
                      <Clock className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleRerun(task.id)} className="p-2 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-blue-600 transition-colors" title="重新运行">
                      <RotateCcw className="w-4 h-4" />
                    </button>
                    <button onClick={() => setDeleteTarget(task.id)} className="p-2 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-red-600 transition-colors" title="删除">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="flex items-center gap-3">
                  <div className="flex-1 bg-slate-100 rounded-full h-2 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${task.status === "failed" ? "bg-red-500" : task.status === "completed" ? "bg-emerald-500" : "bg-brand-500"}`}
                      style={{ width: `${task.progress || 0}%` }}
                    />
                  </div>
                  <span className="text-xs text-slate-500 w-20 text-right">
                    {task.completed_urls || 0}/{task.total_urls || 0}
                  </span>
                </div>

                {task.error_message && (
                  <div className="mt-2 text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2 border border-red-100">
                    {task.error_message}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create Modal — portal to body, bypasses overflow-hidden */}
      {showCreate && createPortal(
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-800">新建采集任务</h2>
              <button onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="text-sm font-medium text-slate-600 mb-1 block">任务名称</label>
              <input
                className="input-field"
                placeholder="例：美妆 KOL 批量采集"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>

            <div>
              <label className="text-sm font-medium text-slate-600 mb-1 block">平台</label>
              <select
                className="input-field"
                value={form.platform}
                onChange={(e) => {
                  const p = e.target.value;
                  setForm({
                    ...form,
                    platform: p,
                    urlsText: p === "tiktok" ? DEFAULT_TT_URLS : DEFAULT_IG_URLS,
                  });
                }}
              >
                <option value="instagram">Instagram</option>
                <option value="tiktok">TikTok</option>
              </select>
            </div>

            <div>
              <label className="text-sm font-medium text-slate-600 mb-1 block">
                网红主页链接（每行一个）
              </label>
              <textarea
                className="input-field h-36 resize-none font-mono text-sm leading-relaxed"
                value={form.urlsText}
                onChange={(e) => setForm({ ...form, urlsText: e.target.value })}
              />
              <p className="text-xs text-slate-400 mt-1">
                已预填默认链接，可直接使用或自行修改
              </p>
            </div>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_recurring}
                  onChange={(e) => setForm({ ...form, is_recurring: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                <span className="text-sm text-slate-600">定时增量更新</span>
              </label>
              {form.is_recurring && (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    className="input-field w-20"
                    value={form.interval_minutes}
                    onChange={(e) => setForm({ ...form, interval_minutes: parseInt(e.target.value) || 60 })}
                    min={5}
                  />
                  <span className="text-sm text-slate-500">分钟</span>
                </div>
              )}
            </div>

            {createError && (
              <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700 flex items-start gap-2">
                <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{createError}</span>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button onClick={() => { setShowCreate(false); setCreateError(""); }} className="btn-secondary">
                取消
              </button>
              <button onClick={handleCreate} className="btn-primary">
                创建并开始采集
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      <ModalConfirm
        open={!!deleteTarget}
        title="删除任务"
        message="确定删除此任务？删除后不可恢复。"
        confirmText="删除"
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
