import { createCrudHooks } from './createCrudHooks';
import { productService } from '../services/product_service';
import { washProgramService } from '../services/wash_program_service';

export const productHooks = createCrudHooks('products', productService);
export const washProgramHooks = createCrudHooks('wash-programs', washProgramService);
