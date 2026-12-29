import { useParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { getProperty } from "../services/propertyService";
import InquiryForm from "../components/forms/InquiryForm";
import { PropertyDetailSkeleton } from "../components/common/Skeleton";
export default function PropertyDetails() { const { id } = useParams(); const [property, setProperty] = useState(null); const [error, setError] = useState(""); useEffect(() => { getProperty(id).then(r => setProperty(r.data?.data?.property || r.data?.property)).catch(e => setError(e.response?.data?.message || "Property not found.")); }, [id]); if (error) return <div className="page-shell">{error}</div>; if (!property) return <PropertyDetailSkeleton />; return <section className="page-shell"><span className="eyebrow">PROPERTY DETAILS</span><h1>{property.title}</h1><p>{property.location?.area}, {property.location?.city}</p>{property.images?.[0]?.url && <img className="detail-image" src={property.images[0].url} alt={property.title}/>}<h2>PKR {Number(property.price).toLocaleString()}</h2><p>{property.description}</p><InquiryForm propertyId={id}/></section>; }
