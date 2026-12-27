import Link from "next/link";
import { SHOP, PLANS } from "@/lib/shopConfig";

export default function Home() {
  return (
    <main className="wrap">
      <h1>Rent a chair at {SHOP.name}.</h1>
      <p>Bring your tools. We provide the chair, station and everything else. Book by the hour, the day, the week or the month, and see which chairs are free before you commit.</p>
      <Link className="btn" href="/book">Book a chair</Link>

      {/* PLACEHOLDER: replace with <img src="/shop.jpg" alt="Inside G-Cutz Saloon" style={{width:"100%"}} /> */}
      <div className="photo">Shop photo goes here</div>

      <h2>Chair rental prices</h2>
      <div className="prices">
        {["hourly", "half_day", "full_day", "weekly", "monthly"].map((k) => (
          <div className="price" key={k}><b>${PLANS[k].price}</b>{PLANS[k].label}</div>
        ))}
        <div className="price"><b>Yearly</b>Contact the owner</div>
      </div>
      <p>Hourly rentals are 1 to 3 hours. For 4 hours, the half day is the better price. A full day is the whole 10 AM to 6 PM shift.</p>

      <div className="card">
        <h3>Hours</h3>
        <p>Monday to Saturday, 10:00 AM to 6:00 PM. Closed Sundays.</p>
        <h3>What's included</h3>
        <p>Barbers bring their own equipment. We provide everything else: chair, station and mirror, plus the shop's shared facilities.</p>
        <h3>Find us</h3>
        <p>{SHOP.address}<br />{SHOP.phone} · {SHOP.email}</p>
      </div>
    </main>
  );
}
