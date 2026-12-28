const defaultBlogs = [
    {
        title: "Evaluating Villas & Penthouses Across Prime Islamabad Sectors",
        slug: "evaluating-villas-penthouses-islamabad",
        description:
            "Key factors buyers and investors weigh when comparing sector access, build quality, privacy, and long-term appreciation.",
        content:
            "When evaluating villas or penthouses in Islamabad, buyers increasingly look beyond square footage to check street privacy, parking capacity, maintenance standards, and proximity to commercial hubs such as E-11 and central sectors.",
        author: "Trades Nexus Editorial Team",
        category: "Islamabad Market",
        tags: ["Islamabad", "Villas", "Penthouses"],
        coverImage:
            "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80",
        publishedAt: new Date("2026-12-01T12:00:00.000Z"),
        status: "published",
        readTime: "4 min read",
        takeaways: [
            "Street width, cul-de-sac privacy & sector security",
            "Parking capacity & dedicated staff quarters",
            "Proximity to E-11/3, Margalla corridors & retail"
        ]
    },
    {
        title: "How Structured Launch Campaigns Build Early Buyer Trust",
        slug: "structured-launch-campaigns-buyer-trust",
        description:
            "Why clear positioning, transparent property details, and responsive inquiry handling outperform generic listing blasts.",
        content:
            "A strong real estate launch aligns visual storytelling with verified specifications and direct follow-up. Prospects respond best when key details—location, layout, and viewing options—are clear from the first touchpoint.",
        author: "Trades Nexus Editorial Team",
        category: "Project Marketing",
        tags: ["Project Launch", "Marketing", "Buyer Trust"],
        coverImage:
            "https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=80",
        publishedAt: new Date("2026-11-01T12:00:00.000Z"),
        status: "published",
        readTime: "5 min read",
        takeaways: [
            "Verified specs & clear payment/launch narratives",
            "Editorial visuals tailored to investor segments",
            "Fast inquiry routing & private preview scheduling"
        ]
    },
    {
        title: "What Businesses Look For in Modern Commercial Suites",
        slug: "modern-commercial-suites-business-priorities",
        description:
            "Accessibility, client parking, power backup, and layout flexibility remain top priorities for offices and retail spaces.",
        content:
            "Commercial tenants and investors focus on practical day-to-day usability: easy client access, lift and parking convenience, natural light, and adaptable floor plans that support growing teams.",
        author: "Trades Nexus Editorial Team",
        category: "Commercial Spaces",
        tags: ["Commercial", "Offices", "Retail"],
        coverImage:
            "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80",
        publishedAt: new Date("2026-10-01T12:00:00.000Z"),
        status: "published",
        readTime: "4 min read",
        takeaways: [
            "Client drop-off, lift capacity & basement parking",
            "Uninterrupted power backup & acoustic glazing",
            "Flexible floor plates for scaling teams"
        ]
    }
];

const defaultServices = [
    {
        title: "Real Estate Marketing & Lead Generation",
        slug: "real-estate-marketing-lead-generation",
        description:
            "Targeted digital campaigns, buyer outreach, and high-intent inquiry funnels for residential and commercial properties.",
        displayOrder: 1,
        isActive: true,
        tag: "01 · Campaigns",
        deliverables: [
            "Audience & sector targeting",
            "Campaign creative & copy",
            "Qualified buyer & investor leads"
        ],
        ctaLabel: "Request Consultation",
        ctaTo: "/contact?tour=private&service=marketing"
    },
    {
        title: "Project Launches & Positioning",
        slug: "project-launches-positioning",
        description:
            "End-to-end launch strategy for new housing societies, towers, and developments across Islamabad and Rawalpindi.",
        displayOrder: 2,
        isActive: true,
        tag: "02 · Launches",
        deliverables: [
            "Launch roadmap & pricing narrative",
            "Visual showcase & pitch decks",
            "Private preview & booking flow"
        ],
        ctaLabel: "Plan a Launch",
        ctaTo: "/contact?tour=private&service=launches"
    },
    {
        title: "Property Branding & Private Viewings",
        slug: "property-branding-private-viewings",
        description:
            "Editorial presentation, curated listing positioning, and scheduled private tours for signature homes and suites.",
        displayOrder: 3,
        isActive: true,
        tag: "03 · Advisory",
        deliverables: [
            "Property positioning & highlights",
            "Private tour coordination",
            "Direct advisory with our team"
        ],
        ctaLabel: "Book Advisory",
        ctaTo: "/contact?tour=private&service=advisory"
    }
];

module.exports = { defaultBlogs, defaultServices };
