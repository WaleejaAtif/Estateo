import { useState, useEffect } from "react";
import ImageWithSkeleton from "../common/ImageWithSkeleton";

export default function PropertyGallery({ images = [], title = "Property" }) {
  const normalizedImages = (Array.isArray(images) ? images : [])
    .map((item) => (typeof item === "string" ? item : item?.url))
    .filter(Boolean);

  const galleryList =
    normalizedImages.length > 0
      ? normalizedImages
      : ["/images/placeholders/property-placeholder.jpg"];

  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [images]);

  const handlePrev = () => {
    setActiveIndex((prev) => (prev === 0 ? galleryList.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev === galleryList.length - 1 ? 0 : prev + 1));
  };

  return (
    <div className="tn-gallery">
      <div className="tn-gallery-stage">
        <ImageWithSkeleton
          key={galleryList[activeIndex]}
          src={galleryList[activeIndex]}
          alt={`${title} - View ${activeIndex + 1}`}
          className="tn-gallery-main-img"
          wrapperClassName="tn-img-skeleton--fill"
        />

        {galleryList.length > 1 && (
          <>
            <button
              type="button"
              className="tn-gallery-nav tn-gallery-nav--prev"
              aria-label="Previous image"
              onClick={handlePrev}
            >
              ‹
            </button>
            <button
              type="button"
              className="tn-gallery-nav tn-gallery-nav--next"
              aria-label="Next image"
              onClick={handleNext}
            >
              ›
            </button>
            <span className="tn-gallery-counter">
              {activeIndex + 1} / {galleryList.length}
            </span>
          </>
        )}
      </div>

      {galleryList.length > 1 && (
        <div className="tn-gallery-thumbs" role="tablist" aria-label="Property thumbnails">
          {galleryList.map((src, idx) => (
            <button
              key={`${src}-${idx}`}
              type="button"
              role="tab"
              aria-selected={idx === activeIndex}
              className={`tn-gallery-thumb ${idx === activeIndex ? "active" : ""}`}
              onClick={() => setActiveIndex(idx)}
            >
              <ImageWithSkeleton
                src={src}
                alt={`${title} thumbnail ${idx + 1}`}
                loading="lazy"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}