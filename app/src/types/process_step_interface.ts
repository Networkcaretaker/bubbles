import type { CreatedBy, Timestamp } from './shared_interface';
import type { ProductAmount } from './product_interface';

export type ProcessStepType = 'wash' | 'dry' | 'hang-dry' | 'iron' | 'treatment';

// A batch in the step, with its net or tag number when it shares the machine with other batches
export interface StepBatch {
  batchId: string;
  workOrderId: string;
  tag: string;
  loads?: number | null; // Dry steps: how many of the batch's loads this step dried (batches dry in smaller loads)
}

// A product actually used in the step (in total, not per load), e.g. Oxi Blanco 30 ml
export type StepProduct = ProductAmount;

// Who did the step: a member of staff (users record id + name at the time)
export interface StepOperator {
  uid: string;
  name: string;
}

// One step a batch goes through: a wash, dry, hang dry, iron or stain treatment. Stored in 'process-steps'.
// One step can hold several batches (sharing a machine in netted bags), and a batch can have many steps, so each
// batch has one complete history. A step is started (machine running), then finished.
export interface ProcessStep {
  id: string;
  type: ProcessStepType;
  machineIds: string[]; // One or more machines (e.g. a roller iron and a hand iron); none for hang drying. Was
  // equipmentIds before 2026-12-12 (the machines kept the equipment's ids)
  machineProgram: string; // The machine's own program, by name ("Cotton 60"), or ''
  washProgramId?: string | null; // Our recipe, for wash steps
  products: StepProduct[];
  batches: StepBatch[];
  batchIds: string[]; // The batches in `batches`, kept up to date automatically so they can be searched
  productIds: string[]; // Likewise for `products`
  operator: StepOperator;
  startedAt: string; // ISO date-time
  expectedEndAt?: string | null; // From the program's minutes, when known
  endedAt?: string | null; // Set when it's finished; empty while running
  note: string;
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Who changed it last (from 2026-11-22)
}
