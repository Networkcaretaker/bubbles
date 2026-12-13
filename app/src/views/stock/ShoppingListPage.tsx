import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ShoppingCart } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { IconButton } from '../../components/ui/IconButton';
import { ShoppingList } from './ShoppingList';

// Stock → Shopping list (James, 2026-12-13): each supplier's list; ordered and received from here
export default function ShoppingListPage() {
  const navigate = useNavigate();
  return (
    <Page title="Shopping list" icon={ShoppingCart} actions={<IconButton icon={ArrowLeft} label="Back to stock" onClick={() => navigate('/stock')} />}>
      <ShoppingList />
    </Page>
  );
}
