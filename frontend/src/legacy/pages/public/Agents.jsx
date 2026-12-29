import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../components/common/Button";
import { AgentGridSkeleton } from "../../components/common/Skeleton";
import ImageWithSkeleton from "../../components/common/ImageWithSkeleton";
import agentService from "../../services/agentService";

const AGENTS_HERO_IMAGE =
  "https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1600&q=80";

const getInitials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "AG";

const getSpecialties = (agent) =>
  Array.isArray(agent.specialties)
    ? agent.specialties
    : typeof agent.specialties === "string"
      ? agent.specialties.split(",").map((item) => item.trim()).filter(Boolean)
      : [];

const getLanguages = (agent) =>
  Array.isArray(agent.languages)
    ? agent.languages
    : typeof agent.languages === "string"
      ? agent.languages.split(",").map((item) => item.trim()).filter(Boolean)
      : [];

const getAgentCategory = (agent) => {
  const details = `${agent.position || ""} ${agent.desk || ""} ${getSpecialties(agent).join(" ")}`.toLowerCase();
  if (details.includes("commercial")) return "commercial";
  if (/residential|villa|house|apartment/.test(details)) return "residential";
  if (/advisory|advisor|launch|project|marketing/.test(details)) return "advisory";
  return "other";
};

const buildWhatsAppLink = (agent) => {
  const phone = String(agent.whatsapp || agent.phone || "").replace(/\D/g, "");
  if (!phone) return "";
  const message = encodeURIComponent(
    `Hello ${agent.name || "there"}, I would like to discuss your property services.`
  );
  return `https://wa.me/${phone}?text=${message}`;
};

