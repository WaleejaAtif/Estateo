import { Routes, Route, Navigate } from "react-router-dom";

// Route Guards
import ProtectedRoute from "./ProtectedRoute";
import RoleRoute from "./RoleRoute";

// Layouts
import MainLayout from "../components/layout/MainLayout";
import DashboardLayout from "../components/layout/DashboardLayout";

// Auth Pages
import Login from "../pages/auth/Login";
import Register from "../pages/auth/Register";
import ForgotPassword from "../pages/auth/ForgotPassword";
import ResetPassword from "../pages/auth/ResetPassword";
import ActivateAgent from "../pages/auth/ActivateAgent";

// Public Pages
import Home from "../pages/public/Home";
import Properties from "../pages/public/Properties";
import PropertyDetails from "../pages/public/PropertyDetails";
import Services from "../pages/public/Services";
import Agents from "../pages/public/Agents";
import Blog from "../pages/public/Blog";
import About from "../pages/public/About";
import Contact from "../pages/Contact";
import Unauthorized from "../pages/public/Unauthorized";
import NotFound from "../pages/public/NotFound";

// Buyer Pages
import BuyerDashboard from "../pages/buyer/BuyerDashboard";
import MyFavorites from "../pages/buyer/MyFavorites";
import MyInquiries from "../pages/buyer/MyInquiries";
import MyVisits from "../pages/buyer/MyVisits";
import MyReviews from "../pages/buyer/MyReviews";
import BuyerProfile from "../pages/buyer/BuyerProfile";
import BuyerPreferences from "../pages/buyer/BuyerPreferences";
import DealPipeline from "../pages/deals/DealPipeline";

// Seller Pages
import SellerDashboard from "../pages/seller/SellerDashboard";
import MyProperties from "../pages/seller/MyProperties";
import AddProperty from "../pages/seller/AddProperty";
import EditProperty from "../pages/seller/EditProperty";
import SellerInquiries from "../pages/seller/SellerInquiries";
import SellerVisits from "../pages/seller/SellerVisits";
import SellerProfile from "../pages/seller/SellerProfile";
import MyAgents from "../pages/seller/MyAgents";

// Agent Pages
import AgentDashboard from "../pages/agent/AgentDashboard";
import AgentProperties from "../pages/agent/AgentProperties";
import AgentLeads from "../pages/agent/AgentLeads";
import AgentVisits from "../pages/agent/AgentVisits";
import AgentDeals from "../pages/agent/AgentDeals";
import AgentPerformance from "../pages/agent/AgentPerformance";
import AgentProfile from "../pages/agent/AgentProfile";
import AgentMessages from "../pages/agent/AgentMessages";
import AgentContactMessages from "../pages/agent/AgentContactMessages";
import Messages from "../pages/shared/Messages";

// Admin Pages
import AdminDashboard from "../pages/admin/AdminDashboard";
import AdminUsers from "../pages/admin/AdminUsers";
import ManageAgents from "../pages/admin/ManageAgents";
import ManageAgentAssignments from "../pages/admin/ManageAgentAssignments";
import ManageProperties from "../pages/admin/ManageProperties";
import AdminAddProperty from "../pages/admin/AdminAddProperty";
import AdminEditProperty from "../pages/admin/AdminEditProperty";
import PendingProperties from "../pages/admin/PendingProperties";
import ManageInquiries from "../pages/admin/ManageInquiries";
import ManageReviews from "../pages/admin/ManageReviews";
import ManageDeals from "../pages/admin/ManageDeals";
import HistoricalDeals from "../pages/admin/HistoricalDeals";
import ManageAdmins from "../pages/admin/ManageAdmins";
import AgentAnalytics from "../pages/admin/AgentAnalytics";
import ManageAgentReviews from "../pages/admin/ManageAgentReviews";
import AdminProfile from "../pages/admin/AdminProfile";
import AdminContactMessages from "../pages/admin/AdminContactMessages";
import ManagePayments from "../pages/admin/ManagePayments";
import ImportProperties from "../pages/admin/ImportProperties";
import MyPayments from "../pages/buyer/MyPayments";
import AgentPayments from "../pages/agent/AgentPayments";
import SellerPayments from "../pages/seller/SellerPayments";
import ManageBlogs from "../pages/admin/ManageBlogs";
import ManageServices from "../pages/admin/ManageServices";
import PaymentManagement from "../pages/payments/PaymentManagement";

