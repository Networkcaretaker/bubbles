import type { ReactNode } from 'react';
import { Clock, Gauge, Info, Pin } from 'lucide-react';
import type { Equipment } from '../../types/equipment_interface';
import { Card as BaseCard, CardAction, CardActions, CardSection, DetailRow } from '../../components/ui/Card';
import { Avatar } from '../../components/ui/Badge';
import { equipmentTypeLabel, formatCapacity, formatProgramSettings, makeAndModel, pinnedFirst, programLabel, typeHasCapacity } from '../../functions/equipment_functions';

interface CardProps {
  equipment: Equipment;
  badge: ReactNode; // How many machines use it
  expanded: boolean;
  onToggle: () => void;
}

export default function Card({ equipment, badge, expanded, onToggle }: CardProps) {
  const capacity = formatCapacity(equipment);
  const model = makeAndModel(equipment);

  return (
    <BaseCard
      title={equipment.name}
      subtitle={[equipmentTypeLabel(equipment.type), model].filter(Boolean).join(' · ')}
      avatar={<Avatar name={equipment.name} />}
      badge={badge}
      expanded={expanded}
      onToggle={onToggle}
    >
      {typeHasCapacity(equipment.type) && (
        <CardSection title="Capacity">
          {capacity ? <DetailRow icon={Gauge}>{capacity}</DetailRow> : <p className="text-muted-300">Not set yet.</p>}
        </CardSection>
      )}
      <CardSection title="Programs">
        {equipment.programs.length === 0 && <p className="text-muted-300">No programs yet.</p>}
        {pinnedFirst(equipment.programs).map((program) => (
          <DetailRow key={program.name} icon={program.pinned ? Pin : Clock}>
            {programLabel(program)}
            {formatProgramSettings(program, equipment.type) ? ` · ${formatProgramSettings(program, equipment.type)}` : ''}
          </DetailRow>
        ))}
      </CardSection>
      <CardActions>
        <CardAction icon={Info} label={`Open ${equipment.name}`} primary to={`/equipment/${equipment.id}`} />
      </CardActions>
    </BaseCard>
  );
}
