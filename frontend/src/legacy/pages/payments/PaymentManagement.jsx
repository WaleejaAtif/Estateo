import { useSearchParams } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import BuyerPaymentAgreements from "../buyer/PaymentAgreements";
import SellerPaymentAgreements from "../seller/SellerPaymentAgreements";
import AgentPaymentAgreements from "../agent/AgentPaymentAgreements";
import AdminPaymentAgreements from "../admin/AdminPaymentAgreements";
import ManagePaymentPlans from "../admin/ManagePaymentPlans";
import PaymentPlanOverview from "./PaymentPlanOverview";

const ROLE_PANELS = {
  buyer: { agreements: BuyerPaymentAgreements, plans: PaymentPlanOverview },
  seller: { agreements: SellerPaymentAgreements, plans: PaymentPlanOverview },
  agent: { agreements: AgentPaymentAgreements, plans: PaymentPlanOverview },
  admin: { agreements: AdminPaymentAgreements, plans: ManagePaymentPlans },
  super_admin: { agreements: AdminPaymentAgreements, plans: ManagePaymentPlans },
};

export default function PaymentManagement() {
  const { role = "buyer" } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("section") === "plans" ? "plans" : "agreements";
  const panels = ROLE_PANELS[role] || ROLE_PANELS.buyer;
  const ActivePanel = panels[activeTab];

  return (
    <div className="tn-admin-page">
      <div className="tn-admin-filter-bar" role="tablist" aria-label="Payment management sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "agreements"}
          className={`tn-admin-filter-btn ${activeTab === "agreements" ? "is-active" : ""}`}
          onClick={() => setSearchParams({ section: "agreements" })}
        >
          Payment Agreements
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "plans"}
          className={`tn-admin-filter-btn ${activeTab === "plans" ? "is-active" : ""}`}
          onClick={() => setSearchParams({ section: "plans" })}
        >
          Payment Plans
        </button>
      </div>
      <div role="tabpanel">
        <ActivePanel />
      </div>
    </div>
  );
}
