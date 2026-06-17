import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { Target, Plus, Trash2, ExternalLink, TrendingUp, Users, Eye, X, Loader2 } from "lucide-react";
import { getCompetitors, createCompetitor, deleteCompetitor } from "../api";
import ModalConfirm from "./ModalConfirm";

export default function Competitor() {
  const [competitors, setCompetitors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [form, setForm] = useState({ name: "", platform: "instagram", profile_url: "", tracked_influencers_text: "", notes: "" });

  useEffect(() => { load(); }, []);

  async function load() {
    try { const res = await getCompetitors(); setCompetitors(res.data); }
    catch (e) { console.error(e); }
    finally { setLoading(false); }
  }

  async function handleCreate() {
    if (!form.name) return;
    const tracked = form.tracked_influencers_text.split("\n").map((u) => u.trim()).filter(Boolean);
    try {
      await createCompetitor({ name: form.name, platform: form.platform, profile_url: form.profile_url || null, tracked_influencers: tracked.length > 0 ? tracked : null, notes: form.notes || null });
      setShowCreate(false);
      setForm({ name: "", platform: "instagram", profile_url: "", tracked_influencers_text: "", notes: "" });
      load();
    } catch (e) { alert("创建失败"); }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    await deleteCompetitor(deleteTarget); setDeleteTarget(null); load();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">竞品监测</h1>
          <p className="text-sm text-slate-500 mt-1">追踪竞品网红投放动态，拆解爆款内容逻辑</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn-primary flex items-center gap-2">
          <Plus className="w-4 h-4" /> 添加竞品
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-brand-500" /></div>
      ) : competitors.length === 0 ? (
        <div className="card text-center py-20 text-slate-400"><Target className="w-12 h-12 mx-auto mb-3 opacity-40" /><p>暂无竞品数据，点击右上角添加</p></div>
      ) : (
        <div className="space-y-4">
          {competitors.map((comp) => (
            <div key={comp.id} className="card-hover">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-400 to-red-500 flex items-center justify-center">
                    <Target className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-800">{comp.name}</h3>
                    <span className={`badge ${comp.platform === "instagram" ? "bg-pink-50 text-pink-600 border-pink-200" : "bg-cyan-50 text-cyan-600 border-cyan-200"}`}>
                      {comp.platform === "instagram" ? "Instagram" : "TikTok"}
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  {comp.profile_url && (
                    <a href={comp.profile_url} target="_blank" rel="noopener noreferrer" className="p-2 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600">
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                  <button onClick={() => setDeleteTarget(comp.id)} className="p-2 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-red-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              {comp.notes && <p className="text-sm text-slate-500 mb-3">{comp.notes}</p>}
              {comp.tracked_influencers && comp.tracked_influencers.length > 0 && (
                <div>
                  <div className="text-xs text-slate-400 mb-2">追踪的网红 ({comp.tracked_influencers.length})</div>
                  <div className="flex flex-wrap gap-2">
                    {comp.tracked_influencers.slice(0, 5).map((url, i) => (
                      <span key={i} className="badge bg-slate-50 text-slate-600 border-slate-200 font-mono text-[10px]">{url.split("/").filter(Boolean).pop()}</span>
                    ))}
                    {comp.tracked_influencers.length > 5 && <span className="badge bg-slate-50 text-slate-400 border-slate-200">+{comp.tracked_influencers.length - 5}</span>}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <h3 className="text-lg font-semibold text-slate-800 mb-4">爆款内容拆解框架</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { title: "内容形式分析", desc: "拆解竞品的视频/图片/Reels 比例，识别高互动内容形态", icon: Eye },
            { title: "KOL 合作策略", desc: "分析竞品合作的 KOL 层级分布、频率与投放节奏", icon: Users },
            { title: "ROI 预测模型", desc: "基于历史数据预测投放收益，优化预算分配策略", icon: TrendingUp },
          ].map((item) => (
            <div key={item.title} className="bg-slate-50 rounded-xl p-4 border border-slate-100">
              <item.icon className="w-8 h-8 text-brand-500 mb-3" />
              <h4 className="font-medium text-slate-800 mb-1">{item.title}</h4>
              <p className="text-xs text-slate-500 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {showCreate && createPortal(
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-800">添加竞品</h2>
              <button onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>
            <div>
              <label className="text-sm font-medium text-slate-600 mb-1 block">竞品名称</label>
              <input className="input-field" placeholder="例：SHEIN" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-600 mb-1 block">平台</label>
              <select className="input-field" value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value })}>
                <option value="instagram">Instagram</option><option value="tiktok">TikTok</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-slate-600 mb-1 block">竞品主页链接</label>
              <input className="input-field" placeholder="https://..." value={form.profile_url} onChange={(e) => setForm({ ...form, profile_url: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-600 mb-1 block">追踪的网红链接（每行一个）</label>
              <textarea className="input-field h-24 resize-none font-mono text-sm" placeholder="https://..." value={form.tracked_influencers_text} onChange={(e) => setForm({ ...form, tracked_influencers_text: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-600 mb-1 block">备注</label>
              <textarea className="input-field h-16 resize-none" placeholder="竞品分析备注..." value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button onClick={() => setShowCreate(false)} className="btn-secondary">取消</button>
              <button onClick={handleCreate} className="btn-primary">添加</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      <ModalConfirm
        open={!!deleteTarget}
        title="删除竞品"
        message="确定删除此竞品及其所有追踪数据？"
        confirmText="删除"
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
