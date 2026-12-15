'use client';

import React, { useState, useRef, useEffect } from 'react';
import { User, ChevronDown, Menu, X, Bell } from 'lucide-react';
import styles from './Navbar.module.css';
import { useAuth } from '@/lib/auth-context';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import MandatoryEmailPrompt from '@/components/auth/MandatoryEmailPrompt';
import { useGsapNavbar } from '@/hooks/useGsapAnimations';
import ThemeToggle from '@/components/ui/ThemeToggle/ThemeToggle';
import { useNotifications } from '@/hooks/useNotifications';

interface NavbarProps {
  variant?: 'public' | 'admin';
  activeLink?: string;
}

export default function Navbar({
  activeLink = '',
}: NavbarProps) {
  const navRef = useGsapNavbar<HTMLElement>();
  const { user, role, logout } = useAuth();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  const isLinkActive = (href: string, label: string) => {
    if (activeLink && activeLink.toLowerCase() === label.toLowerCase()) {
      return true;
    }
    if (!mounted || !pathname) return false;
    
    // Exclude My Profile route (/directory/me) from highlighting Directory
    if (href === '/directory' && (pathname === '/directory/me' || pathname.startsWith('/directory/me/'))) {
      return false;
    }
    
    return pathname === href || pathname.startsWith(href + '/');
  };
  const router = useRouter();
  const [loginDropdownOpen, setLoginDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationDropdownOpen, setNotificationDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const notifDropdownRef = useRef<HTMLDivElement>(null);
  const { hasPendingRequest, notifications, markAsRead, deleteNotification } = useNotifications();

  // Close mobile menu on route change
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMobileMenuOpen(false);
  }, [pathname]);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [mobileMenuOpen]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setLoginDropdownOpen(false);
      }
      if (notifDropdownRef.current && !notifDropdownRef.current.contains(e.target as Node)) {
        setNotificationDropdownOpen(false);
      }
    };
    if (loginDropdownOpen || notificationDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [loginDropdownOpen, notificationDropdownOpen]);

  const handleLogout = async (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    
    if (!window.confirm('Are you sure you want to log out?')) return;

    await logout();
    router.replace('/home');
  };

  const links = [
    // Directory and Archives are only visible when logged in
    ...(user ? [
      { label: 'Archives', href: '/archives', public: false },
      { label: 'Directory', href: '/directory', public: false },
    ] : []),
  ];

  return (
    <nav ref={navRef} className={styles.navbar} role="navigation" aria-label="Main navigation">
      <Link href="/home" className={styles.logo}>
        <Image src="/images/logo.webp" alt="KVO Nagpur" className={styles.logoImage} width={192} height={155} priority />
      </Link>

      {/* Desktop Navigation */}
      <div className={styles.desktopNav}>
        <div className={styles.navLinks}>
          {links.map((link) => {
            const isActive = isLinkActive(link.href, link.label);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`${styles.navLink} ${isActive ? styles.navLinkActive : ''}`}
              >
                {link.label}
              </Link>
            );
          })}
        </div>

        <div className={styles.navActions}>
          <ThemeToggle />
          {(role === 'admin' || role === 'committee') && (
            <Link
              href="/dashboard"
              className={`${styles.dashboardBtn} ${isLinkActive('/dashboard', 'dashboard') ? styles.dashboardBtnActive : ''}`}
            >
              Dashboard
            </Link>
          )}

          {user && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {/* Notification Bell */}
              <div className={styles.notificationWrapper} ref={notifDropdownRef}>
                <button 
                  className={styles.notificationBtn}
                  onClick={() => setNotificationDropdownOpen(!notificationDropdownOpen)}
                >
                  <Bell size={18} />
                  {hasPendingRequest && <span className={styles.notificationBadge} />}
                </button>
                
                {notificationDropdownOpen && (
                  <div className={styles.notificationDropdown}>
                    <div className={styles.notificationHeader}>Notifications</div>
                    {notifications && notifications.length > 0 ? (
                      <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                        {notifications.map((notif) => (
                          <div key={notif.id} style={{ display: 'flex', alignItems: 'flex-start', borderBottom: '1px solid var(--color-border-light)' }}>
                            <Link 
                              href={notif.link || '#'} 
                              className={styles.notificationItem} 
                              style={{ flex: 1, backgroundColor: notif.is_read ? 'transparent' : 'var(--color-bg-section)' }}
                              onClick={() => {
                                markAsRead(notif.id);
                                setNotificationDropdownOpen(false);
                              }}
                            >
                              <div className={styles.notificationTitle} style={{ color: notif.type === 'profile_update' ? '#ef4444' : 'var(--color-primary)' }}>
                                {notif.title}
                              </div>
                              <div className={styles.notificationDesc}>
                                {notif.message}
                              </div>
                            </Link>
                            <button 
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteNotification(notif.id);
                              }}
                              style={{ background: 'none', border: 'none', padding: '12px', cursor: 'pointer', color: 'var(--color-text-muted)' }}
                              aria-label="Delete notification"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className={styles.notificationItem} style={{ color: 'var(--color-text-muted)', textAlign: 'center', padding: '24px 16px' }}>
                        No new notifications
                      </div>
                    )}
                  </div>
                )}
              </div>

              <Link 
                href="/directory/me" 
                className={`${styles.profileLink} ${isLinkActive('/directory/me', 'my profile') ? styles.profileLinkActive : ''}`}
              >
                <User size={18} />
                <span>My Profile</span>
              </Link>
            </div>
          )}

          {pathname !== '/login' && (
            <>
              <Link 
                href="/about" 
                className={`${styles.navLink} ${isLinkActive('/about', 'about') ? styles.navLinkActive : ''}`}
              >
                About
              </Link>
              <Link 
                href="/contact" 
                className={`${styles.navLink} ${isLinkActive('/contact', 'contact') ? styles.navLinkActive : ''}`}
              >
                Contact
              </Link>
            </>
          )}

          {user ? (
            <button className={styles.joinBtn} onClick={handleLogout}>
              Logout
            </button>
          ) : (
            <div ref={dropdownRef} className={styles.loginDropdownWrapper}>
              <button
                className={styles.joinBtn}
                onClick={() => setLoginDropdownOpen(prev => !prev)}
                style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                Login <ChevronDown size={14} style={{ transition: 'transform 0.2s', transform: loginDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)' }} />
              </button>
              {loginDropdownOpen && (
                <div className={styles.loginDropdownMenu}>
                  <Link href="/login?tab=member" className={styles.loginDropdownItem} onClick={() => setLoginDropdownOpen(false)}>
                    Member Login
                  </Link>
                  <Link href="/login?tab=committee" className={styles.loginDropdownItem} onClick={() => setLoginDropdownOpen(false)}>
                    Committee Login
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Menu Toggle Button */}
      <button 
        className={styles.mobileMenuBtn} 
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        aria-label="Toggle Navigation"
      >
        {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
      </button>

      {/* Mobile Navigation Drawer */}
      <div className={`${styles.mobileNavDrawer} ${mobileMenuOpen ? styles.mobileNavOpen : ''}`}>
        <div className={styles.mobileNavLinks}>
          {links.map((link) => {
            const isActive = isLinkActive(link.href, link.label);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`${styles.mobileNavLink} ${isActive ? styles.mobileNavLinkActive : ''}`}
              >
                {link.label}
              </Link>
            );
          })}
          {pathname !== '/login' && (
            <>
              <Link 
                href="/about" 
                className={`${styles.mobileNavLink} ${isLinkActive('/about', 'about') ? styles.mobileNavLinkActive : ''}`}
              >
                About
              </Link>
              <Link 
                href="/contact" 
                className={`${styles.mobileNavLink} ${isLinkActive('/contact', 'contact') ? styles.mobileNavLinkActive : ''}`}
              >
                Contact
              </Link>
            </>
          )}
        </div>
        
        <div className={styles.mobileNavActions}>
          <div className={styles.mobileThemeToggle}>
            <span className={styles.mobileThemeLabel}>Theme</span>
            <ThemeToggle />
          </div>
          {(role === 'admin' || role === 'committee') && (
            <Link
              href="/dashboard"
              className={`${styles.mobileDashboardBtn} ${isLinkActive('/dashboard', 'dashboard') ? styles.mobileDashboardBtnActive : ''}`}
            >
              Dashboard
            </Link>
          )}
          {user && hasPendingRequest && (
            <Link 
              href="/directory/me" 
              className={`${styles.mobileProfileLink} ${isLinkActive('/directory/me', 'my profile') ? styles.mobileProfileLinkActive : ''}`} 
              style={{ color: '#ef4444' }}
            >
              <Bell size={18} /> Update Requested
            </Link>
          )}
          {user && (
            <Link 
              href="/directory/me" 
              className={`${styles.mobileProfileLink} ${isLinkActive('/directory/me', 'my profile') ? styles.mobileProfileLinkActive : ''}`}
            >
              <User size={18} /> My Profile
            </Link>
          )}
          {user ? (
            <button className={styles.mobileJoinBtn} onClick={handleLogout}>Logout</button>
          ) : (
            <div className={styles.mobileLoginStack}>
              <Link href="/login?tab=member" className={styles.mobileJoinBtn}>Member Login</Link>
              <Link href="/login?tab=committee" className={styles.mobileCommitteeBtn}>Committee Login</Link>
            </div>
          )}
        </div>
      </div>
      <MandatoryEmailPrompt />
    </nav>
  );
}
