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
      } catch {  }
    };
    check();
    const id = setInterval(check, 15000);
    return () => clearInterval(id);
  }, [user]);

  const active = (path: string) => location.pathname === path;

  if (!user) {
    return (
      <nav className="ig-navbar d-flex align-items-center">
        <div className="container d-flex align-items-center justify-content-between" style={{ maxWidth: 975 }}>
          <Link className="ig-navbar-brand d-flex align-items-center gap-2" to="/">
            <i className="bi bi-instagram brand-logo-icon" />
            <span className="brand-script">Instagram</span>
          </Link>
          <div className="d-flex gap-2">
            <Link to="/login" className="ig-btn-primary btn btn-sm px-4 py-2 text-decoration-none">Log in</Link>
            <Link to="/register" className="ig-btn-outline btn btn-sm px-4 py-2 text-decoration-none">Sign up</Link>
          </div>
        </div>
      </nav>
    );
  }

  return (
    <>
      {/* Desktop Sidebar (visible on md and up) */}
      <div className="ig-sidebar d-none d-md-flex">
        <Link className="ig-sidebar-logo d-flex align-items-center gap-2" to="/">
          <i className="bi bi-instagram brand-logo-icon" />
          <span className="logo-text brand-script">Instagram</span>
        </Link>
        <div className="ig-sidebar-menu">
          <Link to="/" className={`ig-sidebar-link ${active('/') ? 'active' : ''}`}>
            <i className={`bi ${active('/') ? 'bi-house-door-fill' : 'bi-house-door'}`} />
            <span>Home</span>
          </Link>

          <Link to="/search" className={`ig-sidebar-link ${active('/search') ? 'active' : ''}`}>
            <i className={`bi ${active('/search') ? 'bi-search' : 'bi-search'}`} />
            <span>Search</span>
          </Link>

          <Link to="/create-post" className={`ig-sidebar-link ${active('/create-post') ? 'active' : ''}`}>
            <i className={`bi ${active('/create-post') ? 'bi-plus-square-fill' : 'bi-plus-square'}`} />
            <span>Create</span>
          </Link>

          <Link to="/trending" className={`ig-sidebar-link ${active('/trending') ? 'active' : ''}`}>
            <i className={`bi ${active('/trending') ? 'bi-lightning-fill' : 'bi-lightning'}`} />
            <span>Trending</span>
          </Link>

          <Link to="/notifications" className={`ig-sidebar-link ${active('/notifications') ? 'active' : ''} position-relative`}>
            <i className={`bi ${active('/notifications') ? 'bi-heart-fill' : 'bi-heart'}`} />
            <span>Notifications</span>
            {unreadCount > 0 && (
              <span className="badge rounded-pill bg-danger ms-auto" style={{ fontSize: '10px' }}>
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </Link>

          <Link to={`/profile/${user.username}`} className={`ig-sidebar-link ${active(`/profile/${user.username}`) ? 'active' : ''}`}>
            <i className={`bi ${active(`/profile/${user.username}`) ? 'bi-person-circle-fill' : 'bi-person-circle'}`} />
            <span>Profile</span>
          </Link>

          <button className="ig-sidebar-link" onClick={toggleTheme}>
            <i className={`bi ${isDark ? 'bi-sun-fill' : 'bi-moon-stars-fill'}`} style={{ color: isDark ? '#f5c518' : 'inherit' }} />
            <span>{isDark ? 'Light' : 'Dark'} Mode</span>
          </button>
        </div>

        <div className="ig-sidebar-footer">
          <button className="ig-sidebar-link text-danger" onClick={handleLogout}>
            <i className="bi bi-box-arrow-left text-danger" />
            <span>Log out</span>
          </button>
        </div>
      </div>

      {}
      <div className="ig-mobile-header d-flex d-md-none justify-content-between align-items-center">
        <Link className="ig-mobile-brand d-flex align-items-center gap-2" to="/">
          <i className="bi bi-instagram brand-logo-icon" />
          <span className="brand-script">Instagram</span>
        </Link>
        <div className="d-flex align-items-center gap-2">
          <button
            className="border-0 bg-transparent p-2"
            onClick={toggleTheme}
            style={{ fontSize: '1.2rem', color: 'var(--ig-text)' }}
          >
            <i className={`bi ${isDark ? 'bi-sun-fill' : 'bi-moon-stars-fill'}`} style={{ color: isDark ? '#f5c518' : 'var(--ig-text)' }} />
          </button>
          <button
            className="btn btn-sm btn-outline-secondary border-0 p-2 text-danger"
            onClick={handleLogout}
            style={{ fontSize: '1.2rem' }}
          >
            <i className="bi bi-box-arrow-left" />
          </button>
        </div>
      </div>

      {/* Mobile Bottom Bar (visible on mobile only) */}
      <div className="ig-mobile-bottom-nav d-flex d-md-none">
        <Link to="/" className={`ig-mobile-nav-link ${active('/') ? 'active' : ''}`} title="Home">
          <i className={`bi ${active('/') ? 'bi-house-door-fill' : 'bi-house-door'}`} />
        </Link>
        <Link to="/search" className={`ig-mobile-nav-link ${active('/search') ? 'active' : ''}`} title="Search">
          <i className={`bi ${active('/search') ? 'bi-search' : 'bi-search'}`} />
        </Link>
        <Link to="/create-post" className={`ig-mobile-nav-link ${active('/create-post') ? 'active' : ''}`} title="Create Post">
          <i className={`bi ${active('/create-post') ? 'bi-plus-square-fill' : 'bi-plus-square'}`} />
        </Link>
        <Link to="/trending" className={`ig-mobile-nav-link ${active('/trending') ? 'active' : ''}`} title="Trending">
          <i className={`bi ${active('/trending') ? 'bi-lightning-fill' : 'bi-lightning'}`} />
        </Link>
        <Link to="/notifications" className={`ig-mobile-nav-link ${active('/notifications') ? 'active' : ''} position-relative`} title="Notifications">
          <i className={`bi ${active('/notifications') ? 'bi-heart-fill' : 'bi-heart'}`} />
          {unreadCount > 0 && (
            <span
              className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger"
              style={{ fontSize: '8px', padding: '2px 4px', minWidth: '12px', marginTop: '6px', marginLeft: '-6px' }}
            >
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Link>
        <Link to={`/profile/${user.username}`} className={`ig-mobile-nav-link ${active(`/profile/${user.username}`) ? 'active' : ''}`} title="Profile">
          <i className={`bi ${active(`/profile/${user.username}`) ? 'bi-person-circle-fill' : 'bi-person-circle'}`} />
        </Link>
      </div>
    </>
  );
};

export default Navbar;
