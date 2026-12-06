import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { authenticateSupabase, createServerSupabase } from '@/lib/auth-server';
import { sanitizeObject } from '@/lib/sanitize';

// GET /api/members/family — list all members in the family (of logged-in user or specified memberId)
export async function GET(request: NextRequest) {
  try {
    const authResult = await authenticateSupabase(request);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status || 401 });
    }

    const { user } = authResult;
    const searchParams = request.nextUrl.searchParams;
    const queryMemberId = searchParams.get('memberId');

    let familyId = user.family_id;
    const supabase = createServerSupabase();

    if (queryMemberId) {
      const { data: targetMember, error: findError } = await supabase
        .from('members')
        .select('family_id')
        .eq('id', queryMemberId)
        .single();
      
      if (findError || !targetMember) {
        return NextResponse.json({ error: 'Target member not found' }, { status: 404 });
      }
      familyId = targetMember.family_id;
    }

    if (!familyId) {
      return NextResponse.json({ members: [] });
    }

    const { data: members, error } = await supabase
      .from('members')
      .select('*')
      .eq('family_id', familyId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error fetching family members:', error);
      return NextResponse.json({ error: 'Failed to fetch family members' }, { status: 500 });
    }

    const isCommittee = user.role === 'admin' || user.role === 'committee';
    const isOwnFamily = !!user.family_id && familyId === user.family_id;

    const result = (members || []).map((m: any /* eslint-disable-line @typescript-eslint/no-explicit-any */) => {
      const isPublic = m.contact_visibility === 'public' || isOwnFamily || isCommittee;
      return {
        ...m,
        name: `${m.first_name || ''} ${m.middle_name || ''} ${m.last_name || ''}`.replace(/\s+/g, ' ').trim(),
        // Strip internal placeholder emails
        email: isPublic ? (m.email?.includes('@kvonagpur.com') ? '' : (m.email || '')) : '',
        contact_no: isPublic ? (m.contact_no || '') : '',
        contact_numbers: isPublic ? (m.contact_numbers || []) : [],
        whatsapp: isPublic ? (m.whatsapp || '') : '',
      };
    });

    return NextResponse.json({ members: result });
  } catch (error: unknown) {
    console.error('Error in GET /api/members/family:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

// Canonical relation groups for easier matching
const PARENT_RELS = ['father', 'mother', 'stepfather', 'stepmother', 'adoptive father', 'adoptive mother'];
const CHILD_RELS = ['son', 'daughter', 'stepson', 'stepdaughter', 'adopted son', 'adopted daughter'];
const SIBLING_RELS = ['brother', 'sister', 'half brother', 'half sister', 'stepbrother', 'stepsister', 'adopted sibling'];
const SPOUSE_RELS = ['spouse', 'husband', 'wife'];
const GRANDPARENT_RELS = ['paternal grandfather', 'paternal grandmother', 'maternal grandfather', 'maternal grandmother', 'great grandfather', 'great grandmother', 'step grandfather', 'step grandmother'];
const GRANDCHILD_RELS = ['grandson', 'granddaughter', 'great grandson', 'great granddaughter'];
const UNCLE_AUNT_RELS = ['uncle', 'aunt', 'paternal uncle', 'paternal aunt', 'maternal uncle', 'maternal aunt', 'great uncle', 'great aunt'];
const NEPHEW_NIECE_RELS = ['nephew', 'niece', 'great nephew', 'great niece'];
const IN_LAW_PARENT_RELS = ['father-in-law', 'mother-in-law'];
const IN_LAW_CHILD_RELS = ['son-in-law', 'daughter-in-law', 'grandson-in-law', 'granddaughter-in-law'];
const IN_LAW_SIBLING_RELS = ['brother-in-law', 'sister-in-law'];
const COUSIN_RELS = ['cousin', 'first cousin', 'second cousin', 'cousin once removed', 'step cousin'];

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function isMale(rel: string) {
  return ['father', 'stepfather', 'adoptive father', 'son', 'stepson', 'adopted son', 'brother', 'half brother', 'stepbrother', 'husband', 'paternal grandfather', 'maternal grandfather', 'great grandfather', 'step grandfather', 'grandson', 'great grandson', 'uncle', 'paternal uncle', 'maternal uncle', 'great uncle', 'nephew', 'great nephew', 'father-in-law', 'son-in-law', 'grandson-in-law', 'brother-in-law', 'cousin', 'first cousin'].includes(rel.toLowerCase());
}

// Gender-aware sibling result
function sibling(gB: string) { return gB === 'female' ? 'Sister' : 'Brother'; }
function parent(gB: string) { return gB === 'female' ? 'Mother' : 'Father'; }
function child(gB: string) { return gB === 'female' ? 'Daughter' : 'Son'; }
function grandparent(gB: string, paternal = false) { 
  const side = paternal ? 'Paternal ' : '';
  return gB === 'female' ? `${side}Grandmother` : `${side}Grandfather`; 
}
function grandchild(gB: string) { return gB === 'female' ? 'Granddaughter' : 'Grandson'; }
function unclAunt(gB: string) { return gB === 'female' ? 'Aunt' : 'Uncle'; }
function nephNiece(gB: string) { return gB === 'female' ? 'Niece' : 'Nephew'; }
function inlawParent(gB: string) { return gB === 'female' ? 'Mother-in-law' : 'Father-in-law'; }
function inlawChild(gB: string) { return gB === 'female' ? 'Daughter-in-law' : 'Son-in-law'; }
function inlawSibling(gB: string) { return gB === 'female' ? 'Sister-in-law' : 'Brother-in-law'; }
function spouseStr(gB: string) { return gB === 'female' ? 'Wife' : 'Husband'; }

// Helper to determine the inverse of a relation relative to self
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function determineInverseRelation(relation: string, genderSelf?: string): string {
  const rel = (relation || '').trim().toLowerCase();
  const selfG = (genderSelf || '').trim().toLowerCase();

  if (SPOUSE_RELS.includes(rel)) return spouseStr(selfG);
  if (CHILD_RELS.includes(rel)) return parent(selfG);
  if (PARENT_RELS.includes(rel)) return child(selfG);
  if (SIBLING_RELS.includes(rel)) return sibling(selfG);
  if (IN_LAW_CHILD_RELS.includes(rel)) return inlawParent(selfG);
  if (IN_LAW_PARENT_RELS.includes(rel)) return inlawChild(selfG);
  if (IN_LAW_SIBLING_RELS.includes(rel)) return inlawSibling(selfG);
  if (GRANDPARENT_RELS.includes(rel)) return grandchild(selfG);
  if (GRANDCHILD_RELS.includes(rel)) return grandparent(selfG);
  if (UNCLE_AUNT_RELS.includes(rel)) return nephNiece(selfG);
  if (NEPHEW_NIECE_RELS.includes(rel)) return unclAunt(selfG);
  if (COUSIN_RELS.includes(rel)) return 'Cousin';

  return 'other';
}

// Helper to determine the chained relationship (B to X, then X is A's what, what is B to A?)
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function determineChainedRelation(
  relBtoX: string,
  relXtoA: string,
  genderB?: string
): string {
  const bx = (relBtoX || '').trim().toLowerCase();
  const xa = (relXtoA || '').trim().toLowerCase();
  const gB = (genderB || '').trim().toLowerCase();

  if (!xa || xa === 'self') {
    return bx.charAt(0).toUpperCase() + bx.slice(1);
  }

  // --- X is A's PARENT ---
  if (PARENT_RELS.includes(xa)) {
    if (SPOUSE_RELS.includes(bx)) return parent(gB);
    if (CHILD_RELS.includes(bx)) return sibling(gB);
    if (SIBLING_RELS.includes(bx)) return inlawSibling(gB);
    if (UNCLE_AUNT_RELS.includes(bx)) return inlawSibling(gB);
    if (GRANDPARENT_RELS.includes(bx)) return grandparent(gB);
    if (COUSIN_RELS.includes(bx)) return 'Cousin';
    if (NEPHEW_NIECE_RELS.includes(bx)) return 'Cousin';
  }

  // --- X is A's CHILD ---
  if (CHILD_RELS.includes(xa)) {
    if (SPOUSE_RELS.includes(bx)) return inlawChild(gB);
    if (CHILD_RELS.includes(bx)) return grandchild(gB);
    if (SIBLING_RELS.includes(bx)) return child(gB);
    if (PARENT_RELS.includes(bx)) return spouseStr(gB);
  }

  // --- X is A's SPOUSE ---
  if (SPOUSE_RELS.includes(xa)) {
    if (CHILD_RELS.includes(bx)) return child(gB);
    if (PARENT_RELS.includes(bx)) return inlawParent(gB);
    if (SIBLING_RELS.includes(bx)) return inlawSibling(gB);
    if (UNCLE_AUNT_RELS.includes(bx)) return inlawSibling(gB);
    if (NEPHEW_NIECE_RELS.includes(bx)) return inlawSibling(gB);
  }

  // --- X is A's SIBLING ---
  if (SIBLING_RELS.includes(xa)) {
    if (SIBLING_RELS.includes(bx)) return sibling(gB);
    if (PARENT_RELS.includes(bx)) return parent(gB);
    if (CHILD_RELS.includes(bx)) return nephNiece(gB);
    if (SPOUSE_RELS.includes(bx)) return inlawSibling(gB);
    if (COUSIN_RELS.includes(bx)) return 'Cousin';
  }

  // --- X is A's GRANDPARENT ---
  if (GRANDPARENT_RELS.includes(xa)) {
    if (CHILD_RELS.includes(bx) || PARENT_RELS.includes(bx)) return parent(gB);
    if (GRANDCHILD_RELS.includes(bx)) return grandparent(gB);
    if (SIBLING_RELS.includes(bx)) return 'Great Uncle / Great Aunt';
    if (SPOUSE_RELS.includes(bx)) return grandparent(gB);
  }

  // --- X is A's GRANDCHILD ---
  if (GRANDCHILD_RELS.includes(xa)) {
    if (PARENT_RELS.includes(bx)) return grandparent(gB);
    if (CHILD_RELS.includes(bx)) return 'Great Grandparent';
    if (SIBLING_RELS.includes(bx)) return grandchild(gB);
  }

  // --- X is A's PARENT-IN-LAW ---
  if (IN_LAW_PARENT_RELS.includes(xa)) {
    if (CHILD_RELS.includes(bx)) return inlawSibling(gB);
    if (SPOUSE_RELS.includes(bx)) return inlawChild(gB);
    if (SIBLING_RELS.includes(bx)) return inlawSibling(gB);
  }

  // --- X is A's CHILD-IN-LAW ---
  if (IN_LAW_CHILD_RELS.includes(xa)) {
    if (SIBLING_RELS.includes(bx)) return inlawSibling(gB);
    if (CHILD_RELS.includes(bx)) return grandchild(gB);
    if (PARENT_RELS.includes(bx)) return inlawParent(gB);
  }

  // --- X is A's SIBLING-IN-LAW ---
  if (IN_LAW_SIBLING_RELS.includes(xa)) {
    if (SPOUSE_RELS.includes(bx)) return inlawSibling(gB);
    if (SIBLING_RELS.includes(bx)) return inlawSibling(gB);
    if (PARENT_RELS.includes(bx)) return inlawParent(gB);
    if (CHILD_RELS.includes(bx)) return nephNiece(gB);
  }

  // --- X is A's UNCLE/AUNT ---
  if (UNCLE_AUNT_RELS.includes(xa)) {
    if (PARENT_RELS.includes(bx)) return 'Great Grandparent';
    if (CHILD_RELS.includes(bx)) return 'First Cousin';
    if (SIBLING_RELS.includes(bx)) return unclAunt(gB);
    if (SPOUSE_RELS.includes(bx)) return unclAunt(gB);
  }

  // --- X is A's NEPHEW/NIECE ---
  if (NEPHEW_NIECE_RELS.includes(xa)) {
    if (PARENT_RELS.includes(bx)) return sibling(gB);
    if (SIBLING_RELS.includes(bx)) return parent(gB);
    if (CHILD_RELS.includes(bx)) return nephNiece(gB);
  }

  // --- X is A's COUSIN ---
  if (COUSIN_RELS.includes(xa)) {
    if (PARENT_RELS.includes(bx)) return unclAunt(gB);
    if (SIBLING_RELS.includes(bx)) return 'Cousin';
    if (CHILD_RELS.includes(bx)) return 'Cousin Once Removed';
  }

  if (bx) return bx.charAt(0).toUpperCase() + bx.slice(1);
  return 'Family Member';
}


// POST /api/members/family — add a new member to the logged-in user's family (or another family if committee/admin)
export async function POST(request: NextRequest) {
  try {
    const authResult = await authenticateSupabase(request);
    if (authResult.error) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status || 401 });
    }

    const { user } = authResult;
    const body = await request.json().catch(() => null);
    if (!body || !body.first_name) {
      return NextResponse.json({ error: 'first_name is required.' }, { status: 400 });
    }

    const isCommittee = user.role === 'admin' || user.role === 'committee';
    const requestedFamilyId = body.target_family_id ? String(body.target_family_id) : null;
    const requestedMemberId = body.target_member_id ? String(body.target_member_id) : null;

    const supabase = createServerSupabase();
    let targetFamilyId = user.family_id;

    if (requestedFamilyId && requestedFamilyId !== user.family_id) {
      if (!isCommittee) {
        return NextResponse.json({ error: 'Forbidden: you can only add members to your own family.' }, { status: 403 });
      }
      targetFamilyId = requestedFamilyId;
    } else if (requestedMemberId && requestedMemberId !== user.member_id) {
      if (!isCommittee) {
        return NextResponse.json({ error: 'Forbidden: you can only add members to your own family.' }, { status: 403 });
      }
      const { data: anchorMember, error: anchorErr } = await supabase
        .from('members')
        .select('id, family_id, first_name, middle_name, last_name')
        .eq('id', requestedMemberId)
        .single();

      if (anchorErr || !anchorMember) {
        return NextResponse.json({ error: 'Target member not found.' }, { status: 404 });
      }

      if (anchorMember.family_id) {
        targetFamilyId = anchorMember.family_id;
      } else {
        // Solo member without a family_id yet — create a family record for them first
        const fullName = `${anchorMember.first_name || ''} ${anchorMember.middle_name || ''} ${anchorMember.last_name || ''}`.replace(/\s+/g, ' ').trim();
        const { data: newFamily, error: famErr } = await supabase
          .from('families')
          .insert({ name: `${fullName || 'Unknown'} Family` })
          .select('id')
          .single();

        if (famErr || !newFamily) {
          console.error('Failed to create family for target member:', famErr);
          return NextResponse.json({ error: 'Failed to create family for target member.' }, { status: 500 });
        }

        const { error: linkErr } = await supabase
          .from('members')
          .update({ family_id: newFamily.id })
          .eq('id', anchorMember.id);

        if (linkErr) {
          console.error('Failed to link target member to family:', linkErr);
          return NextResponse.json({ error: 'Failed to assign family to target member.' }, { status: 500 });
        }

        targetFamilyId = newFamily.id;
      }
    }

    if (!targetFamilyId) {
      return NextResponse.json({ error: 'Target member is not linked to a family yet.' }, { status: 400 });
    }

    const allowedFields = ['first_name', 'middle_name', 'last_name', 'occupation', 'marital_status', 'current_place', 'kutch_town', 'nukh', 'birthplace', 'email', 'contact_numbers', 'contact_visibility', 'relation', 'gender'];
    const insertData: Record<string, unknown> = {
      family_id: targetFamilyId,
      active: true,
      contact_visibility: 'private',
    };
    for (const key of allowedFields) {
      if (body[key] !== undefined) {
        insertData[key] = body[key];
      }
    }

    // Map contact_no (single string from UI) → contact_numbers (TEXT[] in DB)
    if (body['contact_no'] !== undefined && body['contact_no'] !== null) {
      const num = String(body['contact_no']).trim();
      insertData['contact_numbers'] = num ? [num] : [];
    }

    const sanitizedData = sanitizeObject(insertData);
    const forceCreate = request.nextUrl.searchParams.get('force') === 'true';

    // 1. Check for duplicates if NOT forcing creation
    if (!forceCreate) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let matchedMembers: any[] = [];

      // Check Name (First Name + Middle Name starts with or matches first word)
      if (body.first_name) {
        const fName = String(body.first_name).trim();
        let mNameFirstWord = '';
        if (body.middle_name) {
          mNameFirstWord = String(body.middle_name).trim().split(/\s+/)[0];
        }

        let nameQuery = supabase.from('members').select('*').ilike('first_name', fName);
        if (mNameFirstWord) {
          nameQuery = nameQuery.ilike('middle_name', `${mNameFirstWord}%`);
        } else {
          nameQuery = nameQuery.is('middle_name', null);
        }
        
        const { data } = await nameQuery;
        if (data) matchedMembers.push(...data);
      }

      // Deduplicate matches
      const uniqueMatches = new Map();
      matchedMembers.forEach(m => {
        // Exclude members already in this target family!
        if (m.family_id !== targetFamilyId) {
          if (!uniqueMatches.has(m.id)) uniqueMatches.set(m.id, m);
        }
      });
      matchedMembers = Array.from(uniqueMatches.values());

      if (matchedMembers.length > 0) {
        const formattedMatches = matchedMembers.map(m => ({
          ...m,
          name: `${m.first_name || ''} ${m.middle_name || ''} ${m.last_name || ''}`.replace(/\s+/g, ' ').trim()
        }));
        return NextResponse.json({ matches: formattedMatches }, { status: 409 });
      } else {
        // No match found - Prompt to ask committee
        return NextResponse.json({ promptNew: true, message: 'Member does not exist in database.' }, { status: 409 });
      }
    }

    // 2. Insert member (Active if committee, pending if regular member)
    sanitizedData.active = isCommittee ? true : false;

    const { data: newMember, error } = await supabase
      .from('members')
      .insert(sanitizedData)
      .select('*')
      .single();

    if (error) {
      console.error('Error adding family member:', error);
      return NextResponse.json({ error: 'Failed to add family member.', detail: error.message }, { status: 500 });
    }

    const finalMember = {
      ...newMember,
      name: `${newMember.first_name || ''} ${newMember.middle_name || ''} ${newMember.last_name || ''}`.replace(/\s+/g, ' ').trim(),
      _pendingApproval: !isCommittee
    };

    // 3. Send notification ONLY to active committee/admin members if pending
    if (!isCommittee) {
      const { data: committeeProfiles } = await supabase
        .from('profiles')
        .select('id')
        .in('role', ['admin', 'committee'])
        .eq('is_active', true);
      if (committeeProfiles && committeeProfiles.length > 0) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const notifs = committeeProfiles.map((a: any) => ({
          user_id: a.id,
          type: 'approval',
          title: 'New Member Approval Request',
          message: `A new member "${finalMember.name}" has been added by someone in their family. Please review and approve.`,
          link: '/dashboard?tab=approvals'
        }));
        await supabase.from('notifications').insert(notifs);
      }
    }

    return NextResponse.json(finalMember);
  } catch (error: unknown) {
    console.error('Error in POST /api/members/family:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
