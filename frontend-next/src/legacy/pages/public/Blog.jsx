import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../components/common/Button";

const BLOG_HERO_IMAGE =
  "https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1800&q=85";

const ARTICLES = [
  {
    id: "art-1",
    featured: true,
    category: "Islamabad Market",
    date: "December 2026",
    readTime: "4 min read",
    image:
      "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80",
    title: "Evaluating Villas & Penthouses Across Prime Islamabad Sectors",
    excerpt:
      "Key factors buyers and investors weigh when comparing sector access, build quality, privacy, and long-term appreciation.",
    takeaways: [
      "Street width, cul-de-sac privacy & sector security",
      "Parking capacity & dedicated staff quarters",
      "Proximity to E-11/3, Margalla corridors & retail",
    ],
    body: "When evaluating villas or penthouses in Islamabad, buyers increasingly look beyond square footage to check street privacy, parking capacity, maintenance standards, and proximity to commercial hubs such as E-11 and central sectors.",
  },
  {
    id: "art-2",
    featured: false,
    category: "Project Marketing",
    date: "November 2026",
    readTime: "5 min read",
    image:
      "https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=80",
    title: "How Structured Launch Campaigns Build Early Buyer Trust",
    excerpt:
      "Why clear positioning, transparent property details, and responsive inquiry handling outperform generic listing blasts.",
    takeaways: [
      "Verified specs & clear payment/launch narratives",
      "Editorial visuals tailored to investor segments",
      "Fast inquiry routing & private preview scheduling",
    ],
    body: "A strong real estate launch aligns visual storytelling with verified specifications and direct follow-up. Prospects respond best when key details—location, layout, and viewing options—are clear from the first touchpoint.",
  },
  {
    id: "art-3",
    featured: false,
    category: "Commercial Spaces",
    date: "October 2026",
    readTime: "4 min read",
    image:
      "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80",
    title: "What Businesses Look For in Modern Commercial Suites",
    excerpt:
      "Accessibility, client parking, power backup, and layout flexibility remain top priorities for offices and retail spaces.",
    takeaways: [
      "Client drop-off, lift capacity & basement parking",
      "Uninterrupted power backup & acoustic glazing",
      "Flexible floor plates for scaling teams",
    ],
    body: "Commercial tenants and investors focus on practical day-to-day usability: easy client access, lift and parking convenience, natural light, and adaptable floor plans that support growing teams.",
  },
];

const CATEGORIES = [
  "All",
  "Islamabad Market",
  "Project Marketing",
  "Commercial Spaces",
];