export default function Agents() {
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [directoryMode, setDirectoryMode] = useState("agents");
  const [query, setQuery] = useState("");
  const [deskType, setDeskType] = useState("all");
  const [cityFilter, setCityFilter] = useState("all");
  const [showAll, setShowAll] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const loadAgents = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await agentService.getPublicAgents();
        if (!response?.success) {
          throw new Error(response?.message || "Unable to load advisors.");
        }
        if (!cancelled) {
          setAgents(Array.isArray(response.agents) ? response.agents : []);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError?.data?.message ||
              loadError?.message ||
              "Unable to load advisors."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadAgents();
    return () => {
      cancelled = true;
    };
  }, []);

  const cities = useMemo(
    () =>
      [...new Set(agents.map((agent) => agent.city?.trim()).filter(Boolean))].sort(),
    [agents]
  );

  const matchingAgents = useMemo(() => {
    const search = query.trim().toLowerCase();

    return agents.filter((agent) => {
      const specialties = getSpecialties(agent);
      const languages = getLanguages(agent);
      const text = [
        agent.name,
        agent.position,
        agent.city,
        agent.officeLabel,
        agent.officeLocation,
        agent.badgeTitle,
        agent.desk,
        agent.bio,
        agent.email,
        agent.phone,
        agent.whatsapp,
        agent.agentType,
        ...languages,
        ...specialties,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      const isDesk =
        `${agent.position || ""} ${agent.desk || ""} ${specialties.join(" ")}`
          .toLowerCase()
          .includes("desk") || Boolean(agent.desk);

      return (
        (directoryMode === "agents" || isDesk) &&
        (deskType === "all" || getAgentCategory(agent) === deskType) &&
        (cityFilter === "all" || agent.city === cityFilter) &&
        (!search || text.includes(search))
      );
    });
  }, [agents, cityFilter, deskType, directoryMode, query]);

  const visibleAgents = showAll
    ? matchingAgents
    : matchingAgents.slice(0, 2);

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    setShowAll(true);
  };

  const resetFilters = () => {
    setQuery("");
    setDeskType("all");
    setCityFilter("all");
    setDirectoryMode("agents");
    setShowAll(true);
  };

  return (
    <div className="tn-public-page tn-agents-page tn-agents-directory-page">
      <header className="tn-agt-dir-hero">
        <img
          src={AGENTS_HERO_IMAGE}
          alt="Trades Nexus advisory team and real estate consultation"
          className="tn-agt-dir-hero-bg"
        />
        <div className="tn-agt-dir-hero-scrim" />

        <div className="tn-container tn-agt-dir-hero-inner">
          <span className="tn-section-kicker tn-agt-anim-up">
            IK Tower · E-11/3 · Islamabad
          </span>
          <h1 className="tn-agt-anim-up tn-agt-delay-1">
            Find your advisor to find a property
          </h1>

          <form
            className="tn-agt-search-panel tn-agt-anim-up tn-agt-delay-2"
            onSubmit={handleSearchSubmit}
          >
            <div className="tn-agt-search-top">
              <div
                className="tn-agt-mode-tabs"
                role="tablist"
                aria-label="Directory type"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={directoryMode === "agents"}
                  className={`tn-agt-mode-tab ${
                    directoryMode === "agents" ? "is-active" : ""
                  }`}
                  onClick={() => setDirectoryMode("agents")}
                >
                  Advisors
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={directoryMode === "desks"}
                  className={`tn-agt-mode-tab ${
                    directoryMode === "desks" ? "is-active" : ""
                  }`}
                  onClick={() => setDirectoryMode("desks")}
                >
                  Desks
                </button>
              </div>

              <input
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setShowAll(true);
                }}
                placeholder="Enter sector, location, or advisor name"
                aria-label="Enter sector, location, or advisor name"
                className="tn-agt-main-input"
              />
            </div>

            <div className="tn-agt-search-bottom">
              <select
                value={deskType}
                onChange={(event) => {
                  setDeskType(event.target.value);
                  setShowAll(true);
                }}
                aria-label="Specialization"
                className="tn-agt-select"
              >
                <option value="all">All specializations</option>
                <option value="residential">Residential &amp; Villas</option>
                <option value="commercial">Commercial &amp; Suites</option>
                <option value="advisory">Launches &amp; Advisory</option>
              </select>

              <select
                value={cityFilter}
                onChange={(event) => {
                  setCityFilter(event.target.value);
                  setShowAll(true);
                }}
                aria-label="City"
                className="tn-agt-select"
              >
                <option value="all">All cities</option>
                {cities.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>

              <button
                type="submit"
                className="tn-agt-search-submit"
                aria-label="Search advisors"
              >
                Search
              </button>
            </div>
          </form>
        </div>
      </header>

      <section className="tn-section tn-agt-dir-body">
        <div className="tn-container">
          <div className="tn-agt-spotlight-strip">
            <div className="tn-agt-spotlight-copy">
              <h2>List or launch with Trades Nexus specialists</h2>
              <p>
                Connect with verified advisors at IK Tower, E-11/3 for private
                viewings, campaign funnels, and investor outreach.
              </p>
              <Link to="/contact?tour=private">
                <Button variant="primary" size="sm">
                  Book Private Tour
                </Button>
              </Link>
            </div>

            <div className="tn-agt-spotlight-badge-box" aria-hidden="true">
              <span className="tn-agt-spotlight-seal">TN</span>
              <div>
                <strong>Verified Advisors</strong>
                <span>Islamabad · Rawalpindi</span>
              </div>
            </div>
          </div>

          {loading ? (
            <AgentGridSkeleton count={6} />
          ) : error ? (
            <div className="tn-agt-empty" role="alert">
              <h3>Advisors could not be loaded</h3>
              <p>{error}</p>
            </div>
          ) : visibleAgents.length > 0 ? (
            <div className="tn-agt-dir-grid">
              {visibleAgents.map((agent) => {
                const specialties = getSpecialties(agent);
                const languages = getLanguages(agent);
                const whatsappHref = buildWhatsAppLink(agent);
                const experience = Number(agent.experience) || 0;
                const initials = getInitials(agent.name);
                const rating =
                  agent.rating == null ? null : Number(agent.rating);
                const location = [agent.city, agent.officeLocation]
                  .filter(Boolean)
                  .join(" · ");

                return (
                  <article key={agent._id} className="tn-agt-dir-card">
                    <div className="tn-agt-photo-col">
                      {agent.profileImage && (
                        <ImageWithSkeleton
                          key={agent.profileImage}
                          src={agent.profileImage}
                          alt={agent.name}
                          className="tn-agt-photo"
                          wrapperClassName="tn-img-skeleton--fill"
                        />
                      )}
                      <span className="tn-agt-photo-initials">{initials}</span>
                    </div>

                    <div className="tn-agt-info-col">
                      <div className="tn-agt-card-header">
                        <div>
                          <h2>{agent.name}</h2>
                          <p className="tn-agt-role">
                            {agent.position || "Property Advisor"}
                          </p>
                        </div>
                        {agent.officeLabel && (
                          <span className="tn-agt-office-tag">
                            {agent.officeLabel}
                          </span>
                        )}
                      </div>

                      <div className="tn-agt-chips">
                        <span className="tn-agt-chip tn-agt-chip--gold">
                          {agent.agentType === "rent" ? "Rental Agent" : "Sale Agent"}
                        </span>
                        {agent.badgeTitle && (
                          <span className="tn-agt-chip tn-agt-chip--gold">
                            ★ {agent.badgeTitle}
                          </span>
                        )}
                        {rating !== null && Number.isFinite(rating) && (
                          <span className="tn-agt-chip">
                            ★ {rating.toFixed(1)}
                          </span>
                        )}
                        {agent.desk && (
                          <span className="tn-agt-chip">{agent.desk}</span>
                        )}
                        <span className="tn-agt-chip">
                          {experience} {experience === 1 ? "year" : "years"}{" "}
                          experience
                        </span>
                      </div>

                      <dl className="tn-agt-specs">
                        <div>
                          <dt>Location</dt>
                          <dd>{location || agent.city || "—"}</dd>
                        </div>
                        {languages.length > 0 && (
                          <div>
                            <dt>Languages</dt>
                            <dd>{languages.join(", ")}</dd>
                          </div>
                        )}
                        <div>
                          <dt>Expertise</dt>
                          <dd>{specialties.length ? specialties.join(", ") : "—"}</dd>
                        </div>
                        <div>
                          <dt>Email</dt>
                          <dd>
                            <a href={`mailto:${agent.email}`}>{agent.email}</a>
                          </dd>
                        </div>
                      </dl>

                      <p className="tn-agt-focus-note">
                        {agent.bio ||
                          (specialties.length
                            ? specialties.join(" · ")
                            : "Contact this advisor for property details and private viewings.")}
                      </p>

                      <div className="tn-agt-counts">
                        <span>
                          Status: <strong>Available</strong>
                        </span>
                        <span>
                          Listings: <strong>{agent.listingCount ?? 0}</strong>
                        </span>
                        <span>
                          Advisory: <strong>{agent.advisoryCount ?? 0}</strong>
                        </span>
                        <span>
                          Phone: <strong>{agent.phone}</strong>
                        </span>
                      </div>

                      <div className="tn-agt-card-actions">
                        {whatsappHref ? (
                          <a
                            href={whatsappHref}
                            target="_blank"
                            rel="noreferrer"
                            className="tn-agt-wa-btn"
                          >
                            WhatsApp
                          </a>
                        ) : (
                          <a
                            href={`mailto:${agent.email}`}
                            className="tn-agt-wa-btn"
                          >
                            Email
                          </a>
                        )}
                        <Link
                          to={`/contact?tour=private&advisor=${encodeURIComponent(
                            agent.name || ""
                          )}`}
                          className="tn-agt-tour-link"
                        >
                          Book Tour →
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="tn-agt-empty">
              <h3>
                {agents.length ? "No advisors match your filters" : "No agents available"}
              </h3>
              <p>
                {agents.length
                  ? "Adjust your search or filters to view available advisors."
                  : "Active agents added by the Admin will appear here."}
              </p>
              {agents.length > 0 && (
                <button
                  type="button"
                  className="tn-agt-reset-btn"
                  onClick={resetFilters}
                >
                  Reset Filters
                </button>
              )}
            </div>
          )}

          {!loading && !error && matchingAgents.length > 2 && (
            <div className="tn-agt-view-all-wrap">
              <button
                type="button"
                className="tn-agt-view-all-btn"
                onClick={() => setShowAll((previous) => !previous)}
              >
                {showAll ? "Show Less" : "View All"}
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
