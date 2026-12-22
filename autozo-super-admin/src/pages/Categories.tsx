import { Badge, Card, PageHeader, Toggle } from '../components/ui';
import { useDb } from '../services/db';
import { toggleCategory } from '../services/admin.service';
import { STATUS_LABEL } from '../lib';
import { ORDER_FLOW } from '../types';

const WHO: Record<string, string> = {
  Received: 'Customer books from a quote',
  Accepted: 'Partner accepts the job',
  PaymentPending: 'Customer is asked to pay',
  Paid: 'Payment confirmed by gateway',
  Processing: 'Partner packs part or starts work',
  OutForDelivery: 'Rider picks up or mechanic on the way',
  Completed: 'Delivery OTP checked or work done',
  Closed: 'Settlement done, rating taken',
};

const EXTRA: Record<string, string> = {
  washing: 'Before and after photo or video at Completed',
  towing: 'Live tracking from Accepted, no payment step before dispatch',
  rto: 'Documents upload at Processing, RTO receipt at Completed',
  insurance: 'Policy PDF shared at Completed',
  warranty: 'Warranty certificate at Completed',
  battery: 'Old battery pickup noted at Completed',
  garage: 'Job card and final bill at Completed',
  spare_parts: 'Part no. and stock checked at Accepted, delivery OTP at Completed',
  tyres: 'Fitting slot booked at Processing',
};

export function CategoriesPage() {
  const db = useDb();
  return (
    <>
      <PageHeader title="Categories & status" sub="Which categories customers see, and the status steps every order follows" />
      <Card title="The steps every order goes through">
        <ol className="flow">
          {ORDER_FLOW.map((s) => (
            <li key={s}>
              <i aria-hidden="true" />
              <strong>{STATUS_LABEL[s]}</strong>
              <span className="small muted">{WHO[s]}</span>
            </li>
          ))}
        </ol>
        <p className="small muted">Every step sends a notification to the customer and the partner, and they can reply (two-way). Orders can be cancelled before payment.</p>
      </Card>
      <Card title="Categories">
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Category</th><th>Type</th><th>Extra step in the flow</th><th className="num">Partners</th><th className="num">Orders</th><th>Shown in app</th></tr></thead>
          <tbody>
            {db.categories.map((c) => (
              <tr key={c.id}>
                <td><strong>{c.name}</strong><div className="small muted">{c.description}</div></td>
                <td><Badge value={c.kind[0].toUpperCase() + c.kind.slice(1)} tone={c.kind === 'emergency' ? 'red' : c.kind === 'document' ? 'blue' : c.kind === 'service' ? 'green' : 'violet'} /></td>
                <td className="small">{EXTRA[c.id] ?? 'Nothing extra'}</td>
                <td className="num">{db.partners.filter((p) => p.categories.includes(c.id)).length}</td>
                <td className="num">{db.orders.filter((o) => o.categoryId === c.id).length}</td>
                <td><Toggle checked={c.enabled} onChange={() => toggleCategory(c.id)} label={c.enabled ? 'On' : 'Off'} /></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </Card>
    </>
  );
}
