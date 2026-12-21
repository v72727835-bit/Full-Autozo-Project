import { useParams } from 'react-router-dom';
import { inr } from '../../lib';
import { CATEGORY_NAME } from '../../mocks/data';
import { useDb } from '../../services/db';
import { storeBySlug } from '../../services/store.service';
import { Logo } from '../../components/Logo';
import { Card, KV, PageHeader } from '../../components/ui';

export function AboutPage() {
  const { slug } = useParams();
  const db = useDb();
  const s = storeBySlug(db, slug)!;
  return (
    <>
      <PageHeader title="Store info" />
      <Card>
        <div className="row gap">
          <Logo store={s} size="big" />
          <div>
            <h2>{s.name}</h2>
            <div className="muted">{s.tagline}</div>
          </div>
        </div>
        <KV items={[
          ['Address', `${s.address}, ${s.city} ${s.pincode}`],
          ['Customer care', <a className="link" href={`tel:${s.carePhone.replace(/\s/g, '')}`}>{s.carePhone}</a>],
          ['What we do', s.categories.map((c) => CATEGORY_NAME[c]).join(', ')],
          ...(s.specialist ? [['Specialist', s.specialist] as [string, string]] : []),
          ['Delivery area', `Up to ${s.serviceRadiusKm} km from the store`],
          ['Delivery charge', s.deliveryBase || s.deliveryPerKm ? `${inr(s.deliveryBase)} + ${inr(s.deliveryPerKm)} per km` : 'No delivery'],
          ['Payment', `${s.gatewayConnected ? `Online through ${s.gateway}` : 'Online not set up yet'}${s.codEnabled ? ', cash / pay later' : ''}`],
          ['GSTIN', s.gstin || 'Not added'],
          ['Tax', `GST ${s.taxPercent}% on the bill`],
        ]} />
      </Card>
    </>
  );
}
