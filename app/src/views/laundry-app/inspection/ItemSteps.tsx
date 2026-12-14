import { useState } from 'react';
import type { ReactNode } from 'react';
import { ArrowRight, Check, SearchCheck } from 'lucide-react';
import { Field, Input } from '../../../components/ui/Form';
import { AppPage, TouchButton, TouchCard, TouchCounter, TouchGrid } from '../../../components/apps/Touch';
import { ITEM_CATEGORY_OPTIONS, WASH_OR_VENDOR_HINT, itemSizeLabel, offersBothKinds, toggleLineService } from '../../../functions/catalog_functions';
import { BATCH_NAME_SUGGESTIONS, lineServiceIdsFor, loadServiceIdsFor, splitDefaultServices } from '../../../functions/batch_functions';
import { Chip } from './Parts';
import type { CatalogItem, ItemCategory, ItemSize } from '../../../types/item_interface';
import type { Service } from '../../../types/service_interface';
import type { BatchItemLine } from '../../../types/batch_interface';

export type ItemStepValues = Omit<BatchItemLine, 'id'>;

type Step = 'category' | 'item' | 'size' | 'quantity' | 'group' | 'services';

// Adding or changing one item line in Inspection (Feature Phase 9, James 2026-12-04), as its own steps:
// category → item → size (only when the item has more than one) → quantity → group → services. A new line starts with
// the item's usual services ticked; staff can change them here for now (James: services are still being set up).
// Description (optional, James 2026-12-14) is under the quantity, so it isn't another step to tap through.
// Group (optional, James 2026-12-11): e.g. the room, as a set's lines are grouped under the set's name; the batch's
// groups so far are offered first, then the usual names; Skip until one is chosen or typed. The last step's button
// calls onSubmit; Back on the first step calls onCancel.
export function ItemSteps({ batchName, items, services, groups = [], initial, busy = false, onSubmit, onCancel }: {
  batchName: string; // "B2 Towels"
  groups?: string[]; // Group names already used in the batch
  items: CatalogItem[];
  services: Service[];
  initial: ItemStepValues | null; // null = a new line
  busy?: boolean;
  onSubmit: (values: ItemStepValues) => void;
  onCancel: () => void;
}) {
  const isNew = initial === null;
  const initialItem = items.find((item) => item.id === initial?.itemId);
  const [step, setStep] = useState<Step>('category');
  const [category, setCategory] = useState<ItemCategory | null>(initialItem?.category ?? null);
  const [itemId, setItemId] = useState(initial?.itemId ?? '');
  const [size, setSize] = useState<ItemSize | null>(initial?.size ?? null);
  const [quantity, setQuantity] = useState(initial?.quantity ?? 1);
  const [serviceIds, setServiceIds] = useState<string[]>(initial?.serviceIds ?? []);
  const [loadServiceIds, setLoadServiceIds] = useState<string[]>(initial?.loadServiceIds ?? []);
  const [group, setGroup] = useState(initial?.group ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');

  const item = items.find((entry) => entry.id === itemId);
  const sizes = item?.sizes ?? [];
  const askSize = sizes.length > 1;
  // Active items (and the line's own item if it has since been made inactive), in the chosen category
  const choosable = items
    .filter((entry) => entry.category === category && (entry.status !== 'inactive' || entry.id === initial?.itemId))
    .sort((a, b) => a.name.localeCompare(b.name));
  // Categories that have items to choose
  const categories = ITEM_CATEGORY_OPTIONS.filter((option) => items.some((entry) => entry.category === option.value && entry.status !== 'inactive'));

  const steps: Step[] = ['category', 'item', ...(askSize ? (['size'] as Step[]) : []), 'quantity', 'group', 'services'];
  const position = steps.indexOf(step) + 1;
  const back = () => (position <= 1 ? onCancel() : setStep(steps[position - 2]));
  const next = () => setStep(steps[position]);
  const title = item ? `${quantity > 1 && step === 'services' ? `${quantity} × ` : ''}${size && size !== 'standard' ? `${itemSizeLabel(size)} ` : ''}${item.name}` : batchName;

  const chooseItem = (chosen: CatalogItem) => {
    setItemId(chosen.id);
    if (chosen.id !== initial?.itemId) {
      setSize(chosen.sizes.length === 1 ? chosen.sizes[0] : null);
      // A new choice starts with the item's usual services, split by how the item says they're charged
      const usual = splitDefaultServices(chosen);
      setServiceIds(usual.lineServiceIds);
      setLoadServiceIds(usual.loadServiceIds);
    }
    setStep(chosen.sizes.length > 1 ? 'size' : 'quantity');
  };

  const selectedMark = <Check className="h-6 w-6 shrink-0 text-accent-300" />;
  const page = (heading: string, children: ReactNode) => (
    <AppPage
      title="Inspection"
      icon={SearchCheck}
      subtitle={<p className="truncate text-xs font-medium text-accent-300">{isNew ? 'Add item' : 'Change item'} · {position} of {steps.length} · {batchName}</p>}
      back={back}
    >
      <p className="text-2xl font-bold text-white">{heading}</p>
      {children}
    </AppPage>
  );

  if (step === 'category') {
    return page(
      'What kind of item?',
      <TouchGrid>
        {categories.map((option) => (
          <TouchCard
            key={option.value}
            title={option.label}
            badge={category === option.value ? selectedMark : undefined}
            onClick={() => {
              setCategory(option.value);
              setStep('item');
            }}
          />
        ))}
      </TouchGrid>,
    );
  }

  if (step === 'item') {
    return page(
      'Which item?',
      choosable.length ? (
        <TouchGrid>
          {choosable.map((entry) => (
            <TouchCard key={entry.id} title={entry.name} badge={itemId === entry.id ? selectedMark : undefined} onClick={() => chooseItem(entry)} />
          ))}
        </TouchGrid>
      ) : (
        <p className="text-accent-300">No active items in this category. Add them in Setup → Items.</p>
      ),
    );
  }

  if (step === 'size') {
    return page(
      `${item?.name ?? ''}: which size?`,
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {sizes.map((option) => (
          <TouchButton
            key={option}
            variant={size === option ? 'primary' : 'secondary'}
            onClick={() => {
              setSize(option);
              setStep('quantity');
            }}
          >
            {itemSizeLabel(option)}
          </TouchButton>
        ))}
      </div>,
    );
  }

  if (step === 'quantity') {
    return page(
      `${title}: how many?`,
      <>
        <TouchCounter label="Quantity" value={quantity} onChange={setQuantity} />
        <Field label="Description" hint="Optional, e.g. Blue silk, pearl buttons">
          <Input value={description} onChange={(e) => setDescription(e.target.value)} className="py-3 text-base" autoComplete="off" />
        </Field>
        <TouchButton icon={ArrowRight} wide disabled={quantity < 1} onClick={next}>
          Next
        </TouchButton>
      </>,
    );
  }

  if (step === 'group') {
    // The batch's groups first, then the usual names not used yet
    const suggestions = [...new Set([...groups.filter(Boolean), ...BATCH_NAME_SUGGESTIONS])];
    return page(
      `${title}: which group?`,
      <form
        onSubmit={(event) => {
          event.preventDefault();
          next();
        }}
        noValidate
        className="space-y-4"
      >
        <p className="text-sm text-accent-300">Optional, e.g. the room it came from. Lines are listed under their group on the batch.</p>
        <Field label="Group" hint="Tap one or type your own">
          <Input value={group} onChange={(e) => setGroup(e.target.value)} className="py-3 text-base" autoComplete="off" />
        </Field>
        <div className="flex flex-wrap gap-2">
          {suggestions.map((suggestion) => (
            <Chip key={suggestion} selected={group.trim() === suggestion} onClick={() => setGroup(group.trim() === suggestion ? '' : suggestion)}>
              {suggestion}
            </Chip>
          ))}
        </div>
        <TouchButton type="submit" icon={ArrowRight} wide>
          {group.trim() ? 'Next' : 'Skip'}
        </TouchButton>
      </form>,
    );
  }

  // Services: in the load (charged on the batch) and per item, from what the item offers plus any already ticked
  const offeredInLoad = loadServiceIdsFor(item);
  const offeredPerItem = lineServiceIdsFor(item);
  const loadServices = services.filter((service) => loadServiceIds.includes(service.id) || (service.status !== 'inactive' && offeredInLoad.includes(service.id)));
  const lineServices = services.filter((service) => serviceIds.includes(service.id) || (service.status !== 'inactive' && offeredPerItem.includes(service.id)));
  const toggle = (list: 'serviceIds' | 'loadServiceIds', id: string) => {
    const chosen = toggleLineService({ serviceIds, loadServiceIds }, list, id, services);
    setServiceIds(chosen.serviceIds);
    setLoadServiceIds(chosen.loadServiceIds);
  };

  return page(
    `${title}: services`,
    <>
      <p className="text-sm text-accent-300">The item’s usual services are ticked. Tap to change.{offersBothKinds([...loadServices, ...lineServices]) && ` ${WASH_OR_VENDOR_HINT}`}</p>
      {loadServices.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-accent-400">In the load (charged on the batch)</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {loadServices.map((service) => (
              <TouchButton
                key={service.id}
                icon={loadServiceIds.includes(service.id) ? Check : undefined}
                variant={loadServiceIds.includes(service.id) ? 'primary' : 'secondary'}
                onClick={() => toggle('loadServiceIds', service.id)}
              >
                {service.name}
              </TouchButton>
            ))}
          </div>
        </div>
      )}
      <div className="space-y-2">
        <p className="text-xs font-medium text-accent-400">Per item</p>
        {lineServices.length ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {lineServices.map((service) => (
              <TouchButton
                key={service.id}
                icon={serviceIds.includes(service.id) ? Check : undefined}
                variant={serviceIds.includes(service.id) ? 'primary' : 'secondary'}
                onClick={() => toggle('serviceIds', service.id)}
              >
                {service.name}
              </TouchButton>
            ))}
          </div>
        ) : (
          <p className="text-sm text-accent-300">{item?.name} has no per-item services.</p>
        )}
      </div>
      <TouchButton
        icon={Check}
        wide
        disabled={busy || !item}
        onClick={() => item && onSubmit({ itemId: item.id, size: size ?? null, quantity, group: group.trim(), description: description.trim(), serviceIds, loadServiceIds })}
      >
        {busy ? 'Saving…' : isNew ? 'Add item' : 'Save changes'}
      </TouchButton>
    </>,
  );
}
