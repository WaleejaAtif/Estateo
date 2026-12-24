
import { Link, useNavigate } from "react-router-dom";
import SearchBar from "../components/search/SearchBar";
import SectionTitle from "../components/common/SectionTitle";
import PropertyGrid from "../components/property/PropertyGrid";
import useProperties from "../hooks/useProperties";
import "../styles/home.css";

const categories = [
  {
    title: "Luxury Homes",
    subtitle: "A place to call your own",
    image: "photo-1600607687939-ce8a6c25118c",
  },
  {
    title: "Modern Apartments",
    subtitle: "Contemporary city living",
    image: "photo-1600210492486-724fe5c67fb0",
  },
  {
    title: "Elegant Villas",
    subtitle: "Space to live beautifully",
    image: "photo-1613490493576-7fde63acd811",
  },
  {
    title: "Commercial Spaces",
    subtitle: "Spaces for new possibilities",
    image: "photo-1497366754035-f200968a6e72",
  },
];

const locations = [
  {
    name: "Islamabad",
    detail: "The capital lifestyle",
    image: "photo-1600607687920-4e2a09cf159d",
  },
  {
    name: "Lahore",
    detail: "Culture meets modern living",
    image: "photo-1600566753086-00f18fb6b3ea",
  },
  {
    name: "Karachi",
    detail: "Life in the city",
    image: "photo-1600607687939-ce8a6c25118c",
  },
  {
    name: "Rawalpindi",
    detail: "Discover your next address",
    image: "photo-1600210492486-724fe5c67fb0",
  },
];

const services = [
  {
    number: "01",
    title: "Find a property",
    label: "BUY",
    description: "Explore available properties and discover a space that feels like yours.",
    image: "photo-1600607687939-ce8a6c25118c",
    link: "/properties",
    action: "Explore properties",
  },
  {
    number: "02",
    title: "Discover a rental",
    label: "RENT",
    description: "Browse property opportunities and find a place that suits your lifestyle.",
    image: "photo-1600210492486-724fe5c67fb0",
    link: "/properties",
    action: "Browse properties",
  },
  {
    number: "03",
    title: "List your property",
    label: "SELL",
    description: "Present your property to people searching for their next home.",
    image: "photo-1613490493576-7fde63acd811",
    link: "/sell",
    action: "List a property",
  },
];

const steps = [
  {
    number: "01",
    title: "Discover",
    description: "Search by location and explore available property listings.",
    image: "photo-1600607687920-4e2a09cf159d",
  },
  {
    number: "02",
    title: "Explore",
    description: "View photographs, specifications, amenities and property details.",
    image: "photo-1600566753086-00f18fb6b3ea",
  },
  {
    number: "03",
    title: "Connect",
    description: "Send an inquiry and connect with the property seller.",
    image: "photo-1600210492486-724fe5c67fb0",
  },
];

const faqs = [
  {
    question: "How can I find properties on TRADE NEXUS?",
    answer:
      "Visit the properties page to browse available listings. Use the available search and filters to narrow your results.",
  },
  {
    question: "Can I list my property on TRADE NEXUS?",
    answer:
      "Yes. Register or log in with a seller account to submit your property. New submissions require admin approval.",
  },
  {
    question: "Can I contact a property seller?",
    answer:
      "You can use the inquiry form on a property details page to send your questions to the seller.",
  },
  {
    question: "Are new property listings published immediately?",
    answer:
      "No. Newly submitted properties remain pending until an administrator reviews and approves them.",
  },
  {
    question: "Can I save properties for later?",
    answer:
      "Registered buyers can save properties using the favourites feature.",
  },
];

