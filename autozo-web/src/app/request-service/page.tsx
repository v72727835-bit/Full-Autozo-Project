'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import React, { Suspense, useEffect, useState } from 'react';
import {
  fetchServiceCategories,
  myServiceRequests,
  sendServiceRequest,
  ServiceCategory,
  ServiceRequestStatus,
  ServiceRequestStatusView,
  trackServiceRequest,
} from '../../api/services';
import { BackButton } from '../../components/BackButton';
import { Icon } from '../../components/Icon';
import { Alert, Badge, Button, Field, Input, PageLoader, Select, Textarea } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { getErrorMessage } from '../../lib/client';
import s from './request.module.css';

const STEPS: { key: ServiceRequestStatus; label: string }[] = [
  { key: 'new', label: 'Received' },
  { key: 'contacted', label: 'Contacted' },
  { key: 'in_progress', label: 'Work in progress' },
  { key: 'completed', label: 'Completed' },
];

const cleanMobile = (v: string) => v.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
const today = () => new Date().toISOString().slice(0, 10);
const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export default function RequestServicePage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <RequestServiceInner />
    </Suspense>
  );
}

function RequestServiceInner() {
  const params = useSearchParams();
  const { user } = useAuth();
  const [tab, setTab] = useState<'new' | 'track'>(params.get('track') ? 'track' : 'new');
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  // Filled when the customer taps "Track this request" right after sending.
  const [justSent, setJustSent] = useState<{ number: string; mobile: string } | null>(null);

  useEffect(() => {
    fetchServiceCategories().then(setCategories).catch(() => undefined);
  }, []);

  return (
    <div className={`page rise ${s.wrap}`}>
      <BackButton />
      <div className={s.hero}>
        <span className={s.kicker}>
          <Icon name="sliders" size={14} /> Any service, at your door
        </span>
        <h1 className="h1" style={{ margin: '6px 0 6px' }}>Request a service</h1>
        <p className="body-sm">
          Tell us what you need: repair, cleaning, installation, events, anything. Our team will call, WhatsApp or mail you, fix a price and get it done. You can follow your request here.
        </p>
        <div className={s.steps}>
          <span><b>1</b> Send your request</span>
          <span><b>2</b> We contact you</span>
          <span><b>3</b> Work gets done</span>
        </div>
      </div>

      <div className={s.tabs} role="tablist">
        <button role="tab" aria-selected={tab === 'new'} className={s.tab} data-on={tab === 'new'} onClick={() => setTab('new')}>
          New request
        </button>
        <button role="tab" aria-selected={tab === 'track'} className={s.tab} data-on={tab === 'track'} onClick={() => setTab('track')}>
          Track my request
        </button>
      </div>

      {tab === 'new' ? (
        <RequestForm categories={categories} preset={params.get('service') ?? ''} user={user} onTrack={(number, mobile) => {
            setJustSent({ number, mobile });
            setTab('track');
          }} />
      ) : (
        <TrackPanel
          key={justSent?.number ?? 'track'}
          initialNumber={justSent?.number ?? params.get('track') ?? ''}
          loggedIn={!!user}
          defaultMobile={justSent?.mobile ?? user?.phone ?? ''}
          autoTrack={!!justSent}
        />
      )}
    </div>
  );
}

