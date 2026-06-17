import { useState, useEffect } from "react";
import {
  Search, Download, ExternalLink, ChevronLeft, ChevronRight,
  Loader2, RefreshCw, X, Filter,
} from "lucide-react";
import {
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, ResponsiveContainer,
} from "recharts";
import { getInfluencers, rescoreInfluencer, exportInfluencers } from "../api";

const LEVEL_BADGE = { S: "badge-s", A: "badge-a", B: "badge-b", C: "badge-c", D: "badge-d" };
const LEVEL_LABEL = { S: "S 级 · 顶级", A: "A 级 · 优质", B: "B 级 · 中等", C: "C 级 · 谨慎", D: "D 级 · 不推荐" };

export default function KOLList() {
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [filters, setFilters] = useState({
    platform: "", level: "", min_score: "", max_score: "",
    min_followers: "", max_followers: "", search: "",
    sort_by: "kol_score", sort_order: "desc",
  });

  useEffect(() => { load(); }, [page, filters]);

  async function load() {
    setLoading(true);
    try {
      const params = { page, page_size: 20 };
      Object.entries(filters).forEach(([k, v]) => { if (v !== "" && v != null) params[k] = v; });
      const res = await getInfluencers(params);
      setData(res.data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }

  async function handleExport(fmt) {
    try {
      const res = await exportInfluencers({ format: fmt, platform: filters.platform, level: filters.level });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a"); a.href = url; a.download = `influencers.${fmt}`; a.click();
      URL.revokeObjectURL(url);
    } catch (e) { alert("导出失败"); }
  }

  async function handleRescore(id) {
    await rescoreInfluencer(id);
    load();
    if (selected?.id === id) {
      const res = await getInfluencers({ page: 1, page_size: 1, search: "" });
      const updated = res.data.items.find((i) => i.id === id);
      if (updated) setSelected(updated);
    }
  }

  const totalPages = Math.ceil(data.total / 20);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">KOL 管理</h1>
          <p className="text-sm text-slate-500 mt-1">共 {data.total} 位网红，多维评分筛选与详情查看</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => handleExport("csv")} className="btn-secondary text-sm flex items-center gap-1.5">
            <Download className="w-4 h-4" /> CSV
          </button>
          <button onClick={() => handleExport("json")} className="btn-secondary text-sm flex items-center gap-1.5">
            <Download className="w-4 h-4" /> JSON
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
          <div className="col-span-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input className="input-field pl-10" placeholder="搜索用户名 / 昵称..." value={filters.search}
                onChange={(e) => { setFilters({ ...filters, search: e.target.value }); setPage(1); }} />
            </div>
          </div>
          <select className="input-field" value={filters.platform} onChange={(e) => { setFilters({ ...filters, platform: e.target.value }); setPage(1); }}>
            <option value="">全部平台</option><option value="instagram">Instagram</option><option value="tiktok">TikTok</option>
          </select>
          <select className="input-field" value={filters.level} onChange={(e) => { setFilters({ ...filters, level: e.target.value }); setPage(1); }}>
            <option value="">全部等级</option><option value="S">S 级</option><option value="A">A 级</option><option value="B">B 级</option><option value="C">C 级</option><option value="D">D 级</option>
          </select>
          <input className="input-field" type="number" placeholder="最低分" value={filters.min_score} onChange={(e) => { setFilters({ ...filters, min_score: e.target.value }); setPage(1); }} />
          <input className="input-field" type="number" placeholder="最高分" value={filters.max_score} onChange={(e) => { setFilters({ ...filters, max_score: e.target.value }); setPage(1); }} />
          <input className="input-field" type="number" placeholder="最低粉丝" value={filters.min_followers} onChange={(e) => { setFilters({ ...filters, min_followers: e.target.value }); setPage(1); }} />
          <select className="input-field" value={`${filters.sort_by}_${filters.sort_order}`}
            onChange={(e) => { const [by, order] = e.target.value.split("_"); setFilters({ ...filters, sort_by: by, sort_order: order }); setPage(1); }}>
            <option value="kol_score_desc">评分高→低</option><option value="kol_score_asc">评分低→高</option>
            <option value="followers_desc">粉丝多→少</option><option value="followers_asc">粉丝少→多</option>
            <option value="engagement_rate_desc">互动率高→低</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden p-0">
        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-brand-500" /></div>
        ) : data.items.length === 0 ? (
          <div className="text-center py-20 text-slate-400"><Filter className="w-12 h-12 mx-auto mb-3 opacity-40" /><p>暂无 KOL 数据</p></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-slate-500 text-left bg-slate-50 border-b border-slate-200">
                  <th className="px-4 py-3">KOL</th><th className="px-4 py-3">平台</th><th className="px-4 py-3">粉丝数</th>
                  <th className="px-4 py-3">互动率</th><th className="px-4 py-3">评分</th><th className="px-4 py-3">等级</th>
                  <th className="px-4 py-3">国家/地区</th><th className="px-4 py-3">操作</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((inf) => (
                  <tr key={inf.id} className="table-row cursor-pointer" onClick={() => setSelected(inf)}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center text-xs font-bold text-white">
                          {(inf.display_name || inf.username || "?")[0].toUpperCase()}
                        </div>
                        <div>
                          <div className="font-medium text-slate-800">{inf.display_name || inf.username}</div>
                          <div className="text-xs text-slate-400">@{inf.username}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`badge ${inf.platform === "instagram" ? "bg-pink-50 text-pink-600 border-pink-200" : "bg-cyan-50 text-cyan-600 border-cyan-200"}`}>
                        {inf.platform === "instagram" ? "IG" : "TT"}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600">{(inf.followers || 0).toLocaleString()}</td>
                    <td className="px-4 py-3 text-slate-600">{(inf.engagement_rate || 0).toFixed(2)}%</td>
                    <td className="px-4 py-3"><span className="font-bold text-brand-600">{inf.kol_score}</span></td>
                    <td className="px-4 py-3"><span className={`badge ${LEVEL_BADGE[inf.kol_level] || ""}`}>{inf.kol_level || "-"}</span></td>
                    <td className="px-4 py-3 text-slate-500">{inf.country || "-"}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                        <a href={inf.url} target="_blank" rel="noopener noreferrer" className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors">
                          <ExternalLink className="w-4 h-4" />
                        </a>
                        <button onClick={() => handleRescore(inf.id)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-brand-600 transition-colors" title="重新评分">
                          <RefreshCw className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100">
            <span className="text-sm text-slate-500">共 {data.total} 条</span>
            <div className="flex items-center gap-2">
              <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-30"><ChevronLeft className="w-4 h-4" /></button>
              <span className="text-sm text-slate-500">{page} / {totalPages}</span>
              <button disabled={page >= totalPages} onClick={() => setPage(page + 1)} className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-30"><ChevronRight className="w-4 h-4" /></button>
            </div>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setSelected(null)}>
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-800">KOL 详情</h2>
              <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>

            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center text-2xl font-bold text-white">
                {(selected.display_name || selected.username || "?")[0].toUpperCase()}
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-800">{selected.display_name || selected.username}</h3>
                <p className="text-sm text-slate-500">@{selected.username}</p>
                <div className="flex gap-2 mt-1">
                  <span className={`badge ${selected.platform === "instagram" ? "bg-pink-50 text-pink-600 border-pink-200" : "bg-cyan-50 text-cyan-600 border-cyan-200"}`}>
                    {selected.platform === "instagram" ? "Instagram" : "TikTok"}
                  </span>
                  <span className={`badge ${LEVEL_BADGE[selected.kol_level] || ""}`}>{LEVEL_LABEL[selected.kol_level] || "未评级"}</span>
                </div>
              </div>
            </div>

            <div className="text-center py-4">
              <div className="text-5xl font-bold text-brand-600">{selected.kol_score}</div>
              <div className="text-sm text-slate-500 mt-1">综合评分 / 100</div>
            </div>

            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={[
                  { dim: "粉丝质量", val: selected.score_followers || 0 },
                  { dim: "互动质量", val: selected.score_engagement || 0 },
                  { dim: "内容质量", val: selected.score_content || 0 },
                  { dim: "增长趋势", val: selected.score_growth || 0 },
                  { dim: "商业价值", val: selected.score_business || 0 },
                ]}>
                  <PolarGrid stroke="#e2e8f0" />
                  <PolarAngleAxis dataKey="dim" stroke="#64748b" fontSize={12} />
                  <PolarRadiusAxis stroke="#e2e8f0" fontSize={10} domain={[0, 20]} />
                  <Radar dataKey="val" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.15} />
                </RadarChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-5 gap-2 text-center">
              {[
                { label: "粉丝", val: selected.score_followers },
                { label: "互动", val: selected.score_engagement },
                { label: "内容", val: selected.score_content },
                { label: "增长", val: selected.score_growth },
                { label: "商业", val: selected.score_business },
              ].map((s) => (
                <div key={s.label} className="bg-slate-50 rounded-xl py-2 border border-slate-100">
                  <div className="text-lg font-bold text-brand-600">{s.val}</div>
                  <div className="text-xs text-slate-500">{s.label}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-3">
              {[
                { val: (selected.followers || 0).toLocaleString(), label: "粉丝数" },
                { val: `${(selected.engagement_rate || 0).toFixed(2)}%`, label: "互动率" },
                { val: selected.posts_count || 0, label: "帖子数" },
              ].map((s) => (
                <div key={s.label} className="bg-slate-50 rounded-xl p-3 text-center border border-slate-100">
                  <div className="text-lg font-bold text-slate-800">{s.val}</div>
                  <div className="text-xs text-slate-500">{s.label}</div>
                </div>
              ))}
            </div>

            {selected.kol_suggestion && (
              <div className="bg-blue-50 rounded-xl p-4 border border-blue-100">
                <h4 className="text-sm font-semibold text-blue-700 mb-2">合作建议</h4>
                <p className="text-sm text-blue-900 leading-relaxed">{selected.kol_suggestion}</p>
              </div>
            )}

            {selected.bio && (
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                <h4 className="text-sm font-semibold text-slate-600 mb-2">简介</h4>
                <p className="text-sm text-slate-700">{selected.bio}</p>
              </div>
            )}

            <div className="flex justify-end gap-3">
              <a href={selected.url} target="_blank" rel="noopener noreferrer" className="btn-secondary text-sm flex items-center gap-1.5">
                <ExternalLink className="w-4 h-4" /> 访问主页
              </a>
              <button onClick={() => handleRescore(selected.id)} className="btn-primary text-sm flex items-center gap-1.5">
                <RefreshCw className="w-4 h-4" /> 重新评分
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
