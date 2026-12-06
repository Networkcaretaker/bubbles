import { Input } from '../../../components/ui/Form';

// Shared by the Laundry app's record lists (useRecordPath.ts explains the way through them)

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return <Input type="search" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} className="py-3 text-base" />;
}

// A heading over a group of tiles, with how many
export function GroupTitle({ title, count }: { title: string; count: number }) {
  return (
    <p className="text-lg font-medium text-white">
      {title} <span className="text-sm font-normal text-accent-300">· {count}</span>
    </p>
  );
}