export default function AppRoutes() {
  return (
    <Routes>
      {/* Auth Routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/activate-agent" element={<ActivateAgent />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password/:token" element={<ResetPassword />} />

      {/* Public Website Routes */}
      <Route element={<MainLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/properties" element={<Properties />} />
        <Route path="/properties/:id" element={<PropertyDetails />} />
        <Route path="/services" element={<Services />} />
        <Route path="/agents" element={<Agents />} />
        <Route path="/blog" element={<Blog />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/unauthorized" element={<Unauthorized />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      {/* Buyer Routes */}
      <Route element={<ProtectedRoute />}>
        <Route element={<RoleRoute allowedRoles={["buyer"]} />}>
          <Route path="/buyer" element={<DashboardLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<BuyerDashboard />} />
            <Route path="favorites" element={<MyFavorites />} />
            <Route path="inquiries" element={<MyInquiries />} />
            <Route path="visits" element={<MyVisits />} />
            <Route path="deals" element={<DealPipeline />} />
            <Route path="payments" element={<MyPayments />} />
            <Route path="payment-management" element={<PaymentManagement />} />
            <Route
              path="payment-agreements"
              element={<Navigate to="/buyer/payment-management?section=agreements" replace />}
            />
            <Route path="reviews" element={<MyReviews />} />
            <Route path="messages" element={<Messages />} />
            <Route path="profile" element={<BuyerProfile />} />
            <Route path="preferences" element={<BuyerPreferences />} />
            <Route
              path="settings"
              element={<Navigate to="/buyer/profile" replace />}
            />
          </Route>
        </Route>
      </Route>

      {/* Seller Routes */}
      <Route element={<ProtectedRoute />}>
        <Route element={<RoleRoute allowedRoles={["seller", "admin"]} />}>
          <Route path="/seller" element={<DashboardLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<SellerDashboard />} />
            <Route path="properties" element={<MyProperties />} />
            <Route element={<RoleRoute allowedRoles={["seller"]} />}>
              <Route path="agents" element={<MyAgents />} />
            </Route>
            <Route path="add-property" element={<AddProperty />} />
            <Route path="edit-property/:id" element={<EditProperty />} />
            <Route path="inquiries" element={<SellerInquiries />} />
            <Route path="visits" element={<SellerVisits />} />
            <Route path="deals" element={<DealPipeline />} />
            <Route element={<RoleRoute allowedRoles={["seller"]} />}>
              <Route path="payments" element={<SellerPayments />} />
            </Route>
            <Route path="payment-management" element={<PaymentManagement />} />
            <Route
              path="payment-agreements"
              element={<Navigate to="/seller/payment-management?section=agreements" replace />}
            />
            <Route path="messages" element={<Messages />} />
            <Route path="profile" element={<SellerProfile />} />
            <Route
              path="settings"
              element={<Navigate to="/seller/profile" replace />}
            />
          </Route>
        </Route>
      </Route>

      {/* Agent Routes */}
      <Route element={<ProtectedRoute />}>
        <Route element={<RoleRoute allowedRoles={["agent"]} />}>
          <Route path="/agent" element={<DashboardLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<AgentDashboard />} />
            <Route path="properties" element={<AgentProperties />} />
            <Route path="leads" element={<AgentLeads />} />
            <Route
              path="contact-messages"
              element={<AgentContactMessages />}
            />
            <Route path="visits" element={<AgentVisits />} />
            <Route path="deals" element={<AgentDeals />} />
            <Route path="payments" element={<AgentPayments />} />
            <Route path="payment-management" element={<PaymentManagement />} />
            <Route
              path="payment-agreements"
              element={<Navigate to="/agent/payment-management?section=agreements" replace />}
            />
            <Route path="messages" element={<AgentMessages />} />
            <Route path="performance" element={<AgentPerformance />} />
            <Route path="profile" element={<AgentProfile />} />
          </Route>
        </Route>
      </Route>

      {/* Admin Routes */}
      <Route element={<ProtectedRoute />}>
        <Route element={<RoleRoute allowedRoles={["admin", "super_admin"]} />}>
          <Route path="/admin" element={<DashboardLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="agents" element={<ManageAgents />} />
            <Route path="agent-assignments" element={<ManageAgentAssignments />} />
            <Route path="properties" element={<ManageProperties />} />
            <Route element={<RoleRoute allowedRoles={["super_admin"]} />}>
              <Route path="properties/new" element={<AdminAddProperty />} />
              <Route path="properties/:id/edit" element={<AdminEditProperty />} />
              <Route path="admins" element={<ManageAdmins />} />
              <Route path="blogs" element={<ManageBlogs />} />
              <Route path="services" element={<ManageServices />} />
            </Route>
            <Route path="pending-properties" element={<PendingProperties />} />
            <Route path="inquiries" element={<ManageInquiries />} />
            <Route
              path="contact-messages"
              element={<AdminContactMessages />}
            />
            <Route path="reviews" element={<ManageReviews />} />
            <Route path="deals" element={<HistoricalDeals />} />
            <Route path="deal-approvals" element={<ManageDeals />} />
            <Route path="payments" element={<ManagePayments />} />
            <Route path="payment-management" element={<PaymentManagement />} />
            <Route
              path="payment-plans"
              element={<Navigate to="/admin/payment-management?section=plans" replace />}
            />
            <Route
              path="payment-agreements"
              element={<Navigate to="/admin/payment-management?section=agreements" replace />}
            />
            <Route path="import-properties" element={<ImportProperties />} />
            <Route path="agent-reviews" element={<ManageAgentReviews />} />
            <Route path="reports" element={<AgentAnalytics />} />
            <Route path="profile" element={<AdminProfile />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}