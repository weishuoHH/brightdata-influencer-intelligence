import { useState, useEffect } from "react";
import {
  Users, TrendingUp, Activity, Target, Zap,
  AlertTriangle, CheckCircle2, XCircle,
} from "lucide-react";
import {
  PieChart, Pie, Cell, Sector, Tooltip, ResponsiveContainer,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
} from "recharts";
import { getDashboard } from "../api";

const LEVEL_COLORS = { S: "#f59e0b", A: "#10b981", B: "#3b82f6", C: "#f97316", D: "#ef4444" };

// 饼图悬停浮起渲染器 — 同时渲染所有扇区，仅激活扇区外弹
function ActiveShape(props) {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill, payload, value, percent, index } = props;
  const RADIAN = Math.PI / 180;
  const sin = Math.sin(-RADIAN * (startAngle + endAngle) / 2);
  const cos = Math.cos(-RADIAN * (startAngle + endAngle) / 2);
  const sx = cx + (outerRadius + 10) * cos;
  const sy = cy + (outerRadius + 10) * sin;
  return (
    <g>
      <text x={cx} y={cy - 6} textAnchor="middle" fill="#334155" fontSize={14} fontWeight={600}>{payload.name}</text>
      <text x={cx} y={cy + 14} textAnchor="middle" fill="#64748b" fontSize={12}>{value} 位 ({(percent * 100).toFixed(0)}%)</text>
      <Sector cx={cx} cy={cy} innerRadius={innerRadius} outerRadius={outerRadius + 8} startAngle={startAngle} endAngle={endAngle} fill={fill} />
      <Sector cx={cx} cy={cy} innerRadius={outerRadius + 12} outerRadius={outerRadius + 14} startAngle={startAngle} endAngle={endAngle} fill={fill} opacity={0.3} />
    </g>
  );
}

