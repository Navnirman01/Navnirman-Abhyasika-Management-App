import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from '../layouts/AppLayout';
import LoginPage from '../pages/LoginPage';
import PhotoUploadPage from '../pages/PhotoUploadPage';
import PublicReceiptPage from '../pages/PublicReceiptPage';
import PublicAdmissionPage from '../pages/PublicAdmissionPage';
import PublicIdCardPage from "../pages/PublicIdCardPage";
import { Spinner } from '../components/ui';
import { useApp } from '../contexts/AppContext';

const L = <T extends { default: React.ComponentType }>(f: () => Promise<T>) => lazy(f);
const Dashboard = L(() => import('../features/dashboard/DashboardPage'));
const DeskOverview = L(() => import('../features/desk-management/DeskOverviewPage'));
const NoDesk = L(() => import('../features/desk-management/NoDeskPage'));
const DeskCategory = L(() => import('../features/desk-management/DeskCategoryPage'));
const Students = L(() => import('../features/students/StudentsPage'));
const StudentProfile = L(() => import('../features/students/StudentProfilePage'));
const Enrollments = L(() => import('../features/enrollments/EnrollmentsPage'));
const EnrollmentForm = L(() => import('../features/enrollments/EnrollmentFormPage'));
const Bookings = L(() => import('../features/bookings/BookingsPage'));
const Payments = L(() => import('../features/payments/PaymentsPage'));
const Receipts = L(() => import('../features/receipts/ReceiptsPage'));
const IdCards = L(() => import('../features/id-cards/IdCardPage'));
const Expenses = L(() => import('../features/expenses/ExpensesPage'));
const Reports = L(() => import('../features/reports/ReportsPage'));
const Staff = L(() => import('../features/staff/StaffPage'));
const Activity = L(() => import('../features/activity/ActivityPage'));
const SettingsPage = L(() => import('../features/settings/SettingsPage'));

function Guard({ children }: { children: React.ReactNode }) {
  const { staff, ready } = useApp();
  if (!ready) return <Spinner />;
  return staff ? <>{children}</> : <Navigate to="/login" replace />;
}
export default function AppRoutes() {
  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/photo/:token" element={<PhotoUploadPage />} />
        <Route path="/r/:token" element={<PublicReceiptPage />} />
        <Route path="/a/:token" element={<PublicAdmissionPage />} />
        <Route path="/c/:token" element={<PublicIdCardPage />} />
        <Route path="/admin" element={<Guard><AppLayout /></Guard>}>
          <Route index element={<Dashboard />} />
          <Route path="desks" element={<DeskOverview />} />
          <Route path="desks/without-desk" element={<NoDesk />} />
          <Route path="desks/:cat" element={<DeskCategory />} />
          <Route path="students" element={<Students />} />
          <Route path="students/:id" element={<StudentProfile />} />
          <Route path="enrollments" element={<Enrollments />} />
          <Route path="enrollments/new" element={<EnrollmentForm />} />
          <Route path="bookings" element={<Bookings />} />
          <Route path="payments" element={<Payments />} />
          <Route path="receipts" element={<Receipts />} />
          <Route path="id-cards" element={<IdCards />} />
          <Route path="expenses" element={<Expenses />} />
          <Route path="reports" element={<Reports />} />
          <Route path="staff" element={<Staff />} />
          <Route path="activity" element={<Activity />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </Suspense>
  );
}
