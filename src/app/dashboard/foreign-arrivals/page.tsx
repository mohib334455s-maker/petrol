import { redirect } from 'next/navigation';

/** Merged into unified Shipments / CMR module. */
export default function ForeignArrivalsRedirect() {
  redirect('/dashboard/shipments');
}
