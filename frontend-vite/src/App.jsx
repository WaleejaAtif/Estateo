import { BrowserRouter } from "react-router-dom";

// Context Providers
import { ThemeProvider } from "./context/ThemeContext";
import { AuthProvider } from "./context/AuthContext";
import { NotificationProvider } from "./context/NotificationContext";

// Layout & Routing
import ScrollToTop from "./components/common/ScrollToTop";
import AppRoutes from "./routes/AppRoutes";

// Public page stylesheets
import "./styles/pages-styles/p-public/p-home.css";
import "./styles/pages-styles/p-public/p-properties.css";
import "./styles/pages-styles/p-public/p-services.css";
import "./styles/pages-styles/p-public/p-agents.css";
import "./styles/pages-styles/p-public/p-blog.css";
import "./styles/pages-styles/p-public/p-about.css";
import "./styles/pages-styles/p-public/p-contact.css";

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <NotificationProvider>
          <BrowserRouter>
            <ScrollToTop />
            <AppRoutes />
          </BrowserRouter>
        </NotificationProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
