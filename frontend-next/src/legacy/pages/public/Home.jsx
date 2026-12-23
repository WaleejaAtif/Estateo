import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import heroImage from "../../assets/images/hero.jpeg";
import PropertyGrid from "../../components/property/PropertyGrid";
import FavoriteFeedback from "../../components/property/FavoriteFeedback";
import Button from "../../components/common/Button";
import propertyService from "../../services/propertyService";
import useBuyerFavorites from "../../hooks/useBuyerFavorites";

const FEATURED_DESTINATIONS = [
  {
    id: "dest-1",
    code: "E-11/3",
    title: "E-11/3 & IK Tower",
    tag: "Residential & Commercial Hub",
    image:
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80",
    to: "/properties?location=E-11",
  },
  {
    id: "dest-2",
    code: "F-7 / F-8",
    title: "F-7 & F-8 Enclaves",
    tag: "Central Skyline & Penthouses",
    image:
      "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=900&q=80",
    to: "/properties?location=F-7",
  },
  {
    id: "dest-3",
    code: "MARGALLA",
    title: "Margalla Foothill Villas",
    tag: "Private Estates & Gardens",
    image:
      "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=900&q=80",
    to: "/properties?type=Villa",
  },
  {
    id: "dest-4",
    code: "COMMERCIAL",
    title: "Executive & Retail Suites",
    tag: "Commercial & Launch Assets",
    image:
      "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=900&q=80",
    to: "/properties?type=Commercial",
  },
];

const COMMUTE_TIMES = [
  { place: "F-7 Markaz & Central", duration: "10 min" },
  { place: "Margalla Road", duration: "5 min" },
  { place: "Blue Area", duration: "12 min" },
  { place: "Srinagar Highway", duration: "8 min" },
  { place: "DHA Islamabad Corridor", duration: "22 min" },
  { place: "Islamabad International Airport", duration: "35 min" },
];

const PORTFOLIO_CATEGORIES = [
  "All",
  "Residences",
  "Commercial",
  "Sectors",
  "Advisory",
];

const CATEGORY_DETAILS = {
  All: {
    title: "Trades Nexus Portfolio & Marketing Corridors",
    subtitle: "IK Tower, E-11/3, Islamabad",
    description:
      "A curated mix of private villas, sky residences, commercial suites, and high-demand Islamabad sectors backed by strategic real estate marketing.",
    image:
      "https://images.unsplash.com/photo-1582407947304-fd86f028f716?auto=format&fit=crop&w=1400&q=80",
  },
  Residences: {
    title: "Luxury Villas & Penthouses",
    subtitle: "E-11, F-7 & F-8",
    description:
      "Thoughtfully planned homes and penthouses offering privacy, natural light, and strong residential appeal.",
    image:
      "https://i.pinimg.com/1200x/6b/ca/a0/6bcaa002a8c4bed51e95d7b1188ec63c.jpg",
  },
  Commercial: {
    title: "Corporate Offices & Retail Spaces",
    subtitle: "IK Tower & Prime Avenues",
    description:
      "High-visibility commercial floors and investment spaces suited for enterprises, brands, and long-term returns.",
    image:
      "https://i.pinimg.com/736x/08/f8/6c/08f86cd0934af76a66abb82fe21c42ce.jpg",
  },
  Sectors: {
    title: "Key Islamabad Sectors",
    subtitle: "Established & Growth Zones",
    description:
      "Selected sectors and avenues evaluated for accessibility, neighborhood quality, and buyer demand.",
    image:
      "https://i.pinimg.com/736x/f0/24/a6/f024a6910fd79081e5526e3a9a0babf6.jpg",
  },
  Advisory: {
    title: "Project Launches & Property Marketing",
    subtitle: "Full-Cycle Campaign Support",
    description:
      "From positioning and visual showcase to qualified buyer leads and private viewings at IK Tower.",
    image:
      "https://i.pinimg.com/736x/d5/cb/91/d5cb91393924d739582707199ac297eb.jpg",
  },
};

const WHATS_NEARBY = [
  {
    title: "Margalla Hills & Trails",
    detail: "Scenic views & outdoor escapes",
    image:
      "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80",
  },
  {
    title: "F-7 Markaz & Dining",
    detail: "Cafes, retail & city lifestyle",
    image:
      "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=80",
  },
  {
    title: "IK Tower & E-11 Hub",
    detail: "Commercial access & client meetings",
    image:
      "https://images.unsplash.com/photo-1486325212027-8081e485255e?auto=format&fit=crop&w=800&q=80",
  },
  {
    title: "Executive & Wellness Clubs",
    detail: "Private lounges & recreation",
    image:
      "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=800&q=80",
  },
];

