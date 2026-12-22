import { inr } from '../../lib';
import { categoryName, useMaster } from '../../services/master';
import { useShop } from '../../services/shop';
import { Logo } from '../../components/Logo';
import { Card, KV, PageHeader } from '../../components/ui';

export function AboutPage() {
  const { store: s } = useShop();
  useMaster();
  return (
    <>
      <PageHeader title="Store info" />
      <Card>
        <div className="row gap" style={{ marginBottom: 18 }}>
          <Logo store={s} size="big" />
          <div>
            <h2>{s.name}</h2>
            <div className="muted">{s.tagline}</div>
          </div>
        </div>
        <KV items={[
          ['Address', <a className="link" href={`https://www.google.com/maps/search/?api=1&query=${s.lat},${s.lng}`} target="_blank" rel="noreferrer">{s.address}, {s.city} {s.pincode}</a>],
          ['Customer care', <a className="link" href={`tel:${s.carePhone.replace(/\s/g, '')}`}>{s.carePhone}</a>],
          ...(s.careEmail ? [['Email', <a className="link" href={`mailto:${s.careEmail}`}>{s.careEmail}</a>] as [string, JSX.Element]] : []),
          ['What we do', s.categories.map(categoryName).join(', ')],
          ...(s.specialist ? [['Specialist', s.specialist] as [string, string]] : []),
          ['Service area', `Up to ${s.serviceRadiusKm} km from the store`],
          ['Delivery charge', s.deliveryBase || s.deliveryPerKm ? `${inr(s.deliveryBase)} + ${inr(s.deliveryPerKm)} per km` : 'Free'],
          ['Payment', [s.gatewayConnected && `Online through ${s.gateway}`, s.codEnabled && 'cash or UPI to the store'].filter(Boolean).join(', ') || 'Not open yet'],
          ...(s.gstin ? [['GSTIN', s.gstin] as [string, string]] : []),
          ['Tax', `GST ${s.taxPercent}% on the bill`],
        ]} />
      </Card>
      {s.branches.length > 0 && (
        <Card title="Branches">
          {s.branches.map((b) => (
            <div key={b.id} className="mini-card row between">
              <div><strong>{b.name}</strong><div className="small muted">{b.kind}, {b.address}, {b.city} {b.pincode}</div></div>
              <a className="btn ghost small" href={`tel:${b.phone}`}>Call</a>
            </div>
          ))}
        </Card>
      )}
    </>
  );
}
