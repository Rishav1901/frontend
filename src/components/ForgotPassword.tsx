import React, { useState } from 'react';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { Link } from 'react-router-dom';
import api from '../services/api';

const ForgotPassword: React.FC = () => {
  const [loading, setLoading] = useState<boolean>(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const formik = useFormik({
    initialValues: {
      email: '',
    },
    validationSchema: Yup.object({
      email: Yup.string()
        .email('Invalid email address')
        .matches(/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.(com|org|in)$/, 'Email must end with .com, .org, or .in')
        .required('Required'),
    }),
    onSubmit: async (values) => {
      setLoading(true);
      setError(null);
      setSuccess(null);
      try {
        const response = await api.post('/auth/forgot-password', null, {
          params: { email: values.email },
        });
        setSuccess(response.data || 'Password reset link sent to your email.');
      } catch (err: any) {
        setError(
          err.response?.data?.errMessage ||
            err.response?.data?.message ||
            'Failed to send reset link. Please verify if the email is registered.'
        );
      } finally {
        setLoading(false);
      }
    },
  });

  return (
    <div className="ig-auth-wrap">
      <div style={{ width: '100%', maxWidth: 350 }}>
        <div className="ig-auth-card">
          <div className="text-center mb-4">
            <i className="bi bi-shield-lock fs-1" style={{ color: 'var(--ig-blue)' }}></i>
            <h4 className="fw-bold mt-3">Trouble Logging In?</h4>
            <p className="ig-text-secondary small">Enter your email and we'll send you a link to get back into your account.</p>
          </div>

          {error && <div className="alert alert-danger small">{error}</div>}
          {success && <div className="alert alert-success small">{success}</div>}

          <form onSubmit={formik.handleSubmit}>
            <div className="mb-3">
              <input
                id="email" name="email" type="email"
                className={`ig-input form-control ${formik.touched.email && formik.errors.email ? 'border-danger' : ''}`}
                placeholder="Email Address"
                onChange={formik.handleChange} onBlur={formik.handleBlur} value={formik.values.email}
              />
              {formik.touched.email && formik.errors.email && (
                <div style={{ color: '#ed4956', fontSize: '0.75rem', marginTop: 4 }}>{formik.errors.email}</div>
              )}
            </div>
            <button type="submit" className="ig-btn-primary btn w-100 py-2" disabled={loading}>
              {loading ? 'Sending...' : 'Send Login Link'}
            </button>
          </form>
        </div>

        <div className="ig-auth-box">
          <Link to="/login" style={{ color: 'var(--ig-text)', fontWeight: 600, textDecoration: 'none', fontSize: '0.9rem' }}>
            Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
