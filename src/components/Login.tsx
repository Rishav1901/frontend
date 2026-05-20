import React, { useEffect, useState } from 'react';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { useDispatch, useSelector } from 'react-redux';
import { loginUser, clearError } from '../features/authSlice';
import { AppDispatch, RootState } from '../store';
import { useNavigate, Link } from 'react-router-dom';

const Login: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { loading, error, user } = useSelector((state: RootState) => state.auth);
  const [timer, setTimer] = useState<number>(0);
  const [showPass, setShowPass] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem('loginLockoutUntil');
    if (stored) {
      const remaining = Math.ceil((parseInt(stored, 10) - Date.now()) / 1000);
      if (remaining > 0) setTimer(remaining);
      else localStorage.removeItem('loginLockoutUntil');
    }
  }, []);

  useEffect(() => {
    if (user) navigate('/');
    return () => { dispatch(clearError()); };
  }, [user, navigate, dispatch]);

  useEffect(() => {
    if (error && (error.includes('Service is currently unavailable') || error.includes('1 minute'))) {
      if (!localStorage.getItem('loginLockoutUntil')) {
        localStorage.setItem('loginLockoutUntil', (Date.now() + 60000).toString());
        setTimer(60);
      }
    }
  }, [error]);

  useEffect(() => {
    if (timer <= 0) return;
    const id = setInterval(() => {
      setTimer(prev => {
        if (prev <= 1) { localStorage.removeItem('loginLockoutUntil'); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timer]);

  const formik = useFormik({
    initialValues: { username: '', password: '' },
    validationSchema: Yup.object({
      username: Yup.string().required('Required'),
      password: Yup.string().required('Required'),
    }),
    onSubmit: (values) => { if (timer > 0) return; dispatch(loginUser(values)); },
  });

  return (
    <div className="ig-auth-wrap">
      <div style={{ width: '100%', maxWidth: 350 }}>

        {/* Main card */}
        <div className="ig-auth-card">
          <span className="ig-logo-text">Instagram</span>

          {error && (
            <div style={{
              background: 'rgba(237,73,86,0.1)',
              border: '1px solid rgba(237,73,86,0.3)',
              color: '#ed4956',
              borderRadius: 6,
              padding: '10px 14px',
              fontSize: '0.82rem',
              marginBottom: 16,
              textAlign: 'center',
            }}>
              {error}
            </div>
          )}

          <form onSubmit={formik.handleSubmit}>
            <div className="mb-2">
              <input
                id="username"
                name="username"
                type="text"
                className={`ig-input form-control w-100 ${formik.touched.username && formik.errors.username ? 'border-danger' : ''}`}
                placeholder="Username"
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                value={formik.values.username}
                autoComplete="username"
              />
              {formik.touched.username && formik.errors.username && (
                <div style={{ color: '#ed4956', fontSize: '0.75rem', marginTop: 4 }}>{formik.errors.username}</div>
              )}
            </div>

            <div className="mb-3 position-relative">
              <input
                id="password"
                name="password"
                type={showPass ? 'text' : 'password'}
                className={`ig-input form-control w-100 ${formik.touched.password && formik.errors.password ? 'border-danger' : ''}`}
                placeholder="Password"
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                value={formik.values.password}
                autoComplete="current-password"
                style={{ paddingRight: 56 }}
              />
              {formik.values.password && (
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--ig-text)', fontWeight: 600, fontSize: '0.82rem', cursor: 'pointer' }}
                >
                  {showPass ? 'Hide' : 'Show'}
                </button>
              )}
              {formik.touched.password && formik.errors.password && (
                <div style={{ color: '#ed4956', fontSize: '0.75rem', marginTop: 4 }}>{formik.errors.password}</div>
              )}
            </div>

            {timer > 0 && (
              <div style={{ background: 'rgba(255,193,7,0.15)', border: '1px solid rgba(255,193,7,0.4)', color: '#b8860b', borderRadius: 6, padding: '8px 12px', fontSize: '0.8rem', textAlign: 'center', marginBottom: 12 }}>
                Too many attempts. Try again in {timer}s
              </div>
            )}

            <button
              type="submit"
              className="ig-btn-primary btn w-100 py-2"
              disabled={loading || timer > 0}
            >
              {loading ? <span className="spinner-border spinner-border-sm" /> : 'Log in'}
            </button>
          </form>

          <div className="ig-divider mt-4">or</div>

          <div className="text-center mt-3">
            <Link
              to="/forgot-password"
              style={{ color: 'var(--ig-text-secondary)', fontSize: '0.82rem', textDecoration: 'none' }}
            >
              Forgot password?
            </Link>
          </div>
        </div>

        {/* Sign up link */}
        <div className="ig-auth-box">
          <span style={{ fontSize: '0.9rem', color: 'var(--ig-text)' }}>
            Don't have an account?{' '}
            <Link to="/register" style={{ color: 'var(--ig-blue)', fontWeight: 600, textDecoration: 'none' }}>
              Sign up
            </Link>
          </span>
        </div>
      </div>
    </div>
  );
};

export default Login;