export default function Blog() {
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeArticle, setActiveArticle] = useState(null);
  const [savedIds, setSavedIds] = useState([]);

  const toggleSave = (id) => {
    setSavedIds((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    );
  };

  const visibleArticles = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return ARTICLES.filter((article) => {
      const matchesCategory =
        selectedCategory === "All" || article.category === selectedCategory;
      const matchesSearch =
        !query ||
        article.title.toLowerCase().includes(query) ||
        article.excerpt.toLowerCase().includes(query) ||
        article.category.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [selectedCategory, searchQuery]);

  const openArticle = (article) => {
    setActiveArticle(article);
    window.requestAnimationFrame(() => {
      document
        .getElementById("tn-journal-reader")
        ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  };

  return (
    <div className="tn-public-page tn-blog-page">
      <header className="tn-page-banner tn-blog-hero">
        <div className="tn-blog-hero-media" aria-hidden="true">
          <img
            src={BLOG_HERO_IMAGE}
            alt=""
            className="tn-blog-hero-img"
          />
          <div className="tn-blog-hero-overlay" />
        </div>

        <div className="tn-container tn-blog-hero-inner">
          <div className="tn-blog-hero-copy">
            <span className="tn-section-kicker tn-blog-anim-up">
              Market Insights · E-11/3 Islamabad
            </span>
            <h1 className="tn-blog-anim-up tn-blog-delay-1">
              Trades Nexus Journal
            </h1>
            <p className="tn-blog-anim-up tn-blog-delay-2">
              Notes on real estate marketing, buyer considerations, and property
              trends in Islamabad and beyond.
            </p>
          </div>

          <div className="tn-blog-hero-glass tn-blog-anim-up tn-blog-delay-2">
            <span className="tn-blog-glass-tag">Editorial Brief</span>
            <strong>{ARTICLES.length} Curated Dispatches</strong>
            <p>
              Sector intelligence, launch playbooks, and commercial suite
              benchmarks.
            </p>
            <div className="tn-blog-glass-meta">
              <span>Saved: {savedIds.length}</span>
              <span aria-hidden="true">·</span>
              <span>Updated Dec 2026</span>
            </div>
          </div>
        </div>
      </header>

      <section className="tn-section">
        <div className="tn-container">
          <div className="tn-blog-toolbar">
            <div
              className="tn-blog-filters"
              role="group"
              aria-label="Filter journal categories"
            >
              {CATEGORIES.map((category) => (
                <button
                  key={category}
                  type="button"
                  className={`tn-blog-filter-btn ${
                    selectedCategory === category ? "is-active" : ""
                  }`}
                  onClick={() => {
                    setSelectedCategory(category);
                    setActiveArticle(null);
                  }}
                >
                  {category}
                </button>
              ))}
            </div>

            <div className="tn-blog-toolbar-right">
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => {
                  setSearchQuery(event.target.value);
                  setActiveArticle(null);
                }}
                placeholder="Search insights or sectors..."
                aria-label="Search journal articles"
                className="tn-blog-search-input"
              />
              <span className="tn-blog-count-pill">
                {visibleArticles.length}{" "}
                {visibleArticles.length === 1 ? "Insight" : "Insights"}
              </span>
            </div>
          </div>

          {activeArticle && (
            <article
              id="tn-journal-reader"
              className="tn-article-reader tn-blog-anim-up"
            >
              <div className="tn-article-reader-progress" aria-hidden="true" />
              <div className="tn-article-reader-grid">
                <div className="tn-article-reader-media">
                  <img src={activeArticle.image} alt={activeArticle.title} />
                </div>

                <div className="tn-article-reader-content">
                  <div className="tn-article-reader-top">
                    <span className="tn-service-tag">
                      {activeArticle.category} · {activeArticle.date} ·{" "}
                      {activeArticle.readTime}
                    </span>
                    <button
                      type="button"
                      className="tn-article-close-btn"
                      onClick={() => setActiveArticle(null)}
                    >
                      Close ✕
                    </button>
                  </div>
                  <h2>{activeArticle.title}</h2>
                  <p>{activeArticle.body}</p>

                  <ul className="tn-article-takeaways">
                    {activeArticle.takeaways.map((point) => (
                      <li key={point}>
                        <span aria-hidden="true">✦</span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="tn-about-actions tn-article-reader-actions">
                    <Link to="/properties">
                      <Button variant="primary" size="sm">
                        Explore Properties
                      </Button>
                    </Link>
                    <Link to="/contact">
                      <Button variant="outline" size="sm">
                        Speak With Us
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            </article>
          )}

          {visibleArticles.length > 0 ? (
            <div className="tn-blog-grid">
              {visibleArticles.map((article) => {
                const isSaved = savedIds.includes(article.id);
                const isReading = activeArticle?.id === article.id;

                return (
                  <article
                    key={article.id}
                    className={`tn-blog-card ${isReading ? "is-reading" : ""}`}
                  >
                    <div className="tn-blog-card-media">
                      <img
                        src={article.image}
                        alt={article.title}
                        loading="lazy"
                      />
                      <span className="tn-blog-card-badge">
                        {article.category}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleSave(article.id)}
                        className={`tn-blog-bookmark-btn ${
                          isSaved ? "is-saved" : ""
                        }`}
                        aria-pressed={isSaved}
                        aria-label={
                          isSaved ? "Remove bookmark" : "Bookmark article"
                        }
                        title={isSaved ? "Saved" : "Save insight"}
                      >
                        {isSaved ? "★" : "☆"}
                      </button>
                    </div>

                    <div className="tn-blog-card-body">
                      <div className="tn-blog-meta">
                        <span>{article.date}</span>
                        <span>{article.readTime}</span>
                      </div>

                      <h2>{article.title}</h2>
                      <p>{article.excerpt}</p>

                      <div className="tn-blog-footer">
                        <Button
                          variant={isReading ? "primary" : "outline"}
                          size="sm"
                          onClick={() => openArticle(article)}
                        >
                          {isReading ? "Reading Now" : "Read Insight"}
                        </Button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="tn-blog-empty">
              <h3>No matching journal insights</h3>
              <p>Try another keyword or switch back to All categories.</p>
              <button
                type="button"
                className="tn-blog-reset-btn"
                onClick={() => {
                  setSelectedCategory("All");
                  setSearchQuery("");
                }}
              >
                Reset Filters
              </button>
            </div>
          )}
        </div>
      </section>

      <section className="tn-section tn-section--alt">
        <div className="tn-container">
          <div className="tn-cta-banner">
            <div>
              <span className="tn-section-kicker">Advisory Desk</span>
              <h2>Planning a Launch or Private Viewing in Islamabad?</h2>
              <p>
                Visit IK Tower, E-11/3 or connect directly with Shahid &amp; our
                marketing specialists.
              </p>
            </div>
            <div className="tn-cta-banner-actions">
              <Link to="/properties">
                <Button variant="outline" size="lg">
                  Browse Listings
                </Button>
              </Link>
              <Link to="/contact?tour=private">
                <Button variant="primary" size="lg">
                  Book Private Tour
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
