import { ScrollText } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { Panel } from '../../components/ui/Card';
import { formatDay } from '../../functions/shared_functions';
import { updates } from './updateLog';

// Dev → Updates: what changed in the app, day by day (newest first). The list lives in ./updateLog.ts.
export default function Updates() {
  return (
    <Page title="Updates" icon={ScrollText}>
      {updates.map((day) => (
        <Panel key={day.date}>
          <div className="space-y-2">
            <p className="text-lg font-bold text-white">{formatDay(day.date)}</p>
            <ul className="space-y-1.5">
              {day.items.map((item, index) => (
                <li key={index} className="flex gap-2 text-sm text-accent-50">
                  <span className="w-24 shrink-0 font-medium text-accent-400">{item.area}</span>
                  <span>{item.text}</span>
                </li>
              ))}
            </ul>
          </div>
        </Panel>
      ))}
    </Page>
  );
}
