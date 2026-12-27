import { SHOP } from "@/lib/shopConfig";

export default function Contact() {
  return (
    <main className="wrap">
      <h1>Contact</h1>
      <div className="card">
        <h3>Yearly chair rental</h3>
        <p>Yearly rentals are arranged directly with the owner. Call or email and we'll agree terms.</p>
        <p>Phone: <a href={`tel:${SHOP.phone}`}>{SHOP.phone}</a><br />Email: <a href={`mailto:${SHOP.email}`}>{SHOP.email}</a></p>
      </div>
      <div className="card">
        <h3>Visit</h3>
        <p>{SHOP.name}<br />{SHOP.address}<br />Monday to Saturday, 10 AM to 6 PM. Closed Sundays.</p>
        <a href={`https://www.google.com/maps/search/${encodeURIComponent(SHOP.address)}`}>Open in Maps</a>
      </div>
    </main>
  );
}
