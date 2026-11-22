import type { CreatedBy, Timestamp } from './shared_interface';

// A package line: how a batch goes back, e.g. "Superking Set × 2" = 2 identical packages, 2 labels. Stored in
// 'packages' (James, 2026-11-18: its own collection, so packages can be searched across orders later).
// We don't record which items are in each package, and packages aren't numbered (the total is only known at the end).
export interface PackageLine {
  id: string;
  workOrderId: string;
  batchId: string;
  clientId: string; // Copied from the batch, so lists can show and filter without loading it
  clientJobId: string;
  description: string; // Typed, or picked from ones used before
  quantity: number; // How many identical packages (and labels)
  stain: boolean; // A stain that can't be removed: packed on its own, printed with the stain label design
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Who changed it last (from 2026-11-22)
}
