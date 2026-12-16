import { useRef } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import { Avatar, Button, Field, Input, Select, Textarea } from '../../components/ui';
import { compressPhoto, blobToDataUrl } from '../../utils/image';
import { cloudEnabled } from '../../services/supabase/client';
import { uploadStaffPhoto } from '../../services/supabase/api';
import type { StudentInput } from '../../services/demo/repository';
import { useApp } from '../../contexts/AppContext';

export const emptyStudent = (): StudentInput => ({ name: '', father: '', mother: '', mobile: '', altMobile: '', email: '', address: '', dob: '', photo: '', gender: 'M', education: '', aadhaar: '' });

export function StudentFields({ v, set, errors = {} }: { v: StudentInput; set: (v: StudentInput) => void; errors?: Partial<Record<keyof StudentInput, string>> }) {
  const { toast } = useApp();
  const file = useRef<HTMLInputElement>(null);
  const up = <K extends keyof StudentInput>(k: K, val: StudentInput[K]) => set({ ...v, [k]: val });
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <Avatar name={v.name || 'Student'} photo={v.photo} size={72} />
        <div className="flex flex-wrap gap-2">
          <input ref={file} type="file" accept="image/*" className="hidden" onChange={async e => {
            const f = e.target.files?.[0]; if (!f) return;
            try {
              const { blob } = await compressPhoto(f);
              let photo: string;
              try { photo = cloudEnabled ? await uploadStaffPhoto(blob) : await blobToDataUrl(blob); } catch { photo = await blobToDataUrl(blob); } // online storage not set up yet → keep the small photo inside the record
              up('photo', photo);
            } catch (err) { toast('err', (err as Error).message); }
            e.target.value = '';
          }} />
          <Button type="button" size="sm" variant="secondary" icon={<Camera size={14} />} onClick={() => file.current?.click()}>Upload photo</Button>
          {v.photo && <Button type="button" size="sm" variant="ghost" icon={<Trash2 size={14} />} onClick={() => up('photo', '')}>Remove</Button>}
        </div>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Student full name *" error={errors.name} className="sm:col-span-2"><Input value={v.name} onChange={e => up('name', e.target.value)} autoComplete="name" /></Field>
        <Field label="Father's name"><Input value={v.father} onChange={e => up('father', e.target.value)} /></Field>
        <Field label="Mother's name"><Input value={v.mother} onChange={e => up('mother', e.target.value)} /></Field>
        <Field label="Mobile number *" error={errors.mobile}><Input inputMode="numeric" maxLength={10} value={v.mobile} onChange={e => up('mobile', e.target.value.replace(/\D/g, ''))} /></Field>
        <Field label="Alternate mobile" error={errors.altMobile}><Input inputMode="numeric" maxLength={10} value={v.altMobile} onChange={e => up('altMobile', e.target.value.replace(/\D/g, ''))} /></Field>
        <Field label="Email" error={errors.email}><Input type="email" value={v.email} onChange={e => up('email', e.target.value)} /></Field>
        <Field label="Date of birth"><Input type="date" value={v.dob} onChange={e => up('dob', e.target.value)} /></Field>
        <Field label="Gender"><Select value={v.gender} onChange={e => up('gender', e.target.value as 'M' | 'F')}><option value="M">Male</option><option value="F">Female</option></Select></Field>
        <Field label="Education / qualification"><Input placeholder="e.g. B.A., B.Com, 12th" value={v.education} onChange={e => up('education', e.target.value)} /></Field>
        <Field label="Aadhaar number" error={errors.aadhaar} hint="Optional · 12 digits"><Input inputMode="numeric" maxLength={12} value={v.aadhaar} onChange={e => up('aadhaar', e.target.value.replace(/\D/g, ''))} /></Field>
        <Field label="Address" className="sm:col-span-2"><Textarea rows={2} value={v.address} onChange={e => up('address', e.target.value)} /></Field>
      </div>
    </div>
  );
}