const imageUrl = (id, width = 900) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`;

export default function Home() {
  const navigate = useNavigate();

  const { properties, loading, error } = useProperties();

  const featuredProperties = properties.slice(0, 3);
  const latestProperties = properties.slice(3, 6);

  const handleSearch = (query) => {
    navigate(`/properties?search=${encodeURIComponent(query)}`);
  };

  return (
    <div className="home-page">

      {/* HERO */}
<section className="home-hero home-hero-background">

  <div className="home-hero-bg">
    <img
      src={imageUrl("photo-1600607687920-4e2a09cf159d", 1800)}
      alt="Luxury architectural property"
    />
  </div>

  <div className="home-hero-overlay"></div>

  <div className="home-hero-content">
    <span className="home-eyebrow">
      THE ART OF FINDING HOME
    </span>

    <h1>
  Find a place
  <br />
  <em>worth calling home.</em>
</h1>

    <p className="home-hero-description">
      Discover exceptional properties and thoughtfully
      selected spaces. Your next chapter begins with
      the right address.
    </p>

    <SearchBar onSearch={handleSearch} />

    <div className="home-hero-bottom">
      <span>BUY</span>
      <span>•</span>
      <span>SELL</span>
      <span>•</span>
      <span>DISCOVER</span>
    </div>
  </div>

  <div className="home-hero-side-label">
   TRADE NEXUS — EXCEPTIONAL LIVING
  </div>

</section>
      {/* INTRODUCTION */}
      <section className="home-intro">
        <div className="home-intro-label">
          <span className="home-eyebrow">A DIFFERENT PERSPECTIVE</span>
          <span className="home-intro-number">01 — 04</span>
        </div>

        <div className="home-intro-content">
          <h2>
            More than a property.
            <br />
            <em>A place for your story.</em>
          </h2>

          <p>
            Finding the right property is about more than location and
            price. It is about discovering a space that reflects your
            lifestyle, ambitions and future.
          </p>

          <Link to="/about" className="home-text-link">
            Discover our story ↗
          </Link>
        </div>
      </section>

      {/* FEATURED PROPERTIES */}
      <section className="home-properties section">
        <SectionTitle
          eyebrow="THE TRADE NEXUS COLLECTION"
          title="Exceptional properties"
          description="Explore available spaces and discover your next address."
        />

        <div className="home-section-topline">
          <span>PROPERTY COLLECTION</span>
          <Link to="/properties" className="home-text-link">
            Explore all properties ↗
          </Link>
        </div>

        {loading ? (
          <div className="home-message">
            <span className="loader" />
            <p>Discovering properties...</p>
          </div>
        ) : error ? (
          <div className="home-message home-error">
            <p>{error}</p>
            <Link to="/properties" className="home-text-link">
              Browse properties ↗
            </Link>
          </div>
        ) : (
          <PropertyGrid properties={featuredProperties} />
        )}
      </section>

      {/* PROPERTY CATEGORIES */}
      <section className="home-categories section">
        <div className="home-category-heading">
          <div>
            <span className="home-eyebrow">EXPLORE BY PROPERTY TYPE</span>
            <h2>
              Spaces for
              <br />
              <em>every possibility.</em>
            </h2>
          </div>

          <p>
            From elegant homes to modern apartments, discover a
            property that matches your plans.
          </p>
        </div>

        <div className="home-category-grid">
          {categories.map((category, index) => (
            <Link
              to="/properties"
              className="home-category-card"
              key={category.title}
            >
              <img
                src={imageUrl(category.image, 800)}
                alt={category.title}
                loading="lazy"
              />

              <div className="home-category-overlay">
                <span>0{index + 1}</span>
                <div>
                  <h3>{category.title}</h3>
                  <p>{category.subtitle}</p>
                </div>
                <span className="home-category-arrow">↗</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* POPULAR LOCATIONS */}
      <section className="home-locations section">
        <SectionTitle
          eyebrow="FIND YOUR PLACE"
          title="Explore by location"
          description="Discover property opportunities across popular cities in Pakistan."
        />

        <div className="home-location-grid">
          {locations.map((city, index) => (
            <Link
              key={city.name}
              to={`/properties?search=${encodeURIComponent(city.name)}`}
              className="home-location-card"
            >
              <img
                src={imageUrl(city.image, 750)}
                alt={`${city.name} property inspiration`}
                loading="lazy"
              />

              <div className="home-location-overlay">
                <span>0{index + 1} / EXPLORE</span>
                <h3>{city.name}</h3>
                <p>{city.detail}</p>
                <span className="home-location-arrow">↗</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* BUY RENT SELL */}
      <section className="home-services section">
        <div className="home-services-heading">
          <span className="home-eyebrow">WHAT BRINGS YOU HERE?</span>
          <h2>
            Your property journey,
            <br />
            <em>your way.</em>
          </h2>
        </div>

        <div className="home-service-grid">
          {services.map((service) => (
            <article className="home-service-card" key={service.number}>
              <Link to={service.link} className="home-service-image">
                <img
                  src={imageUrl(service.image, 800)}
                  alt={service.title}
                  loading="lazy"
                />
                <span>{service.label}</span>
              </Link>

              <div className="home-service-info">
                <span className="home-service-number">
                  {service.number} / {service.label}
                </span>

                <h3>{service.title}</h3>
                <p>{service.description}</p>

                <Link to={service.link} className="home-text-link">
                  {service.action} ↗
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="home-how section">
        <div className="home-how-heading">
          <span className="home-eyebrow">A SIMPLER WAY FORWARD</span>
          <h2>
            From discovery
            <br />
            to <em>your next address.</em>
          </h2>
          <p>
            A straightforward way to explore properties and
            connect with sellers.
          </p>
        </div>

        <div className="home-how-grid">
          {steps.map((step) => (
            <article className="home-how-card" key={step.number}>
              <div className="home-how-image">
                <img
                  src={imageUrl(step.image, 750)}
                  alt={step.title}
                  loading="lazy"
                />
                <span>{step.number}</span>
              </div>

              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </article>
          ))}
        </div>
      </section>

      {/* WHY TRADE NEXUS */}
      <section className="home-why section">
        <div className="home-why-image">
          <img
            src={imageUrl("photo-1600566753190-17f0baa2a6c3", 1200)}
            alt="Beautiful modern residential interior"
            loading="lazy"
          />

          <div className="home-why-image-caption">
            <span>THE TRADE NEXUS DIFFERENCE</span>
            <strong>Designed around your next move.</strong>
          </div>
        </div>

        <div className="home-why-content">
          <span className="home-eyebrow">WHY TRADE NEXUS</span>
          <h2>
            Property discovery,
            <br />
            <em>with a clearer perspective.</em>
          </h2>

          {[
            ["01", "Thoughtful discovery", "Explore property listings through a simple browsing experience."],
            ["02", "Detailed listings", "Review photographs, specifications, amenities and descriptions."],
            ["03", "Direct inquiries", "Connect with sellers through property inquiry forms."],
            ["04", "Seller management", "Registered sellers can manage their property submissions."],
          ].map(([number, title, description]) => (
            <div className="home-why-feature" key={number}>
              <span>{number}</span>
              <div>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* TRADE NEXUS EXPERIENCE */}
      <section className="home-experience">
        <div className="home-experience-image">
          <img
            src={imageUrl("photo-1600566753086-00f18fb6b3ea", 1200)}
            alt="Elegant contemporary home interior"
            loading="lazy"
          />
        </div>

        <div className="home-experience-content">
          <span className="home-eyebrow">THE TRADE NEXUS EXPERIENCE</span>

          <h2>
            A thoughtful approach
            <br />
            to finding <em>your place.</em>
          </h2>

          <p>
            We believe property discovery should feel considered,
            transparent and effortless. TRADE NEXUS brings buyers and
            sellers together through a thoughtful property experience.
          </p>

          <div className="home-benefits">
            <div><span>01</span><p>Discover properties with ease</p></div>
            <div><span>02</span><p>Explore detailed property information</p></div>
            <div><span>03</span><p>Connect with property sellers</p></div>
          </div>

          <Link to="/about" className="home-outline-button">
            More about TRADE NEXUS ↗
          </Link>
        </div>
      </section>

      {/* LATEST PROPERTIES */}
      {latestProperties.length > 0 && (
        <section className="home-latest section">
          <SectionTitle
            eyebrow="FRESH ON THE MARKET"
            title="Recently discovered"
            description="Explore more properties available through TRADE NEXUS."
          />

          <div className="home-section-topline">
            <span>THE LATEST COLLECTION</span>
            <Link to="/properties" className="home-text-link">
              View all ↗
            </Link>
          </div>

          <PropertyGrid properties={latestProperties} />
        </section>
      )}

      {/* FAQ */}
      <section className="home-faq section">
        <div className="home-faq-image">
          <img
            src={imageUrl("photo-1600607687939-ce8a6c25118c", 1000)}
            alt="Luxury home interior"
            loading="lazy"
          />

          <div>
            <span>TRADE NEXUS GUIDE</span>
            <h3>Every move begins with a question.</h3>
          </div>
        </div>

        <div className="home-faq-content">
          <span className="home-eyebrow">GOOD TO KNOW</span>
          <h2>
            Frequently asked
            <br />
            <em>questions.</em>
          </h2>

          <div className="home-faq-list">
            {faqs.map((faq, index) => (
              <details className="home-faq-item" key={index}>
                <summary>
                  <span>{faq.question}</span>
                  <span className="home-faq-icon">+</span>
                </summary>
                <p>{faq.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* SELLER CTA */}
      <section className="home-seller-cta">
        <img
          className="home-seller-background"
          src={imageUrl("photo-1613490493576-7fde63acd811", 1600)}
          alt="Luxury villa exterior"
          loading="lazy"
        />

        <div className="home-seller-content">
          <span className="home-eyebrow">HAVE A PROPERTY TO SELL?</span>

          <h2>
            Your property deserves
            <br />
            the <em>right audience.</em>
          </h2>

          <p>
            Bring your property to TRADE NEXUS and connect with people
            searching for their next place to call home.
          </p>

          <Link to="/sell" className="home-cta-button">
            List your property ↗
          </Link>
        </div>
      </section>

    </div>
  );
}
