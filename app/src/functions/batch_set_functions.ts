import type { BatchSet, BatchSetBatch } from '../types/batch_set_interface';
import { setPieceCount } from './item_set_functions';

// What the New batch set form starts with
export const NEW_BATCH_SET: Pick<BatchSet, 'name' | 'status'> = { name: '', status: 'active' };

// How many pieces a batch, or the whole set, holds
export const batchPieceCount = (batch: Pick<BatchSetBatch, 'lines'>) => setPieceCount(batch);
export const batchSetPieceCount = (set: Pick<BatchSet, 'batches'>) => set.batches.reduce((total, batch) => total + batchPieceCount(batch), 0);

// "Master Cabin, VIP Cabin, Twin Port Cabin…"
export const batchSetNames = (set: Pick<BatchSet, 'batches'>) => set.batches.map((batch) => batch.name).join(', ');

// "1 batch", "5 batches" (plural() would say "batchs")
export const batchesText = (count: number) => `${count} ${count === 1 ? 'batch' : 'batches'}`;
