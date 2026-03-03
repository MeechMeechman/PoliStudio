import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import apiClient from '../services/apiClient';
import '../styles/Header.css';

const navItems = [
  { label: 'Dashboard', path: '/dashboard' },
  { label: 'Voters', path: '/voters' },
  { label: 'Phone Banking', path: '/phone-banking' },
  { label: 'Door Knocking', path: '/door-knocking' },
  { label: 'Donors', path: '/donor-tracking' },
  { label: 'Events', path: '/events-calendar' },
  { label: 'Command Center', path: '/analytics-reporting' }
];

const Header = () => {
  const { isAuthenticated, logout } = useAuth();
  const [userEmail, setUserEmail] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const fetchUserInfo = async () => {
      try {
        if (!isAuthenticated) return;
        const response = await apiClient.get('/auth/me');
        setUserEmail(response.data.email);
      } catch (error) {
        console.error('Error fetching user info:', error);
      }
    };
    fetchUserInfo();
  }, [isAuthenticated]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setIsMobileNavOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (!isAuthenticated) return null;

  return (
    <header className="app-header">
      <div className="header-main-row">
        <div className="header-brand">
          <Link to="/dashboard" className="brand-link">
            <span className="brand-dot" />
            PoliStudio
          </Link>
          <button className="mobile-nav-toggle" onClick={() => setIsMobileNavOpen((prev) => !prev)}>
            {isMobileNavOpen ? 'Close' : 'Menu'}
          </button>
        </div>

        <nav className={`header-nav ${isMobileNavOpen ? 'open' : ''}`}>
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              end={item.path === '/dashboard'}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="account-dropdown-container" ref={dropdownRef}>
          <button className="account-dropdown-button" onClick={() => setIsDropdownOpen((prev) => !prev)}>
            <span className="user-avatar">{userEmail ? userEmail.charAt(0).toUpperCase() : '?'}</span>
            <span className="user-email">{userEmail || 'Account'}</span>
            <span className="dropdown-arrow">▼</span>
          </button>

          {isDropdownOpen && (
            <div className="account-dropdown-menu">
              <div className="dropdown-user-info">
                <span className="dropdown-avatar">{userEmail ? userEmail.charAt(0).toUpperCase() : '?'}</span>
                <span className="dropdown-email">{userEmail}</span>
              </div>
              <div className="dropdown-divider" />
              <Link to="/account" className="dropdown-item" onClick={() => setIsDropdownOpen(false)}>
                My Account
              </Link>
              <Link
                to="/account?tab=settings"
                className="dropdown-item"
                onClick={() => setIsDropdownOpen(false)}
              >
                Settings
              </Link>
              <div className="dropdown-divider" />
              <button className="dropdown-item logout-item" onClick={handleLogout}>
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
