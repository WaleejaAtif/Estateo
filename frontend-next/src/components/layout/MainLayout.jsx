import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";

export default function MainLayout() {
  return (
    <div className="tn-main-layout">
      <Navbar />
      <main className="tn-main-content">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}