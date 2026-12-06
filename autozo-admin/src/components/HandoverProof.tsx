import React from 'react';
import type { HandoverProof, TripStart } from '../types';
import { formatDate } from './ui';

const mapLink = (lat: number, lng: number) => `https://www.google.com/maps?q=${lat},${lng}`;

/**
 * Photos and videos the rider / provider took while handing the item to the
 * customer, plus where their trip started (the place they return to).
 */
export default function HandoverProofView({ proof, tripStart, who }: { proof?: HandoverProof[]; tripStart?: TripStart; who: 'rider' | 'provider' }) {
  const items = proof ?? [];
  return (
    <div style={{ margin: '14px 0' }}>
      {tripStart?.lat != null && tripStart?.lng != null ? (
        <div className="cell-muted" style={{ fontSize: 13, marginBottom: 8 }}>
          Trip started at{' '}
          <a href={mapLink(tripStart.lat, tripStart.lng)} target="_blank" rel="noreferrer">
            {tripStart.lat.toFixed(5)}, {tripStart.lng.toFixed(5)}
          </a>
          {tripStart.at ? ` · ${formatDate(tripStart.at)}` : ''} (the {who} returns here)
        </div>
      ) : null}
      <div className="stat-label" style={{ marginBottom: 6 }}>Handover proof ({items.length})</div>
      {items.length === 0 ? (
        <div className="cell-muted" style={{ fontSize: 13 }}>No photo or video uploaded by the {who} yet.</div>
      ) : (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {items.map((p, i) => (
            <div key={`${p.url}-${i}`} style={{ width: 160 }}>
              {p.kind === 'video' ? (
                <video src={p.url} controls preload="metadata" style={{ width: 160, height: 120, borderRadius: 8, background: '#000', objectFit: 'cover' }} />
              ) : (
                <a href={p.url} target="_blank" rel="noreferrer">
                  <img src={p.url} alt="Handover photo" loading="lazy" style={{ width: 160, height: 120, borderRadius: 8, objectFit: 'cover', display: 'block' }} />
                </a>
              )}
              <div className="cell-muted" style={{ fontSize: 11.5, marginTop: 3 }}>
                {p.kind === 'video' ? '🎥 Video' : '📷 Photo'} · {formatDate(p.at)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
