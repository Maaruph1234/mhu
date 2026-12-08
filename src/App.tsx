import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { WalletProvider } from "./context/WalletContext";
import Privacy from "./pages/marketing/Privacy";
import Terms from "./pages/marketing/Terms";
import DeleteAccount from "./pages/marketing/DeleteAccount";
import { ProtectedRoute } from "./routes/ProtectedRoute";
import { DashboardLayout } from "./components/layout/DashboardLayout";
import { SplashScreen } from "./components/ui/SplashScreen";

import Landing from "./pages/marketing/Landing";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import VerifyOtp from "./pages/auth/VerifyOtp";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";

import Dashboard from "./pages/dashboard/Dashboard";
import FundWallet from "./pages/dashboard/FundWallet";
import Transfer from "./pages/dashboard/Transfer";
import Airtime from "./pages/dashboard/Airtime";
import Data from "./pages/dashboard/Data";
import VoiceMinutes from "./pages/dashboard/VoiceMinutes";
import Tv from "./pages/dashboard/Tv";
import Electricity from "./pages/dashboard/Electricity";
import ExamPins from "./pages/dashboard/ExamPins";
import Transactions from "./pages/dashboard/Transactions";
import Referrals from "./pages/dashboard/Referrals";
import Profile from "./pages/dashboard/Profile";
import NotFound from "./pages/NotFound";

function App() {
  return (
    <BrowserRouter>
      <SplashScreen />
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/delete-account" element={<DeleteAccount />} />
          <Route path="/register" element={<Register />} />
          <Route path="/verify-otp" element={<VerifyOtp />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <WalletProvider>
                  <DashboardLayout />
                </WalletProvider>
              </ProtectedRoute>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="fund" element={<FundWallet />} />
            <Route path="transfer" element={<Transfer />} />
            <Route path="airtime" element={<Airtime />} />
            <Route path="data" element={<Data />} />
            <Route path="voice-minutes" element={<VoiceMinutes />} />
            <Route path="tv" element={<Tv />} />
            <Route path="electricity" element={<Electricity />} />
            <Route path="exam-pins" element={<ExamPins />} />
            <Route path="transactions" element={<Transactions />} />
            <Route path="referrals" element={<Referrals />} />
            <Route path="profile" element={<Profile />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
  