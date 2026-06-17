import { Routes, Route, Navigate } from "react-router-dom";
import Layout from "./components/Layout";
import Dashboard from "./components/Dashboard";
import TaskManager from "./components/TaskManager";
import KOLList from "./components/KOLList";
import Competitor from "./components/Competitor";
import Settings from "./components/Settings";
import AlertPanel from "./components/AlertPanel";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="tasks" element={<TaskManager />} />
        <Route path="kols" element={<KOLList />} />
        <Route path="competitors" element={<Competitor />} />
        <Route path="alerts" element={<AlertPanel />} />
        <Route path="settings" element={<Settings />} />
      </Route>
    </Routes>
  );
}
