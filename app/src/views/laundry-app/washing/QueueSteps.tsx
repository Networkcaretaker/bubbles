import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowRight, Ban, Check, ChevronDown, ChevronUp, FlaskConical, ListPlus, Pin, Timer, WashingMachine } from 'lucide-react';
import { AppPage, TouchButton, TouchCard, TouchCounter, TouchGrid } from '../../../components/apps/Touch';
import { equipmentHooks } from '../../../hooks/equipmentHooks';
import { productHooks, washProgramHooks } from '../../../hooks/washingHooks';
import { batchHooks } from '../../../hooks/batchHooks';
import { itemHooks } from '../../../hooks/catalogHooks';
import { clientJobHooks } from '../../../hooks/clientHooks';
import { formatProgramSettings, pinnedPrograms, programLabel } from '../../../functions/equipment_functions';
import { mainCategory, suggestRecipe } from '../../../functions/process_step_functions';
import { amountsForLoads, productUnitLabel } from '../../../functions/washing_functions';
import { QUEUE_STATUS, itemCount } from '../../../functions/batch_functions';
import { plural } from '../../../functions/shared_functions';
import type { Batch, BatchQueue } from '../../../types/batch_interface';
import type { ProductAmount } from '../../../types/product_interface';

export type QueueValues = Omit<BatchQueue, 'queuedAt' | 'queuedBy'>;

type Step = 'machine' | 'cycle' | 'loads' | 'recipe' | 'products' | 'check';
const WASH_STEPS: Step[] = ['machine', 'cycle', 'loads', 'recipe', 'products', 'check'];
const DRY_STEPS: Step[] = ['machine', 'cycle', 'loads', 'check']; // Dryers: no recipe or products
const IRON_STEPS: Step[] = ['machine', 'cycle', 'check']; // Irons: no loads either

const IRON_TYPES: string[] = ['roller-iron', 'hand-iron'];
const MACHINES_WORD = { wash: 'washers', dry: 'dryers', iron: 'irons' } as const;
const QUEUE_TITLE = { wash: 'Washing queue', dry: 'Drying queue', iron: 'Ironing queue' } as const;
const STEP_NAMES: Record<Step, string> = { machine: 'Machine', cycle: 'Cycle', loads: 'Loads', recipe: 'Recipe', products: 'Products', check: 'Check' };

const tick = <Check className="h-6 w-6 shrink-0 text-accent-300" />;