export default function Home() {
  const navigate = useNavigate();
  const [signatureProperties, setSignatureProperties] = useState([]);
  const [propertiesTotal, setPropertiesTotal] = useState(null);
  const [propertiesLoading, setPropertiesLoading] = useState(true);
  const [propertiesError, setPropertiesError] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [location, setLocation] = useState("");
  const [propertyType, setPropertyType] = useState("");
  const [budget, setBudget] = useState("");
  const {
    favoriteIds,
    toggleFavorite,
    error: favoriteError,
  } = useBuyerFavorites();

  const loadSignatureProperties = useCallback(async () => {
    setPropertiesLoading(true);
    setPropertiesError("");
    try {
      const response = await propertyService.getAll({
        page: 1,
        limit: 3,
        sortBy: "newest",
      });
      if (!response?.success) {
        throw new Error(response?.message || "Unable to load properties.");
      }

      setPropertiesTotal(
        Number.isFinite(Number(response.total)) ? Number(response.total) : null
      );
      setSignatureProperties(
        (Array.isArray(response.properties) ? response.properties : []).map(
          (property) => ({
            ...property,
            location:
              [
                property.location?.area,
                property.location?.sectorBlock,
                property.location?.city,
              ]
                .filter(Boolean)
                .join(", ") || "Location unavailable",
            purpose:
              property.listingType === "rent" ? "For Rent" : "For Sale",
            area: property.area?.value,
            areaUnit: property.area?.unit || "",
          })
        )
      );
    } catch (error) {
      setPropertiesTotal(null);
      setPropertiesError(
        error?.data?.message ||
          error?.message ||
          "Unable to load properties."
      );
    } finally {
      setPropertiesLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSignatureProperties();
  }, [loadSignatureProperties]);

  const handleSlimSearch = (event) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (location.trim()) params.set("location", location.trim());
    if (propertyType) params.set("type", propertyType);

    if (budget === "100000000+") {
      params.set("minPrice", "100000000");
    } else if (budget) {
      const [minPrice, maxPrice] = budget.split("-");
      if (Number(minPrice) > 0) params.set("minPrice", minPrice);
      if (maxPrice) params.set("maxPrice", maxPrice);
    }

    navigate(`/properties?${params.toString()}`);
  };

  const heroStats = [
    { value: "—", label: "CURATED PORTFOLIO" },
    {
      value: propertiesTotal === null ? "—" : String(propertiesTotal),
      label: "VERIFIED LISTINGS",
    },
    { value: "E-11/3", label: "IK TOWER HEADQUARTERS" },
  ];

  const activeDetail =
    CATEGORY_DETAILS[selectedCategory] || CATEGORY_DETAILS.All;

  return (
    <div className="tn-home">
      {/* 1. Full-Bleed Hero Section */}
      <section className="tn-hero">
        <div className="tn-hero-media" aria-hidden="true">
          <Image
            src={heroImage}
            alt=""
            fill
            priority
            sizes="100vw"
            className="tn-hero-bg-img"
          />
          <div className="tn-hero-overlay" />
        </div>

        <div className="tn-container tn-hero-inner">
          <div className="tn-hero-headline-block tn-anim-up tn-delay-1">
            <span className="tn-hero-kicker">
              TRADES NEXUS · REAL ESTATE MARKETING
            </span>
            <h1>EXPERIENCE LIVING WITHOUT LIMITS</h1>
            <p className="tn-hero-subtitle">
              Curated luxury residences, prime commercial spaces, and
              high-impact property marketing across Islamabad and beyond.
            </p>
          </div>

          <div className="tn-hero-bottom-bar tn-anim-up tn-delay-2">
            <div className="tn-hero-stats">
              {heroStats.map((stat) => (
                <div key={stat.label} className="tn-hero-stat">
                  <strong>{stat.value}</strong>
                  <span>{stat.label}</span>
                </div>
              ))}
            </div>

            <form
              className="tn-pro-search"
              onSubmit={handleSlimSearch}
              aria-label="Property search"
            >
              <div className="tn-pro-search-segment tn-pro-search-segment--loc">
                <span className="tn-pro-search-label">Location</span>
                <input
                  type="text"
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                  placeholder="E-11, F-7, Islamabad..."
                  aria-label="Location"
                />
              </div>

              <span className="tn-pro-search-sep" aria-hidden="true" />

              <div className="tn-pro-search-segment">
                <span className="tn-pro-search-label">Property Type</span>
                <select
                  value={propertyType}
                  onChange={(event) => setPropertyType(event.target.value)}
                  aria-label="Property Type"
                >
                  <option value="">All Types</option>
                  <option value="villa">Villa</option>
                  <option value="apartment">Apartment</option>
                  <option value="commercial">Commercial</option>
                </select>
              </div>

              <span className="tn-pro-search-sep" aria-hidden="true" />

              <div className="tn-pro-search-segment">
                <span className="tn-pro-search-label">Budget</span>
                <select
                  value={budget}
                  onChange={(event) => setBudget(event.target.value)}
                  aria-label="Budget"
                >
                  <option value="">Any Budget</option>
                  <option value="0-50000000">Up to PKR 50M</option>
                  <option value="50000000-100000000">PKR 50M – 100M</option>
                  <option value="100000000+">PKR 100M+</option>
                </select>
              </div>

              <button type="submit" className="tn-pro-search-btn">
                <span>Search</span>
                <span aria-hidden="true">→</span>
              </button>
            </form>
          </div>
        </div>

        <a
          href="#statement"
          className="tn-hero-scroll"
          aria-label="Scroll to explore"
        >
          <span>SCROLL TO EXPLORE</span>
          <span className="tn-scroll-line" />
        </a>
      </section>

      {/* 2. Brand Statement */}
      <section id="statement" className="tn-home-statement">
        <div className="tn-container tn-home-statement-inner">
          <span className="tn-section-kicker">TRADES NEXUS ISLAMABAD</span>
          <p>
            Connected through prime Islamabad sectors, architectural landmarks,
            and focused property marketing, Trades Nexus brings together
            distinguished residences, commercial spaces, and qualified buyers.
          </p>
        </div>
      </section>

      {/* 3. Featured Destinations */}
      <section className="tn-home-section tn-home-section--warm">
        <div className="tn-container">
          <div className="tn-home-section-head tn-home-section-head--center">
            <span className="tn-section-kicker">CURATED DESTINATIONS</span>
            <h2>Featured Destinations</h2>
            <p className="tn-home-subcopy">
              Prime Islamabad sectors and commercial corridors curated by Trades
              Nexus.
            </p>
          </div>

          <div className="tn-dest-track">
            {FEATURED_DESTINATIONS.map((dest) => (
              <Link key={dest.id} to={dest.to} className="tn-dest-glass-card">
                <div className="tn-dest-glass-media">
                  <img src={dest.image} alt={dest.title} />
                  <span className="tn-dest-glass-badge">{dest.code}</span>
                  <div className="tn-dest-glass-footer">
                    <h3>{dest.title}</h3>
                    <p>{dest.tag}</p>
                    <span className="tn-dest-glass-cta">
                      Explore Sector <span>→</span>
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Signature Properties */}
      <section className="tn-home-section">
        <div className="tn-container">
          <div className="tn-section-head">
            <div>
              <span className="tn-section-kicker">CURATED PORTFOLIO</span>
              <h2>Signature Properties</h2>
            </div>
            <Link to="/properties" className="tn-link-arrow">
              Explore All Properties →
            </Link>
          </div>

          {propertiesError && (
            <div className="tn-form-alert tn-form-alert--error" role="alert">
              {propertiesError}
              <Button
                variant="outline"
                size="sm"
                onClick={loadSignatureProperties}
              >
                Try again
              </Button>
            </div>
          )}
          <PropertyGrid
            properties={signatureProperties}
            loading={propertiesLoading}
            favoriteIds={favoriteIds}
            onToggleFavorite={toggleFavorite}
          />
          <FavoriteFeedback message={favoriteError} />
        </div>
      </section>

      {/* 5. Vision & Connectivity */}
      <section className="tn-home-section tn-home-section--warm">
        <div className="tn-container tn-vision-grid">
          <div className="tn-vision-visual">
            <img
              src="https://images.unsplash.com/photo-1524661135-423995f22d0b?auto=format&fit=crop&w=1200&q=80"
              alt="IK Tower E-11/3 Islamabad location"
            />
            <div className="tn-vision-badge">
              <span>OFFICE LOCATION</span>
              <strong>IK Tower, E-11/3, Islamabad</strong>
            </div>
          </div>

          <div className="tn-vision-copy">
            <span className="tn-section-kicker">STRATEGIC CONNECTIVITY</span>
            <h2>
              A Vision for
              <br />
              Prime Real Estate
            </h2>
            <p>
              Based at IK Tower in E-11/3, Islamabad, Trades Nexus connects
              properties and project launches with central avenues, residential
              sectors, and key travel routes.
            </p>

            <div className="tn-commute-grid">
              {COMMUTE_TIMES.map((item) => (
                <div key={item.place} className="tn-commute-item">
                  <span>{item.place}</span>
                  <strong>{item.duration}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6. Category Explorer */}
      <section className="tn-home-section">
        <div className="tn-container">
          <div className="tn-home-section-head tn-home-section-head--center">
            <span className="tn-section-kicker">PORTFOLIO HIGHLIGHTS</span>
            <h2>Explore by Category</h2>
          </div>

          <div className="tn-zone-tabs" role="tablist">
            {PORTFOLIO_CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={selectedCategory === category}
                className={`tn-zone-tab ${
                  selectedCategory === category ? "is-active" : ""
                }`}
                onClick={() => setSelectedCategory(category)}
              >
                {category}
              </button>
            ))}
          </div>

          <div className="tn-zone-stage" key={selectedCategory}>
            <div className="tn-zone-img-box">
              <img src={activeDetail.image} alt={activeDetail.title} />
            </div>
            <div className="tn-zone-caption-bar">
              <div>
                <span>{activeDetail.subtitle}</span>
                <h3>{activeDetail.title}</h3>
                <p>{activeDetail.description}</p>
              </div>
              <Link to="/properties" className="tn-zone-browse-link">
                <Button variant="primary" size="sm">
                  Browse Listings →
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 7. What's Nearby */}
      <section className="tn-home-section tn-home-section--warm">
        <div className="tn-container">
          <div className="tn-home-section-head tn-home-section-head--center">
            <span className="tn-section-kicker">SURROUNDINGS &amp; ACCESS</span>
            <h2>What&apos;s Nearby</h2>
            <p className="tn-home-subcopy">
              Close to everyday conveniences, dining hubs, commercial centers,
              and scenic surroundings across Islamabad.
            </p>
          </div>

          <div className="tn-nearby-grid">
            {WHATS_NEARBY.map((item) => (
              <div key={item.title} className="tn-nearby-card">
                <div className="tn-nearby-img">
                  <img src={item.image} alt={item.title} />
                </div>
                <h3>{item.title}</h3>
                <span>{item.detail}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Advisory CTA Banner */}
      <section className="tn-cta-banner">
        <div className="tn-container tn-cta-inner">
          <div>
            <span className="tn-section-kicker">TRADES NEXUS ADVISORY</span>
            <h2>Launching a Project or Marketing Prime Real Estate?</h2>
            <p>
              Visit IK Tower, E-11/3, Islamabad or speak directly with our team
              for targeted campaigns, buyer leads, and private viewings.
            </p>
          </div>
          <div className="tn-cta-actions">
            <Link to="/services">
              <Button variant="outline" size="lg">
                Explore Services
              </Button>
            </Link>
            <Link to="/contact?tour=private">
              <Button variant="primary" size="lg">
                Book Private Tour
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* 9. Connect and Discover */}
      <section className="tn-home-section tn-home-section--warm">
        <div className="tn-container">
          <div className="tn-home-section-head tn-home-section-head--center">
            <span className="tn-section-kicker">REACH OUR TEAM</span>
            <h2>Connect and Discover</h2>
          </div>

          <div className="tn-connect-card">
            <div className="tn-connect-media">
              <img
                src="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80"
                alt="Trades Nexus Islamabad"
              />
            </div>

            <div className="tn-connect-info">
              <div className="tn-connect-block">
                <span className="tn-connect-label">Office</span>
                <strong>Trades Nexus</strong>
                <p>IK Tower, E-11/3, Islamabad, Pakistan</p>
                <p className="tn-connect-muted">By appointment &amp; walk-in</p>
                <Link to="/contact" className="tn-connect-action">
                  Get Directions &amp; Contact →
                </Link>
              </div>

              <div className="tn-connect-block">
                <span className="tn-connect-label">Email</span>
                <a href="mailto:Shahid@tradesnexus.net">
                  Shahid@tradesnexus.net
                </a>
              </div>

              <div className="tn-connect-block">
                <span className="tn-connect-label">Phone &amp; WhatsApp</span>
                <a href="tel:+923048641786">+92 304 8641786</a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}