function StatCard({ icon: Icon, label, value, sub, color = "brand" }) {
  const colorMap = {
    brand: "from-brand-500 to-brand-700",
    green: "from-emerald-500 to-teal-600",
    amber: "from-amber-500 to-orange-500",
    purple: "from-purple-500 to-pink-500",
    red: "from-red-500 to-rose-500",
  };
  return (
    <div className="stat-card group hover:shadow-card-hover transition-shadow">
      <div className="flex items-center justify-between mb-3">
        <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${colorMap[color]} flex items-center justify-center shadow-sm`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
      {sub && <div className="text-xs text-slate-400 mt-1">{sub}</div>}
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeLevel, setActiveLevel] = useState(null);
  const [activePlatform, setActivePlatform] = useState(null);

  useEffect(() => { loadData(); }, []);

  async function loadData() {
    try {
      const res = await getDashboard();
      setData(res.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="text-center py-20 text-slate-400">
        <AlertTriangle className="w-12 h-12 mx-auto mb-3 opacity-40" />
        <p>无法加载数据，请检查后端服务是否启动</p>
      </div>
    );
  }

  const levelData = Object.entries(data.level_distribution || {}).map(([name, value]) => ({
    name: `${name} 级`, value, fill: LEVEL_COLORS[name],
  }));

  const platformData = Object.entries(data.platform_distribution || {}).map(([name, value]) => ({
    name: name === "instagram" ? "Instagram" : "TikTok", value,
  }));

  const topKols = (data.top_kols || []).map((k) => ({
    name: k.display_name || k.username, score: k.kol_score,
    followers: k.followers, platform: k.platform,
  }));

  // 计算真实雷达数据（从 top_kols 的评分维度取平均）
  const topKolsRaw = data.top_kols || [];
  const hasKolData = topKolsRaw.length > 0;
  const radarData = hasKolData ? [
    { dimension: "粉丝质量", score: +(topKolsRaw.reduce((s, k) => s + (k.score_followers || 0), 0) / topKolsRaw.length).toFixed(1) },
    { dimension: "互动质量", score: +(topKolsRaw.reduce((s, k) => s + (k.score_engagement || 0), 0) / topKolsRaw.length).toFixed(1) },
    { dimension: "内容质量", score: +(topKolsRaw.reduce((s, k) => s + (k.score_content || 0), 0) / topKolsRaw.length).toFixed(1) },
    { dimension: "增长趋势", score: +(topKolsRaw.reduce((s, k) => s + (k.score_growth || 0), 0) / topKolsRaw.length).toFixed(1) },
    { dimension: "商业价值", score: +(topKolsRaw.reduce((s, k) => s + (k.score_business || 0), 0) / topKolsRaw.length).toFixed(1) },
  ] : [];

  const chartTooltip = {
    contentStyle: { background: "#fff", border: "1px solid #e2e8f0", borderRadius: "12px", boxShadow: "0 4px 12px rgba(0,0,0,0.08)" },
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">数据大屏</h1>
          <p className="text-sm text-slate-500 mt-1">海外社媒网红营销情报总览</p>
        </div>
        <button onClick={loadData} className="btn-secondary text-sm flex items-center gap-2">
          <Activity className="w-4 h-4" /> 刷新数据
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
        <StatCard icon={Users} label="KOL 总数" value={data.total_influencers} color="brand" />
        <StatCard icon={Zap} label="Instagram" value={data.ig_count} color="purple" />
        <StatCard icon={Zap} label="TikTok" value={data.tt_count} color="green" />
        <StatCard icon={TrendingUp} label="平均评分" value={data.avg_score} sub="满分 100" color="amber" />
        <StatCard icon={Activity} label="平均互动率" value={`${data.avg_engagement}%`} color="green" />
        <StatCard icon={Target} label="总任务数" value={data.total_tasks} color="red" />
      </div>

      {/* Task status */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { icon: CheckCircle2, color: "text-emerald-500", val: data.completed_tasks, label: "已完成任务" },
          { icon: Activity, color: "text-blue-500", val: data.running_tasks, label: "运行中任务", pulse: true },
          { icon: XCircle, color: "text-red-500", val: data.failed_tasks, label: "失败任务" },
        ].map((s) => (
          <div key={s.label} className="card flex items-center gap-3">
            <s.icon className={`w-8 h-8 ${s.color} ${s.pulse ? "animate-pulse" : ""}`} />
            <div>
              <div className="text-2xl font-bold text-slate-800">{s.val}</div>
              <div className="text-xs text-slate-500">{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="text-lg font-semibold text-slate-800 mb-6">KOL 等级分布</h3>
          {levelData.some((d) => d.value > 0) ? (
            <div className="flex flex-col items-center">
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={levelData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                    activeIndex={activeLevel}
                    activeShape={ActiveShape}
                    onMouseEnter={(_, index) => setActiveLevel(index)}
                    onMouseLeave={() => setActiveLevel(null)}
                  >
                    {levelData.map((entry, i) => <Cell key={i} fill={entry.fill} stroke="none" />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-wrap justify-center gap-x-5 gap-y-2 mt-4">
                {levelData.map((d, i) => (
                  <div key={d.name} className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity"
                    onMouseEnter={() => setActiveLevel(i)} onMouseLeave={() => setActiveLevel(null)}>
                    <div className="w-3 h-3 rounded-full" style={{ background: d.fill }} />
                    <span className="text-sm text-slate-600">{d.name}</span>
                    <span className="text-sm font-semibold text-slate-800">{d.value}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-[200px] flex items-center justify-center text-slate-400 text-sm">暂无数据</div>
          )}
        </div>

        <div className="card">
          <h3 className="text-lg font-semibold text-slate-800 mb-6">平台分布</h3>
          {platformData.some((d) => d.value > 0) ? (
            <div className="flex flex-col items-center">
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={platformData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                    activeIndex={activePlatform}
                    activeShape={ActiveShape}
                    onMouseEnter={(_, index) => setActivePlatform(index)}
                    onMouseLeave={() => setActivePlatform(null)}
                  >
                    <Cell fill="#ec4899" stroke="none" />
                    <Cell fill="#06b6d4" stroke="none" />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 mt-4">
                {platformData.map((d, i) => (
                  <div key={d.name} className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity"
                    onMouseEnter={() => setActivePlatform(i)} onMouseLeave={() => setActivePlatform(null)}>
                    <div className={`w-3 h-3 rounded-full ${d.name === "Instagram" ? "bg-pink-500" : "bg-cyan-500"}`} />
                    <span className="text-sm text-slate-600">{d.name}</span>
                    <span className="text-sm font-semibold text-slate-800">{d.value}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-[200px] flex items-center justify-center text-slate-400 text-sm">暂无数据</div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="text-lg font-semibold text-slate-800 mb-4">平均评分维度雷达</h3>
          {hasKolData ? (
            <ResponsiveContainer width="100%" height={300}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="#e2e8f0" />
                <PolarAngleAxis dataKey="dimension" stroke="#64748b" fontSize={12} />
                <PolarRadiusAxis stroke="#e2e8f0" fontSize={10} domain={[0, 20]} />
                <Radar dataKey="score" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.15} />
              </RadarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[300px] flex flex-col items-center justify-center text-slate-400">
              <TrendingUp className="w-10 h-10 mb-2 opacity-30" />
              <p className="text-sm">暂无 KOL 数据，采集后自动展示</p>
            </div>
          )}
        </div>

        <div className="card">
          <h3 className="text-lg font-semibold text-slate-800 mb-4">本周趋势</h3>
          <div className="h-[300px] flex flex-col items-center justify-center text-slate-400">
            <Activity className="w-10 h-10 mb-2 opacity-30" />
            <p className="text-sm">数据积累后自动展示趋势</p>
          </div>
        </div>
      </div>

      {/* Top KOLs */}
      <div className="card">
        <h3 className="text-lg font-semibold text-slate-800 mb-4">TOP 10 KOL 排行</h3>
        {topKols.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-slate-500 text-left border-b border-slate-200">
                  <th className="pb-3 pr-4">#</th>
                  <th className="pb-3 pr-4">名称</th>
                  <th className="pb-3 pr-4">平台</th>
                  <th className="pb-3 pr-4">粉丝数</th>
                  <th className="pb-3 pr-4">评分</th>
                </tr>
              </thead>
              <tbody>
                {topKols.map((kol, i) => (
                  <tr key={i} className="table-row">
                    <td className="py-3 pr-4 text-slate-400">{i + 1}</td>
                    <td className="py-3 pr-4 font-medium text-slate-800">{kol.name}</td>
                    <td className="py-3 pr-4">
                      <span className={`badge ${kol.platform === "instagram" ? "bg-pink-50 text-pink-600 border-pink-200" : "bg-cyan-50 text-cyan-600 border-cyan-200"}`}>
                        {kol.platform === "instagram" ? "Instagram" : "TikTok"}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-slate-600">{kol.followers?.toLocaleString()}</td>
                    <td className="py-3 pr-4"><span className="font-bold text-brand-600">{kol.score}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-10 text-slate-400">
            <Users className="w-10 h-10 mx-auto mb-2 opacity-40" />
            <p>暂无 KOL 数据，请先创建采集任务</p>
          </div>
        )}
      </div>
    </div>
  );
}
