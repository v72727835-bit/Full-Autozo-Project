import React, { useCallback, useEffect, useState } from 'react';
import { deleteServiceRequest, fetchServiceRequests, logServiceRequestContact, updateServiceRequest } from '../api/admin';
import { getErrorMessage } from '../api/client';
import { Badge, Button, CenterSpinner, ErrorBanner, Field, Modal, Pagination, Tabs, Tone, formatDate, money, timeAgo } from '../components/ui';
import { SERVICE_REQUEST_STATUS_LABELS, ServiceRequest, ServiceRequestStatus } from '../types';

const STATUS_TONE: Record<ServiceRequestStatus, Tone> = {
  new: 'brand',
  contacted: 'info',
  in_progress: 'warn',
  completed: 'success',
  cancelled: 'muted',
};

const STATUSES = Object.keys(SERVICE_REQUEST_STATUS_LABELS) as ServiceRequestStatus[];
const CONTACT_LABEL = { call: 'Phone call', whatsapp: 'WhatsApp', email: 'Email' } as const;

const categoryName = (r: ServiceRequest) => (r.category && typeof r.category === 'object' ? r.category.name : '');

/** Indian 10-digit numbers get +91 so WhatsApp and the dialler both work. */
const intl = (mobile: string) => (/^\d{10}$/.test(mobile) ? `91${mobile}` : mobile.replace(/\D/g, ''));

