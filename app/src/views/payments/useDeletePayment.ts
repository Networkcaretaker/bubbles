import type { Payment } from '../../types/payment_interface';
import { formatEuro } from '../../functions/catalog_functions';
import { paymentHooks } from '../../hooks/paymentHooks';
import { toast } from '../../stores/toastStore';
import { confirmDialog } from '../../stores/confirmStore';

// Delete a payment or refund recorded by mistake, after confirming. Returns true once it's deleted.
export function useDeletePayment() {
  const remove = paymentHooks.useRemove();

  const deletePayment = async (payment: Payment): Promise<boolean> => {
    const refund = payment.direction === 'out';
    const confirmed = await confirmDialog({
      title: `Delete this ${refund ? 'refund' : 'payment'} of ${formatEuro(Math.abs(payment.amount))}?`,
      message: `Only for one recorded by mistake. ${payment.allocations.map((entry) => entry.invoiceCode).join(', ')} ${refund ? 'get the credit back' : 'will show as unpaid again'}${payment.tripId ? ', and the driver’s payment goes back to “to record”' : ''}.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!confirmed) return false;
    try {
      await remove.mutateAsync(payment.id);
    } catch {
      return false;
    }
    toast.success(refund ? 'Refund deleted' : 'Payment deleted');
    return true;
  };

  return { deletePayment, deleting: remove.isPending };
}
