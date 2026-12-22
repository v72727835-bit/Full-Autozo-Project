import { Link } from 'react-router-dom';
import { CATEGORY_NAME } from '../mocks/data';
import { inr, rideMins, STEP_LABEL, timeAgo, timeLeft } from '../lib';
import type { DeliveryJob } from '../types';
import { Badge } from './ui';

/** Pickup → drop with distances, used on every job list. */
export function Route({ j }: { j: DeliveryJob }) {
  return (
    <div className="route">
      <div className="route-stop">
        <span className="route-dot pick" />
        <div>
          <strong>{j.pickup.name}</strong>
          <div className="small muted">{j.pickup.area} · {j.toPickupKm} km from you</div>
        </div>
      </div>
      <div className="route-line"><span className="small muted">{j.tripKm} km · about {rideMins(j.tripKm)} min</span></div>
      <div className="route-stop">
        <span className="route-dot drop" />
        <div>
          <strong>{j.drop.area}</strong>
          <div className="small muted">{j.drop.pincode}{j.status !== 'Offered' ? ` · ${j.drop.name}` : ''}</div>
        </div>
      </div>
    </div>
  );
}

export function JobCard({ j, offer }: { j: DeliveryJob; offer?: boolean }) {
  return (
    <Link to={`/jobs/${j.id}`} className={`item-card ${offer ? 'offer' : ''}`}>
      <div className="row between">
        <span className="row gap-sm"><strong>{j.id}</strong><span className="small muted">{CATEGORY_NAME[j.categoryId]}</span></span>
        {offer ? <span className="countdown">{timeLeft(j.offerExpiresAt)}</span> : <Badge value={j.status} label={STEP_LABEL[j.status]} />}
      </div>
      <span>{j.items.map((i) => `${i.name}${i.qty > 1 ? ` × ${i.qty}` : ''}`).join(', ')}</span>
      <Route j={j} />
      <div className="row between">
        <span className="row gap-sm wrap">
          {j.paymentMethod === 'cod' && <Badge value="cod" tone="amber" label={`Collect ${inr(j.codAmount)}`} />}
          {j.oldBatteryPickup && <Badge value="battery" tone="violet" label="Old battery back" />}
          {!offer && <span className="small muted">{timeAgo(j.deliveredAt ?? j.offeredAt)}</span>}
        </span>
        <span className="fee">{inr(j.fee)}</span>
      </div>
    </Link>
  );
}
