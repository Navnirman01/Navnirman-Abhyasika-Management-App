import { Modal } from '../../components/ui';
import Body from './AdmissionForm';

export default function AdmissionDocsModal({ enrollmentId, paymentId, onClose }: { enrollmentId: string; paymentId?: string; onClose: () => void }) {
  return <Modal title="Admission form & receipt" size="xl" onClose={onClose}><Body enrollmentId={enrollmentId} paymentId={paymentId} /></Modal>;
}