// Laundry app → Washing → a Counted batch → Add to washing queue (James, 2026-12-07), as steps: 1 machine (washers in
// service, with how many batches are queued) → 2 cycle (the machine's own programs) → 3 loads (the batch's, else 1)
// → 4 wash recipe (the one for the batch's items first, as the admin's wash form suggests) → 5 products (the recipe's
// per-load amounts × loads, changeable; 0 leaves one out) → 6 check. Save calls onSubmit; Back on the first step calls
// onCancel. The admin's Start wash uses what's saved here.
// kind="dry" (Drying → a Washed batch → Add to drying queue, James 2026-12-08): dryers, and only machine, cycle, loads
// and check. kind="iron" (Ironing → a Dried batch → Add to ironing queue, James 2026-12-08): roller and hand irons,
// and only iron, program and check (the batch keeps its loads).
export function QueueSteps({ batch, kind = 'wash', busy = false, onSubmit, onCancel }: {
  batch: Batch;
  kind?: 'wash' | 'dry' | 'iron';
  busy?: boolean;
  onSubmit: (values: QueueValues) => void;
  onCancel: () => void;
}) {
  const dry = kind !== 'wash'; // No recipe or products
  const STEPS = kind === 'iron' ? IRON_STEPS : kind === 'dry' ? DRY_STEPS : WASH_STEPS;
  const { data: equipment = [] } = equipmentHooks.useList();
  const { data: recipes = [] } = washProgramHooks.useList();
  const { data: products = [] } = productHooks.useList();
  const { data: items = [] } = itemHooks.useList();
  const { data: clientJob } = clientJobHooks.useOne(batch.clientJobId);
  const { data: queued = [] } = batchHooks.useWithStatus(QUEUE_STATUS[kind]);

  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const productById = useMemo(() => new Map(products.map((product) => [product.id, product])), [products]);
  const washers = equipment.filter((machine) => (kind === 'iron' ? IRON_TYPES.includes(machine.type) : machine.type === (kind === 'dry' ? 'dryer' : 'washer')) && machine.status !== 'out-of-service').sort((a, b) => a.name.localeCompare(b.name));
  const suggestedRecipe = suggestRecipe(mainCategory(batch.itemLines ?? [], itemById), recipes, clientJob);
  const shownRecipes = recipes
    .filter((recipe) => recipe.status !== 'inactive')
    .sort((a, b) => Number(b.id === suggestedRecipe?.id) - Number(a.id === suggestedRecipe?.id) || a.name.localeCompare(b.name));

  const [step, setStep] = useState<Step>('machine');
  const [equipmentId, setEquipmentId] = useState('');
  const [machineProgram, setMachineProgram] = useState<string | null>(null);
  const [loads, setLoads] = useState(batch.loads && batch.loads > 0 ? batch.loads : 1);
  const [recipeId, setRecipeId] = useState<string | null>(null); // null = not chosen yet; '' = no recipe
  const [edited, setEdited] = useState<ProductAmount[] | null>(null); // null = the recipe × loads
  const [allPrograms, setAllPrograms] = useState(false); // Pinned programs only, until "Show other programs"

  const machine = washers.find((entry) => entry.id === equipmentId);
  const recipe = recipes.find((entry) => entry.id === recipeId);
  const amounts = edited ?? amountsForLoads(recipe?.products ?? [], loads);
  const position = STEPS.indexOf(step);
  const back = () => (position === 0 ? onCancel() : setStep(STEPS[position - 1]));
  const next = () => setStep(STEPS[position + 1]);
  const queueOf = (id: string) => queued.filter((entry) => entry.queue?.equipmentId === id && entry.id !== batch.id);
  const productName = (id: string) => productById.get(id)?.name ?? 'Deleted product';

  const page = (heading: string, children: ReactNode) => (
    <AppPage
      title={QUEUE_TITLE[kind]}
      icon={ListPlus}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">{`${position + 1} of ${STEPS.length} · ${STEP_NAMES[step]}`}</p>}
      back={back}
    >
      <p className="text-2xl font-bold text-white">{heading}</p>
      {children}
    </AppPage>
  );

  if (step === 'machine') {
    return page(
      `Which ${kind === 'iron' ? 'iron' : 'machine'} for ${batch.name}?`,
      washers.length ? (
        <TouchGrid>
          {washers.map((entry) => {
            const waiting = queueOf(entry.id);
            const waitingLoads = waiting.reduce((total, other) => total + (other.queue?.loads ?? 1), 0);
            return (
              <TouchCard
                key={entry.id}
                title={entry.name}
                subtitle={[
                  waiting.length ? `${waiting.length} queued (${plural(waitingLoads, 'load')})` : 'Nothing queued',
                  entry.capacityLoads ? `holds ${plural(entry.capacityLoads, 'load')}` : entry.capacityKg ? `holds ${entry.capacityKg} kg` : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
                icon={WashingMachine}
                badge={equipmentId === entry.id ? tick : undefined}
                onClick={() => {
                  if (entry.id !== equipmentId) {
                    setMachineProgram(null); // Programs are the machine's own
                    setAllPrograms(false);
                  }
                  setEquipmentId(entry.id);
                  setStep('cycle');
                }}
              />
            );
          })}
        </TouchGrid>
      ) : (
        <p className="text-accent-300">{`There are no ${MACHINES_WORD[kind]} in service. Add them in the admin app (Setup → Machines).`}</p>
      ),
    );
  }

  if (step === 'cycle') {
    const programs = machine?.programs ?? [];
    const { shown, others } = pinnedPrograms(programs, machineProgram);
    return page(
      `Which cycle on ${machine?.name ?? 'the machine'}?`,
      programs.length ? (
        <>
          <TouchGrid>
            {(allPrograms ? [...shown, ...others] : shown).map((program) => (
              <TouchCard
                key={program.name}
                title={programLabel(program)}
                subtitle={machine ? formatProgramSettings(program, machine.type) || undefined : undefined}
                icon={program.pinned ? Pin : Timer}
                badge={machineProgram === program.name ? tick : undefined}
                onClick={() => {
                  setMachineProgram(program.name);
                  next();
                }}
              />
            ))}
          </TouchGrid>
          {others.length > 0 && (
            <TouchButton icon={allPrograms ? ChevronUp : ChevronDown} variant="secondary" wide onClick={() => setAllPrograms(!allPrograms)}>
              {allPrograms ? 'Pinned programs only' : `Show other programs (${others.length})`}
            </TouchButton>
          )}
        </>
      ) : (
        <>
          <p className="text-accent-300">{machine?.name ?? 'This machine'} has no programs yet (admin: Setup → Machines). You can go on without.</p>
          <TouchButton
            icon={ArrowRight}
            wide
            onClick={() => {
              setMachineProgram('');
              next();
            }}
          >
            Next
          </TouchButton>
        </>
      ),
    );
  }

  if (step === 'loads') {
    return page(
      'How many loads?',
      <>
        <TouchCounter
          label="Loads"
          hint={[plural(itemCount(batch.itemLines ?? []), 'item'), machine?.capacityLoads ? `${machine.name} holds ${plural(machine.capacityLoads, 'load')}` : ''].filter(Boolean).join(' · ')}
          value={loads}
          max={99}
          onChange={(value) => {
            setLoads(Math.max(1, value));
            setEdited(null); // The products follow the loads again
          }}
        />
        <TouchButton icon={ArrowRight} wide onClick={next}>
          Next
        </TouchButton>
      </>,
    );
  }

  if (step === 'recipe') {
    return page(
      'Which wash recipe?',
      <TouchGrid>
        {shownRecipes.map((entry) => (
          <TouchCard
            key={entry.id}
            title={entry.name}
            subtitle={[entry.id === suggestedRecipe?.id && 'Suggested for these items', entry.products.map((product) => productName(product.productId)).join(', ')].filter(Boolean).join(' · ') || undefined}
            icon={FlaskConical}
            badge={recipeId === entry.id ? tick : undefined}
            onClick={() => {
              setRecipeId(entry.id);
              setEdited(null);
              setStep('products');
            }}
          />
        ))}
        <TouchCard
          title="No recipe"
          subtitle="Choose the products yourself later"
          icon={Ban}
          badge={recipeId === '' ? tick : undefined}
          onClick={() => {
            setRecipeId('');
            setEdited(null);
            setStep('products');
          }}
        />
      </TouchGrid>,
    );
  }

  if (step === 'products') {
    return page(
      'Products',
      <>
        <p className="text-sm text-accent-300">
          {recipe ? `${recipe.name} for ${plural(loads, 'load')}. Change an amount if needed; 0 leaves it out.` : 'No recipe chosen: no products. They can be added when the wash starts.'}
        </p>
        {amounts.length > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {amounts.map((entry, index) => (
              <TouchCounter
                key={entry.productId}
                label={`${productName(entry.productId)} (${productUnitLabel(entry.unit)})`}
                value={entry.amount ?? 0}
                onChange={(value) => setEdited(amounts.map((other, at) => (at === index ? { ...other, amount: value } : other)))}
              />
            ))}
          </div>
        )}
        <TouchButton icon={ArrowRight} wide onClick={() => setStep('check')}>
          Next
        </TouchButton>
      </>,
    );
  }

  const used = amounts.filter((entry) => (entry.amount ?? 0) > 0);
  const cycle = machine?.programs.find((program) => program.name === machineProgram);
  const rows: [string, string][] = [
    ['Machine', machine?.name ?? ''],
    ['Cycle', cycle ? programLabel(cycle) : machineProgram || 'Not chosen'],
    ...(kind === 'iron' ? [] : ([['Loads', plural(loads, 'load')]] as [string, string][])),
    ...(dry
      ? []
      : ([
          ['Recipe', recipe?.name ?? 'None'],
          ['Products', used.map((entry) => `${productName(entry.productId)} ${entry.amount} ${productUnitLabel(entry.unit)}`).join(', ') || 'None'],
        ] as [string, string][])),
  ];
  const ahead = machine ? queueOf(machine.id).length : 0;
  return page(
    `Check: ${batch.name} to ${machine?.name ?? 'the machine'}`,
    <>
      <div className="space-y-2 rounded-2xl border border-accent-500 bg-brand-900/60 p-4">
        {rows.map(([label, value]) => (
          <p key={label} className="text-base text-accent-50">
            <span className="text-accent-300">{label}:</span> {value}
          </p>
        ))}
        <p className="pt-1 text-sm text-accent-300">{ahead ? `${ahead} ${ahead === 1 ? 'batch' : 'batches'} ahead of it in the queue.` : 'Nothing ahead of it: it’s next.'}</p>
      </div>
      <TouchButton
        icon={ListPlus}
        wide
        disabled={busy || !equipmentId}
        onClick={() =>
          onSubmit(dry ? { kind, equipmentId, machineProgram: machineProgram ?? '', washProgramId: null, products: [], loads } : { kind, equipmentId, machineProgram: machineProgram ?? '', washProgramId: recipe?.id ?? null, products: used, loads })
        }
      >
        {busy ? 'Saving…' : `Add to ${machine?.name ?? 'the'} queue`}
      </TouchButton>
    </>,
  );
}
