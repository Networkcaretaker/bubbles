import { Link } from 'react-router-dom';
import { Check, Gauge, Info, Layers, Settings2, UserRound } from 'lucide-react';
import type { MachineInfo } from '../../types/machine_interface';
import type { ProcessStep } from '../../types/process_step_interface';
import { Card as BaseCard, CardAction, CardActions, CardSection, DetailRow } from '../../components/ui/Card';
import { Avatar } from '../../components/ui/Badge';
import { equipmentTypeLabel, formatCapacity } from '../../functions/equipment_functions';
import { stepTypeLabel } from '../../functions/process_step_functions';
import type { MachineStatus } from '../../functions/process_step_functions';
import type { ReactNode } from 'react';
import { MachineBadge } from './MachineBadge';

export type DescribeBatch = (batchId: string) => { id: string; label: string } | undefined;

interface CardProps {
  machine: MachineInfo;
  status: MachineStatus;
  line: string; // What it is doing ("Washing · ends 14:20 (in 25 min)"), or its type and capacity
  describeBatch: DescribeBatch;
  onFinish: (stepId: string, label: string) => void;
  finishing: boolean;
  expanded: boolean;
  onToggle: () => void;
  queue?: ReactNode; // Washers, dryers and irons: their queue (QueuePanel), shown when the card is open
}

// The batches in a running step, each a link, with their net or tag
export function StepBatches({ step, describeBatch }: { step: ProcessStep; describeBatch: DescribeBatch }) {
  return (
    <span>
      {step.batches.map((entry, index) => {
        const batch = describeBatch(entry.batchId);
        return (
          <span key={entry.batchId}>
            {index > 0 && ', '}
            {batch ? (
              <Link to={`/batches/${batch.id}`} className="text-accent-300 hover:text-white">
                {batch.label}
              </Link>
            ) : (
              'a batch'
            )}
            {entry.tag ? ` (net ${entry.tag})` : ''}
          </span>
        );
      })}
    </span>
  );
}

export default function Card({ machine, status, line, describeBatch, onFinish, finishing, expanded, onToggle, queue }: CardProps) {
  const step = status.step;
  const overrunning = status.minutesLeft !== null && status.minutesLeft !== undefined && status.minutesLeft < 0;
  const capacity = formatCapacity(machine);

  return (
    <BaseCard
      title={machine.name}
      subtitle={<span className={overrunning ? 'text-danger-300' : ''}>{line}</span>}
      avatar={<Avatar name={machine.name} />}
      badge={<MachineBadge status={status} />}
      expanded={expanded}
      onToggle={onToggle}
    >
      <CardSection>
        {step ? (
          <>
            {step.machineProgram && <DetailRow icon={Settings2}>{step.machineProgram}</DetailRow>}
            <DetailRow icon={Layers}>
              <StepBatches step={step} describeBatch={describeBatch} />
            </DetailRow>
            <DetailRow icon={UserRound}>{step.operator.name}</DetailRow>
          </>
        ) : (
          <>
            <DetailRow icon={Settings2}>{equipmentTypeLabel(machine.type)}</DetailRow>
            {capacity && <DetailRow icon={Gauge}>{capacity}</DetailRow>}
          </>
        )}
      </CardSection>
      {queue && <CardSection title="Queue">{queue}</CardSection>}
      <CardActions>
        {step && (
          <CardAction
            icon={Check}
            label={`Finish ${stepTypeLabel(step.type).toLowerCase()}`}
            onClick={() => onFinish(step.id, `${machine.name}: ${stepTypeLabel(step.type).toLowerCase()}`)}
            disabled={finishing}
          />
        )}
        <CardAction icon={Info} label={`Open ${machine.name}`} primary to={`/machines/${machine.id}`} />
      </CardActions>
    </BaseCard>
  );
}
