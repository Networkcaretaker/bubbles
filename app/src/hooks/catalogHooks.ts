import { createCrudHooks } from './createCrudHooks';
import { serviceService } from '../services/service_service';
import { itemService } from '../services/item_service';
import { itemSetService } from '../services/item_set_service';
import { batchSetService } from '../services/batch_set_service';

export const serviceHooks = createCrudHooks('services', serviceService);
export const itemHooks = createCrudHooks('items', itemService);
export const itemSetHooks = createCrudHooks('item-sets', itemSetService);
export const batchSetHooks = createCrudHooks('batch-sets', batchSetService);
