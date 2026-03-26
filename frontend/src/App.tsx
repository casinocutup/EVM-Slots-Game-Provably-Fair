import { Routes, Route } from 'react-router-dom';
import { WalletSessionProvider } from './context/WalletSessionProvider';
import Layout from './components/Layout';
import PlayPage from './pages/PlayPage';
import TicketsPage from './pages/TicketsPage';
import HistoryPage from './pages/HistoryPage';

export default function App() {
  return (
    <WalletSessionProvider>
      <Layout>
        <Routes>
          <Route path="/" element={<PlayPage />} />
          <Route path="/tickets" element={<TicketsPage />} />
          <Route path="/history" element={<HistoryPage />} />
        </Routes>
      </Layout>
    </WalletSessionProvider>
  );
}
