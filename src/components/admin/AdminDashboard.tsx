'use client';
import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { 
  Users, Calendar, 
  Search, Download, UserPlus, ClipboardList, 
  ShieldCheck, Pencil, MoreVertical, Plus, Trash2, X, MapPin, Activity, CheckCircle2, Home, Filter, UserCheck, UserX, Clock
} from 'lucide-react';
import styles from './AdminDashboard.module.css';
import Footer from '@/components/layout/Footer/Footer';
import MemberFormModal from './MemberFormModal';
import Navbar from '@/components/layout/Navbar/Navbar';
import EmptyState from '@/components/ui/EmptyState/EmptyState';
import { useToast } from '@/components/ui/Toast/ToastProvider';
import { ApiClient } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { MemberGrowthChart, OverviewRingChart } from './AdminCharts';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

const avatarColors = ['#8B1A1A', '#C8956C', '#2D5F8B', '#4A7C59', '#7B5EA7'];

interface MemberAdmin {
  id: string;
  name?: string;
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  contact_no?: string;
  email: string;
  email_verified?: boolean;
  occupation?: string;
  current_place?: string;
  active: boolean;
  profile_complete?: boolean;
  createdAt?: string;
  created_at?: string;
  updated_at?: string;
  contact_numbers?: string[];
  role?: string;
  family_id?: string;
  relation?: string;
}

interface PendingMember {
  id: string;
  name: string;
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  email?: string;
  occupation?: string;
  current_place?: string;
  contact_numbers?: string[];
  family_id?: string;
  relation?: string;
  created_at?: string;
}

interface EventItem {
  id: string;
  title: string;
  date: string;
  time: string;
  location: string;
  description: string;
}

const FloatingLabelInput = ({ label, type = 'text', value, onChange, placeholder, isValid }: any /* eslint-disable-line @typescript-eslint/no-explicit-any */) => {
  const [focused, setFocused] = useState(false);
  const hasInteracted = value.length > 0;
  
  let borderColor = 'var(--color-border)';
  if (focused) borderColor = 'var(--color-focus-outline)';
  else if (hasInteracted && isValid) borderColor = 'var(--color-status-verified)';
  else if (hasInteracted && !isValid) borderColor = 'var(--color-status-danger)';

  return (
    <div style={{ position: 'relative' }}>
      <div style={{
        position: 'absolute',
        top: focused || value ? '-8px' : '12px',
        left: '12px',
        background: 'var(--color-bg-card)',
        padding: '0 4px',
        fontSize: focused || value ? '0.75rem' : '0.9375rem',
        color: focused ? 'var(--color-focus-outline)' : 'var(--color-text-muted)',
        transition: 'top 160ms cubic-bezier(0.22, 1, 0.36, 1), font-size 160ms cubic-bezier(0.22, 1, 0.36, 1), color 160ms cubic-bezier(0.22, 1, 0.36, 1)',
        pointerEvents: 'none',
        zIndex: 2,
        fontWeight: focused || value ? 500 : 400
      }}>
        {label}
      </div>
      <input
        type={type}
        value={value}
        onChange={onChange}
        placeholder={focused ? placeholder : ''}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          width: '100%',
          padding: '12px 16px',
          border: '1px solid',
          borderColor,
          borderRadius: '8px',
          fontSize: '0.9375rem',
          outline: 'none',
          boxShadow: focused ? '0 0 0 3px var(--color-focus-ring)' : 'none',
          background: hasInteracted && isValid && !focused ? 'var(--color-status-verified-bg)' : 'var(--color-bg-input)',
          color: 'var(--color-text-primary)',
          transition: 'border-color 150ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 150ms cubic-bezier(0.22, 1, 0.36, 1)',
          boxSizing: 'border-box'
        }}
      />
    </div>
  );
};

