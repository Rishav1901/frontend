import React, { useState } from 'react';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import api from '../services/api';

const ResetPassword: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [loading, setLoading] = useState<boolean>(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const formik = useFormik({
    initialValues: {
      newPassword: '',
      confirmPassword: '',
    },
    validationSchema: Yup.object({
      newPassword: Yup.string()
        .matches(
          /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).{8,16}$/,
          'Password must be 8-16 chars and include uppercase, lowercase, digit, and special char (@$!%*?&)'
        )
        .required('Required'),
      confirmPassword: Yup.string()
        .oneOf([Yup.ref('newPassword')], 'Passwords must match')
        .required('Required'),
    }),
    onSubmit: async (values) => {
      if (!token) {
        setError('Reset token is missing from the URL.');
        return;
      }
      setLoading(true);
      setError(null);
      setSuccess(null);
      try {
        const response = await api.post('/auth/reset-password', {
          token,
          newPassword: values.newPassword,
        });
        setSuccess(response.data || 'Password has been successfully reset.');
        setTimeout(() => {
          navigate('/login');
        }, 3000);
      } catch (err: any) {
        setError(
          err.response?.data?.errMessage ||
            err.response?.data?.message ||
            'Reset password failed. The token may be expired or invalid.'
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
          <i className="bi bi-key fs-1" style={{ color: 'var(--ig-blue)' }}></i>
          <h4 className="fw-bold mt-3">Create New Password</h4>
          <p className="ig-text-secondary small">
            Set your new password below. Ensure it is strong and contains the required characters.
          </p>
        </div>

        {!token && (
          <div className="alert alert-warning small text-center">
            No valid reset token found in the URL. Please verify the reset link sent to your email.
          </div>
        )}

        {error && <div className="alert alert-danger small">{error}</div>}
        {success && <div className="alert alert-success small">{success}</div>}

        <form onSubmit={formik.handleSubmit}>
          <div className="mb-3">
            <input
              id="newPassword"
              name="newPassword"
              type="password"
              className={`ig-input form-control ${
                formik.touched.newPassword && formik.errors.newPassword ? 'is-invalid' : ''
              }`}
              placeholder="New Password"
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              value={formik.values.newPassword}
              disabled={!token}
            />
            {formik.touched.newPassword && formik.errors.newPassword ? (
              <div className="invalid-feedback">{formik.errors.newPassword}</div>
            ) : null}
          </div>

          <div className="mb-3">
            <input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              className={`ig-input form-control ${(formik.touched.confirmPassword || formik.values.confirmPassword.length > 0) && formik.values.newPassword !== formik.values.confirmPassword ? 'is-invalid' : ''}`}
              placeholder="Confirm New Password"
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              value={formik.values.confirmPassword}
              disabled={!token}
            />
            {(formik.touched.confirmPassword || formik.values.confirmPassword.length > 0) && formik.values.newPassword !== formik.values.confirmPassword ? (
              <div className="invalid-feedback">Passwords do not match</div>
            ) : null}
          </div>

          <button
            type="submit"
            className="ig-btn-primary btn w-100 py-2"
            disabled={loading || !token}
          >
            {loading ? 'Resetting Password...' : 'Reset Password'}
          </button>
        </form>
      </div>

      <div className="ig-auth-box mt-2">
        <Link to="/login" style={{ color: 'var(--ig-text)', fontWeight: 600, textDecoration: 'none', fontSize: '0.9rem' }}>
          Back to Login
        </Link>
      </div>
      </div>
    </div>
  );
};

export default ResetPassword;
