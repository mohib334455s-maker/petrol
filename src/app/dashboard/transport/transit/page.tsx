import { redirect } from 'next/navigation';

/** Transit is now Wagons filtered by in_transit — no separate entity. */
export default function TransitRedirect() {
  redirect('/dashboard/wagons?status=in_transit');
}
