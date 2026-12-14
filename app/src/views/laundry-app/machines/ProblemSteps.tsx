import { useState } from 'react';
import { CircleAlert, DoorOpen, Droplets, Hash, MoreHorizontal, PowerOff, ThermometerSnowflake, Volume2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { AppPage, TouchButton, TouchCard, TouchGrid } from '../../../components/apps/Touch';
import { Textarea } from '../../../components/ui/Form';
import { useNotes } from '../../../hooks/useNotes';
import type { MachineInfo } from '../../../types/machine_interface';

interface Problem {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  ask: string; // The details step's question
  required?: boolean; // The problem says nothing without details
}

const PROBLEMS: Problem[] = [
  { title: 'Won’t start or stops', subtitle: 'No power, or stops part way', icon: PowerOff, ask: 'What happens?' },
  { title: 'Error code', subtitle: 'A code or warning on the display', icon: Hash, ask: 'What does the display say?', required: true },
  { title: 'Leaking', subtitle: 'Water, steam or product', icon: Droplets, ask: 'Where is it leaking from?' },
  { title: 'Noise, smell or shaking', subtitle: 'Something isn’t right', icon: Volume2, ask: 'What did you notice?' },
  { title: 'Not heating', subtitle: 'Too cold, or too hot', icon: ThermometerSnowflake, ask: 'What happens?' },
  { title: 'Door, seal or part', subtitle: 'Broken, worn or loose', icon: DoorOpen, ask: 'Which part, and what’s wrong?' },
  { title: 'Other', subtitle: 'Something else: say what', icon: MoreHorizontal, ask: 'What’s the problem?', required: true },
];

// Report a problem with the machine itself (James, 2026-12-14; a batch's stains, damage and counts are IssueSteps):
// 1 what's wrong → 2 details, and Report. Saved as a note on the machine, e.g. "Problem reported: Leaking ·
// “From the door” · by Maria". It doesn't change the machine's status. Back on step 1 calls onCancel.
export function ProblemSteps({ machine, reportedBy, onDone, onCancel }: {
  machine: MachineInfo;
  reportedBy: string; // The staff member's name
  onDone: () => void;
  onCancel: () => void;
}) {
  const { add } = useNotes('machines', machine.id);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [details, setDetails] = useState('');
  const text = details.trim();

  const save = async () => {
    if (!problem) return;
    try {
      await add.mutateAsync([`Problem reported: ${problem.title}`, text && `“${text}”`, `by ${reportedBy}`].filter(Boolean).join(' · '));
    } catch {
      return; // The error message is shown automatically; stay here
    }
    onDone();
  };

  return (
    <AppPage
      title="Report a problem"
      icon={CircleAlert}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">{`${machine.name} · ${problem ? '2 of 2 · Details' : '1 of 2 · Problem'}`}</p>}
      back={problem ? () => setProblem(null) : onCancel}
    >
      {!problem ? (
        <>
          <p className="text-2xl font-bold text-white">What’s wrong with {machine.name}?</p>
          <TouchGrid>
            {PROBLEMS.map((option) => (
              <TouchCard key={option.title} title={option.title} subtitle={option.subtitle} icon={option.icon} onClick={() => setProblem(option)} />
            ))}
          </TouchGrid>
        </>
      ) : (
        <>
          <p className="text-2xl font-bold text-white">
            {problem.title}: {problem.ask}
          </p>
          <Textarea rows={4} value={details} onChange={(e) => setDetails(e.target.value)} aria-label={problem.ask} placeholder={problem.required ? '' : 'Optional'} className="text-base" />
          <p className="text-sm text-accent-300">{`Saved in ${machine.name}’s notes, with you (${reportedBy}) as who reported it.`}</p>
          <TouchButton icon={CircleAlert} wide disabled={add.isPending || (problem.required && !text)} onClick={save}>
            {add.isPending ? 'Saving…' : 'Report the problem'}
          </TouchButton>
        </>
      )}
    </AppPage>
  );
}
