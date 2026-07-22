import { HashRouter, Routes, Route } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Overview from './pages/Overview';
import RevenueAnalytics from './pages/RevenueAnalytics';
import DuplicatePayments from './pages/DuplicatePayments';
import TerminalRisk from './pages/TerminalRisk';
import TerminalFailures from './pages/TerminalFailures';
import MissedRevenue from './pages/MissedRevenue';
import CardBrands from './pages/CardBrands';
import AuditDisputes from './pages/AuditDisputes';
import DataQuality from './pages/DataQuality';

export default function App() {
  return (
    <HashRouter>
      <div className="app-shell">
        <Sidebar />
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/revenue-analytics" element={<RevenueAnalytics />} />
          <Route path="/duplicate-payments" element={<DuplicatePayments />} />
          <Route path="/terminal-risk" element={<TerminalRisk />} />
          <Route path="/terminal-failures" element={<TerminalFailures />} />
          <Route path="/missed-revenue" element={<MissedRevenue />} />
          <Route path="/card-brands" element={<CardBrands />} />
          <Route path="/audit-disputes" element={<AuditDisputes />} />
          <Route path="/data-quality" element={<DataQuality />} />
        </Routes>
      </div>
    </HashRouter>
  );
}
