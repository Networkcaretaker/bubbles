import { Link } from 'react-router-dom';
import { CalendarClock, UserRound, UserRoundPen } from 'lucide-react';
import type { CreatedBy, Timestamp } from '../../types/shared_interface';
import { formatDate } from '../../functions/shared_functions';
import { DetailRow, Section } from './Card';

interface RecordSectionProps {
  timestamp?: Timestamp;
  createdBy?: CreatedBy;
  updatedBy?: CreatedBy; // Missing on records last changed before it was recorded (2026-11-22)
}

function Person({ person }: { person?: CreatedBy }) {
  return person ? (
    <Link to={`/users/${person.uid}`} className="font-bold hover:text-accent-300">
      {person.name}
    </Link>
  ) : (
    <span className="text-muted-300">Unknown</span>
  );
}

// "Record" panel at the bottom of a page: who created it and when, who changed it last and when
export function RecordSection({ timestamp, createdBy, updatedBy }: RecordSectionProps) {
  return (
    <Section title="Record">
      <DetailRow icon={UserRound}>
        Created by <Person person={createdBy} />
      </DetailRow>
      <DetailRow icon={CalendarClock}>Added {formatDate(timestamp?.createdAt)}</DetailRow>
      {updatedBy && (
        <DetailRow icon={UserRoundPen}>
          Last changed by <Person person={updatedBy} />
        </DetailRow>
      )}
      <DetailRow icon={CalendarClock}>Last updated {formatDate(timestamp?.updatedAt)}</DetailRow>
    </Section>
  );
}
