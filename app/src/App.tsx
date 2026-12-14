import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import BubbleAnimation from './components/Background';
import { AppShell } from './components/layout/AppShell';
import { Toaster } from './components/ui/Toaster';
import { ConfirmDialog } from './components/ui/ConfirmDialog';
// Import Views
import Login from './views/Login';
import Dashboard from './views/Dashboard';
import Users from './views/users/Main';
import UserPage from './views/users/Page';
import Roles from './views/roles/Main';
import RolePage from './views/roles/Page';
import Profile from './views/users/Profile';
import Clients from './views/clients/Main';
import ClientPage from './views/clients/Page';
import ClientJobs from './views/client-jobs/Main';
import ClientJobPage from './views/client-jobs/Page';
import Contacts from './views/contacts/Main';
import ContactsPage from './views/contacts/Page';
import Bookings from './views/bookings/Main';
import BookingPage from './views/bookings/Page';
import Services from './views/services/Main';
import ServicePage from './views/services/Page';
import Items from './views/items/Main';
import ItemPage from './views/items/Page';
import ItemSets from './views/item-sets/Main';
import ItemSetPage from './views/item-sets/Page';
import BatchSets from './views/batch-sets/Main';
import BatchSetPage from './views/batch-sets/Page';
import EquipmentList from './views/equipment/Main';
import EquipmentPage from './views/equipment/Page';
import Products from './views/products/Main';
import ProductPage from './views/products/Page';
import WashPrograms from './views/wash-programs/Main';
import WashProgramPage from './views/wash-programs/Page';
import Trips from './views/trips/Main';
import Updates from './views/dev/Updates';
import Invoices from './views/invoices/Main';
import InvoicePage from './views/invoices/Page';
import Payments from './views/payments/Main';
import PaymentPage from './views/payments/Page';
import DeliveryZones from './views/delivery-zones/Main';
import DeliveryZonePage from './views/delivery-zones/Page';
import Vendors from './views/vendors/Main';
import VendorPage from './views/vendors/Page';
import Suppliers from './views/suppliers/Main';
import SupplierPage from './views/suppliers/Page';
import Stock from './views/stock/Main';
import StockShoppingList from './views/stock/ShoppingListPage';
import StockDeliveries from './views/stock/Deliveries';
import StockDelivery from './views/laundry-app/stock/Delivery';
import Inventory from './views/laundry-app/stock/Inventory';
import InventoryProduct from './views/laundry-app/stock/InventoryProduct';
import InventoryShoppingList from './views/laundry-app/stock/ShoppingList';
import WorkOrders from './views/work-orders/Main';
import WorkOrderPage from './views/work-orders/Page';
import Settings from './views/Settings';
import SimpleMain from './views/simple/Main';
import SimplePage from './views/simple/Page';
import Batches from './views/batches/Main';
import Machines from './views/machines/Main';
import MachinePage from './views/machines/Page';
import OutsourcingList from './views/outsourcing/Main';
import Labels from './views/labels/Main';
import LabelPage from './views/labels/Page';
import Logos from './views/logos/Main';
import QrCodes from './views/qr-codes/Main';
import BatchPage from './views/batches/Page';
import AdminPackingQueue from './views/batches/PackingQueue';
import { templatesSection } from './views/simple/sections';
import Quotes from './views/quotes/Main';
import QuotePage from './views/quotes/Page';
import Messages from './views/messages/Main';
import ConversationPage from './views/messages/Page';
import Timeclock from './views/timeclock/Main';
import Hours from './views/hours/Main';
import StaffList from './views/staff/Main';
import StaffPage from './views/staff/Page';
import ClientPicker from './views/client-app/Picker';
import ClientDashboard from './views/client-app/Dashboard';
import ClientTracker from './views/client-app/Tracker';
import ClientTrackerOrder from './views/client-app/TrackerOrder';
import ClientAppJobs from './views/client-app/Jobs';
import ClientNewJob from './views/client-app/NewJob';
import ClientJobOrders from './views/client-app/JobOrders';
import StaffPicker from './views/laundry-app/Picker';
import StaffDashboard from './views/laundry-app/Dashboard';
import AppMachines from './views/laundry-app/machines/List';
import AppMachine from './views/laundry-app/machines/Page';
import AppOutsourcing from './views/laundry-app/outsourcing/List';
import AppOutsourcingBatch from './views/laundry-app/outsourcing/Batch';
import AppLabels from './views/laundry-app/labels/List';
import AppOrderLabels from './views/laundry-app/labels/Order';
import LaundryTimeclock from './views/laundry-app/Timeclock';
import AppMessages from './views/laundry-app/messages/List';
import NewAppConversation from './views/laundry-app/messages/New';
import AppConversationPage from './views/laundry-app/messages/Conversation';
import AppClients from './views/laundry-app/records/Clients';
import AppClientJobs from './views/laundry-app/records/ClientJobs';
import AppWorkOrders from './views/laundry-app/records/WorkOrders';
import AppBatches from './views/laundry-app/records/Batches';
import BookingInList from './views/laundry-app/booking-in/List';
import BookingInWizard from './views/laundry-app/booking-in/Wizard';
import NewOrderClient from './views/laundry-app/booking-in/NewClient';
import NewOrderJob from './views/laundry-app/booking-in/NewJob';
import NewOrderChoice from './views/laundry-app/booking-in/NewChoice';
import NewOrderWizard from './views/laundry-app/booking-in/NewOrder';
import NewClientChoice from './views/laundry-app/booking-in/NewClientChoice';
import NewClientWizard from './views/laundry-app/booking-in/ClientWizard';
import WalkIn from './views/laundry-app/booking-in/WalkIn';
import NewJobForm from './views/laundry-app/booking-in/NewJobForm';
import CloneList from './views/laundry-app/booking-in/CloneList';
import QuoteList from './views/laundry-app/booking-in/QuoteList';
import InspectionStart from './views/laundry-app/inspection/Start';
import InspectionNewList from './views/laundry-app/inspection/NewList';
import InspectionBatches from './views/laundry-app/inspection/Batches';
import InspectionContinueList from './views/laundry-app/inspection/ContinueList';
import InspectionContinueOrder from './views/laundry-app/inspection/ContinueOrder';
import InspectionBatchItems from './views/laundry-app/inspection/BatchItems';
import InspectionStatusBatches from './views/laundry-app/inspection/StatusBatches';
import WashingStart from './views/laundry-app/washing/Start';
import WashingBatch from './views/laundry-app/washing/WashingBatch';
import WashingMachines from './views/laundry-app/washing/Machines';
import DryingStart from './views/laundry-app/drying/Start';
import DryingBatch from './views/laundry-app/drying/DryingBatch';
import HangDrying from './views/laundry-app/drying/HangDrying';
import IroningStart from './views/laundry-app/ironing/Start';
import IroningBatch from './views/laundry-app/ironing/IroningBatch';
import PackingStart from './views/laundry-app/packing/Start';
import PackingBatch from './views/laundry-app/packing/PackingBatch';
import PackingQueue from './views/laundry-app/packing/Queue';
import PackingPackages from './views/laundry-app/packing/Packages';

