import { useState } from 'react';
import { Button, Modal } from '../../components/ui';
import { StudentFields, emptyStudent } from './StudentFields';
import { useApp } from '../../contexts/AppContext';
import * as repo from '../../services/demo/repository';
import type { Student } from '../../types';

export default function StudentFormModal({ student, onClose, onSaved }: { student?: Student; onClose: () => void; onSaved?: (s: Student) => void }) {
  const { act } = useApp();
  const [v, setV] = useState(student ? { name: student.name, father: student.father, mother: student.mother, mobile: student.mobile, altMobile: student.altMobile, email: student.email, address: student.address, dob: student.dob, photo: student.photo, gender: student.gender, education: student.education, aadhaar: student.aadhaar } : emptyStudent());
  const submit = () => {
    const r = student ? act((d, by) => repo.updateStudent(d, by, student.id, v), 'Student updated.') : act((d, by) => repo.addStudent(d, by, v), 'Student added.');
    if (r) { onSaved?.(r); onClose(); }
  };
  return (
    <Modal title={student ? `Edit ${student.name}` : 'Add Student'} onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit}>{student ? 'Save changes' : 'Add student'}</Button></>}>
      <StudentFields v={v} set={setV} />
    </Modal>
  );
}
