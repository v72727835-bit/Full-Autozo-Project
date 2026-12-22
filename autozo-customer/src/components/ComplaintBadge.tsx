import React from 'react';
import { ComplaintStatus } from '../types/models';
import { colors, marks } from '../theme';
import { StatusMark } from './StatusMark';

export const COMPLAINT_LABEL: Record<ComplaintStatus, string> = {
  Open: 'Open',
  InReview: 'In review',
  Resolved: 'Resolved',
};

export function ComplaintBadge({ status }: { status: ComplaintStatus }) {
  const mark =
    status === 'Resolved'
      ? marks.success
      : status === 'InReview'
      ? marks.info
      : marks.warning;
  return (
    <StatusMark
      label={COMPLAINT_LABEL[status]}
      color={colors.text}
      mark={mark}
    />
  );
}