function contactLinks(r: ServiceRequest) {
  const greet = `Hello ${r.fullName}, this is the autozo team about your service request ${r.requestNumber} ("${r.serviceName}").`;
  const subject = `Your service request ${r.requestNumber} - ${r.serviceName}`;
  const body = `${greet}\n\nYour request:\n${r.details}\n\nCity: ${r.city}\n\nRegards,\nautozo team`;
  return {
    call: `tel:+${intl(r.mobile)}`,
    otherCall: r.otherPhone ? `tel:${r.otherPhone.replace(/[^\d+]/g, '')}` : '',
    whatsapp: `https://wa.me/${intl(r.mobile)}?text=${encodeURIComponent(greet)}`,
    email: `mailto:${r.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
  };
}

/** Every "Request a service" form from the website: contact the customer, quote, and close it when the work is done. */
export default function ServiceRequestsPage() {
  const [status, setStatus] = useState<ServiceRequestStatus | 'all'>('new');
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<ServiceRequest[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<ServiceRequest | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    fetchServiceRequests({ page, limit: 20, status: status === 'all' ? undefined : status, q: search || undefined })
      .then(({ items, meta }) => {
        setRows(items);
        setCounts(meta.counts ?? {});
        setTotalPages(meta.totalPages || 1);
      })
      .catch((e) => setError(getErrorMessage(e)))
      .finally(() => setLoading(false));
  }, [page, status, search]);
  useEffect(load, [load]);

  const onSaved = (r: ServiceRequest) => {
    setOpen(r);
    setRows((cur) => cur.map((x) => (x._id === r._id ? r : x)));
    // Counts per tab change when a request moves; refresh them quietly.
    fetchServiceRequests({ page: 1, limit: 1 })
      .then(({ meta }) => setCounts(meta.counts ?? {}))
      .catch(() => undefined);
  };

  const onDeleted = (id: string) => {
    setOpen(null);
    setRows((cur) => cur.filter((x) => x._id !== id));
    load();
  };

  const total = STATUSES.reduce((n, s) => n + (counts[s] ?? 0), 0);

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Service requests</h1>
          <div className="page-subtitle">
            Customers ask for any service from the website ("Request a service"). Call, WhatsApp or mail them, update the status, and mark it completed when the work is done. The customer sees the status with their request number.
          </div>
        </div>
      </div>

      <Tabs<ServiceRequestStatus | 'all'>
        value={status}
        onChange={(v) => {
          setStatus(v);
          setPage(1);
        }}
        options={[
          ...STATUSES.map((s) => ({ value: s, label: SERVICE_REQUEST_STATUS_LABELS[s], count: counts[s] ?? 0 })),
          { value: 'all' as const, label: 'All', count: total },
        ]}
      />

      <form
        className="row-flex"
        style={{ margin: '14px 0' }}
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setSearch(q.trim());
        }}
      >
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search number, name, mobile, email, service, city" style={{ minWidth: 320 }} />
        <Button type="submit" variant="secondary">
          Search
        </Button>
        {search ? (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setQ('');
              setSearch('');
            }}
          >
            Clear
          </Button>
        ) : null}
      </form>

      <ErrorBanner message={error} />
      {loading ? (
        <CenterSpinner />
      ) : rows.length === 0 ? (
        <div className="card">
          <div className="empty-state">{search ? 'No request matches your search.' : 'No requests here yet.'}</div>
        </div>
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Request</th>
                  <th>Customer</th>
                  <th>Service needed</th>
                  <th>City</th>
                  <th>Status</th>
                  <th>Received</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const links = contactLinks(r);
                  return (
                    <tr key={r._id}>
                      <td className="cell-name">
                        <button type="button" className="link-btn" onClick={() => setOpen(r)} style={{ fontWeight: 700, background: 'none', border: 0, padding: 0, color: 'var(--brand-ink, var(--brand))', cursor: 'pointer' }}>
                          {r.requestNumber}
                        </button>
                      </td>
                      <td>
                        <div className="cell-name">{r.fullName}</div>
                        <div className="cell-muted">
                          {r.mobile} · {r.email}
                        </div>
                      </td>
                      <td style={{ maxWidth: 300 }}>
                        <b>{r.serviceName}</b>
                        {categoryName(r) && categoryName(r) !== r.serviceName ? <div className="cell-muted">{categoryName(r)}</div> : null}
                        <div className="cell-muted" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {r.details}
                        </div>
                      </td>
                      <td className="cell-muted">{r.city}</td>
                      <td>
                        <Badge tone={STATUS_TONE[r.status]}>{SERVICE_REQUEST_STATUS_LABELS[r.status]}</Badge>
                      </td>
                      <td className="cell-muted">{timeAgo(r.createdAt)}</td>
                      <td>
                        <div className="row-flex" style={{ gap: 6, flexWrap: 'nowrap' }}>
                          <a className="btn btn-secondary btn-sm" href={links.call} onClick={() => logServiceRequestContact(r._id, 'call').then(onSaved).catch(() => undefined)}>
                            Call
                          </a>
                          <a className="btn btn-secondary btn-sm" href={links.whatsapp} target="_blank" rel="noreferrer" onClick={() => logServiceRequestContact(r._id, 'whatsapp').then(onSaved).catch(() => undefined)}>
                            WhatsApp
                          </a>
                          <Button size="sm" onClick={() => setOpen(r)}>
                            Open
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={totalPages} onChange={setPage} />
        </div>
      )}

      {open ? <RequestModal key={open._id} request={open} onClose={() => setOpen(null)} onSaved={onSaved} onDeleted={onDeleted} /> : null}
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  if (children === undefined || children === null || children === '') return null;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '130px 1fr', gap: 8, padding: '5px 0', fontSize: 14 }}>
      <div className="cell-muted">{label}</div>
      <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{children}</div>
    </div>
  );
}

function RequestModal({
  request: r,
  onClose,
  onSaved,
  onDeleted,
}: {
  request: ServiceRequest;
  onClose: () => void;
  onSaved: (r: ServiceRequest) => void;
  onDeleted: (id: string) => void;
}) {
  const [status, setStatus] = useState<ServiceRequestStatus>(r.status);
  const [note, setNote] = useState('');
  const [customerNote, setCustomerNote] = useState(r.customerNote ?? '');
  const [adminNote, setAdminNote] = useState(r.adminNote ?? '');
  const [quoted, setQuoted] = useState(r.quotedPrice != null ? String(r.quotedPrice) : '');
  const [assignedTo, setAssignedTo] = useState(r.assignedTo ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const links = contactLinks(r);

  // A contact click or a save moves the status on the server; keep the dropdown in step.
  useEffect(() => setStatus(r.status), [r.status]);

  const save = async (override?: ServiceRequestStatus) => {
    setBusy(true);
    setError('');
    setSaved('');
    try {
      const fresh = await updateServiceRequest(r._id, {
        status: override ?? status,
        note: note.trim() || undefined,
        customerNote: customerNote.trim(),
        adminNote: adminNote.trim(),
        quotedPrice: quoted.trim() === '' ? null : Number(quoted),
        assignedTo: assignedTo.trim(),
      });
      setSaved(override === 'completed' ? 'Marked completed.' : override === 'cancelled' ? 'Request cancelled.' : 'Saved.');
      setNote('');
      onSaved(fresh);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const contact = (via: 'call' | 'whatsapp' | 'email') => {
    logServiceRequestContact(r._id, via).then(onSaved).catch(() => undefined);
  };

  const remove = async () => {
    if (!window.confirm(`Delete request ${r.requestNumber}? This cannot be undone.`)) return;
    try {
      await deleteServiceRequest(r._id);
      onDeleted(r._id);
    } catch (e) {
      setError(getErrorMessage(e));
    }
  };

  return (
    <Modal title={`Request ${r.requestNumber}`} onClose={onClose} wide>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
        <Badge tone={STATUS_TONE[r.status]}>{SERVICE_REQUEST_STATUS_LABELS[r.status]}</Badge>
        <span className="cell-muted">Received {formatDate(r.createdAt)}</span>
        {r.contactLog.length ? <span className="cell-muted">· contacted {r.contactLog.length}×</span> : <span className="cell-muted">· not contacted yet</span>}
      </div>

      <ErrorBanner message={error} />

      <h4 style={{ margin: '4px 0 6px' }}>Contact the customer</h4>
      <div className="row-flex" style={{ gap: 8, marginBottom: 6 }}>
        <a className="btn btn-primary btn-sm" href={links.call} onClick={() => contact('call')}>
          Call {r.mobile}
        </a>
        <a className="btn btn-secondary btn-sm" href={links.whatsapp} target="_blank" rel="noreferrer" onClick={() => contact('whatsapp')}>
          WhatsApp
        </a>
        <a className="btn btn-secondary btn-sm" href={links.email} onClick={() => contact('email')}>
          Email {r.email}
        </a>
        {links.otherCall ? (
          <a className="btn btn-ghost btn-sm" href={links.otherCall} onClick={() => contact('call')}>
            Call {r.otherPhone}
          </a>
        ) : null}
      </div>
      <div className="cell-muted" style={{ fontSize: 12, marginBottom: 12 }}>
        Customer prefers: <b>{CONTACT_LABEL[r.contactBy]}</b>. Using a button marks a new request as "Contacted".
      </div>

      <div className="grid-2" style={{ gap: 18 }}>
        <div>
          <h4 style={{ margin: '4px 0 6px' }}>Customer</h4>
          <Row label="Name">{r.fullName}</Row>
          <Row label="Mobile">{r.mobile}</Row>
          <Row label="Other phone">{r.otherPhone}</Row>
          <Row label="Email">{r.email}</Row>
          <Row label="Address">{[r.address, r.city, r.pincode].filter(Boolean).join(', ')}</Row>
          <Row label="Account">{r.user && typeof r.user === 'object' ? `${r.user.name}${r.user.phone ? ` (${r.user.phone})` : ''}` : 'Guest'}</Row>
        </div>
        <div>
          <h4 style={{ margin: '4px 0 6px' }}>Service needed</h4>
          <Row label="Service">{r.serviceName}</Row>
          <Row label="Category">{categoryName(r) || 'Other'}</Row>
          <Row label="Details">{r.details}</Row>
          <Row label="Preferred">{[r.preferredDate ? new Date(r.preferredDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '', r.preferredTime].filter(Boolean).join(', ')}</Row>
          <Row label="Budget">{r.budget != null ? money(r.budget) : ''}</Row>
        </div>
      </div>

      <h4 style={{ margin: '16px 0 6px' }}>Fulfil the request</h4>
      <div className="grid-2" style={{ gap: 12 }}>
        <Field label="Status">
          <select value={status} onChange={(e) => setStatus(e.target.value as ServiceRequestStatus)}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {SERVICE_REQUEST_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Quoted price (₹)">
          <input type="number" min={0} value={quoted} onChange={(e) => setQuoted(e.target.value)} placeholder="e.g. 800" />
        </Field>
        <Field label="Assigned to (provider / staff)">
          <input value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)} placeholder="e.g. Sharma AC Services" />
        </Field>
        <Field label="Update note (added to the timeline)">
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Technician visited, part ordered" />
        </Field>
      </div>
      <Field label="Message the customer sees when tracking">
        <textarea rows={2} value={customerNote} onChange={(e) => setCustomerNote(e.target.value)} placeholder="e.g. Our technician will come tomorrow at 11 AM." />
      </Field>
      <Field label="Internal note (only admins see this)">
        <textarea rows={2} value={adminNote} onChange={(e) => setAdminNote(e.target.value)} />
      </Field>
      {saved ? <div className="badge badge-success" style={{ marginBottom: 8 }}>{saved}</div> : null}
      <div className="row-flex" style={{ gap: 8, justifyContent: 'space-between' }}>
        <div className="row-flex" style={{ gap: 8 }}>
          <Button onClick={() => save()} disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
          {r.status !== 'completed' ? (
            <Button variant="secondary" onClick={() => save('completed')} disabled={busy}>
              Mark completed
            </Button>
          ) : null}
          {r.status !== 'cancelled' && r.status !== 'completed' ? (
            <Button variant="ghost" onClick={() => save('cancelled')} disabled={busy}>
              Cancel request
            </Button>
          ) : null}
        </div>
        <Button variant="danger" size="sm" onClick={remove}>
          Delete
        </Button>
      </div>

      <h4 style={{ margin: '18px 0 6px' }}>Timeline</h4>
      <ol style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {[
          ...r.history.map((h) => ({ at: h.at, text: `${SERVICE_REQUEST_STATUS_LABELS[h.status]}${h.note ? ` - ${h.note}` : ''}`, by: h.by })),
          ...r.contactLog.map((c) => ({ at: c.at, text: `Contacted by ${CONTACT_LABEL[c.via]}`, by: c.by })),
        ]
          .sort((a, b) => +new Date(b.at) - +new Date(a.at))
          .map((e, i) => (
            <li key={i} style={{ padding: '6px 0', borderTop: i ? '1px solid var(--line, #eee)' : 'none', fontSize: 13 }}>
              <b>{e.text}</b>
              <div className="cell-muted">
                {formatDate(e.at)}
                {e.by ? ` · ${e.by}` : ''}
              </div>
            </li>
          ))}
      </ol>
    </Modal>
  );
}
