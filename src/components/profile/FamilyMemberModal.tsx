'use client';

import React, { useState, useEffect } from 'react';
import { X, Save, UserPlus } from 'lucide-react';
import styles from './ProfileUpdateModal.module.css';
import { ApiClient } from '@/lib/api';
import { useToast } from '@/components/ui/Toast/ToastProvider';
import { useAuth } from '@/lib/auth-context';
import { Member } from '@/types';

interface FamilyMemberModalProps {
  member?: Member | null; // null = adding new, otherwise editing
  isPrimary?: boolean;
  targetFamilyId?: string;
  targetMemberId?: string;
  isOtherFamily?: boolean;
  onClose: () => void;
  onSaved: (savedMember: Member) => void;
}

export default function FamilyMemberModal({
  member,
  isPrimary = false,
  targetFamilyId,
  targetMemberId,
  isOtherFamily = false,
  onClose,
  onSaved,
}: FamilyMemberModalProps) {
  const isEditing = !!member;
  const { role } = useAuth();
  const isCommittee = role === 'admin' || role === 'committee';
  const [formData, setFormData] = useState({
    first_name: member?.first_name || '',
    middle_name: member?.middle_name || '',
    last_name: member?.last_name || '',
    occupation: member?.occupation || '',
    marital_status: member?.marital_status || '',
    current_place: member?.current_place || '',
    kutch_town: member?.kutch_town || '',
    nukh: member?.nukh || '',
    birthplace: member?.birthplace || '',
    email: member?.email || '',
    contact_no: member?.contact_no || (member?.contact_numbers?.length ? member.contact_numbers[0] : ''),
    whatsapp: member?.whatsapp || '',
    relation: (() => {
      const standard = [
        'Spouse', 'Husband', 'Wife',
        'Son', 'Daughter',
        'Father', 'Mother',
        'Brother', 'Sister', 'Half Brother', 'Half Sister',
        'Paternal Grandfather', 'Paternal Grandmother',
        'Maternal Grandfather', 'Maternal Grandmother',
        'Great Grandfather', 'Great Grandmother',
        'Grandson', 'Granddaughter',
        'Great Grandson', 'Great Granddaughter',
        'Paternal Uncle', 'Paternal Aunt', 'Maternal Uncle', 'Maternal Aunt',
        'Uncle', 'Aunt',
        'Nephew', 'Niece', 'Great Nephew', 'Great Niece',
        'First Cousin', 'Second Cousin', 'Cousin Once Removed', 'Step Cousin', 'Cousin',
        'Father-in-law', 'Mother-in-law',
        'Brother-in-law', 'Sister-in-law',
        'Co-Brother-in-law', 'Co-Sister-in-law',
        'Son-in-law', 'Daughter-in-law',
        'Grandson-in-law', 'Granddaughter-in-law',
        'Uncle-in-law', 'Aunt-in-law',
        'Nephew-in-law', 'Niece-in-law',
        'Cousin-in-law',
        'Great Uncle', 'Great Aunt',
        'Stepfather', 'Stepmother', 'Stepbrother', 'Stepsister', 'Stepson', 'Stepdaughter',
        'Step Grandfather', 'Step Grandmother',
        'Adoptive Father', 'Adoptive Mother', 'Adopted Son', 'Adopted Daughter', 'Adopted Sibling',
        'Godparent', 'Guardian', 'Ward', 'Family Friend',
        'Other', '',
      ];
      if (!member?.relation) return '';
      if (standard.includes(member.relation)) return member.relation;
      return 'Other';
    })(),
    custom_relation: (() => {
      const standard = [
        'Spouse', 'Husband', 'Wife',
        'Son', 'Daughter',
        'Father', 'Mother',
        'Brother', 'Sister', 'Half Brother', 'Half Sister',
        'Paternal Grandfather', 'Paternal Grandmother',
        'Maternal Grandfather', 'Maternal Grandmother',
        'Great Grandfather', 'Great Grandmother',
        'Grandson', 'Granddaughter',
        'Great Grandson', 'Great Granddaughter',
        'Paternal Uncle', 'Paternal Aunt', 'Maternal Uncle', 'Maternal Aunt',
        'Uncle', 'Aunt',
        'Nephew', 'Niece', 'Great Nephew', 'Great Niece',
        'First Cousin', 'Second Cousin', 'Cousin Once Removed', 'Step Cousin', 'Cousin',
        'Father-in-law', 'Mother-in-law',
        'Brother-in-law', 'Sister-in-law',
        'Co-Brother-in-law', 'Co-Sister-in-law',
        'Son-in-law', 'Daughter-in-law',
        'Grandson-in-law', 'Granddaughter-in-law',
        'Uncle-in-law', 'Aunt-in-law',
        'Nephew-in-law', 'Niece-in-law',
        'Cousin-in-law',
        'Great Uncle', 'Great Aunt',
        'Stepfather', 'Stepmother', 'Stepbrother', 'Stepsister', 'Stepson', 'Stepdaughter',
        'Step Grandfather', 'Step Grandmother',
        'Adoptive Father', 'Adoptive Mother', 'Adopted Son', 'Adopted Daughter', 'Adopted Sibling',
        'Godparent', 'Guardian', 'Ward', 'Family Friend',
        'Other', '',
      ];
      if (member?.relation && !standard.includes(member.relation)) return member.relation;
      return '';
    })(),
    gender: member?.gender || '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, []);

  const [matchedMembers, setMatchedMembers] = useState<Member[] | null>(null);
  const [showNotFoundPrompt, setShowNotFoundPrompt] = useState(false);

  const handleSubmit = async (e?: React.FormEvent, forceCreate = false) => {
    if (e) e.preventDefault();
    setIsSubmitting(true);
    try {
      let savedMember: Member;
      
      const payload = { ...formData };
      if (!isPrimary && payload.relation === 'Other') {
        payload.relation = payload.custom_relation;
      }
      // @ts-expect-error custom_relation is removed before sending to API
      delete payload.custom_relation;

      if (isEditing) {
        // Update existing family member
        savedMember = await ApiClient.put<Member>(`/members/family/${member!.id}`, payload);
        toast('Family member updated successfully!', 'success');
        onSaved(savedMember);
        onClose();
      } else {
        // Add new family member
        const query = forceCreate ? '?force=true' : '';
        const addPayload = {
          ...payload,
          ...(targetFamilyId ? { target_family_id: targetFamilyId } : {}),
          ...(targetMemberId ? { target_member_id: targetMemberId } : {}),
        };
        savedMember = await ApiClient.post<Member>(`/members/family${query}`, addPayload);
        
        // @ts-expect-error _pendingApproval added dynamically
        if (savedMember._pendingApproval) {
          toast('Member submitted for committee approval.', 'success');
        } else if (savedMember._merged) {
          toast('Families have been merged successfully.', 'success');
        } else {
          toast('Family member added successfully!', 'success');
        }
        onSaved(savedMember);
        onClose();
      }
    } catch (err: unknown) {
      const apiErr = err as { status?: number; data?: { matches?: Member[]; promptNew?: boolean }; message?: string };
      if (apiErr.status === 409 && apiErr.data) {
        if (apiErr.data.matches) {
          setMatchedMembers(apiErr.data.matches);
        } else if (apiErr.data.promptNew) {
          setShowNotFoundPrompt(true);
        }
      } else {
        const errorMessage = (err as Error).message || 'Failed to save family member';
        toast(errorMessage, 'error');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLinkMember = async (linkedMemberId: string) => {
    setIsSubmitting(true);
    try {
      const payload = { ...formData };
      if (!isPrimary && payload.relation === 'Other') {
        payload.relation = payload.custom_relation;
      }
      // @ts-expect-error -- custom_relation is a form-only field, removed before sending to API
      delete payload.custom_relation;
      
      const savedMember = await ApiClient.post<Member>('/members/family/link', {
        ...payload,
        member_id: linkedMemberId,
        ...(targetFamilyId ? { target_family_id: targetFamilyId } : {}),
        ...(targetMemberId ? { target_member_id: targetMemberId } : {}),
      });
      
      toast(isOtherFamily ? 'Member successfully linked to this family.' : 'Member successfully linked to your family.', 'success');
      onSaved(savedMember);
      onClose();
    } catch (err: unknown) {
      toast((err as Error).message || 'Failed to link member', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  if (showNotFoundPrompt) {
    return (
      <div className={styles.modalOverlay}>
        <div className={styles.modalContent} style={{ maxWidth: '500px' }}>
          <div className={styles.modalHeader}>
            <h2 className={styles.modalTitle}>Member Not Found</h2>
            <button className={styles.closeBtn} onClick={() => setShowNotFoundPrompt(false)}>
              <X size={20} />
            </button>
          </div>
          <div className={styles.infoAlert} style={{ background: '#eff6ff', borderColor: '#bfdbfe', color: '#1e3a8a', marginBottom: '20px' }}>
            {isCommittee
              ? 'We couldn\u2019t find this member in the directory. Would you like to create and add this new member directly?'
              : 'We couldn\u2019t find this member in the directory. Would you like to submit their details to the committee for approval to add a new member?'}
          </div>
          
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '24px' }}>
            <button 
              onClick={() => setShowNotFoundPrompt(false)}
              disabled={isSubmitting}
              style={{ background: 'transparent', color: 'var(--color-text-secondary)', border: '1px solid var(--color-border)', padding: '10px 20px', borderRadius: '6px', cursor: 'pointer', fontWeight: 500 }}
            >
              Cancel
            </button>
            <button 
              onClick={() => handleSubmit(undefined, true)}
              disabled={isSubmitting}
              style={{ background: 'var(--color-primary)', color: 'white', border: 'none', padding: '10px 20px', borderRadius: '6px', cursor: 'pointer', fontWeight: 500 }}
            >
              {isSubmitting ? 'Submitting...' : isCommittee ? 'Yes, Add New Member' : 'Yes, Submit for Approval'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (matchedMembers) {
    return (
      <div className={styles.modalOverlay}>
        <div className={styles.modalContent} style={{ maxWidth: '600px' }}>
          <div className={styles.modalHeader}>
            <h2 className={styles.modalTitle}>Is this what you&apos;re looking for?</h2>
            <button className={styles.closeBtn} onClick={() => setMatchedMembers(null)}>
              <X size={20} />
            </button>
          </div>
          <div className={styles.infoAlert} style={{ background: '#fffbeb', borderColor: '#fde68a', color: '#92400e', marginBottom: '16px' }}>
            We found {matchedMembers.length} member{matchedMembers.length > 1 ? 's' : ''} with a similar name. Do you want to link one of these existing profiles to {isOtherFamily ? 'this family' : 'your family'}, or {isCommittee ? 'add a brand new member' : 'ask the committee to add a brand new member'}?
          </div>
          
          <div style={{ maxHeight: '60vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '20px' }}>
            {matchedMembers.map((m: Member, index: number) => (
              <div key={m.id || index} style={{ border: '1px solid var(--color-border)', borderRadius: '8px', padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h3 style={{ margin: '0 0 4px 0', fontSize: '1.1rem' }}>{m.name}</h3>
                  <p style={{ margin: '0', fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>
                    {m.gender || 'Unknown gender'} • {m.current_place || 'Unknown location'}
                  </p>
                  {m.occupation && <p style={{ margin: '4px 0 0 0', fontSize: '0.85rem' }}>{m.occupation}</p>}
                </div>
                <button 
                  onClick={() => m.id && handleLinkMember(m.id)}
                  disabled={isSubmitting || !m.id}
                  style={{ background: 'var(--color-primary)', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: 500 }}
                >
                  {isSubmitting ? 'Linking...' : 'Yes, link this member'}
                </button>
              </div>
            ))}
          </div>
          
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--color-border)' }}>
            <button 
              onClick={() => handleSubmit(undefined, true)}
              disabled={isSubmitting}
              style={{ background: 'transparent', color: 'var(--color-text-secondary)', border: '1px solid var(--color-border)', padding: '10px 20px', borderRadius: '6px', cursor: 'pointer' }}
            >
              {isSubmitting ? 'Submitting...' : isCommittee ? 'No, create and add new member' : 'No, ask committee to add new member'}
            </button>
          </div>
        </div>
      </div>
    );
  }


  return (
    <div className={styles.modalOverlay}>
      <div className={styles.modalContent}>
        <div className={styles.modalHeader}>
          <h2 className={styles.modalTitle}>
            <UserPlus size={20} style={{ marginRight: '8px' }} />
            {isEditing ? 'Edit Family Member' : 'Add Family Member'}
          </h2>
          <button className={styles.closeBtn} onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className={styles.infoAlert} style={{ background: '#eff6ff', borderColor: '#bfdbfe' }}>
          <UserPlus size={18} style={{ color: '#2563eb', flexShrink: 0 }} />
          <p className={styles.alertText} style={{ color: '#1e40af' }}>
            {isEditing
              ? 'Update the details for this family member. Changes are saved directly.'
              : isOtherFamily
                ? 'Add a new member to this family. They will appear in their Family Dashboard.'
                : 'Add a new member to your family. They will appear in your Family Dashboard.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.formGroup}>
            <label className={styles.label}>First Name *</label>
            <input
              type="text"
              name="first_name"
              className={styles.input}
              value={formData.first_name}
              onChange={handleChange}
              placeholder="First Name"
              required
            />
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>Middle Name</label>
            <input
              type="text"
              name="middle_name"
              className={styles.input}
              value={formData.middle_name}
              onChange={handleChange}
              placeholder="Middle Name (Optional)"
            />
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>Last Name</label>
            <input
              type="text"
              name="last_name"
              className={styles.input}
              value={formData.last_name}
              onChange={handleChange}
              placeholder="Last Name"
            />
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>Occupation</label>
            <input
              type="text"
              name="occupation"
              className={styles.input}
              value={formData.occupation}
              onChange={handleChange}
              placeholder="e.g. Software Engineer"
            />
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>Marital Status</label>
            <select
              name="marital_status"
              className={styles.select}
              value={formData.marital_status}
              onChange={handleChange}
            >
              <option value="">Select Status</option>
              <option value="Single">Single</option>
              <option value="Married">Married</option>
              <option value="Widowed">Widowed</option>
              <option value="Separated">Separated</option>
            </select>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>Gender *</label>
            <select
              name="gender"
              className={styles.select}
              value={formData.gender}
              onChange={handleChange}
              required
            >
              <option value="">Select Gender</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>Current Residence (City)</label>
            <input
              type="text"
              name="current_place"
              className={styles.input}
              value={formData.current_place}
              onChange={handleChange}
              placeholder="e.g. Mumbai"
            />
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>Kutch Origin Town</label>
            <input
              type="text"
              name="kutch_town"
              className={styles.input}
              value={formData.kutch_town}
              onChange={handleChange}
              placeholder="e.g. Bhuj"
            />
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>Nukh</label>
            <input
              type="text"
              name="nukh"
              className={styles.input}
              value={formData.nukh}
              onChange={handleChange}
              placeholder="e.g. Bhimani"
            />
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>Birthplace</label>
            <input
              type="text"
              name="birthplace"
              className={styles.input}
              value={formData.birthplace}
              onChange={handleChange}
              placeholder="e.g. Nagpur"
            />
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>Email Address</label>
            <input
              type="email"
              name="email"
              className={styles.input}
              value={formData.email}
              onChange={handleChange}
              placeholder="e.g. name@example.com"
            />
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>Phone Number</label>
            <input
              type="text"
              name="contact_no"
              className={styles.input}
              value={formData.contact_no}
              onChange={handleChange}
              placeholder="e.g. +91 9876543210"
            />
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>WhatsApp Number</label>
            <input
              type="text"
              name="whatsapp"
              className={styles.input}
              value={formData.whatsapp}
              onChange={handleChange}
              placeholder="e.g. +91 9876543210"
            />
          </div>

          {!isPrimary && (
            <div className={styles.formGroup}>
              <label className={styles.label}>Relation to Primary Account *</label>
              <select
                name="relation"
                className={styles.select}
                value={formData.relation}
                onChange={handleChange}
                required
              >
                <option value="">Select Relation</option>

                <optgroup label="Spouse">
                  <option value="Spouse">Spouse</option>
                  <option value="Husband">Husband</option>
                  <option value="Wife">Wife</option>
                </optgroup>

                <optgroup label="Children">
                  <option value="Son">Son</option>
                  <option value="Daughter">Daughter</option>
                  <option value="Stepson">Stepson</option>
                  <option value="Stepdaughter">Stepdaughter</option>
                  <option value="Adopted Son">Adopted Son</option>
                  <option value="Adopted Daughter">Adopted Daughter</option>
                </optgroup>

                <optgroup label="Parents">
                  <option value="Father">Father</option>
                  <option value="Mother">Mother</option>
                  <option value="Stepfather">Stepfather</option>
                  <option value="Stepmother">Stepmother</option>
                  <option value="Adoptive Father">Adoptive Father</option>
                  <option value="Adoptive Mother">Adoptive Mother</option>
                </optgroup>

                <optgroup label="Siblings">
                  <option value="Brother">Brother</option>
                  <option value="Sister">Sister</option>
                  <option value="Half Brother">Half Brother</option>
                  <option value="Half Sister">Half Sister</option>
                  <option value="Stepbrother">Stepbrother</option>
                  <option value="Stepsister">Stepsister</option>
                  <option value="Adopted Sibling">Adopted Sibling</option>
                </optgroup>

                <optgroup label="Grandparents">
                  <option value="Paternal Grandfather">Paternal Grandfather (Father&apos;s Father)</option>
                  <option value="Paternal Grandmother">Paternal Grandmother (Father&apos;s Mother)</option>
                  <option value="Maternal Grandfather">Maternal Grandfather (Mother&apos;s Father)</option>
                  <option value="Maternal Grandmother">Maternal Grandmother (Mother&apos;s Mother)</option>
                  <option value="Step Grandfather">Step Grandfather</option>
                  <option value="Step Grandmother">Step Grandmother</option>
                </optgroup>

                <optgroup label="Great Grandparents">
                  <option value="Great Grandfather">Great Grandfather</option>
                  <option value="Great Grandmother">Great Grandmother</option>
                </optgroup>

                <optgroup label="Grandchildren">
                  <option value="Grandson">Grandson</option>
                  <option value="Granddaughter">Granddaughter</option>
                </optgroup>

                <optgroup label="Great Grandchildren">
                  <option value="Great Grandson">Great Grandson</option>
                  <option value="Great Granddaughter">Great Granddaughter</option>
                </optgroup>

                <optgroup label="Father's Side (Paternal)">
                  <option value="Paternal Uncle">Paternal Uncle (Father&apos;s Brother)</option>
                  <option value="Paternal Aunt">Paternal Aunt (Father&apos;s Sister)</option>
                </optgroup>

                <optgroup label="Mother's Side (Maternal)">
                  <option value="Maternal Uncle">Maternal Uncle (Mother&apos;s Brother)</option>
                  <option value="Maternal Aunt">Maternal Aunt (Mother&apos;s Sister)</option>
                </optgroup>

                <optgroup label="Uncle / Aunt (by marriage)">
                  <option value="Uncle">Uncle (by marriage)</option>
                  <option value="Aunt">Aunt (by marriage)</option>
                </optgroup>

                <optgroup label="Extended Ancestors">
                  <option value="Great Uncle">Great Uncle (Grandparent&apos;s Sibling)</option>
                  <option value="Great Aunt">Great Aunt (Grandparent&apos;s Sibling)</option>
                </optgroup>

                <optgroup label="Nephews & Nieces">
                  <option value="Nephew">Nephew</option>
                  <option value="Niece">Niece</option>
                  <option value="Great Nephew">Great Nephew</option>
                  <option value="Great Niece">Great Niece</option>
                </optgroup>

                <optgroup label="Cousins">
                  <option value="First Cousin">First Cousin</option>
                  <option value="Second Cousin">Second Cousin</option>
                  <option value="Cousin Once Removed">Cousin Once Removed</option>
                  <option value="Step Cousin">Step Cousin</option>
                  <option value="Cousin">Cousin (General)</option>
                </optgroup>

                <optgroup label="Parents-in-law">
                  <option value="Father-in-law">Father-in-law</option>
                  <option value="Mother-in-law">Mother-in-law</option>
                </optgroup>

                <optgroup label="Siblings-in-law">
                  <option value="Brother-in-law">Brother-in-law</option>
                  <option value="Sister-in-law">Sister-in-law</option>
                  <option value="Co-Brother-in-law">Co-Brother-in-law (Spouse&apos;s Brother&apos;s Wife&apos;s Brother)</option>
                  <option value="Co-Sister-in-law">Co-Sister-in-law (Spouse&apos;s Sister&apos;s Husband&apos;s Sister)</option>
                </optgroup>

                <optgroup label="Children-in-law">
                  <option value="Son-in-law">Son-in-law</option>
                  <option value="Daughter-in-law">Daughter-in-law</option>
                  <option value="Nephew-in-law">Nephew-in-law (Sibling&apos;s Son)</option>
                  <option value="Niece-in-law">Niece-in-law (Sibling&apos;s Daughter)</option>
                </optgroup>

                <optgroup label="Grandchildren-in-law">
                  <option value="Grandson-in-law">Grandson-in-law</option>
                  <option value="Granddaughter-in-law">Granddaughter-in-law</option>
                </optgroup>

                <optgroup label="Extended In-laws">
                  <option value="Uncle-in-law">Uncle-in-law (Spouse&apos;s Uncle)</option>
                  <option value="Aunt-in-law">Aunt-in-law (Spouse&apos;s Aunt)</option>
                  <option value="Cousin-in-law">Cousin-in-law (Spouse&apos;s Cousin)</option>
                </optgroup>

                <optgroup label="Other Relations">
                  <option value="Godparent">Godparent</option>
                  <option value="Guardian">Guardian</option>
                  <option value="Ward">Ward</option>
                  <option value="Family Friend">Family Friend</option>
                  <option value="Other">Other</option>
                </optgroup>
              </select>
            </div>
          )}

          {!isPrimary && formData.relation === 'Other' && (
            <div className={styles.formGroup}>
              <label className={styles.label}>Specify Relation *</label>
              <input
                type="text"
                name="custom_relation"
                className={styles.input}
                value={formData.custom_relation}
                onChange={handleChange}
                placeholder="e.g. Cousin"
                required
              />
            </div>
          )}

          <div className={styles.modalFooter}>
            <button type="button" className={styles.cancelBtn} onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={styles.submitBtn} disabled={isSubmitting}>
              {isSubmitting
                ? 'Saving...'
                : isEditing
                  ? 'Save Changes'
                  : 'Add Member'}
              {!isSubmitting && <Save size={16} style={{ marginLeft: '8px' }} />}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
