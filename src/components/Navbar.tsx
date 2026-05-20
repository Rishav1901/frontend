import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { logout } from '../features/authSlice';
import { AppDispatch, RootState } from '../store';
import { useTheme } from '../context/ThemeContext';
import api from '../services/api';

const Navbar: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useSelector((state: RootState) => state.auth);
  const { isDark, toggleTheme } = useTheme();
  const [unreadCount, setUnreadCount] = useState<number>(0);

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
  };

  useEffect(() => {
    if (!user) { setUnreadCount(0); return; }
    const check = async () => {
      try {
        const res = await api.get(`/notifications/${user.userId}`);
        setUnreadCount(res.data.filter((n: any) => !n.isRead).length);
      } catch { /* silent */ }
    };
    check();
    const id = setInterval(check, 15000);
    return () => clearInterval(id);
  }, [user]);

  const active = (path: string) => location.pathname === path;

  return (
    <nav className="ig-navbar d-flex align-items-center">
      <div className="container d-flex align-items-center justify-content-between" style={{ maxWidth: 975 }}>

        {/* Logo */}
        <Link className="ig-navbar-brand" to="/">Instagram</Link>

        {user ? (
          <div className="d-flex align-items-center gap-1">
            {/* Home */}
            <Link to="/" className="ig-nav-icon" title="Home">
              <i className={`bi ${active('/') ? 'bi-house-door-fill' : 'bi-house-door'}`} />
            </Link>

            {/* Search */}
            <Link to="/search" className="ig-nav-icon" title="Search">
              <i className={`bi ${active('/search') ? 'bi-search' : 'bi-search'}`} />
            </Link>

            {/* Create */}
            <Link to="/create-post" className="ig-nav-icon" title="Create Post">
              <i className={`bi ${active('/create-post') ? 'bi-plus-square-fill' : 'bi-plus-square'}`} />
            </Link>

            {/* Trending */}
            <Link to="/trending" className="ig-nav-icon" title="Trending">
              <i className={`bi ${active('/trending') ? 'bi-lightning-fill' : 'bi-lightning'}`} />
            </Link>

            {/* Notifications */}
            <Link to="/notifications" className="ig-nav-icon position-relative" title="Notifications">
              <i className={`bi ${active('/notifications') ? 'bi-heart-fill' : 'bi-heart'}`} />
              {unreadCount > 0 && (
                <span
                  className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger"
                  style={{ fontSize: '9px', padding: '3px 5px', minWidth: '16px' }}
                >
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>

            {/* Dark mode toggle */}
            <button
              className="ig-nav-icon border-0 bg-transparent"
              onClick={toggleTheme}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              style={{ fontSize: '1.1rem' }}
            >
              <i className={`bi ${isDark ? 'bi-sun-fill' : 'bi-moon-stars-fill'}`} style={{ color: isDark ? '#f5c518' : 'var(--ig-text)' }} />
            </button>

            {/* Profile */}
            <Link to={`/profile/${user.username}`} className="ig-nav-icon" title="Profile">
              <i className={`bi ${active(`/profile/${user.username}`) ? 'bi-person-circle' : 'bi-person-circle'}`} />
            </Link>

            {/* Logout */}
            <button
              className="btn btn-sm fw-semibold ms-2 px-3"
              style={{
                background: 'transparent',
                border: '1px solid var(--ig-border)',
                color: 'var(--ig-text)',
                borderRadius: 8,
                fontSize: '0.82rem',
              }}
              onClick={handleLogout}
            >
              Log out
            </button>
          </div>
        ) : (
          <div className="d-flex gap-2">
            <Link to="/login" className="ig-btn-primary btn btn-sm px-4 py-2">Log in</Link>
            <Link to="/register" className="ig-btn-outline btn btn-sm px-4 py-2">Sign up</Link>
          </div>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