export default function AdminDashboard() {
  const [membersPage, setMembersPage] = useState<MemberAdmin[]>([]);
  const [memberCount, setMemberCount] = useState<number>(0);
  const [memberPage, setMemberPage] = useState<number>(1);
  const [memberPerPage, setMemberPerPage] = useState<number>(50);
  const [totalMemberCount, setTotalMemberCount] = useState<number>(0);
  const [pendingMembers, setPendingMembers] = useState<PendingMember[]>([]);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<MemberAdmin | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filterOption, setFilterOption] = useState<'all' | 'updated' | 'not_updated' | 'member' | 'committee'>('all');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  
  const [events, setEvents] = useState<EventItem[]>([]);
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [eventForm, setEventForm] = useState({ title: '', date: '', time: '', location: '', description: '' });
  const [activeTab, setActiveTab] = useState<'members' | 'events' | 'approvals'>('members');
  const searchParams = useSearchParams();
  
  const router = useRouter();
  const { toast } = useToast();
  const { role, logout, isLoading } = useAuth();
  const isLoggingOut = useRef(false);

  // Read ?tab=approvals from URL on mount
  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab === 'approvals' || tab === 'events' || tab === 'members') {
      setActiveTab(tab);
    }
  }, [searchParams]);

  // Protect Admin Route — skip during active logout
  useEffect(() => {
    if (isLoggingOut.current) return;
    if (!isLoading && role !== 'admin' && role !== 'committee') {
      router.push('/login');
    }
  }, [isLoading, role, router]);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const lastFetchRef = useRef<number>(0);

  // Unified fast data loader using /admin/dashboard
  const loadDashboardData = useCallback(async (force = false) => {
    // Throttle window focus re-fetches to max once per 30s unless forced
    const now = Date.now();
    if (!force && lastFetchRef.current > 0 && now - lastFetchRef.current < 30000) {
      return;
    }
    lastFetchRef.current = now;

    try {
      const data = await ApiClient.get<{
        totalMemberCount: number;
        events: EventItem[];
        pendingMembers: PendingMember[];
      }>('/admin/dashboard');

      setTotalMemberCount(data.totalMemberCount);
      setEvents(data.events || []);
      setPendingMembers(data.pendingMembers || []);
    } catch (err: unknown) {
      toast((err as Error).message || 'Failed to load dashboard data', 'error');
    }
  }, [toast]);

  // Fetch one page of members for the table (server-side pagination)
  const memberRequestRef = useRef(0);
  const refreshMemberPage = useCallback(async () => {
    const requestId = ++memberRequestRef.current;
    try {
      const params: Record<string, string | number> = {
        page: memberPage,
        limit: memberPerPage,
        filter: filterOption,
      };
      if (debouncedSearch) params.search = debouncedSearch;

      const data = await ApiClient.get<{ count: number; members: MemberAdmin[] }>('/admin/members', params);
      // Ignore responses from older requests so slow replies do not overwrite newer results
      if (requestId !== memberRequestRef.current) return;
      setMemberCount(data.count || 0);
      setMembersPage(data.members || []);
    } catch (err: unknown) {
      if (requestId !== memberRequestRef.current) return;
      toast((err as Error).message || 'Failed to load members', 'error');
    }
  }, [memberPage, memberPerPage, filterOption, debouncedSearch, toast]);

  useEffect(() => {
    refreshMemberPage();
  }, [refreshMemberPage]);

  // Go back to the first page when search, filter or page size changes
  useEffect(() => {
    setMemberPage(1);
  }, [debouncedSearch, filterOption, memberPerPage]);

  useEffect(() => {
    loadDashboardData(true);

    const handleFocus = () => loadDashboardData(false);
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [loadDashboardData]);

  // If the user arrived via the Google OAuth flow, intercept back navigation
  // so the account picker isn't exposed in history and user can confirm logout.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const authMethod = localStorage.getItem('kjo_auth_method');
    if (authMethod !== 'google') return;

    try { window.history.pushState(null, '', window.location.href); } catch {}

    const handlePop = async () => {
      const confirmed = window.confirm('Do you want to log out and leave this page?');
      if (confirmed) {
        await logout();
        window.location.replace('/home');
      } else {
        // push state back so user stays on the page
        try { window.history.pushState(null, '', window.location.href); } catch {}
      }
    };

    window.addEventListener('popstate', handlePop);
    // clear the flag (only need to do this once per login)
    localStorage.removeItem('kjo_auth_method');

    return () => window.removeEventListener('popstate', handlePop);
  }, [logout]);



  const handleExportCSV = () => {
    // Basic mock export
    toast('Exporting Directory Data... Feature coming soon matching filters.', 'success');
  };


  const handleAddMember = async (newMember: { first_name: string; middle_name: string; last_name: string }) => {
    try {
      if (editingMember) {
        // Edit path: send name fields only (admin can update other fields separately)
        await ApiClient.put(`/admin/members/${editingMember.id}`, {
          first_name: newMember.first_name,
          middle_name: newMember.middle_name,
          last_name: newMember.last_name,
        });
        toast('Member updated successfully', 'success');
      } else {
        // Create path: only name fields required — backend auto-generates credentials
        const created = await ApiClient.post<{ _username?: string }>('/admin/members', {
          first_name: newMember.first_name,
          middle_name: newMember.middle_name,
          last_name: newMember.last_name,
          active: true,
        });
        const username = created._username || `${newMember.first_name}${newMember.middle_name}_${newMember.last_name}`.toLowerCase().replace(/[^a-z0-9_]/g, '');
        toast(`Member added! Login: ${username} / Password: ${username}`, 'success');
      }
      setIsModalOpen(false);
      setEditingMember(null);
      // Re-fetch members and count

      await loadDashboardData(true);
      await refreshMemberPage();
    } catch (err: unknown) {
      toast((err as Error).message || `Failed to ${editingMember ? 'update' : 'create'} member`, 'error');
    }
  };

  const handleToggleRole = async (memberId: string, currentRole?: string) => {
    try {
      const newRole = currentRole === 'committee' ? 'member' : 'committee';
      await ApiClient.put(`/admin/members/${memberId}`, { role: newRole });
      toast(`Role updated to ${newRole}`, 'success');
      setOpenMenuId(null);
      await loadDashboardData(true);
      await refreshMemberPage();
    } catch (err: unknown) {
      toast((err as Error).message || 'Failed to update role', 'error');
    }
  };

  const handleDeleteMember = async (memberId: string, memberName?: string) => {
    if (!window.confirm(`Are you sure you want to delete ${memberName || 'this member'}? This action cannot be undone.`)) {
      return;
    }
    try {
      await ApiClient.delete(`/admin/members/${memberId}`);
      toast('Member deleted successfully', 'success');
      setOpenMenuId(null);
      await loadDashboardData(true);
      await refreshMemberPage();
    } catch (err: unknown) {
      toast((err as Error).message || 'Failed to delete member', 'error');
    }
  };

  const openCreateEvent = () => {
    setEditingEvent(null);
    setEventForm({ title: '', date: '', time: '', location: '', description: '' });
    setIsEventModalOpen(true);
  };

  const openEditEvent = (event: EventItem) => {
    setEditingEvent(event);
    setEventForm({ title: event.title, date: event.date, time: event.time || '', location: event.location || '', description: event.description || '' });
    setIsEventModalOpen(true);
  };

  const handleSaveEvent = async () => {
    if (!eventForm.title || !eventForm.date) {
      toast('Please fill in at least the event title and date.', 'error');
      return;
    }
    try {
      if (editingEvent) {
        await ApiClient.put<EventItem>(`/events/${editingEvent.id}`, {
          title: eventForm.title,
          date: eventForm.date,
          time: eventForm.time,
          location: eventForm.location,
          description: eventForm.description,
        });
        toast('Event updated successfully.', 'success');
      } else {
        await ApiClient.post<EventItem>('/events', {
          title: eventForm.title,
          date: eventForm.date,
          time: eventForm.time,
          location: eventForm.location,
          description: eventForm.description,
          is_public: true,
        });
        toast('Event created successfully.', 'success');
      }
      setIsEventModalOpen(false);
      setEditingEvent(null);
      await loadDashboardData(true);
    } catch (err: unknown) {
      toast((err as Error).message || 'Failed to save event.', 'error');
    }
  };

  const handleApproveMember = async (memberId: string, memberName: string) => {
    setApprovingId(memberId);
    try {
      await ApiClient.put(`/admin/members/${memberId}`, { active: true });
      toast(`${memberName} has been approved and added to the directory.`, 'success');
      setPendingMembers(prev => prev.filter(m => m.id !== memberId));
      await loadDashboardData(true);
      await refreshMemberPage();
    } catch (err: unknown) {
      toast((err as Error).message || 'Failed to approve member', 'error');
    } finally {
      setApprovingId(null);
    }
  };

  const handleRejectMember = async (memberId: string, memberName: string) => {
    if (!window.confirm(`Reject and delete "${memberName}"? This cannot be undone.`)) return;
    setApprovingId(memberId);
    try {
      await ApiClient.delete(`/admin/members/${memberId}`);
      toast(`${memberName} has been rejected and removed.`, 'success');
      setPendingMembers(prev => prev.filter(m => m.id !== memberId));
    } catch (err: unknown) {
      toast((err as Error).message || 'Failed to reject member', 'error');
    } finally {
      setApprovingId(null);
    }
  };

  const handleDeleteEvent = async (id: string) => {
    try {
      await ApiClient.delete(`/events/${id}`);
      toast('Event deleted.', 'success');
      await loadDashboardData(true); 
    } catch (err: unknown) {
      toast((err as Error).message || 'Failed to delete event.', 'error');
    }
  };

  const checkIsProfileUpdated = useCallback((m: MemberAdmin) => {
    if (m.profile_complete) return true;
    if (m.email_verified) return true;
    if (m.updated_at && m.created_at) {
      const updatedTime = new Date(m.updated_at).getTime();
      const createdTime = new Date(m.created_at).getTime();
      if (updatedTime - createdTime > 1000) {
        return true;
      }
    }
    return false;
  }, []);

  const formedFamiliesCount = useMemo(() => {
    const counts = membersPage.reduce((acc, m) => {
      if (m.family_id) {
        acc[m.family_id] = (acc[m.family_id] || 0) + 1;
      }
      return acc;
    }, {} as Record<string, number>);
    return Object.values(counts).filter(count => count > 1).length;
  }, [membersPage]);

  const completedCount = useMemo(() => {
    return membersPage.filter(checkIsProfileUpdated).length;
  }, [membersPage, checkIsProfileUpdated]);

  const pendingCount = useMemo(() => {
    return membersPage.length - completedCount;
  }, [membersPage, completedCount]);

  const profileCompletionRate = useMemo(() => {
    return membersPage.length > 0 ? Math.round((completedCount / membersPage.length) * 100) : 0;
  }, [membersPage, completedCount]);

  const totalPages = Math.max(1, Math.ceil(memberCount / memberPerPage));
  const pageStart = memberCount === 0 ? 0 : (memberPage - 1) * memberPerPage + 1;
  const pageEnd = Math.min(memberPage * memberPerPage, memberCount);

  useGSAP(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    // Progressive stat card entrance
    gsap.fromTo(`.${styles.statCard}`,
      { y: 30, opacity: 0, scale: 0.97 },
      {
        y: 0, opacity: 1, scale: 1,
        duration: 0.8,
        stagger: 0.12,
        ease: 'expo.out',
        clearProps: 'transform,opacity'
      }
    );

    // Insight cards cascade after stats
    gsap.fromTo(`.${styles.insightCard}`,
      { y: 35, opacity: 0 },
      {
        y: 0, opacity: 1,
        duration: 0.85,
        delay: 0.35,
        stagger: 0.15,
        ease: 'power3.out',
        clearProps: 'transform,opacity'
      }
    );
  }, { dependencies: [activeTab] });

  if (isLoading || (role !== 'admin' && role !== 'committee')) {
    return <div style={{ padding: '4rem', textAlign: 'center' }}>Loading Workspace...</div>;
  }

  return (
    <div className={styles.adminLayout}>
      <Navbar variant="admin" activeLink="dashboard" />

      <div className={styles.mainContent}>
        {/* Tab Selector */}
        <div className={styles.tabContainer}>
          <button 
            className={`${styles.tabButton} ${activeTab === 'members' ? styles.tabButtonActive : ''}`}
            onClick={() => setActiveTab('members')}
          >
            <Users size={16} className={styles.tabIcon} />
            <span>Members Directory</span>
            <span className={styles.tabCount}>{totalMemberCount || memberCount}</span>
          </button>
          <button 
            className={`${styles.tabButton} ${activeTab === 'events' ? styles.tabButtonActive : ''}`}
            onClick={() => setActiveTab('events')}
          >
            <Calendar size={16} className={styles.tabIcon} />
            <span>Events Management</span>
            <span className={styles.tabCount}>{events.length}</span>
          </button>
          <button 
            className={`${styles.tabButton} ${activeTab === 'approvals' ? styles.tabButtonActive : ''}`}
            onClick={() => setActiveTab('approvals')}
            style={{ position: 'relative' }}
          >
            <Clock size={16} className={styles.tabIcon} />
            <span>New Member Approvals</span>
            <span 
              className={styles.tabCount}
              style={pendingMembers.length > 0 ? { backgroundColor: '#dc2626', color: '#fff' } : {}}
            >
              {pendingMembers.length}
            </span>
          </button>
        </div>

        {/* Summary Cards */}
        {activeTab === 'members' && (
        <div className={styles.dashboardStats}>
          <div className={styles.statCard}>
            <div className={styles.statCardHeader}>
              <div className={styles.statIconWrapper} style={{ backgroundColor: 'var(--color-bg-section-alt)' }}>
                <Users size={18} strokeWidth={1.5} color="var(--color-text-secondary)" />
              </div>
              <span className={`${styles.statTrend} ${styles.statTrendNeutral}`}>
                Directory
              </span>
            </div>
            <div className={styles.statValue}>{totalMemberCount || memberCount}</div>
            <div className={styles.statLabel}>Total Members Recorded</div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statCardHeader}>
              <div className={styles.statIconWrapper} style={{ backgroundColor: 'var(--color-bg-section-alt)' }}>
                <ShieldCheck size={18} strokeWidth={1.5} color="var(--color-text-secondary)" />
              </div>
              <span className={styles.statTrend}>
                {membersPage.length > 0 ? Math.round((membersPage.filter(m => m.active).length / membersPage.length) * 100) : 0}% active
              </span>
            </div>
            <div className={styles.statValue}>
              {membersPage.filter(m => m.active).length}
            </div>
            <div className={styles.statLabel}>Verified Community Members</div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statCardHeader}>
              <div className={styles.statIconWrapper} style={{ backgroundColor: 'var(--color-bg-section-alt)' }}>
                <Home size={18} strokeWidth={1.5} color="var(--color-text-secondary)" />
              </div>
            </div>
            <div className={styles.statValue}>
              {formedFamiliesCount}
            </div>
            <div className={styles.statLabel}>Registered Families</div>
          </div>

          <div className={styles.statCard}>
            <div className={styles.statCardHeader}>
              <div className={styles.statIconWrapper} style={{ backgroundColor: 'var(--color-bg-section-alt)' }}>
                <Activity size={18} strokeWidth={1.5} color="var(--color-text-secondary)" />
              </div>
            </div>
            <div className={styles.statValue}>
              {profileCompletionRate}%
            </div>
            <div className={styles.statLabel}>Profile Completion Rate</div>
          </div>
        </div>
        )}

        {/* Data Visualization */}
        {activeTab === 'members' && (
        <div className={styles.insightGrid}>
          
          <div className={`${styles.insightCard} ${styles.cardFull}`}>
            <h3 className={styles.insightTitle}>Community Growth</h3>
            <p style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)' }}>M-o-M new member registrations</p>
            <MemberGrowthChart members={membersPage} />
          </div>

          <div className={`${styles.insightCard} ${styles.cardHalf}`}>
            <h3 className={styles.insightTitle}>Profile Verification</h3>
            <p style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)' }}>Percentage of updated profiles in system</p>
            <OverviewRingChart 
              active={completedCount} 
              pending={pendingCount} 
            />
          </div>

        </div>
        )}

        {/* Dashboard Content — Members */}
        {activeTab === 'members' && (
        <div className={styles.dashboardContent}>
          {/* Page Header */}
          <div className={styles.pageHeader}>
            <div className={styles.pageHeaderTop}>
              <div>
                <p className={styles.pageLabel}>
                  <ClipboardList size={14} className={styles.pageLabelIcon} />
                  Samaj Repository
                </p>
                <h1 className={styles.pageTitle}>Member Directory</h1>
                <p className={styles.pageDescription}>
                  Manage and audit the complete heritage database of the
                  KVO Nagpur members. Professional records and
                  verified status tracking.
                </p>
              </div>
              <div className={styles.pageActions}>
                <button className={styles.actionBtn} onClick={() => { setEditingMember(null); setIsModalOpen(true); }}>
                  <UserPlus size={16} /> Add Member
                </button>
                <button className={styles.actionBtn} onClick={handleExportCSV}>
                  <Download size={16} /> Export Data
                </button>
              </div>
            </div>
          
          <div className={styles.searchContainer} style={{ display: 'flex', gap: '1rem', maxWidth: 'none', alignItems: 'center', flexWrap: 'wrap' }}>
            <div className={styles.searchInputWrapper} style={{ flex: 1, minWidth: '280px', maxWidth: '400px' }}>
              <Search size={18} className={styles.searchIcon} />
              <input
                type="text"
                placeholder="Search by name or email"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Filter size={18} style={{ color: 'var(--color-text-muted)' }} />
              <select
                value={filterOption}
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                onChange={(e) => setFilterOption(e.target.value as any)}
                style={{
                  padding: '10px 14px',
                  borderRadius: 'var(--radius-lg)',
                  border: '1px solid var(--color-border)',
                  backgroundColor: 'var(--color-bg-card)',
                  color: 'var(--color-text-primary)',
                  fontSize: '0.875rem',
                  outline: 'none',
                  cursor: 'pointer',
                  boxShadow: 'var(--shadow-sm)'
                }}
              >
                <option value="all">All Profiles</option>
                <option value="updated">Updated Profiles</option>
                <option value="not_updated">Not Updated Profiles</option>
                <option value="member">Regular Members</option>
                <option value="committee">Committee / Admins</option>
              </select>
            </div>
          </div>
        </div>

        <div className={styles.tableWrapper}>
            <div className={styles.dataTable} style={{ marginTop: '2rem' }}>
              <div className={styles.tableHeader}>
                <div className={styles.tableHeaderCell}>Member Details</div>
                <div className={styles.tableHeaderCell}>Mobile Number</div>
                <div className={styles.tableHeaderCell}>Profession</div>
                <div className={styles.tableHeaderCell}>Join Date</div>
                <div className={styles.tableHeaderCell}>Status</div>
                <div className={styles.tableHeaderCell}>Actions</div>
              </div>
            {membersPage.length > 0 ? (
              membersPage.map((member, index) => (
                <div key={member.id} className={styles.tableRow}>
                  <div className={styles.memberCell}>
                    <div
                      className={styles.memberAvatar}
                      style={{ backgroundColor: avatarColors[index % avatarColors.length] }}
                    >
                      {member.first_name?.[0] || member.name?.[0] || '?'}
                      {member.last_name?.[0] || ''}
                    </div>
                    <div>
                      <div className={styles.memberCellName}>
                        {member.name}
                        {member.role === 'committee' && <span className={styles.professionBadge} style={{marginLeft: '8px', backgroundColor: 'var(--color-primary-lightest)', color: 'var(--color-primary)'}}>Committee</span>}
                        {member.role === 'admin' && <span className={styles.professionBadge} style={{marginLeft: '8px', backgroundColor: 'var(--color-primary-lightest)', color: 'var(--color-primary-dark)'}}>Admin</span>}
                      </div>
                      <div className={styles.memberCellEmail} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        {member.email}
                        {member.email_verified && <CheckCircle2 size={12} color="#16a34a" />}
                      </div>
                    </div>
                  </div>
                  <div className={styles.tableCell}>
                    {member.contact_numbers?.length 
                      ? member.contact_numbers[0] 
                      : (member.contact_no || 'Not updated')}
                  </div>
                  <div className={styles.tableCell}>
                    <span className={styles.professionBadge}>{member.occupation || 'N/A'}</span>
                  </div>
                  <div className={styles.tableCell}>{member.createdAt ? member.createdAt.slice(0, 10) : 'Recent'}</div>
                  <div className={styles.tableCell}>
                    {(() => {
                      const isProfileUpdated = checkIsProfileUpdated(member);
                      return (
                        <span className={`${styles.statusBadge} ${isProfileUpdated ? styles.statusVerified : styles.statusPending}`}>
                          <span className={styles.statusDot} />
                          {isProfileUpdated ? 'UPDATED' : 'NOT UPDATED'}
                        </span>
                      );
                    })()}
                  </div>
                  <div style={{ position: 'relative' }}>
                    <button
                      className={styles.actionsBtn}
                      aria-label="More actions"
                      aria-expanded={openMenuId === member.id}
                      aria-haspopup="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMenuId(prev => prev === member.id ? null : member.id);
                      }}
                    >
                      <MoreVertical size={16} />
                    </button>
                    {openMenuId === member.id && (
                      <div 
                        ref={menuRef} 
                        className={`${styles.dropdownMenu} ${index >= membersPage.length - 2 && membersPage.length > 2 ? styles.dropdownMenuUp : ''}`}
                      >
                        <button
                          className={styles.dropdownItem}
                          onClick={() => {
                            setOpenMenuId(null);
                            setEditingMember(member);
                            setIsModalOpen(true);
                          }}
                        >
                          <Pencil size={14} /> Edit Member
                        </button>
                        <button
                          className={styles.dropdownItem}
                          onClick={() => {
                            setOpenMenuId(null);
                            router.push(`/directory/${member.id}`);
                          }}
                        >
                          <Users size={14} /> Manage Family &amp; Profile
                        </button>
                        {member.role !== 'admin' && (
                          <button
                            className={styles.dropdownItem}
                            onClick={() => handleToggleRole(member.id, member.role)}
                          >
                            <ShieldCheck size={14} /> 
                            {member.role === 'committee' ? 'Make Regular Member' : 'Make Committee Member'}
                          </button>
                        )}
                        <button
                          className={`${styles.dropdownItem} ${styles.dropdownItemDanger}`}
                          onClick={() => {
                            setOpenMenuId(null);
                            handleDeleteMember(member.id, member.name);
                          }}
                        >
                          <Trash2 size={14} /> Delete Member
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <EmptyState 
                icon={Users}
                title="No accounts found"
                description="Your search criteria did not match any members in the repository."
                action={
                  <button className={styles.actionBtnPrimary} onClick={() => setSearchQuery('')}>
                    Clear Search
                  </button>
                }
              />
            )}
            </div>
            <div className={styles.tableFooter}>
              <span className={styles.showingText}>
                Showing <span className={styles.showingBold}>{pageStart}–{pageEnd}</span> of <span className={styles.showingBold}>{memberCount}</span> members
              </span>
              <div className={styles.paginationControls}>
                <select
                  className={styles.pageSizeSelect}
                  aria-label="Rows per page"
                  value={memberPerPage}
                  onChange={(e) => setMemberPerPage(Number(e.target.value))}
                >
                  <option value={25}>25 / page</option>
                  <option value={50}>50 / page</option>
                  <option value={100}>100 / page</option>
                </select>
                <button
                  type="button"
                  className={styles.pageBtn}
                  onClick={() => setMemberPage((p) => Math.max(1, p - 1))}
                  disabled={memberPage <= 1}
                >
                  Previous
                </button>
                <span className={styles.showingText}>Page {memberPage} of {totalPages}</span>
                <button
                  type="button"
                  className={styles.pageBtn}
                  onClick={() => setMemberPage((p) => Math.min(totalPages, p + 1))}
                  disabled={memberPage >= totalPages}
                >
                  Next
                </button>
              </div>
            </div>
          </div>

          <MemberFormModal 
            isOpen={isModalOpen} 
            onClose={() => { setIsModalOpen(false); setEditingMember(null); }} 
            onSave={handleAddMember}
            initialData={editingMember ? {
              first_name: editingMember.first_name || '',
              middle_name: editingMember.middle_name || '',
              last_name: editingMember.last_name || '',
            } : undefined}
          />
        </div>
        )}

        {activeTab === 'events' && (
          <div className={styles.dashboardContent}>
            <div className={styles.pageHeader}>
              <div className={styles.pageHeaderTop}>
                <div>
                  <p className={styles.pageLabel}>
                    <Calendar size={14} className={styles.pageLabelIcon} />
                    Events Management
                  </p>
                  <h1 className={styles.pageTitle}>Community Events</h1>
                  <p className={styles.pageDescription}>
                    Create, edit, and manage community events. Only committee members can access this section.
                  </p>
                </div>
                <div className={styles.pageActions}>
                  <button className={styles.actionBtnPrimary} onClick={openCreateEvent} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '10px 20px', borderRadius: '8px', cursor: 'pointer', border: 'none' }}>
                    <Plus size={16} /> Create New Event
                  </button>
                </div>
              </div>
            </div>

            {/* Events List */}
            <div className={styles.tableWrapper}>
              <div className={styles.dataTable} style={{ marginTop: '1rem' }}>
                <div className={styles.tableHeader} style={{ gridTemplateColumns: '2fr 1fr 1fr 1fr 0.8fr' }}>
                  <div className={styles.tableHeaderCell}>Event Details</div>
                  <div className={styles.tableHeaderCell}>Date</div>
                  <div className={styles.tableHeaderCell}>Time</div>
                  <div className={styles.tableHeaderCell}>Location</div>
                  <div className={styles.tableHeaderCell}>Actions</div>
                </div>
                {events.length > 0 ? (
                  events.map((event) => (
                    <div key={event.id} className={styles.tableRow} style={{ gridTemplateColumns: '2fr 1fr 1fr 1fr 0.8fr' }}>
                      <div>
                        <div className={styles.memberCellName}>{event.title}</div>
                        <div className={styles.memberCellEmail} style={{ marginTop: '2px' }}>{(event.description || '').slice(0, 60)}...</div>
                      </div>
                      <div className={styles.tableCell}>
                        {new Date(event.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </div>
                      <div className={styles.tableCell}>{event.time}</div>
                      <div className={styles.tableCell} style={{ gap: '6px' }}>
                        <MapPin size={14} color="var(--color-text-muted)" /> {(event.location || '').split(',')[0] || 'Unknown'}
                      </div>
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <button
                          className={styles.actionsBtn}
                          aria-label="Edit event"
                          onClick={() => openEditEvent(event)}
                          style={{ padding: '6px', borderRadius: '4px' }}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          className={styles.actionsBtn}
                          aria-label="Delete event"
                          onClick={() => handleDeleteEvent(event.id)}
                          style={{ padding: '6px', borderRadius: '4px', color: '#dc2626' }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <EmptyState 
                    icon={Calendar}
                    title="No events yet"
                    description="Create your first community event to get started."
                  />
                )}
              </div>
            </div>
          </div>
        )}

        {/* ========== APPROVALS TAB ========== */}
        {activeTab === 'approvals' && (
          <div className={styles.dashboardContent}>
            <div className={styles.pageHeader}>
              <div className={styles.pageHeaderTop}>
                <div>
                  <p className={styles.pageLabel}>
                    <Clock size={14} className={styles.pageLabelIcon} />
                    Pending Review
                  </p>
                  <h1 className={styles.pageTitle}>New Member Approvals</h1>
                  <p className={styles.pageDescription}>
                    Review and approve new members submitted by existing family members. Approving will make the member visible in the directory.
                  </p>
                </div>
              </div>
            </div>

            {pendingMembers.length === 0 ? (
              <div style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                padding: '5rem 2rem', textAlign: 'center',
                background: 'var(--color-bg-card)', borderRadius: 'var(--radius-xl)',
                border: '1px dashed var(--color-border)', marginTop: '1.5rem'
              }}>
                <div style={{
                  width: '64px', height: '64px', borderRadius: '50%',
                  background: 'var(--color-status-verified-bg)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem'
                }}>
                  <UserCheck size={28} color="#16a34a" />
                </div>
                <h3 style={{ fontSize: '1.125rem', fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: '8px' }}>
                  All caught up
                </h3>
                <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9375rem' }}>
                  No new members are pending approval at this time.
                </p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1.5rem' }}>
                {pendingMembers.map((member) => (
                  <div
                    key={member.id}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '1.25rem',
                      padding: '1.25rem 1.5rem',
                      background: 'var(--color-bg-card)',
                      border: '1px solid var(--color-border)',
                      borderLeft: '4px solid #f59e0b',
                      borderRadius: 'var(--radius-xl)',
                      boxShadow: 'var(--shadow-sm)',
                      flexWrap: 'wrap',
                    }}
                  >
                    {/* Avatar */}
                    <div style={{
                      width: '48px', height: '48px', borderRadius: '50%', flexShrink: 0,
                      background: '#fef3c7', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '1.125rem', fontWeight: 700, color: '#92400e'
                    }}>
                      {member.first_name?.[0] || '?'}{member.last_name?.[0] || ''}
                    </div>

                    {/* Info */}
                    <div style={{ flex: 1, minWidth: '200px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 600, fontSize: '1rem', color: 'var(--color-text-primary)' }}>
                          {member.name}
                        </span>
                        <span style={{
                          fontSize: '0.75rem', fontWeight: 600, padding: '2px 8px',
                          borderRadius: '999px', background: '#fef3c7', color: '#92400e',
                          border: '1px solid #fcd34d'
                        }}>
                          Pending Approval
                        </span>
                      </div>
                      <div style={{ marginTop: '4px', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                        {member.email && (
                          <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
                            {member.email}
                          </span>
                        )}
                        {member.relation && (
                          <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
                            Relation: <strong>{member.relation}</strong>
                          </span>
                        )}
                        {member.occupation && (
                          <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
                            {member.occupation}
                          </span>
                        )}
                        {member.current_place && (
                          <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: '3px' }}>
                            <MapPin size={11} /> {member.current_place}
                          </span>
                        )}
                      </div>
                      {member.created_at && (
                        <div style={{ marginTop: '4px', fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                          Submitted: {new Date(member.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
                      <button
                        disabled={approvingId === member.id}
                        onClick={() => handleApproveMember(member.id, member.name)}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: '6px',
                          padding: '8px 16px', borderRadius: '8px', border: 'none', cursor: 'pointer',
                          background: '#16a34a', color: '#fff', fontWeight: 600, fontSize: '0.875rem',
                          opacity: approvingId === member.id ? 0.7 : 1,
                          transition: 'all 0.2s', boxShadow: '0 2px 8px rgba(22,163,74,0.3)'
                        }}
                      >
                        <UserCheck size={15} />
                        {approvingId === member.id ? 'Processing…' : 'Approve'}
                      </button>
                      <button
                        disabled={approvingId === member.id}
                        onClick={() => handleRejectMember(member.id, member.name)}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: '6px',
                          padding: '8px 16px', borderRadius: '8px', border: '1.5px solid #dc2626',
                          cursor: 'pointer', background: 'transparent', color: '#dc2626',
                          fontWeight: 600, fontSize: '0.875rem',
                          opacity: approvingId === member.id ? 0.7 : 1, transition: 'all 0.2s'
                        }}
                      >
                        <UserX size={15} />
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ========== EVENT FORM MODAL ========== */}
        {isEventModalOpen && (
          <div style={{
            position: 'fixed', inset: 0, zIndex: 100,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(4px)',
          }}>
            <div style={{
              background: 'var(--color-bg-card)', borderRadius: '16px', padding: '2rem', width: '100%', maxWidth: '520px',
              boxShadow: '0 20px 60px rgba(0,0,0,0.15)', position: 'relative',
              animation: 'fadeUp 0.3s ease',
            }}>
              <button
                onClick={() => { setIsEventModalOpen(false); setEditingEvent(null); }}
                style={{ position: 'absolute', top: '16px', right: '16px', background: 'none', border: 'none', cursor: 'pointer', color: '#94A3B8' }}
              >
                <X size={20} />
              </button>
              <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.5rem', marginBottom: '1.5rem', color: 'var(--color-text-primary)' }}>
                {editingEvent ? 'Edit Event' : 'Create New Event'}
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginTop: '1rem' }}>
                <FloatingLabelInput
                  label="Event Title *"
                  value={eventForm.title}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEventForm(f => ({ ...f, title: e.target.value }))}
                  placeholder="Heritage Gala Night"
                  isValid={eventForm.title.length > 3}
                />
                
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <FloatingLabelInput
                    label="Date *"
                    type="date"
                    value={eventForm.date}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEventForm(f => ({ ...f, date: e.target.value }))}
                    isValid={!!eventForm.date}
                  />
                  <div>
                    <label style={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: '4px', display: 'block' }}>Time</label>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input
                        type="text"
                        value={eventForm.time.replace(/ (AM|PM)$/, '')}
                        onChange={(e) => {
                          const val = e.target.value;
                          const currentPeriod = eventForm.time.match(/AM|PM/)?.[0] || 'PM';
                          setEventForm(f => ({ ...f, time: val ? `${val} ${currentPeriod}` : '' }));
                        }}
                        placeholder="6:30"
                        style={{ width: '100%', padding: '12px 16px', border: '1px solid var(--color-border-input)', borderRadius: '8px', fontSize: '0.9375rem', outline: 'none', transition: 'border-color 150ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 150ms cubic-bezier(0.22, 1, 0.36, 1)', boxSizing: 'border-box', background: 'var(--color-bg-input)', color: 'var(--color-text-primary)' }}
                        onFocus={(e) => { e.target.style.borderColor = 'var(--color-focus-outline)'; e.target.style.boxShadow = '0 0 0 3px var(--color-focus-ring)'; }}
                        onBlur={(e) => { e.target.style.borderColor = 'var(--color-border-input)'; e.target.style.boxShadow = 'none'; }}
                      />
                      <select
                        value={eventForm.time.match(/AM|PM/)?.[0] || 'PM'}
                        onChange={(e) => {
                          const val = eventForm.time.replace(/ (AM|PM)$/, '') || '12:00';
                          setEventForm(f => ({ ...f, time: `${val} ${e.target.value}` }));
                        }}
                        style={{ padding: '12px', border: '1px solid var(--color-border-input)', borderRadius: '8px', background: 'var(--color-bg-input)', color: 'var(--color-text-primary)', fontSize: '0.9375rem', cursor: 'pointer', outline: 'none' }}
                        onFocus={(e) => { e.target.style.borderColor = 'var(--color-focus-outline)'; e.target.style.boxShadow = '0 0 0 3px var(--color-focus-ring)'; }}
                        onBlur={(e) => { e.target.style.borderColor = 'var(--color-border-input)'; e.target.style.boxShadow = 'none'; }}
                      >
                        <option value="AM">AM</option>
                        <option value="PM">PM</option>
                      </select>
                    </div>
                  </div>
                </div>
                
                <FloatingLabelInput
                  label="Location"
                  value={eventForm.location}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEventForm(f => ({ ...f, location: e.target.value }))}
                  placeholder="Grand Ballroom, Samaj Center"
                  isValid={eventForm.location.length > 2}
                />
                
                <div style={{ position: 'relative' }}>
                  <label style={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: '4px', display: 'block' }}>Description</label>
                  <textarea
                    value={eventForm.description}
                    onChange={(e) => setEventForm(f => ({ ...f, description: e.target.value }))}
                    placeholder="Describe the event"
                    rows={3}
                    style={{ width: '100%', padding: '12px 16px', border: '1px solid var(--color-border-input)', borderRadius: '8px', fontSize: '0.9375rem', outline: 'none', resize: 'vertical', fontFamily: 'inherit', boxSizing: 'border-box', transition: 'border-color 150ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 150ms cubic-bezier(0.22, 1, 0.36, 1)', background: 'var(--color-bg-input)', color: 'var(--color-text-primary)' }}
                    onFocus={(e) => { e.target.style.borderColor = 'var(--color-focus-outline)'; e.target.style.boxShadow = '0 0 0 3px var(--color-focus-ring)'; }}
                    onBlur={(e) => { e.target.style.borderColor = eventForm.description.length > 5 ? 'var(--color-status-verified)' : 'var(--color-border-input)'; e.target.style.boxShadow = 'none'; e.target.style.background = eventForm.description.length > 5 ? 'var(--color-status-verified-bg)' : 'var(--color-bg-input)'; }}
                  />
                </div>
                <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '8px' }}>
                  <button
                    onClick={() => { setIsEventModalOpen(false); setEditingEvent(null); }}
                    style={{ padding: '12px 24px', border: '1px solid var(--color-border)', borderRadius: '8px', background: 'transparent', cursor: 'pointer', fontSize: '0.875rem', fontWeight: 500, color: 'var(--color-text-secondary)', transition: 'background-color 150ms cubic-bezier(0.22, 1, 0.36, 1)' }}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveEvent}
                    style={{ padding: '12px 24px', border: 'none', borderRadius: '8px', background: 'var(--color-primary)', color: '#fff', cursor: 'pointer', fontSize: '0.875rem', fontWeight: 500, transition: 'background-color 150ms cubic-bezier(0.22, 1, 0.36, 1)', boxShadow: 'var(--shadow-sm)' }}
                  >
                    {editingEvent ? 'Save Changes' : 'Create Event'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
        <Footer />
      </div>
    </div>
  );
}