function RequestForm({
  categories,
  preset,
  user,
  onTrack,
}: {
  categories: ServiceCategory[];
  preset: string;
  user: { name: string; phone: string; email?: string } | null;
  onTrack: (number: string, mobile: string) => void;
}) {
  const [category, setCategory] = useState('');
  const [serviceName, setServiceName] = useState(preset);
  const [details, setDetails] = useState('');
  const [fullName, setFullName] = useState(user?.name ?? '');
  const [mobile, setMobile] = useState(user?.phone ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [otherPhone, setOtherPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredTime, setPreferredTime] = useState('');
  const [budget, setBudget] = useState('');
  const [contactBy, setContactBy] = useState<'call' | 'whatsapp' | 'email'>('call');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ requestNumber: string; message: string } | null>(null);

  // Logged-in details arrive after the first render.
  useEffect(() => {
    if (!user) return;
    setFullName((v) => v || user.name);
    setMobile((v) => v || user.phone);
    setEmail((v) => v || user.email || '');
  }, [user]);

  const pickCategory = (id: string) => {
    setCategory(id);
    const c = categories.find((x) => x._id === id);
    // Fill the "service needed" box with the category name unless the customer already typed something.
    if (c && (!serviceName.trim() || categories.some((x) => x.name === serviceName))) setServiceName(c.name);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      setDone(
        await sendServiceRequest({
          fullName: fullName.trim(),
          mobile: cleanMobile(mobile),
          email: email.trim(),
          otherPhone: otherPhone.trim() || undefined,
          category: category && category !== 'other' ? category : undefined,
          serviceName: serviceName.trim(),
          details: details.trim(),
          address: address.trim() || undefined,
          city: city.trim(),
          pincode: pincode.trim() || undefined,
          preferredDate: preferredDate || undefined,
          preferredTime: preferredTime || undefined,
          budget: budget ? Number(budget) : undefined,
          contactBy,
        }),
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (done)
    return (
      <div className={`card card-pad ${s.done}`}>
        <span className={s.doneIcon}>
          <Icon name="check-circle" size={34} />
        </span>
        <h2 className="h2">Request sent!</h2>
        <p className="body-sm">Your request number is</p>
        <div className={s.number}>{done.requestNumber}</div>
        <p className="body-sm" style={{ maxWidth: 440, margin: '0 auto 16px' }}>
          Our team will contact you soon by {contactBy === 'whatsapp' ? 'WhatsApp' : contactBy === 'email' ? 'email' : 'phone'}. Keep this number to track your request.
        </p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Button onClick={() => onTrack(done.requestNumber, cleanMobile(mobile))} icon="search">Track this request</Button>
          <Link href="/" className="btn btn-md btn-ghost">Back to shopping</Link>
        </div>
      </div>
    );

  return (
    <form className="card card-pad" onSubmit={submit}>
      {error ? <Alert tone="bad">{error}</Alert> : null}

      <h2 className={s.section}>What service do you need?</h2>
      <div className="two-col">
        <Field label="Service type">
          <Select value={category} onChange={(e) => pickCategory(e.target.value)}>
            <option value="">Choose (optional)</option>
            {categories.map((c) => (
              <option key={c._id} value={c._id}>{c.name}</option>
            ))}
            <option value="other">Other / not listed</option>
          </Select>
        </Field>
        <Field label="Service needed" required>
          <Input value={serviceName} onChange={(e) => setServiceName(e.target.value)} placeholder="e.g. AC repair, house painting" required minLength={2} maxLength={120} />
        </Field>
      </div>
      <Field label="Describe your work" required>
        <Textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={4} placeholder="e.g. 1.5 ton split AC is not cooling, needs a check and gas refill." required minLength={5} maxLength={3000} />
      </Field>
      <div className="two-col">
        <Field label="Preferred date">
          <Input type="date" min={today()} value={preferredDate} onChange={(e) => setPreferredDate(e.target.value)} />
        </Field>
        <Field label="Preferred time">
          <Select value={preferredTime} onChange={(e) => setPreferredTime(e.target.value)}>
            <option value="">Any time</option>
            <option>Morning (8 AM - 12 PM)</option>
            <option>Afternoon (12 PM - 4 PM)</option>
            <option>Evening (4 PM - 8 PM)</option>
          </Select>
        </Field>
      </div>
      <Field label="Your budget (₹)" hint="optional">
        <Input type="number" min={0} inputMode="numeric" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="e.g. 1000" />
      </Field>

      <h2 className={s.section}>Your details</h2>
      <div className="two-col">
        <Field label="Full name" required>
          <Input value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" required minLength={2} />
        </Field>
        <Field label="Mobile number" required>
          <Input value={mobile} onChange={(e) => setMobile(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="9876543210" required />
        </Field>
      </div>
      <div className="two-col">
        <Field label="Email" required>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" required />
        </Field>
        <Field label="Other phone number" hint="optional">
          <Input value={otherPhone} onChange={(e) => setOtherPhone(e.target.value)} inputMode="tel" />
        </Field>
      </div>
      <Field label="Address">
        <Input value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="street-address" placeholder="House no., street, landmark" />
      </Field>
      <div className="two-col">
        <Field label="City" required>
          <Input value={city} onChange={(e) => setCity(e.target.value)} autoComplete="address-level2" required minLength={2} />
        </Field>
        <Field label="Pincode">
          <Input value={pincode} onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="postal-code" placeholder="231216" />
        </Field>
      </div>

      <Field label="How should we contact you?">
        <div className={s.radios}>
          {(
            [
              ['call', 'Phone call', 'phone'],
              ['whatsapp', 'WhatsApp', 'whatsapp'],
              ['email', 'Email', 'chat'],
            ] as const
          ).map(([v, label, icon]) => (
            <button type="button" key={v} className={s.radio} data-on={contactBy === v} onClick={() => setContactBy(v)} aria-pressed={contactBy === v}>
              <Icon name={icon} size={16} /> {label}
            </button>
          ))}
        </div>
      </Field>

      <Button type="submit" size="lg" full loading={busy}>
        Send request
      </Button>
      <p className="body-sm" style={{ marginTop: 10, textAlign: 'center' }}>
        Sending is free. You pay only after you agree on the price with our team.
      </p>
    </form>
  );
}

function TrackPanel({
  initialNumber,
  loggedIn,
  defaultMobile,
  autoTrack,
}: {
  initialNumber: string;
  loggedIn: boolean;
  defaultMobile: string;
  autoTrack?: boolean;
}) {
  const [number, setNumber] = useState(initialNumber);
  const [mobile, setMobile] = useState(defaultMobile);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ServiceRequestStatusView | null>(null);
  const [mine, setMine] = useState<ServiceRequestStatusView[] | null>(null);

  useEffect(() => {
    if (!loggedIn) return;
    myServiceRequests().then(setMine).catch(() => setMine([]));
  }, [loggedIn]);

  const track = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError('');
    setResult(null);
    setBusy(true);
    try {
      setResult(await trackServiceRequest(number.trim(), cleanMobile(mobile)));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (autoTrack && initialNumber && defaultMobile) void track();
    // Only on open: the customer just sent this request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <form className="card card-pad" onSubmit={track}>
        {error ? <Alert tone="bad">{error}</Alert> : null}
        <div className="two-col">
          <Field label="Request number" required>
            <Input value={number} onChange={(e) => setNumber(e.target.value.toUpperCase())} placeholder="SR261213-ABC123" required />
          </Field>
          <Field label="Mobile number used" required>
            <Input value={mobile} onChange={(e) => setMobile(e.target.value)} inputMode="tel" placeholder="9876543210" required />
          </Field>
        </div>
        <Button type="submit" full loading={busy} icon="search">
          Track
        </Button>
      </form>

      {result ? <StatusCard r={result} /> : null}

      {mine && mine.length > 0 ? (
        <>
          <h2 className={s.section} style={{ marginTop: 22 }}>My service requests</h2>
          {mine.map((r) => (
            <StatusCard key={r._id} r={r} />
          ))}
        </>
      ) : null}
    </>
  );
}

function StatusCard({ r }: { r: ServiceRequestStatusView }) {
  const cancelled = r.status === 'cancelled';
  const reached = STEPS.findIndex((x) => x.key === r.status);
  return (
    <div className={`card card-pad ${s.status}`}>
      <div className={s.statusHead}>
        <div>
          <div className={s.statusNo}>{r.requestNumber}</div>
          <div style={{ fontWeight: 700 }}>{r.serviceName}</div>
          <div className="body-sm">{r.city} · sent {when(r.createdAt)}</div>
        </div>
        <Badge tone={cancelled ? 'bad' : r.status === 'completed' ? 'ok' : 'brand'}>{r.statusLabel}</Badge>
      </div>

      {!cancelled ? (
        <ol className={s.track}>
          {STEPS.map((step, i) => (
            <li key={step.key} data-on={i <= reached}>
              <span className={s.dot}>{i <= reached ? <Icon name="check" size={12} /> : null}</span>
              {step.label}
            </li>
          ))}
        </ol>
      ) : null}

      {r.customerNote ? (
        <Alert tone="brand" icon="info">
          {r.customerNote}
        </Alert>
      ) : null}
      {r.quotedPrice != null ? (
        <p className="body-sm" style={{ margin: '8px 0' }}>
          Price agreed: <b>₹{r.quotedPrice.toLocaleString('en-IN')}</b>
        </p>
      ) : null}

      <ul className={s.history}>
        {[...r.history].reverse().map((h, i) => (
          <li key={i}>
            <b>{STEPS.find((x) => x.key === h.status)?.label ?? (h.status === 'cancelled' ? 'Cancelled' : h.status)}</b>
            {h.note ? ` - ${h.note}` : ''}
            <span>{when(h.at)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
