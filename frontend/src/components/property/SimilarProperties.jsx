import PropertyGrid from "./PropertyGrid";
export default function SimilarProperties({ properties = [] }) { return <section><h2>Similar properties</h2><PropertyGrid properties={properties}/></section>; }
