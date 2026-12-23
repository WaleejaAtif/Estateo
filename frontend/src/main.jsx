import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/variables.css";
import "./styles/components-styles/c-layout.css";
import "./styles/components-styles/c-common.css";
import "./styles/components-styles/c-property.css";
import "./styles/components-styles/c-form.css";
import "./styles/components-styles/c-dashboard.css";
import "./styles/pages-styles/p-public.css";
import "./styles/pages-styles/p-buyer.css";
import "./styles/pages-styles/p-seller.css";
import "./styles/pages-styles/p-admin.css";
import "./styles/pages-styles/p-auth.css";
import "./styles/global.css";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);