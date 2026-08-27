'use client';

import * as React from 'react';
import { DetailPageShell } from './detail-page-shell';

/**
 * Semantic entity-detail shell. It intentionally mirrors DetailPageShell so
 * existing detail pages can migrate without changing their data flow.
 */
export function EntityDetailShell(props: React.ComponentProps<typeof DetailPageShell>) {
  return <DetailPageShell {...props} />;
}
