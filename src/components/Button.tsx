import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'outline' | 'text';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  children,
  className = '',
  disabled,
  ...props
}) => {
  
  let variantClass = '';
  if (variant === 'primary') {
    variantClass = 'ig-btn-primary btn';
  } else if (variant === 'outline') {
    variantClass = 'ig-btn-outline btn';
  } else if (variant === 'text') {
    variantClass = 'ig-btn-text';
  }

  const sizeClass = size === 'sm' ? 'btn-sm' : size === 'lg' ? 'btn-lg' : '';

  const combinedClasses = `${variantClass} ${sizeClass} ${className}`.trim();

  return (
    <button
      className={combinedClasses}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
      ) : null}
      {children}
    </button>
  );
};

export default Button;
