import React, { useEffect } from 'react';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { useDispatch, useSelector } from 'react-redux';
import { registerUser, loginUser, clearError } from '../features/authSlice';
import { AppDispatch, RootState } from '../store';
import { useNavigate, Link } from 'react-router-dom';
import api from '../services/api';

const Register: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const { loading, error, user } = useSelector((state: RootState) => state.auth);

  useEffect(() => {
    if (user) navigate('/');
    return () => { dispatch(clearError()); };
  }, [user, navigate, dispatch]);

  const formik = useFormik({
    initialValues: { username: '', email: '', fullName: '', password: '', confirmPassword: '' },
    validationSchema: Yup.object({
      username: Yup.string()
        .matches(/^[a-z0-9._-]+$/, 'Lowercase letters, numbers, dot, underscore, hyphen only')
        .required('Required')
        .test('username-unique', 'Username already taken', async (value) => {
          if (!value || value.length < 3) return true;
          try {
            const res = await api.get('/auth/check-username', { params: { username: value } });
            return res.data === true;
          } catch { return true; }
        }),
      email: Yup.string()
        .email('Invalid email')
        .matches(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.(com|org|in)$/, 'Must end with .com, .org, or .in')
        .required('Required'),
      fullName: Yup.string()
        .matches(/^[A-Z][a-z]*(?: [A-Z][a-z]*)*$/, 'Each word must start with a capital letter')
        .required('Required'),
      password: Yup.string()
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).{8,16}$/, '8-16 chars with uppercase, lowercase, digit & special char')
        .required('Required'),
      confirmPassword: Yup.string()
        .oneOf([Yup.ref('password')], 'Passwords must match')
        .required('Required'),
    }),
    onSubmit: async (values) => {
      const result = await dispatch(registerUser(values));
      if (registerUser.fulfilled.match(result)) {
        const loginResult = await dispatch(loginUser({ username: values.username, password: values.password }));
        if (loginUser.fulfilled.match(loginResult)) {
          sessionStorage.setItem('justRegistered', 'true');
          navigate('/');
        } else {
          navigate('/login');
        }
      }
    },
  });

  const field = (id: keyof typeof formik.values, placeholder: string, type = 'text') => (
    <div className="mb-2">
      <input
        id={id} name={id} type={type}
        className={`ig-input form-control w-100 ${formik.touched[id] && formik.errors[id] ? 'border-danger' : ''}`}
        placeholder={placeholder}
        onChange={formik.handleChange}
        onBlur={formik.handleBlur}
        value={formik.values[id]}
        autoComplete={id}
      />
      {formik.touched[id] && formik.errors[id] && (
        <div style={{ color: '#ed4956', fontSize: '0.72rem', marginTop: 3 }}>{formik.errors[id] as string}</div>
      )}
    </div>
  );

  return (
    <div className="ig-auth-wrap">
      <div style={{ width: '100%', maxWidth: 350 }}>

        <div className="ig-auth-card">
          <span className="ig-logo-text">Instagram</span>
          <p style={{ textAlign: 'center', color: 'var(--ig-text-secondary)', fontWeight: 600, fontSize: '1rem', marginBottom: 20 }}>
            Sign up to see photos and videos from your friends.
          </p>

          {error && (
            <div style={{ background: 'rgba(237,73,86,0.1)', border: '1px solid rgba(237,73,86,0.3)', color: '#ed4956', borderRadius: 6, padding: '10px 14px', fontSize: '0.82rem', marginBottom: 12, textAlign: 'center' }}>
              {error}
            </div>
          )}

          <form onSubmit={formik.handleSubmit}>
            {field('email', 'Email', 'email')}
            {field('fullName', 'Full Name')}
            {field('username', 'Username')}
            {field('password', 'Password', 'password')}
            {field('confirmPassword', 'Confirm Password', 'password')}

            <button type="submit" className="ig-btn-primary btn w-100 py-2 mt-2" disabled={loading}>
              {loading ? <span className="spinner-border spinner-border-sm" /> : 'Sign up'}
            </button>
          </form>

          <p style={{ textAlign: 'center', fontSize: '0.75rem', color: 'var(--ig-text-secondary)', marginTop: 20, lineHeight: 1.5 }}>
            By signing up, you agree to our Terms, Privacy Policy and Cookies Policy.
          </p>
        </div>

        <div className="ig-auth-box">
          <span style={{ fontSize: '0.9rem', color: 'var(--ig-text)' }}>
            Have an account?{' '}
            <Link to="/login" style={{ color: 'var(--ig-blue)', fontWeight: 600, textDecoration: 'none' }}>Log in</Link>
          </span>
        </div>
      </div>
    </div>
  );
};

export default Register;
