
import { Link } from "react-router-dom";

export default function About() {
  return (
    <div className="about-page">
      {/* Hero Section */}
      <section className="about-hero">
        <div className="about-hero-content">
          <span className="eyebrow">ABOUT TRADE NEXUS</span>

          <h1>
            Real estate,
            <br />
            <em>with a better perspective.</em>
          </h1>

          <p>
            We bring people and properties together through a
            thoughtful, transparent and effortless real estate
            experience.
          </p>
        </div>

        <div className="about-hero-image">
          <img
            src="https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1800&q=85"
            alt="Modern luxury residential architecture"
          />
        </div>
      </section>

      {/* Introduction */}
      <section className="about-intro">
        <div className="about-intro-label">
          <span className="eyebrow">WHO WE ARE</span>
        </div>

        <div className="about-intro-content">
          <h2>
            More than property.
            <br />
            <em>A place to begin.</em>
          </h2>

          <p>
            Trade Nexus is a real estate platform designed to make
            property buying, selling and renting simpler and more
            accessible. We help buyers explore opportunities and
            connect with sellers through one convenient platform.
          </p>

          <p>
            Whether you are searching for your next home or looking
            to list a property, our goal is to make every step of
            your property journey clearer and more convenient.
          </p>
        </div>
      </section>

      {/* Mission and Vision */}
      <section className="about-purpose">
        <div className="purpose-card">
          <span className="eyebrow">01 — OUR MISSION</span>
          <h2>Making property decisions simpler.</h2>
          <p>
            Our mission is to create a convenient and transparent
            property experience by connecting buyers, sellers and
            renters through an accessible digital platform.
          </p>
        </div>

        <div className="purpose-card purpose-dark">
          <span className="eyebrow">02 — OUR VISION</span>
          <h2>Building better property connections.</h2>
          <p>
            We envision a trusted real estate marketplace where
            people can discover properties, explore opportunities
            and make confident property decisions.
          </p>
        </div>
      </section>

{/* PROPERTY EXPERIENCE */}
<section className="about-experience">
  <div className="experience-image">
    <img
      src="https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=85"
      alt="Elegant modern living space"
    />
  </div>

  <div className="experience-content">
    <span className="eyebrow">THE TRADE NEXUS EXPERIENCE</span>

    <h2>
      Every property
      <br />
      has a <em>possibility.</em>
    </h2>

    <p>
      Finding the right property is about more than location.
      It is about discovering a space that fits your lifestyle,
      goals and future plans.
    </p>

    <p>
      Trade Nexus brings property discovery, seller listings
      and meaningful connections together in one convenient place.
    </p>

    <Link to="/properties" className="experience-link">
      Discover properties <span>→</span>
    </Link>
  </div>
</section>


      {/* Values */}
      <section className="about-values">
        <div className="about-values-heading">
          <span className="eyebrow">WHAT MATTERS TO US</span>
          <h2>Built around what matters.</h2>
        </div>

        <div className="values-grid">
          <article className="value-item">
            <span>01</span>
            <h3>Transparency</h3>
            <p>
              Clear property information and a straightforward
              experience at every step.
            </p>
          </article>

          <article className="value-item">
            <span>02</span>
            <h3>Trust</h3>
            <p>
              Encouraging reliable connections between property
              seekers and sellers.
            </p>
          </article>

          <article className="value-item">
            <span>03</span>
            <h3>Simplicity</h3>
            <p>
              Making property discovery and listing easier through
              a user-friendly platform.
            </p>
          </article>

          <article className="value-item">
            <span>04</span>
            <h3>Opportunity</h3>
            <p>
              Helping people explore property opportunities that
              match their needs.
            </p>
          </article>
        </div>
      </section>

      {/* CTA */}
      <section className="about-cta">
        <span className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</span>
        <h2>
          Let's find the
          <br />
          right place for you.
        </h2>

        <div className="about-cta-actions">
          <Link to="/properties" className="button button-light">
            Explore properties
          </Link>

          <Link to="/contact" className="about-contact-link">
            Get in touch →
          </Link>
        </div>
      </section>
    </div>
  );
}