// Basic named collections share one list page and one detail page
const simpleSections = [templatesSection];


function App() {
  return (
    <BrowserRouter>
      <div className="relative w-full min-h-dvh">
        {/* Bubble animation as continuous background */}
        <div className="fixed inset-0 z-0">
          <BubbleAnimation />
        </div>
        <div className="relative z-10 min-h-dvh flex flex-col">
          <Routes>
            <Route path="/login" element={<Login />} />

            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <AppShell />
                </ProtectedRoute>
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="clients" element={<Clients />} />
              <Route path="clients/:id" element={<ClientPage />} />
              <Route path="client-jobs" element={<ClientJobs />} />
              <Route path="client-jobs/:id" element={<ClientJobPage />} />
              <Route path="contacts" element={<Contacts />} />
              <Route path="contacts/:id" element={<ContactsPage />} />
              <Route path="bookings" element={<Bookings />} />
              <Route path="bookings/:id" element={<BookingPage />} />
              <Route path="users" element={<Users />} />
              <Route path="users/:id" element={<UserPage />} />
              <Route path="roles" element={<Roles />} />
              <Route path="roles/:id" element={<RolePage />} />
              <Route path="profile" element={<Profile />} />
              <Route path="services" element={<Services />} />
              <Route path="services/:id" element={<ServicePage />} />
              <Route path="items" element={<Items />} />
              <Route path="items/:id" element={<ItemPage />} />
              <Route path="item-sets" element={<ItemSets />} />
              <Route path="item-sets/:id" element={<ItemSetPage />} />
              <Route path="batch-sets" element={<BatchSets />} />
              <Route path="batch-sets/:id" element={<BatchSetPage />} />
              <Route path="equipment" element={<EquipmentList />} />
              <Route path="equipment/:id" element={<EquipmentPage />} />
              <Route path="products" element={<Products />} />
              <Route path="products/:id" element={<ProductPage />} />
              <Route path="wash-programs" element={<WashPrograms />} />
              <Route path="wash-programs/:id" element={<WashProgramPage />} />
              <Route path="delivery-zones" element={<DeliveryZones />} />
              <Route path="delivery-zones/:id" element={<DeliveryZonePage />} />
              <Route path="vendors" element={<Vendors />} />
              <Route path="vendors/:id" element={<VendorPage />} />
              <Route path="suppliers" element={<Suppliers />} />
              <Route path="suppliers/:id" element={<SupplierPage />} />
              <Route path="stock" element={<Stock />} />
              <Route path="stock/shopping-list" element={<StockShoppingList />} />
              <Route path="stock/deliveries" element={<StockDeliveries />} />
              <Route path="work-orders" element={<WorkOrders />} />
              <Route path="work-orders/:id" element={<WorkOrderPage />} />
              <Route path="machines" element={<Machines />} />
              <Route path="machines/:id" element={<MachinePage />} />
              <Route path="outsourcing" element={<OutsourcingList />} />
              <Route path="trips" element={<Trips />} />
              <Route path="dev/updates" element={<Updates />} />
              <Route path="messages" element={<Messages />} />
              <Route path="messages/:id" element={<ConversationPage />} />
              <Route path="timeclock" element={<Timeclock />} />
              <Route path="hours" element={<Hours />} />
              <Route path="staff" element={<StaffList />} />
              <Route path="staff/:id" element={<StaffPage />} />
              {/* Client app and Laundry app (Feature Phase 9): pick who, then the app's pages under their id */}
              <Route path="client-app" element={<ClientPicker />} />
              <Route path="client-app/:clientId" element={<ClientDashboard />} />
              <Route path="client-app/:clientId/tracker" element={<ClientTracker />} />
              <Route path="client-app/:clientId/tracker/:orderId" element={<ClientTrackerOrder />} />
              <Route path="client-app/:clientId/jobs" element={<ClientAppJobs />} />
              <Route path="client-app/:clientId/jobs/new" element={<ClientNewJob />} />
              <Route path="client-app/:clientId/jobs/:jobId" element={<ClientJobOrders />} />
              <Route path="client-app/:clientId/jobs/:jobId/orders/:orderId" element={<ClientTrackerOrder />} />
              <Route path="laundry-app" element={<StaffPicker />} />
              <Route path="laundry-app/:staffId" element={<StaffDashboard />} />
              {/* Records in the app's style (James, 2026-12-06): Clients → Client Jobs → Work Orders → Batches, each a step
                  down; the menu's Client Jobs, Work Orders and Batches list the active ones (views/laundry-app/records) */}
              <Route path="laundry-app/:staffId/clients" element={<AppClients />} />
              <Route path="laundry-app/:staffId/clients/new" element={<NewClientChoice from="clients" />} />
              <Route path="laundry-app/:staffId/clients/new/wizard" element={<NewClientWizard from="clients" />} />
              <Route path="laundry-app/:staffId/clients/new/walk-in" element={<WalkIn from="clients" />} />
              <Route path="laundry-app/:staffId/clients/:clientId/new-job" element={<NewJobForm from="clients" />} />
              <Route path="laundry-app/:staffId/clients/:clientId" element={<AppClientJobs />} />
              <Route path="laundry-app/:staffId/clients/:clientId/jobs/:jobId" element={<AppWorkOrders />} />
              <Route path="laundry-app/:staffId/clients/:clientId/jobs/:jobId/orders/:orderId" element={<AppBatches />} />
              <Route path="laundry-app/:staffId/client-jobs" element={<AppClientJobs />} />
              <Route path="laundry-app/:staffId/client-jobs/:jobId" element={<AppWorkOrders />} />
              <Route path="laundry-app/:staffId/client-jobs/:jobId/orders/:orderId" element={<AppBatches />} />
              <Route path="laundry-app/:staffId/work-orders" element={<AppWorkOrders />} />
              <Route path="laundry-app/:staffId/work-orders/:orderId" element={<AppBatches />} />
              <Route path="laundry-app/:staffId/batches" element={<AppBatches />} />
              <Route path="laundry-app/:staffId/machines" element={<AppMachines />} />
              <Route path="laundry-app/:staffId/machines/:machineId" element={<AppMachine />} />
              <Route path="laundry-app/:staffId/outsourcing" element={<AppOutsourcing />} />
              <Route path="laundry-app/:staffId/outsourcing/:batchId" element={<AppOutsourcingBatch />} />
              <Route path="laundry-app/:staffId/labels" element={<AppLabels />} />
              <Route path="laundry-app/:staffId/labels/:orderId" element={<AppOrderLabels />} />
              <Route path="laundry-app/:staffId/stock-delivery" element={<StockDelivery />} />
              <Route path="laundry-app/:staffId/inventory" element={<Inventory />} />
              <Route path="laundry-app/:staffId/inventory/shopping-list" element={<InventoryShoppingList />} />
              <Route path="laundry-app/:staffId/inventory/:productId" element={<InventoryProduct />} />
              <Route path="laundry-app/:staffId/timeclock" element={<LaundryTimeclock />} />
              <Route path="laundry-app/:staffId/messages" element={<AppMessages />} />
              <Route path="laundry-app/:staffId/messages/new" element={<NewAppConversation />} />
              <Route path="laundry-app/:staffId/messages/:conversationId" element={<AppConversationPage />} />
              <Route path="laundry-app/:staffId/booking-in" element={<BookingInList />} />
              <Route path="laundry-app/:staffId/inspection" element={<InspectionStart />} />
              <Route path="laundry-app/:staffId/inspection/new" element={<InspectionNewList />} />
              <Route path="laundry-app/:staffId/inspection/new/:orderId" element={<InspectionBatches />} />
              <Route path="laundry-app/:staffId/inspection/continue" element={<InspectionContinueList />} />
              <Route path="laundry-app/:staffId/inspection/continue/:orderId" element={<InspectionContinueOrder />} />
              <Route path="laundry-app/:staffId/inspection/continue/:orderId/batch/:batchId" element={<InspectionBatchItems />} />
              <Route path="laundry-app/:staffId/inspection/counted" element={<InspectionStatusBatches status="counted" />} />
              <Route path="laundry-app/:staffId/inspection/to-vendor" element={<InspectionStatusBatches status="to-vendor" />} />
              <Route path="laundry-app/:staffId/washing" element={<WashingStart />} />
              <Route path="laundry-app/:staffId/washing/counted" element={<InspectionStatusBatches status="counted" from="washing" />} />
              <Route path="laundry-app/:staffId/washing/batch/:batchId" element={<WashingBatch />} />
              <Route path="laundry-app/:staffId/washing/machines" element={<WashingMachines />} />
              <Route path="laundry-app/:staffId/drying" element={<DryingStart />} />
              <Route path="laundry-app/:staffId/drying/washed" element={<InspectionStatusBatches status="washed" from="drying" />} />
              <Route path="laundry-app/:staffId/drying/batch/:batchId" element={<DryingBatch />} />
              <Route path="laundry-app/:staffId/drying/machines" element={<WashingMachines key="dry" kind="dry" />} />
              <Route path="laundry-app/:staffId/drying/hang" element={<HangDrying />} />
              <Route path="laundry-app/:staffId/ironing" element={<IroningStart />} />
              <Route path="laundry-app/:staffId/ironing/ready" element={<InspectionStatusBatches key="ironing" status="ready-to-iron" from="ironing" />} />
              <Route path="laundry-app/:staffId/ironing/batch/:batchId" element={<IroningBatch />} />
              <Route path="laundry-app/:staffId/ironing/machines" element={<WashingMachines key="iron" kind="iron" />} />
              <Route path="laundry-app/:staffId/packing" element={<PackingStart />} />
              <Route path="laundry-app/:staffId/packing/to-pack" element={<InspectionStatusBatches key="packing" status="dried" from="packing" />} />
              <Route path="laundry-app/:staffId/packing/batch/:batchId" element={<PackingBatch />} />
              <Route path="laundry-app/:staffId/packing/queue" element={<PackingQueue />} />
              <Route path="laundry-app/:staffId/packing/batch/:batchId/packages" element={<PackingPackages />} />
              <Route path="laundry-app/:staffId/booking-in/:orderId" element={<BookingInWizard />} />
              <Route path="laundry-app/:staffId/booking-in/new" element={<NewOrderClient />} />
              <Route path="laundry-app/:staffId/booking-in/new/:clientId" element={<NewOrderJob />} />
              <Route path="laundry-app/:staffId/booking-in/new/:clientId/new-job" element={<NewJobForm />} />
              <Route path="laundry-app/:staffId/booking-in/new/:clientId/:jobId" element={<NewOrderChoice />} />
              <Route path="laundry-app/:staffId/booking-in/new/:clientId/:jobId/order" element={<NewOrderWizard />} />
              <Route path="laundry-app/:staffId/booking-in/new/:clientId/:jobId/clone" element={<CloneList />} />
              <Route path="laundry-app/:staffId/booking-in/new/:clientId/:jobId/quote" element={<QuoteList />} />
              <Route path="laundry-app/:staffId/booking-in/new-client" element={<NewClientChoice />} />
              <Route path="laundry-app/:staffId/booking-in/new-client/wizard" element={<NewClientWizard />} />
              <Route path="laundry-app/:staffId/booking-in/new-client/walk-in" element={<WalkIn />} />
              <Route path="invoices" element={<Invoices />} />
              <Route path="invoices/:id" element={<InvoicePage />} />
              <Route path="payments" element={<Payments />} />
              <Route path="payments/:id" element={<PaymentPage />} />
              <Route path="quotes" element={<Quotes />} />
              <Route path="quotes/:id" element={<QuotePage />} />
              <Route path="labels" element={<Labels />} />
              <Route path="labels/:id" element={<LabelPage />} />
              <Route path="logos" element={<Logos />} />
              <Route path="qr-codes" element={<QrCodes />} />
              <Route path="batches" element={<Batches />} />
              <Route path="batches/packing-queue" element={<AdminPackingQueue />} />
              <Route path="batches/:id" element={<BatchPage />} />
              <Route path="jobs/*" element={<Navigate to="/work-orders" replace />} />
              <Route path="settings" element={<Settings />} />
              {simpleSections.flatMap((section) => [
                <Route key={section.path} path={section.path.slice(1)} element={<SimpleMain key={section.path} config={section} />} />,
                <Route key={`${section.path}/:id`} path={`${section.path.slice(1)}/:id`} element={<SimplePage key={section.path} config={section} />} />,
              ])}
              <Route path="settings/users" element={<Navigate to="/settings?tab=users" replace />} />
            </Route>
            
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
        <Toaster />
        <ConfirmDialog />
      </div>
    </BrowserRouter>
  );
}

export default App;