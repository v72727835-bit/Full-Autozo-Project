import React from 'react';
import { CategoryId, OrderStatus, PaymentMethod } from '../types/models';
import { colors, marks } from '../theme';
import { STATUS_LABEL, statusLabelFor } from '../services/marketplace.service';
import { StatusMark } from './StatusMark';

export const statusTone = (s?: OrderStatus | 'Quote' | 'Reminder') => {
  switch (s) {
    case 'Completed':
    case 'Closed':
    case 'Paid':
      return {
        fg: colors.success,
        bg: colors.successSoft,
        mark: marks.success,
      };
    case 'PaymentPending':
    case 'Reminder':
      return {
        fg: colors.warning,
        bg: colors.warningSoft,
        mark: marks.warning,
      };
    case 'Cancelled':
      return { fg: colors.danger, bg: colors.dangerSoft, mark: marks.danger };
    case 'Quote':
      return { fg: colors.info, bg: colors.infoSoft, mark: marks.info };
    default:
      return { fg: colors.info, bg: colors.infoSoft, mark: marks.info };
  }
};

export function StatusBadge({
  status,
  categoryId,
  payment,
}: {
  status: OrderStatus;
  categoryId?: CategoryId;
  payment?: PaymentMethod;
}) {
  const t = statusTone(status);
  const label = categoryId
    ? statusLabelFor(status, categoryId, payment)
    : STATUS_LABEL[status];
  return <StatusMark label={label} color={colors.text} mark={t.mark} />;
}
